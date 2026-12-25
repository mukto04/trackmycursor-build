import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { getCompanyDepartments } from '@/lib/company-departments';
import { getCompanyAlertSchedule } from '@/lib/target-alert-schedule';
import { getCompanyWorkforce } from '@/lib/workforce';
import AttendanceClient from './AttendanceClient';

export const dynamic = 'force-dynamic';

export default async function CompanyAdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const query = await searchParams;
  const company = await requireAdminCompany('/company-admin/attendance');

  const now = new Date();
  const parsedYear = Number(query.year);
  const parsedMonth = Number(query.month); // 1..12
  const year = Number.isFinite(parsedYear) && parsedYear >= 2020 && parsedYear <= 2035 ? parsedYear : now.getFullYear();
  const month = Number.isFinite(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12 ? parsedMonth : now.getMonth() + 1;

  // Pad +/- 1 day in UTC so local-timezone shifts near midnight are always included
  const rangeStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0) - 24 * 3600 * 1000);
  const rangeEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999) + 24 * 3600 * 1000);

  const userScope = { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } };

  const [employees, timeEntries, deptState, alertSchedule, workforce] = await Promise.all([
    prisma.user.findMany({
      where: userScope,
      select: { id: true, name: true, email: true, avatarUrl: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    prisma.timeEntry.findMany({
      where: {
        user: userScope,
        startTime: { gte: rangeStart, lte: rangeEnd },
      },
      select: {
        userId: true,
        startTime: true,
        endTime: true,
        duration: true,
      },
      orderBy: { startTime: 'asc' },
      take: 5000,
    }),
    getCompanyDepartments(company.companyId),
    getCompanyAlertSchedule(company.companyId).catch(() => ({ workStartTime: '09:30' })),
    getCompanyWorkforce(company.companyId).catch(() => ({
      shifts: [],
      shiftAssignments: {} as Record<string, string>,
      leaves: [],
      weekendDays: [0, 6],
      publicHolidays: [],
    })),
  ]);

  const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));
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

  const enrichedEmployees = employees.map((e) => {
    const deptId = deptState.assignments[e.id] || null;
    return {
      id: e.id,
      name: e.name,
      email: e.email,
      avatarUrl: e.avatarUrl || null,
      departmentId: deptId,
      departmentName: deptId ? deptNameById.get(deptId) || null : null,
    };
  });

  const entries = timeEntries.map((t) => ({
    userId: t.userId,
    startIso: t.startTime.toISOString(),
    endIso: t.endTime ? t.endTime.toISOString() : null,
    duration: t.duration ?? 0,
  }));

  const approvedLeaves = (Array.isArray(workforce?.leaves) ? workforce.leaves : [])
    .filter((l) => l && l.status === 'APPROVED')
    .map((l) => ({
      userId: l.userId,
      startDate: l.startDate,
      endDate: l.endDate,
    }));

  return (
    <AttendanceClient
      companyName={company.companyName}
      year={year}
      month={month}
      departments={deptState.departments}
      employees={enrichedEmployees}
      entries={entries}
      approvedLeaves={approvedLeaves}
      defaultWorkStartTime={alertSchedule.workStartTime || '09:30'}
      userShiftCutoffs={userShiftCutoffs}
      weekendDays={Array.isArray(workforce?.weekendDays) ? workforce.weekendDays : [0, 6]}
      publicHolidays={Array.isArray(workforce?.publicHolidays) ? workforce.publicHolidays : []}
    />
  );
}
