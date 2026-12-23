import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { activityMetrics, aggregateAppUsage, totalTrackedSeconds } from '@/lib/tracker-metrics';
import { cleanupStaleUserSessions, getEffectiveUserTrackerSettings } from '@/lib/tracker-api';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get('date');
    const rawOffset = Number(searchParams.get('tzOffset'));
    const timezoneOffsetMinutes = Number.isFinite(rawOffset) && Math.abs(rawOffset) <= 14 * 60
      ? rawOffset
      : 0;
    let targetDate = new Date();
    if (dateParam) {
      const parts = dateParam.split('-');
      if (parts.length !== 3) {
        return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
      }
      // The client sends its Date#getTimezoneOffset(). Convert its local
      // midnight to UTC so tracker days are not split by the Worker timezone.
      targetDate = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) + timezoneOffsetMinutes * 60_000);
    } else {
      targetDate.setHours(0, 0, 0, 0);
    }
    const targetDateEnd = new Date(targetDate);
    targetDateEnd.setTime(targetDate.getTime() + 24 * 60 * 60 * 1000 - 1);
    const today = targetDate; // keeping variable name for compatibility

    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - 7);

    // Run user lookup and stale-session cleanup in parallel first
    const [user] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: { company: true },
      }),
      cleanupStaleUserSessions(userId),
    ]);

    // Fetch all independent summary datasets in parallel to minimize D1 round-trips
    const [
      targetSetting,
      effectiveTracker,
      timeEntries,
      rawActivityLogsDesc,
      weekEntries,
      weekActivityLogs,
      liveActiveEntry,
    ] = await Promise.all([
      user?.companyId && user?.company?.dailyTargetHours == null
        ? prisma.setting.findUnique({ where: { key: `company_target_hours_${user.companyId}` } })
        : Promise.resolve(null),
      getEffectiveUserTrackerSettings(
        userId,
        user?.companyId,
        user?.company?.idleTimeoutMinutes ?? 10
      ),
      prisma.timeEntry.findMany({
        where: { userId, startTime: { lte: targetDateEnd }, OR: [{ endTime: null }, { endTime: { gte: targetDate } }] },
      }),
      prisma.activityLog.findMany({
        where: { userId, createdAt: { gte: targetDate, lte: targetDateEnd } },
        select: { createdAt: true, productivityScore: true, activeApps: true },
        orderBy: { createdAt: 'desc' },
        take: 10000,
      }),
      prisma.timeEntry.findMany({
        where: { userId, startTime: { gte: weekStart } },
        orderBy: { startTime: 'desc' },
        take: 500,
      }),
      prisma.activityLog.findMany({
        where: { userId, createdAt: { gte: weekStart } },
        select: { createdAt: true, productivityScore: true },
        orderBy: { createdAt: 'asc' },
        take: 5000,
      }),
      prisma.timeEntry.findFirst({
        where: { userId, endTime: null },
        orderBy: { startTime: 'desc' },
      }),
    ]);

    const silentModeSetting = user?.companyId
      ? await prisma.setting.findUnique({ where: { key: `company_silent_mode_${user.companyId}` } }).catch(() => null)
      : null;
    const silentMode = silentModeSetting?.value === 'true';

    const dailyTargetHours = user?.company?.dailyTargetHours ?? (
      targetSetting?.value ? Math.max(1, Math.min(24, Number(targetSetting.value) || 8)) : 8
    );
    const captureIntervalMinutes = effectiveTracker.captureIntervalMinutes;
    const rawActivityLogs = rawActivityLogsDesc.slice().reverse();

    // Filter activity logs so ONLY logs that fall inside valid timeEntries (duration > 0 or ongoing) are kept
    const activityLogs = rawActivityLogs.filter(log => {
      const logTime = new Date(log.createdAt).getTime();
      return timeEntries.some(entry => {
        if (entry.duration === 0) return false;
        const entryStart = new Date(entry.startTime).getTime();
        const entryEnd = entry.endTime
          ? new Date(entry.endTime).getTime()
          : Math.min(Date.now(), targetDateEnd.getTime());
        return logTime >= (entryStart - 10000) && logTime <= (entryEnd + 10000);
      });
    });

    // Bucket once instead of scanning every log 24 times below. This route is
    // polled by each running desktop tracker, so avoiding the O(24 * logs)
    // pass keeps Worker CPU predictable as a company grows.
    const activityLogsByHour = Array.from({ length: 24 }, () => [] as typeof activityLogs);
    for (const log of activityLogs) {
      const localHour = new Date(log.createdAt.getTime() - timezoneOffsetMinutes * 60_000).getUTCHours();
      activityLogsByHour[localHour].push(log);
    }

    // We'll generate an array of 24 hours (00:00 to 23:59)
    const startHour = 0;
    const endHour = 23;
    
    const hourlyTimeLogged = [];
    const hourlyProductivity = [];
    const hourlyApps = [];
    const hourlyDetails: any[] = [];
    const appColors: any = {};
    const globalAppTimes: Record<string, number> = aggregateAppUsage(activityLogs);

    const getRandomColor = (name: string) => {
      if (appColors[name]) return appColors[name];
      const colors = ['#3b82f6', '#f43f5e', '#eab308', '#22c55e', '#a855f7', '#ec4899', '#f97316'];
      const c = colors[Object.keys(appColors).length % colors.length];
      appColors[name] = c;
      return c;
    };

    for (let h = startHour; h <= endHour; h++) {
      let secondsInHour = 0;
      // `targetDate` is the UTC instant of the user's local midnight. Adding
      // the hour keeps time-entry ranges in that same local-day coordinate
      // system, regardless of the Worker runtime timezone.
      const hourStart = new Date(today.getTime() + h * 60 * 60 * 1000);
      const hourEnd = new Date(hourStart.getTime() + 60 * 60 * 1000 - 1);
      secondsInHour = totalTrackedSeconds(timeEntries, hourStart, hourEnd);
      let timePercent = Math.min(100, Math.floor((secondsInHour / 3600) * 100));
      hourlyTimeLogged.push(timePercent);

      const logsInHour = activityLogsByHour[h];

      let avgProductivity = 0;
      const hourAppMap: any = {};
      
      if (logsInHour.length > 0) {
        avgProductivity = activityMetrics(logsInHour, Math.floor(secondsInHour)).averageScore;
        Object.assign(hourAppMap, aggregateAppUsage(logsInHour));
      }
      hourlyProductivity.push(avgProductivity);

      // Distribute hourAppMap to height percentages (relative to time logged)
      const hourTotalAppSeconds = Object.values(hourAppMap).reduce((a: any, b: any) => a + b, 0) as number;
      if (hourTotalAppSeconds > 0 && timePercent > 0) {
        const appsData = Object.keys(hourAppMap).map(name => ({
           p: Math.floor((hourAppMap[name] / hourTotalAppSeconds) * timePercent),
           color: getRandomColor(name)
        }));
        hourlyApps.push(appsData);
      } else {
        hourlyApps.push([]);
      }

      // Calculate active vs idle seconds for this hour
      const hourActivity = activityMetrics(logsInHour, Math.floor(secondsInHour));
      const activeSecs = hourActivity.activeSeconds;
      const idleSecs = hourActivity.idleSeconds;

      const appsDetailedList = Object.keys(hourAppMap).map(name => ({
        name,
        duration: hourAppMap[name],
        color: getRandomColor(name)
      })).sort((a, b) => b.duration - a.duration);

      hourlyDetails.push({
        hour: h,
        hourLabel: `${String(h).padStart(2, '0')}:00`,
        loggedSeconds: Math.floor(secondsInHour),
        activeSeconds: activeSecs,
        idleSeconds: idleSecs,
        apps: appsDetailedList
      });
    }

    const totalAppSeconds = Object.values(globalAppTimes).reduce((a: any, b: any) => a + b, 0) as number;
    const topApps = Object.keys(globalAppTimes)
      .map(name => ({
        name: name.substring(0, 2).toUpperCase(),
        fullName: name,
        color: getRandomColor(name) + '33', // faded background
        textColor: getRandomColor(name),
        percent: Math.floor((globalAppTimes[name] / totalAppSeconds) * 100)
      }))
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 5);

    // Calculate total time logged today
    const totalSecondsToday = totalTrackedSeconds(timeEntries, targetDate, targetDateEnd);

    // Calculate total activity & idle time today (strictly bounded by totalSecondsToday)
    const dailyActivity = activityMetrics(activityLogs, totalSecondsToday);
    const totalActivitySecondsToday = dailyActivity.activeSeconds;
    const totalIdleSecondsToday = dailyActivity.idleSeconds;

    // A rolling ten-minute average prevents the score from jumping with every
    // 10-second sample while keeping it responsive to current work.
    const rollingStart = new Date(Math.max(targetDate.getTime(), Date.now() - 10 * 60 * 1000));
    const rollingEntries = timeEntries.filter((entry) => {
      const end = entry.endTime?.getTime() ?? Date.now();
      return end >= rollingStart.getTime();
    });
    const rollingTrackedSeconds = totalTrackedSeconds(rollingEntries, rollingStart, targetDateEnd);
    const rollingLogs = activityLogs.filter((log) => log.createdAt >= rollingStart);
    const rollingActivityScore = activityMetrics(rollingLogs, rollingTrackedSeconds).averageScore;

    // The daily average remains for reports; the desktop UI uses the rolling
    // value so a single sample cannot dominate the visible percentage.
    const avgActivityScore = dailyActivity.averageScore;

    // Calculate daily totals for the past 7 days and future 7 days (15 days total)
    const getLocalISODate = (d: Date) => {
      const local = new Date(d.getTime() - timezoneOffsetMinutes * 60_000);
      return local.getUTCFullYear() + '-' + String(local.getUTCMonth() + 1).padStart(2, '0') + '-' + String(local.getUTCDate()).padStart(2, '0');
    };
    const todayLocalStr = getLocalISODate(today);

    const weeklyTotals: { date: string; seconds: number; activityPercent: number }[] = [];
    for (let i = 0; i < 15; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      const dateStr = getLocalISODate(d);
      
      let daySeconds = 0;
      const dayEntries: typeof weekEntries = [];
      weekEntries.forEach(entry => {
        const eStart = new Date(entry.startTime);
        if (getLocalISODate(eStart) === dateStr) {
          daySeconds += entry.duration || 0;
          dayEntries.push(entry);
          // Add ongoing time if it's today and duration is null
          if (entry.duration === null && dateStr === todayLocalStr) {
             let ongoing = Math.floor((Date.now() - eStart.getTime()) / 1000);
             if (ongoing > 12 * 3600) ongoing = 0;
             daySeconds += ongoing;
          }
        }
      });

      // Calculate activity percent for this day
      let activityPercent = 0;
      if (daySeconds > 0) {
        // d is weekStart + i days, already in local-midnight-equivalent UTC (same coordinate system as targetDate)
        const dayStartUTC = d;
        const dayEndUTC = new Date(d.getTime() + 24 * 60 * 60 * 1000 - 1);
        const dayLogs = weekActivityLogs.filter(log => log.createdAt >= dayStartUTC && log.createdAt <= dayEndUTC);
        if (dayLogs.length > 0) {
          const metrics = activityMetrics(
            dayLogs.map(l => ({ createdAt: l.createdAt, productivityScore: l.productivityScore, activeApps: '[]' })),
            daySeconds
          );
          activityPercent = metrics.averageScore;
        }
      }

      weeklyTotals.push({ date: dateStr, seconds: daySeconds, activityPercent });
    }


    // Compute per-project tracked seconds for the selected day
    const projectSeconds: Record<string, number> = {};
    let activeProjectId: string | null = null;
    let activeTimeEntry: { id: string; startTime: string; projectId: string | null; description: string | null } | null = null;
    for (const entry of timeEntries) {
      if (entry.endTime === null) {
        activeProjectId = entry.projectId || null;
        activeTimeEntry = {
          id: entry.id,
          startTime: entry.startTime.toISOString(),
          projectId: entry.projectId || null,
          description: entry.description || null,
        };
      }
      const key = entry.projectId || '__none__';
      const entrySecs = totalTrackedSeconds([entry], today, targetDateEnd);
      projectSeconds[key] = (projectSeconds[key] || 0) + entrySecs;
    }

    // Safety fallback: if targetDate was in the past but user has an open active session right now
    if (!activeTimeEntry && liveActiveEntry) {
      activeProjectId = liveActiveEntry.projectId || null;
      activeTimeEntry = {
        id: liveActiveEntry.id,
        startTime: liveActiveEntry.startTime.toISOString(),
        projectId: liveActiveEntry.projectId || null,
        description: liveActiveEntry.description || null,
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        hourlyTimeLogged,
        hourlyProductivity,
        hourlyApps,
        hourlyDetails,
        topApps,
        totalSecondsToday,
        totalActivitySecondsToday,
        totalIdleSecondsToday,
        avgActivityScore,
        rollingActivityScore,
        weeklyTotals,
        projectSeconds,
        activeProjectId,
        activeTimeEntry,
        avatarUrl: user?.avatarUrl || null,
        companyName: user?.company?.name || null,
        dailyTargetHours,
        screenshotsEnabled: user?.screenshotsEnabled !== false,
        captureIntervalMinutes,
        idleTimeoutMinutes: effectiveTracker.idleTimeoutMinutes,
        silentMode,
      }
    });

  } catch (error) {
    console.error('Failed to fetch summary:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
