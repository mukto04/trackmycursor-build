import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { cleanupStaleUserSessions } from '@/lib/tracker-api';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await cleanupStaleUserSessions(session.user.id);

    const { searchParams } = new URL(req.url);
    const rawLimit = searchParams.get('limit') ? parseInt(searchParams.get('limit') as string) : 20;
    const limit = Math.min(100, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 20));

    const dateParam = searchParams.get('date');
    const rawOffset = Number(searchParams.get('tzOffset'));
    const tzOffset = Number.isFinite(rawOffset) && Math.abs(rawOffset) <= 14 * 60 ? rawOffset : 0;

    let targetDate = new Date();
    if (dateParam) {
      const parts = dateParam.split('-');
      if (parts.length === 3) {
        targetDate = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) + tzOffset * 60_000);
      } else {
        targetDate.setHours(0, 0, 0, 0);
      }
    } else {
      targetDate.setHours(0, 0, 0, 0);
    }
    const targetDateEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000 - 1);

    const timeEntries = await prisma.timeEntry.findMany({
      where: {
        userId: session.user.id,
        startTime: { gte: targetDate, lte: targetDateEnd }
      },
      include: {
        project: { select: { id: true, name: true } }
      },
      orderBy: { startTime: 'desc' },
      take: limit
    });

    return NextResponse.json({ timeEntries });
  } catch (error) {
    console.error('Failed to fetch timesheets:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
