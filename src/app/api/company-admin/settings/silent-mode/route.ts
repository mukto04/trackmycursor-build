import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const setting = await prisma.setting.findUnique({
      where: { key: `company_silent_mode_${admin.companyId}` },
    });
    return NextResponse.json({
      success: true,
      silentMode: setting?.value === 'true',
    });
  } catch (error) {
    console.error('Failed to load silent mode setting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const body = (await req.json()) as { silentMode?: boolean };
    const enabled = Boolean(body.silentMode);
    await prisma.setting.upsert({
      where: { key: `company_silent_mode_${admin.companyId}` },
      create: { key: `company_silent_mode_${admin.companyId}`, value: enabled ? 'true' : 'false' },
      update: { value: enabled ? 'true' : 'false' },
    });
    revalidatePath('/company-admin/settings');
    return NextResponse.json({ success: true, silentMode: enabled });
  } catch (error) {
    console.error('Failed to save silent mode setting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
