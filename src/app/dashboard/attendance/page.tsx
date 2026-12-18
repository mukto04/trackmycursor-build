import React from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getCompanyAlertSchedule } from '@/lib/target-alert-schedule';
import { getCompanyWorkforce } from '@/lib/workforce';
import EmployeeAttendanceClient from './EmployeeAttendanceClient';

export const dynamic = 'force-dynamic';

export default async function EmployeeAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect('/login');

  const query = await searchParams;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, companyId: true, company: { select: { name: true } } },
  });
  if (!user?.companyId) redirect('/dashboard');

  const now = new Date();
  const parsedYear = Number(query.year);
  const parsedMonth = Number(query.month);
  const year = Number.isFinite(parsedYear) && parsedYear >= 2020 && parsedYear <= 2035 ? parsedYear : now.getFullYear();
  const month = Number.isFinite(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12 ? parsedMonth : now.getMonth() + 1;

  const rangeStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0) - 24 * 3600 * 1000);
  const rangeEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999) + 24 * 3600 * 1000);

  const [timeEntries, alertSchedule, workforce] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { gte: rangeStart, lte: rangeEnd },
      },
      select: { startTime: true, endTime: true, duration: true },
      orderBy: { startTime: 'asc' },
      take: 1500,
    }),
    getCompanyAlertSchedule(user.companyId).catch(() => ({ workStartTime: '09:30' })),
    getCompanyWorkforce(user.companyId).catch(() => ({
      shifts: [],
      shiftAssignments: {} as Record<string, string>,
      leaves: [],
      weekendDays: [0, 6],
      publicHolidays: [],
    })),
  ]);

  const assignedShiftId = workforce.shiftAssignments?.[user.id];
  const shift = (workforce.shifts || []).find((s) => s.id === assignedShiftId);
  const [defH, defM] = String(alertSchedule.workStartTime || '09:30').split(':').map(Number);
  let cutoffMins = (Number.isFinite(defH) ? defH : 9) * 60 + (Number.isFinite(defM) ? defM : 30) + 15;
  let shiftLabel = `Office Default (${alertSchedule.workStartTime || '09:30'})`;

  if (shift && typeof shift.startTime === 'string') {
    const [h, m] = shift.startTime.split(':').map(Number);
    cutoffMins = (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0) + (shift.graceMinutes || 15);
    shiftLabel = `${shift.name} (${shift.startTime} – ${shift.endTime})`;
  }

  const approvedLeaves = (workforce.leaves || [])
    .filter((l) => l && l.userId === user.id && l.status === 'APPROVED')
    .map((l) => ({ startDate: l.startDate, endDate: l.endDate, leaveType: l.leaveType }));

  return (
    <EmployeeAttendanceClient
      employeeName={user.name || user.email}
      companyName={user.company?.name || 'Company'}
      year={year}
      month={month}
      shiftLabel={shiftLabel}
      cutoffMins={cutoffMins}
      weekendDays={Array.isArray(workforce.weekendDays) ? workforce.weekendDays : [0, 6]}
      publicHolidays={Array.isArray(workforce.publicHolidays) ? workforce.publicHolidays : []}
      approvedLeaves={approvedLeaves}
      entries={timeEntries.map((t) => ({
        startIso: t.startTime.toISOString(),
        endIso: t.endTime ? t.endTime.toISOString() : null,
        duration: t.duration ?? 0,
      }))}
    />
  );
}
