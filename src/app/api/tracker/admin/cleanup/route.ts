import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';
import { deleteScreenshotFile } from '@/lib/storage';
import {
  getGlobalRetentionDays,
  getScreenshotKeyFromImageUrl,
  GLOBAL_RETENTION_SETTING_KEY,
} from '@/lib/tracker-api';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const superadmin = await getSuperadminUser();
    if (!superadmin) {
      return NextResponse.json({ error: 'Superadmin access required' }, { status: 403 });
    }

    let targetRetentionDays = await getGlobalRetentionDays();
    let saveOnly = false;

    try {
      const body = (await req.json()) as { retentionDays?: number; saveOnly?: boolean };
      if (body?.saveOnly === true) {
        saveOnly = true;
      }
      if (typeof body?.retentionDays === 'number' && body.retentionDays >= 7 && body.retentionDays <= 365) {
        targetRetentionDays = Math.round(body.retentionDays);
        await prisma.setting.upsert({
          where: { key: GLOBAL_RETENTION_SETTING_KEY },
          create: { key: GLOBAL_RETENTION_SETTING_KEY, value: String(targetRetentionDays) },
          update: { value: String(targetRetentionDays) },
        });
      }
    } catch {}

    const cutoff = new Date(Date.now() - targetRetentionDays * 24 * 60 * 60 * 1000);

    if (saveOnly) {
      const [totalScreenshots, eligibleForDeletion] = await Promise.all([
        prisma.screenshot.count(),
        prisma.screenshot.count({ where: { createdAt: { lt: cutoff } } }),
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

    // Platform-wide cleanup across all companies
    const oldScreenshots = await prisma.screenshot.findMany({
      where: { createdAt: { lt: cutoff } },
      select: { id: true, imageUrl: true },
      take: 3000,
    });

    await Promise.allSettled(
      oldScreenshots.map(async (s) => {
        const key = getScreenshotKeyFromImageUrl(s.imageUrl);
        if (key) await deleteScreenshotFile(key);
      })
    );

    const deleteScreenshotResult = await prisma.screenshot.deleteMany({
      where: { id: { in: oldScreenshots.map((s) => s.id) } },
    });

    const deleteLogsResult = await prisma.activityLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });

    const estimatedFreedMB = ((deleteScreenshotResult.count * 50) / 1024).toFixed(2);

    return NextResponse.json({
      success: true,
      deletedScreenshots: deleteScreenshotResult.count,
      deletedLogs: deleteLogsResult.count,
      freedMB: estimatedFreedMB,
      retentionDays: targetRetentionDays,
    });
  } catch (error) {
    console.error('Failed to run global screenshot cleanup:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const superadmin = await getSuperadminUser();
    if (!superadmin) {
      return NextResponse.json({ error: 'Superadmin access required' }, { status: 403 });
    }

    const retentionDays = await getGlobalRetentionDays();
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const [totalScreenshots, eligibleForDeletion] = await Promise.all([
      prisma.screenshot.count(),
      prisma.screenshot.count({ where: { createdAt: { lt: cutoff } } }),
    ]);

    return NextResponse.json({
      success: true,
      retentionDays,
      totalScreenshots,
      eligibleForDeletion,
      estimatedDiskUsageMB: ((totalScreenshots * 50) / 1024).toFixed(2),
    });
  } catch (error) {
    console.error('Failed to get global cleanup info:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
