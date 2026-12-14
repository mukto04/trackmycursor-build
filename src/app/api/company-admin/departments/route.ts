import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import {
  assignEmployeeDepartment,
  createCompanyDepartment,
  deleteCompanyDepartment,
  getCompanyDepartments,
  renameCompanyDepartment,
} from '@/lib/company-departments';

export const dynamic = 'force-dynamic';

function revalidateAllAdminViews() {
  revalidatePath('/company-admin');
  revalidatePath('/company-admin/employees');
  revalidatePath('/company-admin/reports');
  revalidatePath('/company-admin/timesheets');
  revalidatePath('/company-admin/screenshots');
  revalidatePath('/company-admin/apps');
  revalidatePath('/company-admin/timeline');
  revalidatePath('/company-admin/live-view');
}

export async function GET() {
  try {
    const company = await requireAdminCompany('/company-admin/employees');
    const state = await getCompanyDepartments(company.companyId);
    return NextResponse.json({ ok: true, ...state });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/employees');
    const body = (await req.json()) as {
      action?: 'create' | 'rename' | 'assign';
      name?: string;
      id?: string;
      userId?: string;
      departmentId?: string | null;
    };

    if (body.action === 'create') {
      const res = await createCompanyDepartment(company.companyId, body.name || '');
      if (!res.ok) {
        return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
      }
      revalidateAllAdminViews();
      return NextResponse.json({ ok: true, department: res.department, ...res.state });
    }

    if (body.action === 'rename') {
      const res = await renameCompanyDepartment(company.companyId, body.id || '', body.name || '');
      if (!res.ok) {
        return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
      }
      revalidateAllAdminViews();
      return NextResponse.json({ ok: true, ...res.state });
    }

    if (body.action === 'assign') {
      const uid = String(body.userId || '').trim();
      if (!uid) {
        return NextResponse.json({ ok: false, error: 'Missing userId' }, { status: 400 });
      }
      const emp = await prisma.user.findFirst({
        where: { id: uid, companyId: company.companyId },
        select: { id: true },
      });
      if (!emp) {
        return NextResponse.json({ ok: false, error: 'Employee not found' }, { status: 404 });
      }
      const res = await assignEmployeeDepartment(company.companyId, uid, body.departmentId);
      revalidateAllAdminViews();
      return NextResponse.json({ ok: true, ...res.state });
    }

    return NextResponse.json({ ok: false, error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[Departments] POST error:', err);
    return NextResponse.json({ ok: false, error: 'Server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/employees');
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ ok: false, error: 'Missing department id' }, { status: 400 });
    }
    const res = await deleteCompanyDepartment(company.companyId, id);
    revalidateAllAdminViews();
    return NextResponse.json({ ok: true, ...res.state });
  } catch {
    return NextResponse.json({ ok: false, error: 'Server error' }, { status: 500 });
  }
}
