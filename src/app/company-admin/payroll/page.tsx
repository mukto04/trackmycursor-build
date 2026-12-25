import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany, getAdminShellData } from '@/lib/company-admin';
import { getCompanyWorkforce } from '@/lib/workforce';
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

  const [employees, timeEntries, totalActGroups, workforce] = await Promise.all([
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true, avatarUrl: true },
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
      take: 10000,
    }),
    prisma.activityLog.groupBy({
      by: ['userId'],
      where: {
        user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        createdAt: { gte: monthStart, lte: monthEnd },
      },
      _count: { _all: true },
    }),
    getCompanyWorkforce(company.companyId),
  ]);

  const minActivityPct = workforce.payroll.deductionPolicy?.minActivityPercent ?? 50;
  const belowActGroups = await prisma.activityLog.groupBy({
    by: ['userId'],
    where: {
      user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      createdAt: { gte: monthStart, lte: monthEnd },
      productivityScore: { lt: minActivityPct },
    },
    _count: { _all: true },
  });
  const totalCountByUser = new Map(totalActGroups.map((g) => [g.userId, g._count._all]));
  const belowCountByUser = new Map(belowActGroups.map((g) => [g.userId, g._count._all]));

  const userSeconds: Record<string, number> = {};
  const userUnproductiveSeconds: Record<string, number> = {};
  for (const emp of employees) {
    const entries = timeEntries.filter((t) => t.userId === emp.id);
    const worked = totalTrackedSeconds(entries, monthStart, monthEnd);
    userSeconds[emp.id] = worked;
    const totalCnt = totalCountByUser.get(emp.id) || 0;
    const belowCnt = belowCountByUser.get(emp.id) || 0;
    if (worked > 0 && totalCnt > 0) {
      const sampledSec = Math.min(worked, totalCnt * 30);
      const unloggedGapSec = Math.max(0, worked - sampledSec);
      const belowSampledSec = sampledSec * (belowCnt / totalCnt);
      userUnproductiveSeconds[emp.id] = Math.round(Math.min(worked, unloggedGapSec + belowSampledSec));
    } else {
      userUnproductiveSeconds[emp.id] = 0;
    }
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
