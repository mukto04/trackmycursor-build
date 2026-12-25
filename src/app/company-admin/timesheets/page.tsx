import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { cleanupStaleCompanySessions } from '@/lib/tracker-api';
import { getCompanyDepartments } from '@/lib/company-departments';
import { secondsInRange } from '@/lib/tracker-metrics';
import TimesheetsClient, {
  TimesheetDayColumn,
  TimesheetExportItem,
  TimesheetMode,
  TimesheetRowItem,
  WeekStartKey,
} from './TimesheetsClient';

export const dynamic = 'force-dynamic';

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0h 00m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function getLocalDateStr(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso?: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

const WEEK_START_JS_DAY: Record<WeekStartKey, number> = {
  sun: 0,
  mon: 1,
  sat: 6,
};

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default async function CompanyAdminTimesheetsPage({
  searchParams,
}: {
  searchParams: Promise<{
    mode?: string;
    offset?: string;
    week?: string;
    weekStart?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const query = await searchParams;
  const mode: TimesheetMode =
    query.mode === 'month' || query.mode === 'custom' ? query.mode : 'week';
  const weekStart: WeekStartKey =
    query.weekStart === 'sat' || query.weekStart === 'sun' ? query.weekStart : 'mon';

  const rawOffset = parseInt(query.offset ?? query.week ?? '0', 10);
  const offset = Number.isFinite(rawOffset) ? rawOffset : 0;

  const company = await requireAdminCompany('/company-admin/timesheets');
  await cleanupStaleCompanySessions(company.companyId);
  const [companyRecord, employees, deptState, projects] = await Promise.all([
    prisma.company.findUnique({
      where: { id: company.companyId },
      select: { dailyTargetHours: true },
    }),
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true, avatarUrl: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    getCompanyDepartments(company.companyId),
    prisma.project.findMany({
      where: { companyId: company.companyId },
      select: { id: true, name: true },
      take: 200,
    }),
  ]);
  const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));
  const employeeById = new Map(employees.map((e) => [e.id, e]));
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]));
  const dailyTargetHours = companyRecord?.dailyTargetHours ?? 8.0;

  const now = new Date();
  const todayStr = getLocalDateStr(now);

  let rangeStart: Date;
  let rangeEnd: Date;
  let rangeLabel = '';

  if (mode === 'month') {
    const targetMonth = new Date(now.getFullYear(), now.getMonth() + offset, 1, 0, 0, 0, 0);
    rangeStart = targetMonth;
    rangeEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0, 23, 59, 59, 999);
    rangeLabel = targetMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  } else if (mode === 'custom') {
    const parsedFrom = parseIsoDate(query.from);
    const parsedTo = parseIsoDate(query.to);
    const defaultFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13, 0, 0, 0, 0);
    const defaultTo = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    rangeStart = parsedFrom || defaultFrom;
    rangeEnd = parsedTo
      ? new Date(parsedTo.getFullYear(), parsedTo.getMonth(), parsedTo.getDate(), 23, 59, 59, 999)
      : defaultTo;

    if (rangeEnd < rangeStart) {
      rangeEnd = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate(), 23, 59, 59, 999);
    }

    // Clamp custom range to max 62 days so matrix stays responsive
    const maxRangeMs = 61 * 24 * 60 * 60 * 1000;
    if (rangeEnd.getTime() - rangeStart.getTime() > maxRangeMs) {
      rangeStart = new Date(rangeEnd.getTime() - maxRangeMs);
      rangeStart.setHours(0, 0, 0, 0);
    }

    rangeLabel = `${rangeStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${rangeEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  } else {
    // Weekly mode respecting chosen weekStart (Sat / Sun / Mon)
    const startJsDay = WEEK_START_JS_DAY[weekStart];
    const diffFromStart = (now.getDay() - startJsDay + 7) % 7;
    rangeStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - diffFromStart + offset * 7,
      0,
      0,
      0,
      0
    );
    rangeEnd = new Date(
      rangeStart.getFullYear(),
      rangeStart.getMonth(),
      rangeStart.getDate() + 6,
      23,
      59,
      59,
      999
    );
    rangeLabel = `${rangeStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${rangeEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }

  // Build day columns from rangeStart..rangeEnd
  const days: TimesheetDayColumn[] = [];
  const cursor = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate(), 0, 0, 0, 0);
  while (cursor <= rangeEnd && days.length < 62) {
    const dateStr = getLocalDateStr(cursor);
    const jsDay = cursor.getDay();
    days.push({
      dateStr,
      dayName: SHORT_DAYS[jsDay],
      dayNum: cursor.getDate(),
      label: cursor.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      isToday: dateStr === todayStr,
      isWeekend: weekStart === 'sat' ? jsDay === 5 : jsDay === 0 || jsDay === 6,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  const dayIndexMap = new Map<string, number>();
  days.forEach((d, idx) => dayIndexMap.set(d.dateStr, idx));

  const [timeEntries, actLogGroups] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        startTime: { lte: rangeEnd },
        OR: [{ endTime: null }, { endTime: { gte: rangeStart } }],
      },
      select: {
        id: true,
        userId: true,
        projectId: true,
        startTime: true,
        endTime: true,
        duration: true,
        description: true,
      },
      orderBy: { startTime: 'asc' },
      take: 10000,
    }),
    prisma.activityLog.findMany({
      where: {
        user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        createdAt: { gte: rangeStart, lte: rangeEnd },
      },
      select: {
        userId: true,
        createdAt: true,
      },
      take: 50000,
    }),
  ]);

  // Count actual 30s activity pings per user per local day so stale/sleep-inflated
  // entries (where endTime - startTime spans 18h-20h of PC sleep) never inflate worked hours!
  const dailyLogCounts = new Map<string, number>();
  for (const log of actLogGroups) {
    const dStr = getLocalDateStr(new Date(log.createdAt));
    const key = `${log.userId}_${dStr}`;
    dailyLogCounts.set(key, (dailyLogCounts.get(key) || 0) + 1);
  }

  const entriesByUser = new Map<string, typeof timeEntries>();
  for (const entry of timeEntries) {
    const list = entriesByUser.get(entry.userId) || [];
    list.push(entry);
    entriesByUser.set(entry.userId, list);
  }

  const dayBounds = days.map((d) => {
    const [y, m, dd] = d.dateStr.split('-').map(Number);
    return {
      dateStr: d.dateStr,
      start: new Date(y, m - 1, dd, 0, 0, 0, 0),
      end: new Date(y, m - 1, dd, 23, 59, 59, 999),
    };
  });

  const rows: TimesheetRowItem[] = employees.map((emp) => {
    const userEntries = entriesByUser.get(emp.id) || [];
    const daySeconds = new Array<number>(days.length).fill(0);

    for (let dIdx = 0; dIdx < dayBounds.length; dIdx++) {
      const bound = dayBounds[dIdx];
      let rawDaySecs = 0;
      let manualDaySecs = 0;

      for (const entry of userEntries) {
        const s = secondsInRange(entry, bound.start, bound.end, now);
        if (s > 0) {
          if (entry.description?.startsWith('[Manual]')) {
            manualDaySecs += s;
          } else {
            rawDaySecs += s;
          }
        }
      }

      // Cap auto-tracked seconds against actual recorded activity pings on that day
      // if an abnormal gap (>15m without pings, e.g. 20h sleep session) occurred.
      if (rawDaySecs > 15 * 60) {
        const pings = dailyLogCounts.get(`${emp.id}_${bound.dateStr}`) || 0;
        if (pings > 0) {
          // Each ping is ~30s; allow 45s max interval tolerance + 5m grace so active tracking is 100% preserved
          const maxWorkedFromPings = pings * 45 + 5 * 60;
          if (rawDaySecs > maxWorkedFromPings + 30 * 60) {
            // Only clamp when raw span exceeds ping-backed time by >30m (true sleep/ghost session)
            rawDaySecs = Math.min(rawDaySecs, pings * 35 + 5 * 60);
          }
        }
      }

      daySeconds[dIdx] = rawDaySecs + manualDaySecs;
    }

    const totalSeconds = daySeconds.reduce((a, b) => a + b, 0);
    const departmentId = deptState.assignments[emp.id] || null;
    return {
      userId: emp.id,
      name: emp.name,
      email: emp.email,
      avatarUrl: emp.avatarUrl || null,
      departmentId,
      departmentName: departmentId ? deptNameById.get(departmentId) || null : null,
      daySeconds,
      totalSeconds,
      entriesCount: userEntries.length,
      isLiveNow: userEntries.some((e) => e.endTime === null),
    };
  });

  const exportData: TimesheetExportItem[] = timeEntries.map((e) => {
    const emp = employeeById.get(e.userId);
    return {
      userId: e.userId,
      employeeName: emp?.name || 'Unnamed',
      employeeEmail: emp?.email || '',
      date: getLocalDateStr(new Date(e.startTime)),
      startTimeIso: new Date(e.startTime).toISOString(),
      startTime: new Date(e.startTime).toLocaleTimeString(),
      endTime: e.endTime ? new Date(e.endTime).toLocaleTimeString() : 'In Progress',
      durationSeconds: e.duration || 0,
      durationFormatted: formatDuration(e.duration || 0),
      projectName: (e.projectId ? projectNameById.get(e.projectId) : null) || 'General',
    };
  });

  const fromDateStr = getLocalDateStr(rangeStart);
  const toDateStr = getLocalDateStr(rangeEnd);

  return (
    <TimesheetsClient
      companyName={company.companyName}
      mode={mode}
      offset={offset}
      weekStart={weekStart}
      rangeLabel={rangeLabel}
      fromStr={fromDateStr}
      toStr={toDateStr}
      days={days}
      rows={rows}
      departments={deptState.departments}
      exportData={exportData}
      dailyTargetHours={dailyTargetHours}
    />
  );
}
