import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getWorkerRequest } from '@/lib/worker-request';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/recordings');
    const url = new URL(req.url);
    const key = url.searchParams.get('key') || '';

    if (!/^recordings\/[A-Za-z0-9_-]+\/\d+\.jpg$/.test(key)) {
      return new NextResponse('Invalid recording key', { status: 400 });
    }

    const ownerId = key.split('/')[1];
    const owner = await prisma.user.findFirst({
      where: { id: ownerId, companyId: company.companyId },
      select: { id: true },
    });
    if (!owner) {
      return new NextResponse('Forbidden', { status: 403 });
    }

    const bucket = getWorkerRequest()?.screenshots;
    if (!bucket) {
      return new NextResponse('Storage unavailable', { status: 503 });
    }

    const obj = await bucket.get(key);
    if (!obj) {
      return new NextResponse('Not found', { status: 404 });
    }

    const bytes = await obj.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch {
    return new NextResponse('Unauthorized', { status: 401 });
  }
}
