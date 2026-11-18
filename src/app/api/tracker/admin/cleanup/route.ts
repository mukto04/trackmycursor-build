import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { deleteScreenshotFile } from '@/lib/storage';
import { getCompanyRetentionDays, getScreenshotKeyFromImageUrl } from '@/lib/tracker-api';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const companyId = admin.companyId;

    let targetRetentionDays = await getCompanyRetentionDays(companyId);
    let saveOnly = false;

    // Optional override from body
    try {
      const body = await req.json() as { retentionDays?: number; saveOnly?: boolean };
      if (body?.saveOnly === true) {
        saveOnly = true;
      }
      if (typeof body?.retentionDays === 'number' && body.retentionDays >= 7 && body.retentionDays <= 365) {
        targetRetentionDays = body.retentionDays;
        // Persist new setting for company
        await prisma.setting.upsert({
          where: { key: `company_retention_days_${companyId}` },
          create: { key: `company_retention_days_${companyId}`, value: String(body.retentionDays) },
          update: { value: String(body.retentionDays) },
        });
      }
    } catch {}

    const cutoff = new Date(Date.now() - targetRetentionDays * 24 * 60 * 60 * 1000);

    // Find all company employees
    const employees = await prisma.user.findMany({
      where: { companyId },
      select: { id: true },
    });
    const employeeIds = employees.map(e => e.id);

    // If only saving retention policy, do NOT delete any data — just return updated stats
    if (saveOnly) {
      const [totalScreenshots, eligibleForDeletion] =
        employeeIds.length === 0
          ? [0, 0]
          : await Promise.all([
              prisma.screenshot.count({ where: { userId: { in: employeeIds } } }),
              prisma.screenshot.count({ where: { userId: { in: employeeIds }, createdAt: { lt: cutoff } } }),
            ]);
      return NextResponse.json({
        success: true,
        savedOnly: true,
        retentionDays: targetRetentionDays,
        totalScreenshots,
        eligibleForDeletion,
        estimatedDiskUsageMB: ((totalScreenshots * 50) / 1024).toFixed(2),
      });
    }

    if (employeeIds.length === 0) {
      return NextResponse.json({
        success: true,
        deletedScreenshots: 0,
        deletedLogs: 0,
        freedMB: '0.00',
        retentionDays: targetRetentionDays,
      });
    }

    // Find old screenshots to clean up
    const oldScreenshots = await prisma.screenshot.findMany({
      where: {
        userId: { in: employeeIds },
        createdAt: { lt: cutoff },
      },
      select: { id: true, imageUrl: true },
      take: 2000,
    });

    // Delete disk files
    await Promise.allSettled(
      oldScreenshots.map(async (s) => {
        const key = getScreenshotKeyFromImageUrl(s.imageUrl);
        if (key) await deleteScreenshotFile(key);
      })
    );

    // Delete screenshot DB records
    const deleteScreenshotResult = await prisma.screenshot.deleteMany({
      where: {
        id: { in: oldScreenshots.map(s => s.id) },
      },
    });

    // Also delete old activity logs beyond the retention period
    const deleteLogsResult = await prisma.activityLog.deleteMany({
      where: {
        userId: { in: employeeIds },
        createdAt: { lt: cutoff },
      },
    });

    // Estimate freed storage (average ~50KB per WebP screenshot)
    const estimatedFreedMB = ((deleteScreenshotResult.count * 50) / 1024).toFixed(2);

    return NextResponse.json({
      success: true,
      deletedScreenshots: deleteScreenshotResult.count,
      deletedLogs: deleteLogsResult.count,
      freedMB: estimatedFreedMB,
      retentionDays: targetRetentionDays,
    });
  } catch (error) {
    console.error('Failed to run screenshot cleanup:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const companyId = admin.companyId;
    const retentionDays = await getCompanyRetentionDays(companyId);
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const employees = await prisma.user.findMany({
      where: { companyId },
      select: { id: true },
    });
    const employeeIds = employees.map(e => e.id);

    const [totalScreenshots, eligibleForDeletion] = await Promise.all([
      prisma.screenshot.count({
        where: { userId: { in: employeeIds } },
      }),
      prisma.screenshot.count({
        where: { userId: { in: employeeIds }, createdAt: { lt: cutoff } },
      }),
    ]);

    return NextResponse.json({
      success: true,
      retentionDays,
      totalScreenshots,
      eligibleForDeletion,
      estimatedDiskUsageMB: ((totalScreenshots * 50) / 1024).toFixed(2),
    });
  } catch (error) {
    console.error('Failed to get cleanup info:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
