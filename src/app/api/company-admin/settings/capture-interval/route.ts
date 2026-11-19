import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const body = await req.json() as { captureIntervalMinutes?: number };
    const minutes = Math.max(3, Math.min(15, Math.round(Number(body.captureIntervalMinutes) || 5)));
    await prisma.setting.upsert({
      where: { key: `company_capture_interval_${admin.companyId}` },
      create: { key: `company_capture_interval_${admin.companyId}`, value: String(minutes) },
      update: { value: String(minutes) },
    });
    revalidatePath('/company-admin/settings');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    return NextResponse.json({ success: true, captureIntervalMinutes: minutes });
  } catch (error) {
    console.error('Failed to save capture interval:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const setting = await prisma.setting.findUnique({
      where: { key: `company_capture_interval_${admin.companyId}` },
    });
    const captureIntervalMinutes = setting?.value
      ? Math.max(3, Math.min(15, parseInt(setting.value, 10) || 5))
      : 5;
    return NextResponse.json({ success: true, captureIntervalMinutes });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
