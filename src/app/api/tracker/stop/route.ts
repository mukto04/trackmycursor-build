import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseOfflineDate, requireTrackerUser } from '@/lib/tracker-api';


export async function POST(req: Request) {
  try {
    const body = await req.json() as { timeEntryId?: string; offlineEndTime?: string };
    const { timeEntryId } = body;

    if (!timeEntryId) {
      return NextResponse.json({ error: 'Missing timeEntryId' }, { status: 400 });
    }

    const auth = await requireTrackerUser(undefined, req);
    if ('error' in auth) return auth.error;

    const timeEntry = await prisma.timeEntry.findUnique({
      where: { id: timeEntryId }
    });

    if (!timeEntry) {
      return NextResponse.json({ error: 'Time entry not found' }, { status: 404 });
    }

    if (timeEntry.userId !== auth.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const endTime = parseOfflineDate(body.offlineEndTime);
    const rawDurationInSeconds = Math.floor((endTime.getTime() - timeEntry.startTime.getTime()) / 1000);

    if (rawDurationInSeconds <= 0) {
      await prisma.timeEntry.delete({ where: { id: timeEntryId } });
      return NextResponse.json({ success: true, timeEntry: { ...timeEntry, endTime, duration: 0 } });
    }

    // Check actual recorded activity logs inside this session so a sleeping/hibernated
    // PC (e.g. 20h gap between startTime and stopTime with only 4h of actual pings)
    // never records dead sleep hours as worked time.
    const isManual = Boolean(timeEntry.description?.startsWith('[Manual]'));
    let durationInSeconds = Math.min(rawDurationInSeconds, 16 * 60 * 60);

    if (!isManual && rawDurationInSeconds > 15 * 60) {
      const logCount = await prisma.activityLog.count({
        where: {
          userId: auth.user.id,
          createdAt: { gte: timeEntry.startTime, lte: endTime },
        },
      });
      if (logCount > 0) {
        // Each activity ping covers ~30s; allow up to 60s tolerance per ping + 5m grace buffer
        const maxActiveSpanSeconds = logCount * 60 + 5 * 60;
        if (durationInSeconds > maxActiveSpanSeconds) {
          durationInSeconds = maxActiveSpanSeconds;
        }
      } else {
        // Over 15m elapsed with zero activity pings (e.g. PC immediately slept)
        durationInSeconds = Math.min(durationInSeconds, 60);
      }
    }

    const updatedEntry = await prisma.timeEntry.update({
      where: { id: timeEntryId },
      data: {
        endTime,
        duration: durationInSeconds
      },
    });

    return NextResponse.json({ success: true, timeEntry: updatedEntry });
  } catch (error) {
    console.error('Failed to stop tracking:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
