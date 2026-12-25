import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import {
  computeDurationSeconds,
  getCompanyManualTimeRequests,
  saveCompanyManualTimeRequests,
} from '@/lib/manual-time-requests';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const company = await requireAdminCompany('/company-admin/timesheets');
    const requests = await getCompanyManualTimeRequests(company.companyId);
    const userIds = Array.from(new Set(requests.map((r) => r.userId).filter(Boolean)));
    const avatars = userIds.length
      ? await prisma.user.findMany({
          where: { id: { in: userIds }, companyId: company.companyId },
          select: { id: true, avatarUrl: true },
        })
      : [];
    const avatarByUserId = new Map(avatars.map((u) => [u.id, u.avatarUrl || null]));
    const enriched = requests.map((r) => ({ ...r, userAvatarUrl: avatarByUserId.get(r.userId) || null }));
    return NextResponse.json({ ok: true, requests: enriched });
  } catch (err) {
    console.error('Failed to load company manual time requests:', err);
    return NextResponse.json({ error: 'Unauthorized or server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/timesheets');
    const body = (await req.json()) as {
      requestId?: string;
      action?: 'APPROVE' | 'REJECT';
      reviewNote?: string;
    };

    const requestId = String(body.requestId || '').trim();
    const action = body.action;

    if (!requestId || (action !== 'APPROVE' && action !== 'REJECT')) {
      return NextResponse.json({ error: 'Invalid requestId or action' }, { status: 400 });
    }

    const requests = await getCompanyManualTimeRequests(company.companyId);
    const idx = requests.findIndex((r) => r.id === requestId);
    if (idx === -1) {
      return NextResponse.json({ error: 'Manual time request not found' }, { status: 404 });
    }

    const target = requests[idx];
    if (target.status !== 'PENDING') {
      return NextResponse.json(
        { error: `This request has already been ${target.status.toLowerCase()}.` },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();

    if (action === 'REJECT') {
      requests[idx] = {
        ...target,
        status: 'REJECTED',
        reviewedAt: nowIso,
        reviewedBy: company.impersonatedBy || company.userId,
        reviewNote: body.reviewNote ? String(body.reviewNote).trim().slice(0, 300) : null,
      };
      await saveCompanyManualTimeRequests(company.companyId, requests);
      return NextResponse.json({ ok: true, request: requests[idx] });
    }

    // APPROVE: Create real TimeEntry + preserve employee's Activity % for that day
    const parsed = computeDurationSeconds(target.date, target.startTime, target.endTime);
    if (!parsed) {
      return NextResponse.json({ error: 'Invalid date/time range on request' }, { status: 400 });
    }

    if (parsed.endDate.getTime() > Date.now() + 60_000) {
      return NextResponse.json(
        { error: 'Cannot approve a manual time request that extends into the future.' },
        { status: 400 }
      );
    }

    // Verify employee still belongs to this company
    const emp = await prisma.user.findFirst({
      where: { id: target.userId, companyId: company.companyId },
      select: { id: true },
    });
    if (!emp) {
      return NextResponse.json({ error: 'Employee not found in this workspace' }, { status: 404 });
    }

    // Re-check overlap with tracked sessions before approving
    const dayStart = new Date(`${target.date}T00:00:00`);
    const dayEnd = new Date(`${target.date}T23:59:59.999`);
    const trackedToday = await prisma.timeEntry.findMany({
      where: {
        userId: target.userId,
        startTime: { gte: dayStart, lte: dayEnd },
      },
      select: { startTime: true, endTime: true, duration: true },
    });
    for (const entry of trackedToday) {
      const eStart = entry.startTime.getTime();
      const eEnd = entry.endTime
        ? entry.endTime.getTime()
        : entry.duration
        ? eStart + entry.duration * 1000
        : Date.now();
      if (parsed.startDate.getTime() < eEnd && parsed.endDate.getTime() > eStart) {
        return NextResponse.json(
          { error: 'Cannot approve: this time range overlaps with an already tracked session.' },
          { status: 409 }
        );
      }
    }

    // Compute employee's average Activity % for that same day so approving manual time
    // preserves their existing Activity % consistency instead of skewing it.
    let sameDayLogs = await prisma.activityLog.findMany({
      where: {
        userId: target.userId,
        createdAt: { gte: dayStart, lte: dayEnd },
      },
      select: { productivityScore: true },
      take: 500,
    });

    if (sameDayLogs.length === 0) {
      const sevenDaysAgo = new Date(dayStart.getTime() - 7 * 24 * 60 * 60 * 1000);
      sameDayLogs = await prisma.activityLog.findMany({
        where: {
          userId: target.userId,
          createdAt: { gte: sevenDaysAgo, lte: dayEnd },
        },
        select: { productivityScore: true },
        orderBy: { createdAt: 'desc' },
        take: 200,
      });
    }

    const preservedScore =
      sameDayLogs.length > 0
        ? Math.round(
            sameDayLogs.reduce((sum, l) => sum + (l.productivityScore ?? 0), 0) /
              sameDayLogs.length
          )
        : 100;

    const timeEntry = await prisma.timeEntry.create({
      data: {
        userId: target.userId,
        projectId: target.projectId || null,
        description: `[Manual] ${target.reason}`,
        startTime: parsed.startDate,
        endTime: parsed.endDate,
        duration: parsed.durationSeconds,
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: target.userId,
        productivityScore: preservedScore,
        activeApps: JSON.stringify([
          {
            name: 'Manual / Offline Work',
            title: target.reason,
            duration: parsed.durationSeconds,
          },
        ]),
        createdAt: parsed.endDate,
      },
    });

    requests[idx] = {
      ...target,
      status: 'APPROVED',
      reviewedAt: nowIso,
      reviewedBy: company.impersonatedBy || company.userId,
      reviewNote: body.reviewNote ? String(body.reviewNote).trim().slice(0, 300) : null,
      timeEntryId: timeEntry.id,
      preservedActivityScore: preservedScore,
    };

    await saveCompanyManualTimeRequests(company.companyId, requests);

    return NextResponse.json({
      ok: true,
      request: requests[idx],
      timeEntryId: timeEntry.id,
      preservedActivityScore: preservedScore,
    });
  } catch (err) {
    console.error('Failed to review manual time request:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
