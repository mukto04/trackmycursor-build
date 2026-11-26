import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rawLimit = searchParams.get('limit') ? parseInt(searchParams.get('limit') as string) : 100;
    const limit = Math.min(100, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 100));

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

    let screenshots = await prisma.screenshot.findMany({
      where: {
        userId: session.user.id,
        createdAt: { gte: targetDate, lte: targetDateEnd }
      },
      orderBy: { createdAt: 'desc' },
      take: limit
    });

    // Fix legacy dummy R2 URLs to use the proxy endpoint dynamically
    screenshots = screenshots.map(s => {
      if (s.imageUrl && s.imageUrl.includes('pub-your-r2-dev-url.r2.dev')) {
        const parts = s.imageUrl.split('/');
        const filename = parts.slice(parts.length - 3).join('/'); // screenshots/USERID/timestamp.jpg
        return { ...s, imageUrl: `/api/tracker/screenshots/image?file=${filename}` };
      }
      return s;
    });

    return NextResponse.json(
      { screenshots },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Failed to fetch screenshots:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
