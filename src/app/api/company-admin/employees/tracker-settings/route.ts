import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { getUserTrackerOverride } from '@/lib/tracker-api';

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/employees');
    const body = (await req.json()) as {
      userId?: string;
      disabled?: boolean;
      screenshotsEnabled?: boolean;
      captureIntervalMinutes?: number | null;
      idleTimeoutMinutes?: number | null;
    };

    const userId = String(body?.userId || '').trim();
    if (!userId) {
      return NextResponse.json({ error: 'Employee ID is required.' }, { status: 400 });
    }

    const employee = await prisma.user.findFirst({
      where: { id: userId, companyId: admin.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, screenshotsEnabled: true },
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found in this company.' }, { status: 404 });
    }

    const existingPref = await getUserTrackerOverride(employee.id);

    const nextDisabled =
      typeof body.disabled === 'boolean' ? body.disabled : Boolean(existingPref.disabled);

    const nextScreenshotsEnabled =
      typeof body.screenshotsEnabled === 'boolean'
        ? body.screenshotsEnabled
        : employee.screenshotsEnabled !== false;

    const nextCaptureInterval =
      body.captureIntervalMinutes === undefined
        ? existingPref.captureIntervalMinutes ?? null
        : body.captureIntervalMinutes === null
        ? null
        : Math.max(1, Math.min(60, Math.round(Number(body.captureIntervalMinutes))));

    const nextIdleTimeout =
      body.idleTimeoutMinutes === undefined
        ? existingPref.idleTimeoutMinutes ?? null
        : body.idleTimeoutMinutes === null
        ? null
        : Math.max(0, Math.min(60, Math.round(Number(body.idleTimeoutMinutes))));

    const prefKey = `user_tracker_prefs_${employee.id}`;

    if (typeof body.screenshotsEnabled === 'boolean') {
      await prisma.user.update({
        where: { id: employee.id },
        data: { screenshotsEnabled: nextScreenshotsEnabled },
      });
    }

    if (!nextDisabled && nextCaptureInterval === null && nextIdleTimeout === null) {
      await prisma.setting.deleteMany({ where: { key: prefKey } });
    } else {
      await prisma.setting.upsert({
        where: { key: prefKey },
        create: {
          key: prefKey,
          value: JSON.stringify({
            disabled: nextDisabled,
            captureIntervalMinutes: nextCaptureInterval,
            idleTimeoutMinutes: nextIdleTimeout,
          }),
        },
        update: {
          value: JSON.stringify({
            disabled: nextDisabled,
            captureIntervalMinutes: nextCaptureInterval,
            idleTimeoutMinutes: nextIdleTimeout,
          }),
        },
      });
    }

    // If employee was just disabled, immediately close any open running time sessions
    if (nextDisabled) {
      const openEntries = await prisma.timeEntry.findMany({
        where: { userId: employee.id, endTime: null },
        select: { id: true, startTime: true },
      });
      if (openEntries.length > 0) {
        const now = new Date();
        await prisma.$transaction(
          openEntries.map((entry) => {
            const duration = Math.max(
              0,
              Math.floor((now.getTime() - new Date(entry.startTime).getTime()) / 1000)
            );
            return prisma.timeEntry.update({
              where: { id: entry.id },
              data: { endTime: now, duration },
            });
          })
        );
      }
    }

    revalidatePath('/company-admin/employees');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    return NextResponse.json({
      success: true,
      disabled: nextDisabled,
      screenshotsEnabled: nextScreenshotsEnabled,
      captureIntervalMinutes: nextCaptureInterval,
      idleTimeoutMinutes: nextIdleTimeout,
    });
  } catch (error) {
    console.error('Failed to update employee tracker settings:', error);
    return NextResponse.json({ error: 'Failed to save employee tracker settings.' }, { status: 500 });
  }
}
