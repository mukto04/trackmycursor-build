import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany, getAdminShellData } from '@/lib/company-admin';
import { getCompanyWorkforce } from '@/lib/workforce';
import { getCompanyDepartments } from '@/lib/company-departments';
import { getCompanyAppCategoryRules, computeEmployeeProductivitySplit } from '@/lib/company-app-categories';
import { totalTrackedSeconds } from '@/lib/tracker-metrics';
import PayrollClient from './PayrollClient';

export const dynamic = 'force-dynamic';

export default async function CompanyAdminPayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const query = await searchParams;
  const company = await requireAdminCompany('/company-admin/payroll');
  const shell = await getAdminShellData();
  const dailyTargetHours = shell?.user?.company?.dailyTargetHours ?? 8.0;

  const now = new Date();
  let year = now.getFullYear();
  let monthIdx = now.getMonth(); // 0-indexed

  if (query.month && /^\d{4}-\d{2}$/.test(query.month)) {
    const [y, m] = query.month.split('-').map(Number);
    if (y >= 2020 && y <= 2035 && m >= 1 && m <= 12) {
      year = y;
      monthIdx = m - 1;
    }
  }

  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const monthStart = new Date(year, monthIdx, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999);
  const monthLabel = monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const [employees, timeEntries, activities, workforce, deptState, appRules] = await Promise.all([
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    prisma.timeEntry.findMany({
      where: {
        user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        startTime: { lte: monthEnd },
        OR: [{ endTime: null }, { endTime: { gte: monthStart } }],
      },
      select: { userId: true, startTime: true, endTime: true, duration: true },
      take: 3000,
    }),
    prisma.activityLog.findMany({
      where: {
        user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        createdAt: { gte: monthStart, lte: monthEnd },
      },
      select: { userId: true, activeApps: true },
      take: 10000,
    }),
    getCompanyWorkforce(company.companyId),
    getCompanyDepartments(company.companyId),
    getCompanyAppCategoryRules(company.companyId),
  ]);

  const userSeconds: Record<string, number> = {};
  const userUnproductiveSeconds: Record<string, number> = {};
  for (const emp of employees) {
    const entries = timeEntries.filter((t) => t.userId === emp.id);
    const acts = activities.filter((a) => a.userId === emp.id);
    const worked = totalTrackedSeconds(entries, monthStart, monthEnd);
    const deptId = deptState.assignments[emp.id] || null;
    userSeconds[emp.id] = worked;
    userUnproductiveSeconds[emp.id] = computeEmployeeProductivitySplit(worked, acts, appRules, deptId).unproductiveSeconds;
  }

  return (
    <PayrollClient
      companyName={company.companyName}
      monthKey={monthKey}
      monthLabel={monthLabel}
      dailyTargetHours={dailyTargetHours}
      employees={employees}
      userSeconds={userSeconds}
      userUnproductiveSeconds={userUnproductiveSeconds}
      initialState={workforce}
    />
  );
}
