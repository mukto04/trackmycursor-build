import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/employees');
    const body = await req.json() as { userId?: string; enabled?: boolean };
    const { userId, enabled } = body;

    if (!userId || typeof enabled !== 'boolean') {
      return NextResponse.json({ error: 'Missing userId or enabled status' }, { status: 400 });
    }

    // Verify employee belongs to this company
    const employee = await prisma.user.findFirst({
      where: { id: userId, companyId: admin.companyId },
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { screenshotsEnabled: enabled },
      select: { id: true, name: true, email: true, screenshotsEnabled: true },
    });

    return NextResponse.json({ success: true, employee: updated });
  } catch (error) {
    console.error('Failed to toggle screenshots for employee:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
