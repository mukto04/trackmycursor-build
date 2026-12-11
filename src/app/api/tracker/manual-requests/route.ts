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

    const existing = await getCompanyManualTimeRequests(user.companyId);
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
