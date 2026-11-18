import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import TimesheetsClient, {
  TimesheetExportItem,
  TimesheetRowItem,
  TimesheetWeekDay,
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

export default async function CompanyAdminTimesheetsPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const query = await searchParams;
  const parsedOffset = parseInt(query.week || '0', 10);
  const weekOffset = Number.isFinite(parsedOffset) ? parsedOffset : 0;

  const company = await requireAdminCompany('/company-admin/timesheets');
  const employees = await prisma.user.findMany({
    where: { companyId: company.companyId, role: 'EMPLOYEE' },
    select: { id: true, name: true, email: true },
    orderBy: { name: 'asc' },
    take: 200,
  });

  // Compute Monday–Sunday of selected week
  const now = new Date();
  const currentDayOfWeek = (now.getDay() + 6) % 7;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - currentDayOfWeek + weekOffset * 7,
    0,
    0,
    0,
    0
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
    23,
    59,
    59,
    999
  );

  const todayStr = getLocalDateStr(now);
  const weekDays: TimesheetWeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const dateStr = getLocalDateStr(d);
    return {
      dateStr,
      dayName: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      isToday: dateStr === todayStr,
    };
  });

  const employeeIds = employees.map((e) => e.id);
  const timeEntries =
    employeeIds.length > 0
      ? await prisma.timeEntry.findMany({
          where: {
            userId: { in: employeeIds },
            startTime: { gte: monday, lte: sunday },
          },
          select: {
            id: true,
            userId: true,
            startTime: true,
            endTime: true,
            duration: true,
            user: { select: { name: true, email: true } },
            project: { select: { name: true } },
          },
          orderBy: { startTime: 'asc' },
          take: 2000,
        })
      : [];

  const entriesByUser = new Map<string, typeof timeEntries>();
  for (const entry of timeEntries) {
    const list = entriesByUser.get(entry.userId) || [];
    list.push(entry);
    entriesByUser.set(entry.userId, list);
  }

  const rows: TimesheetRowItem[] = employees.map((emp) => {
    const userEntries = entriesByUser.get(emp.id) || [];
    const daySeconds: number[] = [0, 0, 0, 0, 0, 0, 0];

    for (const entry of userEntries) {
      const entryDateStr = getLocalDateStr(new Date(entry.startTime));
      const dayIndex = weekDays.findIndex((wd) => wd.dateStr === entryDateStr);
      if (dayIndex >= 0) {
        if (entry.duration !== null) {
          daySeconds[dayIndex] += entry.duration;
        } else {
          let ongoing = Math.floor((Date.now() - new Date(entry.startTime).getTime()) / 1000);
          if (ongoing > 24 * 3600) ongoing = 0;
          daySeconds[dayIndex] += ongoing;
        }
      }
    }

    const totalSeconds = daySeconds.reduce((a, b) => a + b, 0);
    return {
      userId: emp.id,
      name: emp.name,
      email: emp.email,
      daySeconds,
      totalSeconds,
      entriesCount: userEntries.length,
      isLiveNow: userEntries.some((e) => e.endTime === null),
    };
  });

  const exportData: TimesheetExportItem[] = timeEntries.map((e) => ({
    userId: e.userId,
    employeeName: e.user.name || 'Unnamed',
    employeeEmail: e.user.email,
    date: getLocalDateStr(new Date(e.startTime)),
    startTime: new Date(e.startTime).toLocaleTimeString(),
    endTime: e.endTime ? new Date(e.endTime).toLocaleTimeString() : 'In Progress',
    durationSeconds: e.duration || 0,
    durationFormatted: formatDuration(e.duration || 0),
    projectName: e.project?.name || 'General',
  }));

  const weekRangeLabel = `${monday.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })} – ${sunday.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;

  return (
    <TimesheetsClient
      companyName={company.companyName}
      weekOffset={weekOffset}
      weekRangeLabel={weekRangeLabel}
      mondayStr={getLocalDateStr(monday)}
      sundayStr={getLocalDateStr(sunday)}
      weekDays={weekDays}
      rows={rows}
      exportData={exportData}
    />
  );
}
