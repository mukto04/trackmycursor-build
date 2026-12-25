import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { activityMetrics } from '@/lib/tracker-metrics';
import { getCompanyDepartments } from '@/lib/company-departments';

export const dynamic = 'force-dynamic';

interface ParsedAppEntry {
  name: string;
  title?: string;
  duration?: number;
}

function parseActiveApps(raw: string | null | undefined): ParsedAppEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === 'string') return { name: item };
          if (item && typeof item === 'object') {
            const obj = item as { name?: string; title?: string; duration?: number };
            return {
              name: String(obj.name || 'Unknown App'),
              title: obj.title ? String(obj.title) : undefined,
              duration: typeof obj.duration === 'number' ? obj.duration : undefined,
            };
          }
          return null;
        })
        .filter((x): x is ParsedAppEntry => Boolean(x && x.name));
    }
  } catch {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name }));
  }
  return [];
}

export async function GET(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/timeline');
    const url = new URL(req.url);
    const requestedUserId = url.searchParams.get('userId') || '';
    const dateParam = url.searchParams.get('date') || '';

    const today = new Date();
    const defaultDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : defaultDate;

    const [rawEmployees, deptState] = await Promise.all([
      prisma.user.findMany({
        where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        select: { id: true, name: true, email: true, role: true, avatarUrl: true },
        orderBy: { name: 'asc' },
        take: 200,
      }),
      getCompanyDepartments(company.companyId),
    ]);
    const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));
    const employees = rawEmployees.map((e) => {
      const departmentId = deptState.assignments[e.id] || null;
      return {
        ...e,
        departmentId,
        departmentName: departmentId ? deptNameById.get(departmentId) || null : null,
      };
    });

    const selectedUser = requestedUserId
      ? employees.find((e) => e.id === requestedUserId) || null
      : null;

    if (!selectedUser) {
      return NextResponse.json({
        ok: true,
        date: dateStr,
        departments: deptState.departments,
        employees,
        selectedUser: null,
        summary: {
          totalSeconds: 0,
          activeSeconds: 0,
          idleSeconds: 0,
          avgActivity: 0,
          topApp: '—',
          sessionsCount: 0,
        },
        hourly: [],
        sessions: [],
        events: [],
      });
    }

    const tzOffsetParam = Number(url.searchParams.get('tzOffset'));
    const hasTzOffset = Number.isFinite(tzOffsetParam) && Math.abs(tzOffsetParam) <= 840;
    const utcMidnightMs = Date.parse(`${dateStr}T00:00:00.000Z`);
    const dayStart = hasTzOffset
      ? new Date(utcMidnightMs + tzOffsetParam * 60_000)
      : new Date(`${dateStr}T00:00:00`);
    const dayEnd = hasTzOffset
      ? new Date(utcMidnightMs + tzOffsetParam * 60_000 + 86_400_000 - 1)
      : new Date(`${dateStr}T23:59:59.999`);

    const [timeEntries, activityLogs] = await Promise.all([
      prisma.timeEntry.findMany({
        where: {
          userId: selectedUser.id,
          startTime: { gte: dayStart, lte: dayEnd },
        },
        include: { project: { select: { id: true, name: true } } },
        orderBy: { startTime: 'asc' },
        take: 250,
      }),
      prisma.activityLog.findMany({
        where: {
          userId: selectedUser.id,
          createdAt: { gte: dayStart, lte: dayEnd },
        },
        orderBy: { createdAt: 'asc' },
        take: 10000,
      }),
    ]);

    const nowMs = Date.now();
    const sessions = timeEntries.map((entry) => {
      const startMs = entry.startTime.getTime();
      const endMs = entry.endTime
        ? entry.endTime.getTime()
        : entry.duration
        ? startMs + entry.duration * 1000
        : Math.min(nowMs, dayEnd.getTime());
      const durationSeconds = Math.max(
        0,
        entry.duration ?? Math.floor((endMs - startMs) / 1000)
      );
      const isManual = Boolean(entry.description?.startsWith('[Manual]'));

      // Average activity logs inside this session window
      const matchingLogs = activityLogs.filter((l) => {
        const t = l.createdAt.getTime();
        return t >= startMs - 60_000 && t <= endMs + 60_000;
      });
      const avgScore =
        matchingLogs.length > 0
          ? Math.round(
              matchingLogs.reduce((s, l) => s + (l.productivityScore ?? 0), 0) /
                matchingLogs.length
            )
          : isManual
          ? 100
          : 0;

      return {
        id: entry.id,
        startTime: entry.startTime.toISOString(),
        endTime: new Date(endMs).toISOString(),
        durationSeconds,
        description: entry.description || null,
        projectName: entry.project?.name || null,
        isManual,
        activityScore: avgScore,
        isLive: !entry.endTime,
      };
    });

    const totalSeconds = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);

    // Hourly buckets (0..23)
    const hourlyMap = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      seconds: 0,
      scores: [] as number[],
    }));

    for (const s of sessions) {
      const start = new Date(s.startTime).getTime();
      const end = new Date(s.endTime).getTime();
      let cursor = start;
      while (cursor < end) {
        const dt = new Date(cursor);
        const h = dt.getHours();
        const nextHour = new Date(dt);
        nextHour.setMinutes(59, 59, 999);
        const sliceEnd = Math.min(end, nextHour.getTime() + 1);
        const sliceSec = Math.max(0, Math.floor((sliceEnd - cursor) / 1000));
        hourlyMap[h].seconds += sliceSec;
        cursor = sliceEnd;
      }
    }

    const appDurations = new Map<string, number>();
    const events = activityLogs.map((log) => {
      const apps = parseActiveApps(log.activeApps);
      const h = log.createdAt.getHours();
      hourlyMap[h].scores.push(log.productivityScore ?? 0);
      for (const app of apps) {
        appDurations.set(app.name, (appDurations.get(app.name) || 0) + (app.duration || 60));
      }
      const primaryApp = apps[0]?.name || 'Desktop Activity';
      const primaryTitle = apps[0]?.title || '';
      return {
        id: log.id,
        timestamp: log.createdAt.toISOString(),
        activityScore: log.productivityScore ?? 0,
        appName: primaryApp,
        windowTitle: primaryTitle,
        appsCount: apps.length,
      };
    });

    const hourly = hourlyMap.map((b) => ({
      hour: b.hour,
      label: b.label,
      minutes: Math.round(b.seconds / 60),
      avgActivity:
        b.scores.length > 0
          ? Math.round(b.scores.reduce((a, c) => a + c, 0) / b.scores.length)
          : 0,
    }));

    const metrics = activityMetrics(
      activityLogs.map((l) => ({
        createdAt: l.createdAt,
        productivityScore: l.productivityScore ?? 0,
        activeApps: l.activeApps || '[]',
      })),
      totalSeconds
    );
    const avgActivity = metrics.averageScore;
    const activeSeconds = metrics.activeSeconds;
    const idleSeconds = Math.max(0, totalSeconds - activeSeconds);

    let topApp = '—';
    let topDur = 0;
    for (const [name, dur] of appDurations.entries()) {
      if (dur > topDur) {
        topDur = dur;
        topApp = name;
      }
    }

    return NextResponse.json({
      ok: true,
      date: dateStr,
      departments: deptState.departments,
      employees,
      selectedUser,
      summary: {
        totalSeconds,
        activeSeconds,
        idleSeconds,
        avgActivity,
        topApp,
        sessionsCount: sessions.length,
      },
      hourly,
      sessions,
      events,
    });
  } catch (err) {
    console.error('[Timeline] GET error:', err);
    return NextResponse.json({ error: 'Unauthorized or server error' }, { status: 500 });
  }
}
