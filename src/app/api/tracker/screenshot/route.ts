import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { decodeDataImage, MAX_SCREENSHOT_REQUEST_BYTES, parseOfflineDate, pruneOldScreenshots, requireTrackerUser } from '@/lib/tracker-api';
import { deleteScreenshotFiles, saveScreenshotFile } from '@/lib/storage';
import { getCompanyByosConfig } from '@/lib/byos-storage';

export async function POST(req: Request) {
  try {
    const contentLength = Number(req.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_SCREENSHOT_REQUEST_BYTES) {
      return NextResponse.json({ error: 'Screenshot payload is too large' }, { status: 413 });
    }

    const body = await req.json() as {
      userId?: string;
      imageUrl?: string;
      activityScore?: number;
      offlineCreatedAt?: string;
    };
    const { userId, imageUrl } = body;

    if (!userId || !imageUrl) {
      return NextResponse.json({ error: 'Missing userId or imageUrl' }, { status: 400 });
    }

    const auth = await requireTrackerUser(userId, req);
    if ('error' in auth) return auth.error;

    // Check if company disabled screen captures for this employee
    if (auth.user.screenshotsEnabled === false) {
      return NextResponse.json({
        success: true,
        disabled: true,
        message: 'Screenshots are disabled for this account by company admin.',
      });
    }

    // Determine activity score at the moment of this capture
    let activityScore: number | null =
      typeof body.activityScore === 'number' && body.activityScore > 0
        ? Math.max(0, Math.min(100, Math.round(body.activityScore)))
        : null;

    if (activityScore === null) {
      // 1. Check recent activity log with positive score within 5 minutes
      const positiveRecentLog = await prisma.activityLog.findFirst({
        where: {
          userId: auth.user.id,
          createdAt: { gte: new Date(Date.now() - 300000) },
          productivityScore: { gt: 0 },
        },
        orderBy: { createdAt: 'desc' },
        select: { productivityScore: true },
      });

      if (positiveRecentLog && typeof positiveRecentLog.productivityScore === 'number') {
        activityScore = positiveRecentLog.productivityScore;
      } else {
        // 2. Check any recent log within 5 minutes
        const anyRecentLog = await prisma.activityLog.findFirst({
          where: {
            userId: auth.user.id,
            createdAt: { gte: new Date(Date.now() - 300000) },
          },
          orderBy: { createdAt: 'desc' },
          select: { productivityScore: true },
        });

        if (anyRecentLog && typeof anyRecentLog.productivityScore === 'number') {
          activityScore = anyRecentLog.productivityScore;
        } else {
          // 3. Fallback to today's cumulative average productivity score
          const startOfToday = new Date();
          startOfToday.setHours(0, 0, 0, 0);
          const todayLogs = await prisma.activityLog.findMany({
            where: {
              userId: auth.user.id,
              createdAt: { gte: startOfToday },
            },
            select: { productivityScore: true },
            take: 500,
          });

          if (todayLogs.length > 0) {
            const sum = todayLogs.reduce((acc, l) => acc + (l.productivityScore || 0), 0);
            activityScore = Math.round(sum / todayLogs.length);
          } else {
            activityScore = typeof body.activityScore === 'number' ? body.activityScore : 0;
          }
        }
      }
    }

    // Server-side lock: reject if user has no currently RUNNING (open) time entry
    const activeEntry = await prisma.timeEntry.findFirst({
      where: { userId: auth.user.id, endTime: null },
      select: { id: true },
    });
    if (!activeEntry) {
      return NextResponse.json(
        { success: false, rejected: true, message: 'No active tracking session. Screenshot rejected.' },
        { status: 400 }
      );
    }

    const createdAt = parseOfflineDate(body.offlineCreatedAt);
    let finalImageUrl = imageUrl;
    let uploadedKey: string | undefined;

    if (imageUrl.startsWith('data:image')) {
      const { bytes, extension, contentType } = decodeDataImage(imageUrl);
      const filename = `screenshots/${auth.user.id}/${createdAt.getTime()}-${crypto.randomUUID()}.${extension}`;

      await saveScreenshotFile(filename, bytes, contentType, auth.user.companyId);
      uploadedKey = filename;

      // Use our internal proxy endpoint so we don't need the user to setup a Public R2 Bucket domain
      finalImageUrl = `/api/tracker/screenshots/image?file=${filename}`;
    }

    const screenshot = await prisma.screenshot.create({
      data: { userId: auth.user.id, imageUrl: finalImageUrl, activityScore: activityScore ?? 0, createdAt },
    }).catch(async (error: unknown) => {
      if (uploadedKey) {
        await deleteScreenshotFiles([uploadedKey], auth.user.companyId).catch((cleanupError: unknown) => {
          console.error('Failed to clean up screenshot upload:', cleanupError);
        });
      }
      throw error;
    });

    const byosConfig = await getCompanyByosConfig(auth.user.companyId);
    if (!byosConfig?.enabled) {
      await pruneOldScreenshots(auth.user.id).catch((error: unknown) => {
        console.error('Failed to prune screenshots:', error);
      });
    }

    return NextResponse.json({ success: true, screenshot });
  } catch (error) {
    console.error('Failed to save screenshot:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
