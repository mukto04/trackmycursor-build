import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { getCompanyAppCategories, setCompanyAppCategory, type AppCategoryValue } from '@/lib/company-app-categories';
import { prisma } from '@/lib/prisma';
import { recordCompanyAuditLog } from '@/lib/audit-log';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await requireAdminCompany('/company-admin/apps');
    const categories = await getCompanyAppCategories(admin.companyId);
    return NextResponse.json({ ok: true, categories });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/apps');
    const body = (await req.json().catch(() => ({}))) as { appName?: string; category?: string };
    const appName = String(body.appName || '').trim();
    const category: AppCategoryValue = body.category === 'unproductive' ? 'unproductive' : 'productive';

    if (!appName) {
      return NextResponse.json({ error: 'appName is required' }, { status: 400 });
    }

    const categories = await setCompanyAppCategory(admin.companyId, appName, category);
    const actor = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { name: true, email: true },
    });

    await recordCompanyAuditLog(admin.companyId, {
      actorEmail: actor?.email || 'admin',
      actorName: actor?.name || actor?.email || 'Admin',
      action: 'Updated App Category',
      category: 'app_category',
      target: appName,
      details: `Marked "${appName}" as ${category === 'unproductive' ? 'Unproductive' : 'Productive'}`,
    });

    return NextResponse.json({ ok: true, categories });
  } catch (err) {
    console.error('[AppCategories] POST error:', err);
    return NextResponse.json({ error: 'Failed to update app category' }, { status: 500 });
  }
}
