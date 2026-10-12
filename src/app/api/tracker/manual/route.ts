import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';

export async function POST(req: Request) {
  try {
    const body = await req.json() as {
      projectId?: string | null;
      startTime?: string;
      endTime?: string;
      description?: string;
    };

    const auth = await requireTrackerUser(undefined, req);
    if ('error' in auth) return auth.error;
    const { user } = auth;

    if (!body.startTime || !body.endTime) {
      return NextResponse.json({ error: 'Start time and end time are required' }, { status: 400 });
    }

    const start = new Date(body.startTime);
    const end = new Date(body.endTime);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json({ error: 'Invalid start or end date' }, { status: 400 });
    }

    if (end.getTime() <= start.getTime()) {
      return NextResponse.json({ error: 'End time must be after start time' }, { status: 400 });
    }

    const duration = Math.floor((end.getTime() - start.getTime()) / 1000);
    // Limit single manual entry to 16 hours
    if (duration > 16 * 60 * 60) {
      return NextResponse.json({ error: 'A manual entry cannot exceed 16 hours' }, { status: 400 });
    }

    if (body.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: body.projectId, companyId: user.companyId },
        select: { id: true }
      });
      if (!project) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 });
      }
    }

    const timeEntry = await prisma.timeEntry.create({
      data: {
        userId: user.id,
        projectId: body.projectId || null,
        startTime: start,
        endTime: end,
        duration,
        description: body.description?.trim() || null
      },
      include: {
        project: { select: { id: true, name: true } }
      }
    });

    return NextResponse.json({ success: true, timeEntry });
  } catch (error) {
    console.error('Failed to create manual time entry:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
