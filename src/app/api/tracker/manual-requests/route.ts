import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  computeDurationSeconds,
  getCompanyManualTimeRequests,
  ManualTimeRequestRecord,
  saveCompanyManualTimeRequests,
} from '@/lib/manual-time-requests';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, companyId: true },
    });
    if (!user?.companyId) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    const all = await getCompanyManualTimeRequests(user.companyId);
    const mine = all.filter((r) => r.userId === user.id);

    return NextResponse.json({ ok: true, requests: mine });
  } catch (err) {
    console.error('Failed to fetch employee manual time requests:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, companyId: true, role: true },
    });
    if (!user?.companyId) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    const body = (await req.json()) as {
      date?: string;
      startTime?: string;
      endTime?: string;
      projectId?: string | null;
      reason?: string;
    };

    const date = String(body.date || '').trim();
    const startTime = String(body.startTime || '').trim();
    const endTime = String(body.endTime || '').trim();
    const reason = String(body.reason || '').trim();

    if (!reason || reason.length < 3) {
      return NextResponse.json(
        { error: 'Please enter a short reason for this manual time request.' },
        { status: 400 }
      );
    }

    const parsed = computeDurationSeconds(date, startTime, endTime);
    if (!parsed) {
      return NextResponse.json(
        { error: 'Please select a valid date and time range (end time must be after start time, max 16 hours).' },
        { status: 400 }
      );
    }

    // 1. Block future time requests (endTime cannot be in the future)
    const now = new Date();
    if (parsed.endDate.getTime() > now.getTime() + 60_000) {
      return NextResponse.json(
        { error: 'You cannot request manual time for future hours. End time must be in the past or current time.' },
        { status: 400 }
      );
    }

    // 2. Gap-only check: block any overlap with already-tracked TimeEntry sessions
    const dayStart = new Date(`${date}T00:00:00`);
    const dayEnd = new Date(`${date}T23:59:59.999`);
    const existingEntries = await prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { gte: dayStart, lte: dayEnd },
      },
      select: { startTime: true, endTime: true, duration: true },
    });

    for (const entry of existingEntries) {
      const eStart = entry.startTime.getTime();
      const eEnd = entry.endTime
        ? entry.endTime.getTime()
        : entry.duration
        ? eStart + entry.duration * 1000
        : now.getTime();

      if (parsed.startDate.getTime() < eEnd && parsed.endDate.getTime() > eStart) {
        const fmt = (ms: number) =>
          new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return NextResponse.json(
          {
            error: `This time overlaps with your tracked session (${fmt(eStart)} – ${fmt(eEnd)}). You can only request manual time for untracked gaps.`,
          },
          { status: 409 }
        );
      }
    }

    // 3. Block overlap with existing PENDING or APPROVED manual time requests on the same date
    const existing = await getCompanyManualTimeRequests(user.companyId);
    for (const prev of existing) {
      if (prev.userId !== user.id || prev.date !== date || prev.status === 'REJECTED') continue;
      const prevParsed = computeDurationSeconds(prev.date, prev.startTime, prev.endTime);
      if (!prevParsed) continue;
      if (
        parsed.startDate.getTime() < prevParsed.endDate.getTime() &&
        parsed.endDate.getTime() > prevParsed.startDate.getTime()
      ) {
        return NextResponse.json(
          {
            error: `This time overlaps with an existing ${prev.status.toLowerCase()} manual request (${prev.startTime} – ${prev.endTime}).`,
          },
          { status: 409 }
        );
      }
    }

    let projectName: string | null = null;
    let validProjectId: string | null = null;
    if (body.projectId) {
      const proj = await prisma.project.findFirst({
        where: { id: body.projectId, companyId: user.companyId },
        select: { id: true, name: true },
      });
      if (proj) {
        validProjectId = proj.id;
        projectName = proj.name;
      }
    }

    const newRecord: ManualTimeRequestRecord = {
      id: `mtr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      companyId: user.companyId,
      userId: user.id,
      userName: user.name || user.email.split('@')[0],
      userEmail: user.email,
      date,
      startTime,
      endTime,
      durationSeconds: parsed.durationSeconds,
      projectId: validProjectId,
      projectName,
      reason: reason.slice(0, 500),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    await saveCompanyManualTimeRequests(user.companyId, [newRecord, ...existing]);

    return NextResponse.json({ ok: true, request: newRecord }, { status: 201 });
  } catch (err) {
    console.error('Failed to create manual time request:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
