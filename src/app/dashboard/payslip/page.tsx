import React from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getCompanyWorkforce } from '@/lib/workforce';
import { totalTrackedSeconds } from '@/lib/tracker-metrics';
import EmployeePayslipClient from './EmployeePayslipClient';

export const dynamic = 'force-dynamic';

export default async function EmployeePayslipPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect('/login');

  const query = await searchParams;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      companyId: true,
      company: { select: { name: true, dailyTargetHours: true } },
    },
  });
  if (!user?.companyId) redirect('/dashboard');

  const now = new Date();
  let year = now.getFullYear();
  let monthIdx = now.getMonth();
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

  const [timeEntries, totalActCount, workforce] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { lte: monthEnd },
        OR: [{ endTime: null }, { endTime: { gte: monthStart } }],
      },
      select: { startTime: true, endTime: true, duration: true },
      take: 5000,
    }),
    prisma.activityLog.count({
      where: {
        userId: user.id,
        createdAt: { gte: monthStart, lte: monthEnd },
      },
    }),
    getCompanyWorkforce(user.companyId),
  ]);

  const workedSeconds = totalTrackedSeconds(timeEntries, monthStart, monthEnd);
  const minActivityPct = workforce.payroll.deductionPolicy?.minActivityPercent ?? 50;
  let unproductiveSeconds = 0;
  if (workedSeconds > 0 && totalActCount > 0) {
    const belowCount = await prisma.activityLog.count({
      where: {
        userId: user.id,
        createdAt: { gte: monthStart, lte: monthEnd },
        productivityScore: { lt: minActivityPct },
      },
    });
    const sampledSec = Math.min(workedSeconds, totalActCount * 30);
    const unloggedGapSec = Math.max(0, workedSeconds - sampledSec);
    const belowSampledSec = sampledSec * (belowCount / totalActCount);
    unproductiveSeconds = Math.round(Math.min(workedSeconds, unloggedGapSec + belowSampledSec));
  }
  const productiveSeconds = Math.max(0, workedSeconds - unproductiveSeconds);

  return (
    <EmployeePayslipClient
      userId={user.id}
      employeeName={user.name || user.email}
      employeeEmail={user.email}
      companyName={user.company?.name || 'Company'}
      dailyTargetHours={user.company?.dailyTargetHours ?? 8.0}
      monthKey={monthKey}
      monthLabel={monthLabel}
      workedSeconds={workedSeconds}
      productiveSeconds={productiveSeconds}
      unproductiveSeconds={unproductiveSeconds}
      workforce={workforce}
    />
  );
}
