import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { cleanupStaleCompanySessions } from '@/lib/tracker-api';
import { getCompanyDepartments } from '@/lib/company-departments';
import { getCompanyAlertSchedule } from '@/lib/target-alert-schedule';
import { getCompanyWorkforce } from '@/lib/workforce';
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
      select: { id: true, name: true, email: true },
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

  const timeEntries = await prisma.timeEntry.findMany({
    where: {
      user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      startTime: { gte: rangeStart, lte: rangeEnd },
    },
    select: {
      id: true,
      userId: true,
      projectId: true,
      startTime: true,
      endTime: true,
      duration: true,
    },
    orderBy: { startTime: 'asc' },
    take: 10000,
  });

  const entriesByUser = new Map<string, typeof timeEntries>();
  for (const entry of timeEntries) {
    const list = entriesByUser.get(entry.userId) || [];
    list.push(entry);
    entriesByUser.set(entry.userId, list);
  }

  const rows: TimesheetRowItem[] = employees.map((emp) => {
    const userEntries = entriesByUser.get(emp.id) || [];
    const daySeconds = new Array<number>(days.length).fill(0);

    for (const entry of userEntries) {
      const entryDateStr = getLocalDateStr(new Date(entry.startTime));
      const dayIdx = dayIndexMap.get(entryDateStr);
      if (dayIdx !== undefined) {
        if (entry.duration !== null) {
          daySeconds[dayIdx] += entry.duration;
        } else {
          let ongoing = Math.floor((Date.now() - new Date(entry.startTime).getTime()) / 1000);
          if (ongoing > 24 * 3600) ongoing = 0;
          daySeconds[dayIdx] += ongoing;
        }
      }
    }

    const totalSeconds = daySeconds.reduce((a, b) => a + b, 0);
    const departmentId = deptState.assignments[emp.id] || null;
    return {
      userId: emp.id,
      name: emp.name,
      email: emp.email,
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

  const [alertSchedule, workforce] = await Promise.all([
    getCompanyAlertSchedule(company.companyId).catch(() => ({ workStartTime: '09:30' })),
    getCompanyWorkforce(company.companyId).catch(() => ({
      shifts: [],
      shiftAssignments: {} as Record<string, string>,
      leaves: [],
    })),
  ]);

  // Build per-user shift cutoff (startTime + graceMinutes) and approved leave userIds for this range
  const shiftsList = Array.isArray(workforce?.shifts) ? workforce.shifts : [];
  const shiftById = new Map(shiftsList.map((s) => [s.id, s]));
  const userShiftCutoffs: Record<string, number> = {};
  for (const [uid, sid] of Object.entries(workforce?.shiftAssignments || {})) {
    const sh = shiftById.get(sid);
    if (sh && typeof sh.startTime === 'string') {
      const [h, m] = sh.startTime.split(':').map(Number);
      userShiftCutoffs[uid] = (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0) + (sh.graceMinutes || 15);
    }
  }
  const fromDateStr = getLocalDateStr(rangeStart);
  const toDateStr = getLocalDateStr(rangeEnd);
  const leavesList = Array.isArray(workforce?.leaves) ? workforce.leaves : [];
  const onLeaveUserIds = Array.from(
    new Set(
      leavesList
        .filter((l) => l && l.status === 'APPROVED' && l.startDate <= toDateStr && l.endDate >= fromDateStr)
        .map((l) => l.userId)
    )
  );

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
      workStartTime={alertSchedule.workStartTime}
      userShiftCutoffs={userShiftCutoffs}
      onLeaveUserIds={onLeaveUserIds}
    />
  );
}
