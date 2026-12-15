import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateCompanyApiKey } from '@/lib/company-api';
import { activityMetrics, totalTrackedSeconds } from '@/lib/tracker-metrics';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await authenticateCompanyApiKey(req);
  if (!auth) {
    return NextResponse.json(
      { error: 'Unauthorized. Pass Authorization: Bearer <tmc_live_key> or x-api-key header.' },
      { status: 401 }
    );
  }

  const url = new URL(req.url);
  const fromParam = url.searchParams.get('from');
  const toParam = url.searchParams.get('to');
  const now = new Date();
  const fromDate = fromParam ? new Date(`${fromParam}T00:00:00.000Z`) : new Date(now.getTime() - 7 * 86_400_000);
  const toDate = toParam ? new Date(`${toParam}T23:59:59.999Z`) : now;

  const [employees, entries, activities] = await Promise.all([
    prisma.user.findMany({
      where: { companyId: auth.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true },
      take: 200,
    }),
    prisma.timeEntry.findMany({
      where: {
        user: { companyId: auth.companyId },
        startTime: { lte: toDate },
        OR: [{ endTime: null }, { endTime: { gte: fromDate } }],
      },
      select: { userId: true, startTime: true, endTime: true, duration: true },
      take: 5000,
    }),
    prisma.activityLog.findMany({
      where: {
        user: { companyId: auth.companyId },
        createdAt: { gte: fromDate, lte: toDate },
      },
      select: { userId: true, productivityScore: true, createdAt: true, activeApps: true },
      take: 10000,
    }),
  ]);

  const rows = employees.map((emp) => {
    const empEntries = entries.filter((e) => e.userId === emp.id);
    const empActs = activities.filter((a) => a.userId === emp.id);
    const totalSec = totalTrackedSeconds(empEntries, fromDate, toDate);
    const metrics = activityMetrics(empActs, totalSec);
    return {
      employeeId: emp.id,
      name: emp.name,
      email: emp.email,
      totalSeconds: totalSec,
      activeSeconds: metrics.activeSeconds,
      idleSeconds: metrics.idleSeconds,
      avgActivityPercent: metrics.averageScore,
    };
  });

  return NextResponse.json({
    ok: true,
    company: auth.companyName,
    range: { from: fromDate.toISOString(), to: toDate.toISOString() },
    reports: rows,
  });
}
