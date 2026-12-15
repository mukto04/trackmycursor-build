import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import {
  getCompanyAppCategoryRules,
  setCompanyAppCategoryRule,
  type AppCategoryValue,
} from '@/lib/company-app-categories';
import { prisma } from '@/lib/prisma';
import { recordCompanyAuditLog } from '@/lib/audit-log';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await requireAdminCompany('/company-admin/apps');
    const rules = await getCompanyAppCategoryRules(admin.companyId);
    return NextResponse.json({ ok: true, rules });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/apps');
    const body = (await req.json().catch(() => ({}))) as {
      appName?: string;
      category?: string;
      departmentId?: string | null;
      departmentName?: string | null;
    };
    const appName = String(body.appName || '').trim();
    const category: AppCategoryValue = body.category === 'unproductive' ? 'unproductive' : 'productive';
    const departmentId =
      body.departmentId && body.departmentId !== 'all' && body.departmentId !== 'unassigned'
        ? String(body.departmentId)
        : null;

    if (!appName) {
      return NextResponse.json({ error: 'appName is required' }, { status: 400 });
    }

    const rules = await setCompanyAppCategoryRule(admin.companyId, appName, category, departmentId);
    const actor = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { name: true, email: true },
    });

    const scopeLabel = departmentId
      ? `for ${body.departmentName || 'selected'} department`
      : '(company-wide)';

    await recordCompanyAuditLog(admin.companyId, {
      actorEmail: actor?.email || 'admin',
      actorName: actor?.name || actor?.email || 'Admin',
      action: departmentId ? 'Updated Department App Rule' : 'Updated App Category',
      category: 'app_category',
      target: appName,
      details: `Marked "${appName}" as ${category === 'unproductive' ? 'Unproductive' : 'Productive'} ${scopeLabel}`,
    });

    return NextResponse.json({ ok: true, rules });
  } catch (err) {
    console.error('[AppCategories] POST error:', err);
    return NextResponse.json({ error: 'Failed to update app category' }, { status: 500 });
  }
}
