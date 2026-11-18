import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';
import { deleteScreenshotFile } from '@/lib/storage';

export async function POST(req: Request) {
  try {
    const body = await req.json() as {
      userId?: string;
      timeEntryId?: string;
      idleStartedAt?: string;
    };

    const auth = await requireTrackerUser(body.userId, req);
    if ('error' in auth) return auth.error;
    const { user } = auth;

    if (!body.idleStartedAt) {
      return NextResponse.json({ error: 'Missing idleStartedAt' }, { status: 400 });
    }

    const idleStart = new Date(body.idleStartedAt);
    if (isNaN(idleStart.getTime())) {
      return NextResponse.json({ error: 'Invalid idleStartedAt timestamp' }, { status: 400 });
    }

    // 1. Find and delete all screenshots captured during this idle period
    const idleScreenshots = await prisma.screenshot.findMany({
      where: {
        userId: user.id,
        createdAt: { gte: idleStart, lte: new Date() }
      }
    });

    for (const sc of idleScreenshots) {
      if (sc.imageUrl.includes('file=')) {
        const fileParam = sc.imageUrl.split('file=')[1];
        if (fileParam) {
          await deleteScreenshotFile(decodeURIComponent(fileParam));
        }
      }
    }

    if (idleScreenshots.length > 0) {
      await prisma.screenshot.deleteMany({
        where: {
          id: { in: idleScreenshots.map(s => s.id) }
        }
      });
    }

    // 2. Remove any zero-input activity logs recorded during the away time
    await prisma.activityLog.deleteMany({
      where: {
        userId: user.id,
        createdAt: { gte: idleStart, lte: new Date() }
      }
    });

    // 3. Roll back TimeEntry end time to the moment user went idle
    let rolledBackEntry = null;
    if (body.timeEntryId) {
      const entry = await prisma.timeEntry.findUnique({
        where: { id: body.timeEntryId }
      });

      if (entry && entry.userId === user.id) {
        const rawDuration = Math.floor((idleStart.getTime() - entry.startTime.getTime()) / 1000);
        const validDuration = Math.max(0, rawDuration);

        if (validDuration <= 0) {
          await prisma.timeEntry.delete({ where: { id: entry.id } });
        } else {
          rolledBackEntry = await prisma.timeEntry.update({
            where: { id: entry.id },
            data: {
              endTime: idleStart,
              duration: validDuration
            }
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      deletedScreenshotsCount: idleScreenshots.length,
      rolledBackEntry
    });
  } catch (error) {
    console.error('Failed to purge idle time:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
