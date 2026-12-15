import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateCompanyApiKey } from '@/lib/company-api';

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

  const entries = await prisma.timeEntry.findMany({
    where: {
      user: { companyId: auth.companyId },
      startTime: { gte: fromDate, lte: toDate },
    },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      duration: true,
      description: true,
      user: { select: { id: true, name: true, email: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { startTime: 'desc' },
    take: 1000,
  });

  return NextResponse.json({
    ok: true,
    company: auth.companyName,
    range: { from: fromDate.toISOString(), to: toDate.toISOString() },
    count: entries.length,
    entries: entries.map((e) => ({
      id: e.id,
      employeeId: e.user.id,
      employeeName: e.user.name,
      employeeEmail: e.user.email,
      project: e.project?.name || 'General',
      startTime: e.startTime.toISOString(),
      endTime: e.endTime ? e.endTime.toISOString() : null,
      durationSeconds: e.duration || 0,
      description: e.description || '',
    })),
  });
}
