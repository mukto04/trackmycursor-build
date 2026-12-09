import { NextResponse } from 'next/server';
import { getCompanyAdminSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { deleteScreenshotRecords } from '@/lib/tracker-api';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { screenshotId?: string; screenshotIds?: string[] };
    const ids = Array.from(
      new Set(
        [
          ...(body.screenshotId ? [body.screenshotId] : []),
          ...(Array.isArray(body.screenshotIds) ? body.screenshotIds : []),
        ].filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      )
    ).slice(0, 200);

    if (ids.length === 0) {
      return NextResponse.json({ error: 'Missing screenshotId or screenshotIds' }, { status: 400 });
    }

    const session = await getCompanyAdminSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, companyId: true },
    });
    if (!user || !['ADMIN', 'COMPANY_ADMIN', 'SUPERADMIN'].includes(user.role)) {
      return NextResponse.json({ error: 'Company administrator access required' }, { status: 403 });
    }

    const screenshots = await prisma.screenshot.findMany({
      where: { id: { in: ids }, user: { companyId: user.companyId } },
      select: { id: true, imageUrl: true, userId: true },
    });
    if (screenshots.length === 0) {
      return NextResponse.json({ error: 'Screenshot not found' }, { status: 404 });
    }

    await deleteScreenshotRecords(screenshots);

    return NextResponse.json({
      success: true,
      deletedCount: screenshots.length,
      deletedIds: screenshots.map((s) => s.id),
      deletedId: screenshots[0]?.id,
    });
  } catch (error) {
    console.error('Failed to delete screenshot:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
