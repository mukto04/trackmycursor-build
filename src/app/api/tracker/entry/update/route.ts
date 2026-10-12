import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';

export async function POST(req: Request) {
  try {
    const body = await req.json() as {
      timeEntryId?: string;
      description?: string;
    };
    const { timeEntryId, description } = body;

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

    const updated = await prisma.timeEntry.update({
      where: { id: timeEntryId },
      data: {
        description: description?.trim() || null
      }
    });

    return NextResponse.json({ success: true, timeEntry: updated });
  } catch (error) {
    console.error('Failed to update time entry memo:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
