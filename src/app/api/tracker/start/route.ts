import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cleanupStaleUserSessions, getEffectiveUserTrackerSettings, parseOfflineDate, requireTrackerUser } from '@/lib/tracker-api';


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

    if (projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, companyId: user.companyId },
        select: { id: true },
      });
      if (!project) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 });
      }
    }

    // Close any previous stale or open sessions for this user
    await cleanupStaleUserSessions(user.id);
    const remainingOpen = await prisma.timeEntry.findMany({
      where: { userId: user.id, endTime: null }
    });
    for (const entry of remainingOpen) {
      const latestLog = await prisma.activityLog.findFirst({
        where: { userId: user.id, createdAt: { gte: entry.startTime } },
        orderBy: { createdAt: 'desc' }
      });
      const realEndTime = latestLog ? new Date(latestLog.createdAt.getTime() + 10000) : entry.startTime;
      const duration = Math.max(0, Math.floor((realEndTime.getTime() - entry.startTime.getTime()) / 1000));
      if (duration <= 0) {
        await prisma.timeEntry.delete({ where: { id: entry.id } });
      } else {
        await prisma.timeEntry.update({
          where: { id: entry.id },
          data: { endTime: realEndTime, duration }
        });
      }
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

    // Resolve effective settings (per-employee custom override -> company default)
    const effective = await getEffectiveUserTrackerSettings(
      user.id,
      user.companyId,
      user.company?.idleTimeoutMinutes ?? 10
    );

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
