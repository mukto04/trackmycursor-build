import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getEffectiveUserTrackerSettings, parseOfflineDate, requireTrackerUser } from '@/lib/tracker-api';


export async function POST(req: Request) {
  try {
    const body = await req.json() as {
      userId?: string;
      projectId?: string | null;
      timeEntryId?: string;
      offlineStartTime?: string;
      description?: string | null;
    };
    const { userId, projectId, description } = body;

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    const auth = await requireTrackerUser(userId, req);
    if ('error' in auth) return auth.error;
    const { user } = auth;

    // Run project validation, open-session lookup, and tracker settings in parallel
    const [project, openEntries, effective] = await Promise.all([
      projectId
        ? prisma.project.findFirst({
            where: { id: projectId, companyId: user.companyId },
            select: { id: true },
          })
        : Promise.resolve(null),
      prisma.timeEntry.findMany({
        where: { userId: user.id, endTime: null },
      }),
      getEffectiveUserTrackerSettings(
        user.id,
        user.companyId,
        user.company?.idleTimeoutMinutes ?? 10
      ),
    ]);

    if (projectId && !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Close any previous stale or open sessions for this user in parallel
    if (openEntries.length > 0) {
      await Promise.all(
        openEntries.map(async (entry) => {
          const latestLog = await prisma.activityLog.findFirst({
            where: { userId: user.id, createdAt: { gte: entry.startTime } },
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true },
          });
          const realEndTime = latestLog ? new Date(latestLog.createdAt.getTime() + 10000) : entry.startTime;
          const duration = Math.max(0, Math.floor((realEndTime.getTime() - entry.startTime.getTime()) / 1000));
          if (duration <= 0) {
            await prisma.timeEntry.delete({ where: { id: entry.id } });
          } else {
            await prisma.timeEntry.update({
              where: { id: entry.id },
              data: { endTime: realEndTime, duration },
            });
          }
        })
      );
    }

    const timeEntry = await prisma.timeEntry.create({
      data: {
        ...(body.timeEntryId ? { id: body.timeEntryId } : {}),
        userId: user.id,
        projectId: projectId || null,
        description: description?.trim() || null,
        startTime: parseOfflineDate(body.offlineStartTime),
      },
    });

    return NextResponse.json({ 
      success: true, 
      timeEntry,
      idleTimeoutMinutes: effective.idleTimeoutMinutes,
      screenshotsEnabled: user.screenshotsEnabled !== false,
      captureIntervalMinutes: effective.captureIntervalMinutes,
      screenshotFrequency: effective.captureIntervalMinutes,
    });
  } catch (error) {
    console.error('Failed to start tracking:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
