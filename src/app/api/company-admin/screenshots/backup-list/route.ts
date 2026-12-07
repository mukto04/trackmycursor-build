import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/screenshots');
    const { searchParams } = new URL(req.url);
    const sinceParam = searchParams.get('since');

    const now = new Date();
    const defaultFrom = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);
    let sinceDate = defaultFrom;
    if (sinceParam) {
      const parsed = new Date(sinceParam);
      if (!Number.isNaN(parsed.getTime())) {
        sinceDate = parsed;
      }
    }

    const rows = await prisma.screenshot.findMany({
      where: {
        user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        createdAt: { gt: sinceDate },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: 300,
    });

    const screenshots = rows.map((s) => {
      let imageUrl = s.imageUrl;
      if (imageUrl && imageUrl.includes('pub-your-r2-dev-url.r2.dev')) {
        const parts = imageUrl.split('/');
        const filename = parts.slice(parts.length - 3).join('/');
        imageUrl = `/api/tracker/screenshots/image?file=${filename}`;
      }
      return {
        id: s.id,
        imageUrl,
        createdAt: s.createdAt.toISOString(),
        userName: s.user?.name || s.user?.email?.split('@')[0] || 'Employee',
        userEmail: s.user?.email || '',
      };
    });

    return NextResponse.json(
      { screenshots },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Failed to list screenshots for backup:', error);
    return NextResponse.json({ error: 'Failed to load screenshots for backup.' }, { status: 500 });
  }
}
