import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/employees');
    const body = (await req.json()) as {
      userId?: string;
      screenshotsEnabled?: boolean;
      captureIntervalMinutes?: number | null;
      idleTimeoutMinutes?: number | null;
    };

    const userId = String(body?.userId || '').trim();
    if (!userId) {
      return NextResponse.json({ error: 'Employee ID is required.' }, { status: 400 });
    }

    const employee = await prisma.user.findFirst({
      where: { id: userId, companyId: admin.companyId, role: 'EMPLOYEE' },
      select: { id: true },
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found in this company.' }, { status: 404 });
    }

    const screenshotsEnabled = body.screenshotsEnabled !== false;

    const captureIntervalMinutes =
      body.captureIntervalMinutes === null || body.captureIntervalMinutes === undefined
        ? null
        : Math.max(1, Math.min(60, Math.round(Number(body.captureIntervalMinutes))));

    const idleTimeoutMinutes =
      body.idleTimeoutMinutes === null || body.idleTimeoutMinutes === undefined
        ? null
        : Math.max(0, Math.min(60, Math.round(Number(body.idleTimeoutMinutes))));

    const prefKey = `user_tracker_prefs_${employee.id}`;

    await prisma.user.update({
      where: { id: employee.id },
      data: { screenshotsEnabled },
    });

    if (captureIntervalMinutes === null && idleTimeoutMinutes === null) {
      await prisma.setting.deleteMany({ where: { key: prefKey } });
    } else {
      await prisma.setting.upsert({
        where: { key: prefKey },
        create: {
          key: prefKey,
          value: JSON.stringify({ captureIntervalMinutes, idleTimeoutMinutes }),
        },
        update: {
          value: JSON.stringify({ captureIntervalMinutes, idleTimeoutMinutes }),
        },
      });
    }

    revalidatePath('/company-admin/employees');
    return NextResponse.json({
      success: true,
      screenshotsEnabled,
      captureIntervalMinutes,
      idleTimeoutMinutes,
    });
  } catch (error) {
    console.error('Failed to update employee tracker settings:', error);
    return NextResponse.json({ error: 'Failed to save employee tracker settings.' }, { status: 500 });
  }
}
