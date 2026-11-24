import { NextResponse } from 'next/server';
import { getCompanyAdminSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { deleteScreenshotRecords } from '@/lib/tracker-api';

export async function POST(req: Request) {
  try {
    const body = await req.json() as { screenshotId?: string };
    const { screenshotId } = body;

    if (!screenshotId) {
      return NextResponse.json({ error: 'Missing screenshotId' }, { status: 400 });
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

    const screenshot = await prisma.screenshot.findFirst({
      where: { id: screenshotId, user: { companyId: user.companyId } },
      select: { id: true, imageUrl: true, userId: true },
    });
    if (!screenshot) {
      return NextResponse.json({ error: 'Screenshot not found' }, { status: 404 });
    }

    await deleteScreenshotRecords([screenshot]);

    return NextResponse.json({ success: true, deletedId: screenshotId });
  } catch (error) {
    console.error('Failed to delete screenshot:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
