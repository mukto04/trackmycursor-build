import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getScreenshotResponse } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/live-view');
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || '';
    if (!userId) {
      return new NextResponse('Missing userId', { status: 400 });
    }

    const employee = await prisma.user.findFirst({
      where: { id: userId, companyId: company.companyId },
      select: { id: true },
    });
    if (!employee) {
      return new NextResponse('Forbidden', { status: 403 });
    }

    return getScreenshotResponse(`screenshots/live-${userId}.jpg`, company.companyId);
  } catch {
    return new NextResponse('Unauthorized', { status: 401 });
  }
}
