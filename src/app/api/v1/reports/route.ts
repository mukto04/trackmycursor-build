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

  const [employees, entries, actGroups] = await Promise.all([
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
      take: 10000,
    }),
    prisma.activityLog.groupBy({
      by: ['userId'],
      where: {
        user: { companyId: auth.companyId },
        createdAt: { gte: fromDate, lte: toDate },
      },
      _avg: { productivityScore: true },
      _count: { _all: true },
    }),
  ]);

  const actMap = new Map<string, { avg: number; count: number }>();
  for (const g of actGroups) {
    if (typeof g._avg.productivityScore === 'number' && g._count._all > 0) {
      actMap.set(g.userId, {
        avg: Math.max(0, Math.min(100, g._avg.productivityScore)),
        count: g._count._all,
      });
    }
  }

  const rows = employees.map((emp) => {
    const empEntries = entries.filter((e) => e.userId === emp.id);
    const totalSec = totalTrackedSeconds(empEntries, fromDate, toDate);
    const st = actMap.get(emp.id);
    const sampledSec = st ? Math.min(totalSec, st.count * 30) : 0;
    const activeSeconds = st ? Math.round(Math.min(totalSec, sampledSec * (st.avg / 100))) : 0;
    const idleSeconds = Math.max(0, totalSec - activeSeconds);
    const avgActivityPercent = totalSec > 0 ? Math.min(100, Math.max(0, Math.round((activeSeconds / totalSec) * 100))) : 0;
    return {
      employeeId: emp.id,
      name: emp.name,
      email: emp.email,
      totalSeconds: totalSec,
      activeSeconds,
      idleSeconds,
      avgActivityPercent,
    };
  });

  return NextResponse.json({
    ok: true,
    company: auth.companyName,
    range: { from: fromDate.toISOString(), to: toDate.toISOString() },
    reports: rows,
  });
}
