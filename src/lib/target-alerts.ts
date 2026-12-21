import { prisma } from '@/lib/prisma';
import { sendDailyTargetMissedAlertEmail, sendCompanyOwnerDailyDigestEmail } from '@/lib/email';
import { totalTrackedSeconds } from '@/lib/tracker-metrics';
import { getCompanyAlertSchedule, markCompanyAlertSent } from '@/lib/target-alert-schedule';
import { cleanupStaleCompanySessions } from '@/lib/tracker-api';
import { getCompanyWorkforce } from '@/lib/workforce';

function formatHoursAndMinutes(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export async function processDailyTargetAlerts({
  companyId,
  targetDate,
  testMode = false,
  recipientEmail,
  scheduledOnly = false,
}: {
  companyId?: string;
  targetDate?: Date;
  testMode?: boolean;
  recipientEmail?: string;
  scheduledOnly?: boolean;
} = {}) {
  const nowMs = Date.now();
  const loginUrl = process.env.NEXTAUTH_URL || 'https://trackmycursor.com';

  const whereCompany: any = {
    targetAlertsEnabled: true,
  };
  if (companyId) {
    whereCompany.id = companyId;
    delete whereCompany.targetAlertsEnabled;
  }

  const companies = await prisma.company.findMany({
    where: whereCompany,
    select: {
      id: true,
      name: true,
      dailyTargetHours: true,
      users: {
        where: { role: { in: ['EMPLOYEE', 'ADMIN'] } },
        select: { id: true, name: true, email: true, role: true },
      },
    },
  });

  const results: {
    employeeName: string;
    email: string;
    companyName: string;
    targetSeconds: number;
    loggedSeconds: number;
    shortfallSeconds: number;
    sent: boolean;
    reason?: string;
  }[] = [];

  let lastDateFormatted = new Date(nowMs).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  for (const comp of companies) {
    const schedule = await getCompanyAlertSchedule(comp.id);
    const tzOffsetMs = schedule.tzOffsetMinutes * 60_000;
    const localNow = new Date(nowMs + tzOffsetMs);
    const localDateStr = `${localNow.getUTCFullYear()}-${String(localNow.getUTCMonth() + 1).padStart(2, '0')}-${String(localNow.getUTCDate()).padStart(2, '0')}`;
    const [schedH, schedM] = schedule.sendTime.split(':').map(Number);
    const scheduledMinutes = (schedH || 0) * 60 + (schedM || 0);
    const currentLocalMinutes = localNow.getUTCHours() * 60 + localNow.getUTCMinutes();

    if (scheduledOnly && !testMode) {
      if (schedule.lastSentDate === localDateStr) continue;
      if (currentLocalMinutes < scheduledMinutes || currentLocalMinutes >= scheduledMinutes + 20) {
        continue;
      }
    }

    // Close any stale/unclosed tracker sessions before calculating logged hours so
    // email totals match the Reports page 100% and never inflate hours with endTime: null.
    await cleanupStaleCompanySessions(comp.id).catch((err) => {
      console.error('Failed to cleanup stale sessions before daily alerts:', err);
    });

    // Afternoon/evening schedule (>= 12:00) evaluates TODAY; morning (< 12:00) evaluates YESTERDAY
    const evalLocalDate = targetDate
      ? new Date(targetDate.getTime() + tzOffsetMs)
      : scheduledMinutes >= 12 * 60
      ? localNow
      : new Date(localNow.getTime() - 24 * 60 * 60 * 1000);

    const startOfDayUtcMs =
      Date.UTC(evalLocalDate.getUTCFullYear(), evalLocalDate.getUTCMonth(), evalLocalDate.getUTCDate(), 0, 0, 0, 0) -
      tzOffsetMs;
    const endOfDayUtcMs = startOfDayUtcMs + 24 * 60 * 60 * 1000 - 1;
    const startOfDay = new Date(startOfDayUtcMs);
    const endOfDay = new Date(endOfDayUtcMs);

    const dateFormatted = new Date(
      Date.UTC(evalLocalDate.getUTCFullYear(), evalLocalDate.getUTCMonth(), evalLocalDate.getUTCDate(), 12, 0, 0)
    ).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
    lastDateFormatted = dateFormatted;

    const evalDateStr = `${evalLocalDate.getUTCFullYear()}-${String(evalLocalDate.getUTCMonth() + 1).padStart(2, '0')}-${String(evalLocalDate.getUTCDate()).padStart(2, '0')}`;
    const evalDayOfWeek = evalLocalDate.getUTCDay();
    const workforce = await getCompanyWorkforce(comp.id).catch(() => null);
    const weekendDays = workforce?.weekendDays ?? [0, 6];
    const isWeekend = weekendDays.includes(evalDayOfWeek);
    const isHoliday = Boolean(workforce?.publicHolidays?.some((h) => h.date === evalDateStr));

    if (!testMode && (isWeekend || isHoliday)) {
      if (scheduledOnly) {
        await markCompanyAlertSent(comp.id, localDateStr);
      }
      continue;
    }

    const approvedLeaveUserIds = new Set(
      (workforce?.leaves ?? [])
        .filter((lv) => lv.status === 'APPROVED' && lv.startDate <= evalDateStr && lv.endDate >= evalDateStr)
        .map((lv) => lv.userId)
    );

    const targetHours = comp.dailyTargetHours || 8.0;
    const targetSeconds = Math.round(targetHours * 3600);
    const employeeUsers = comp.users.filter((u) => u.role === 'EMPLOYEE');
    const adminUsers = comp.users.filter((u) => u.role === 'ADMIN');
    const perfList: Array<{ name: string; loggedSeconds: number }> = [];

    for (const emp of employeeUsers) {
      const entries = await prisma.timeEntry.findMany({
        where: {
          userId: emp.id,
          startTime: { lte: endOfDay },
          OR: [{ endTime: null }, { endTime: { gte: startOfDay } }],
        },
        select: {
          startTime: true,
          endTime: true,
          duration: true,
        },
      });

      const loggedSeconds = totalTrackedSeconds(entries, startOfDay, endOfDay);
      const shortfallSeconds = Math.max(0, targetSeconds - loggedSeconds);
      perfList.push({ name: emp.name || emp.email.split('@')[0], loggedSeconds });

      if (!testMode && approvedLeaveUserIds.has(emp.id)) {
        results.push({
          employeeName: emp.name || emp.email,
          email: emp.email,
          companyName: comp.name,
          targetSeconds,
          loggedSeconds,
          shortfallSeconds: 0,
          sent: false,
          reason: 'On approved leave',
        });
        continue;
      }

      if (shortfallSeconds > 0 || testMode) {
        const destEmail = recipientEmail || emp.email;
        const completionPercent = targetSeconds > 0
          ? Math.min(100, Math.round((loggedSeconds / targetSeconds) * 100))
          : 0;

        const emailResult = await sendDailyTargetMissedAlertEmail({
          to: destEmail,
          employeeName: emp.name || emp.email.split('@')[0],
          companyName: comp.name,
          targetHoursFormatted: formatHoursAndMinutes(targetSeconds),
          loggedHoursFormatted: formatHoursAndMinutes(loggedSeconds),
          shortfallHoursFormatted: formatHoursAndMinutes(shortfallSeconds || 3600),
          completionPercent: testMode && completionPercent === 0 ? 65 : completionPercent,
          dateFormatted,
          loginUrl,
        });

        results.push({
          employeeName: emp.name || emp.email,
          email: destEmail,
          companyName: comp.name,
          targetSeconds,
          loggedSeconds,
          shortfallSeconds,
          sent: emailResult.success,
          reason: emailResult.error,
        });

        if (testMode) {
          break;
        }
        // Respect provider rate limits (e.g., Resend 2 req/sec) when sending to multiple employees
        await new Promise((r) => setTimeout(r, 550));
      } else {
        results.push({
          employeeName: emp.name || emp.email,
          email: emp.email,
          companyName: comp.name,
          targetSeconds,
          loggedSeconds,
          shortfallSeconds: 0,
          sent: false,
          reason: 'Target achieved or exceeded',
        });
      }
    }

    if (!testMode && adminUsers.length > 0 && employeeUsers.length > 0) {
      const sortedDesc = [...perfList].sort((a, b) => b.loggedSeconds - a.loggedSeconds);
      const sortedAsc = [...perfList].sort((a, b) => a.loggedSeconds - b.loggedSeconds);
      const totalTargetSec = employeeUsers.length * targetSeconds;
      const totalCompletedSec = perfList.reduce((s, p) => s + p.loggedSeconds, 0);
      const overallPct = totalTargetSec > 0 ? Math.min(100, Math.round((totalCompletedSec / totalTargetSec) * 100)) : 0;
      const toRow = (p: { name: string; loggedSeconds: number }) => ({
        name: p.name,
        hours: formatHoursAndMinutes(p.loggedSeconds),
        percent: targetSeconds > 0 ? Math.min(100, Math.round((p.loggedSeconds / targetSeconds) * 100)) : 0,
      });
      const top3 = sortedDesc.slice(0, 3).map(toRow);
      const lowest3 = sortedAsc.slice(0, 3).map(toRow);

      for (const adm of adminUsers) {
        try {
          await sendCompanyOwnerDailyDigestEmail({
            to: adm.email,
            ownerName: adm.name || adm.email.split('@')[0],
            companyName: comp.name,
            dateFormatted,
            totalTargetFormatted: formatHoursAndMinutes(totalTargetSec),
            totalCompletedFormatted: formatHoursAndMinutes(totalCompletedSec),
            overallPercent: overallPct,
            teamSize: employeeUsers.length,
            top3,
            lowest3,
            loginUrl,
          });
          await new Promise((r) => setTimeout(r, 550));
        } catch (err) {
          console.error('Failed to send owner daily digest to', adm.email, err);
        }
      }
    }

    if (scheduledOnly && !testMode) {
      await markCompanyAlertSent(comp.id, localDateStr);
    }
  }

  const sentCount = results.filter((r) => r.sent).length;
  return {
    success: true,
    dateFormatted: lastDateFormatted,
    totalEvaluated: results.length,
    sentCount,
    results,
  };
}
