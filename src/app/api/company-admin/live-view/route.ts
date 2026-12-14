import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getCompanyDepartments } from '@/lib/company-departments';

export const dynamic = 'force-dynamic';

const REQUEST_TTL_MS = 35_000;

function liveReqKey(userId: string) {
  return `live_view_req_${userId}`;
}

function liveMetaKey(userId: string) {
  return `live_view_meta_${userId}`;
}

function parsePrimaryApp(raw: string | null | undefined): string {
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const first = parsed[0];
      if (typeof first === 'string') return first;
      if (first && typeof first === 'object' && 'name' in first) {
        return String((first as { name?: string }).name || '');
      }
    }
  } catch {
    return raw.split(',')[0]?.trim() || '';
  }
  return '';
}

export async function GET(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/live-view');
    const url = new URL(req.url);
    const requestedUserId = url.searchParams.get('userId') || '';

    const [employees, deptState] = await Promise.all([
      prisma.user.findMany({
        where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: 'asc' },
        take: 200,
      }),
      getCompanyDepartments(company.companyId),
    ]);
    const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));

    const employeeIds = employees.map((e) => e.id);

    // Find currently running (open) time entries in the last 16 hours
    const cutoff = new Date(Date.now() - 16 * 3_600_000);
    const openEntries = employeeIds.length
      ? await prisma.timeEntry.findMany({
          where: {
            userId: { in: employeeIds },
            endTime: null,
            startTime: { gte: cutoff },
          },
          select: { userId: true, startTime: true },
          orderBy: { startTime: 'desc' },
        })
      : [];

    const activeEntryMap = new Map<string, string>();
    for (const entry of openEntries) {
      if (!activeEntryMap.has(entry.userId)) {
        activeEntryMap.set(entry.userId, entry.startTime.toISOString());
      }
    }

    const enrichedEmployees = employees
      .map((e) => {
        const departmentId = deptState.assignments[e.id] || null;
        return {
          id: e.id,
          name: e.name,
          email: e.email,
          role: e.role,
          departmentId,
          departmentName: departmentId ? deptNameById.get(departmentId) || null : null,
          isOnline: activeEntryMap.has(e.id),
          sessionStartedAt: activeEntryMap.get(e.id) || null,
        };
      })
      .sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return (a.name || a.email).localeCompare(b.name || b.email);
      });

    const selected = requestedUserId
      ? enrichedEmployees.find((e) => e.id === requestedUserId) || null
      : null;

    if (!selected) {
      return NextResponse.json({
        ok: true,
        departments: deptState.departments,
        employees: enrichedEmployees,
        selected: null,
        live: null,
      });
    }

    // If employee is online, refresh the 35s live-view request lease so their desktop app streams frames
    if (selected.isOnline) {
      const leaseValue = JSON.stringify({
        companyId: company.companyId,
        requestedAt: Date.now(),
        expiresAt: Date.now() + REQUEST_TTL_MS,
      });
      await prisma.setting.upsert({
        where: { key: liveReqKey(selected.id) },
        create: { key: liveReqKey(selected.id), value: leaseValue },
        update: { value: leaseValue },
      });
    }

    // Read latest live frame metadata + recent activity logs + latest regular screenshot as fallback
    const [metaSetting, recentActivities, latestScreenshot] = await Promise.all([
      prisma.setting.findUnique({ where: { key: liveMetaKey(selected.id) } }),
      prisma.activityLog.findMany({
        where: { userId: selected.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { productivityScore: true, activeApps: true, createdAt: true },
      }),
      prisma.screenshot.findFirst({
        where: { userId: selected.id },
        orderBy: { createdAt: 'desc' },
        select: { id: true, createdAt: true },
      }),
    ]);

    const latestActivity = recentActivities[0] || null;
    const recentValidScores = recentActivities
      .map((a) => Number(a.productivityScore || 0))
      .filter((s) => s > 0);
    const avgRecentScore =
      recentValidScores.length > 0
        ? Math.round(recentValidScores.reduce((sum, s) => sum + s, 0) / recentValidScores.length)
        : 0;

    let frameUpdatedAt: number | null = null;
    let liveApp = '';
    let liveScore: number | null = null;

    if (metaSetting) {
      try {
        const parsed = JSON.parse(metaSetting.value) as {
          updatedAt?: number;
          activeApp?: string;
          activityScore?: number;
        };
        if (typeof parsed.updatedAt === 'number') {
          frameUpdatedAt = parsed.updatedAt;
        }
        if (parsed.activeApp) liveApp = parsed.activeApp;
        if (typeof parsed.activityScore === 'number') liveScore = parsed.activityScore;
      } catch {
        // ignore
      }
    }

    const isFreshLiveFrame = Boolean(frameUpdatedAt && Date.now() - frameUpdatedAt < 25_000);

    return NextResponse.json({
      ok: true,
      departments: deptState.departments,
      employees: enrichedEmployees,
      selected,
      live: {
        isFreshLiveFrame,
        frameUpdatedAt,
        frameUrl: isFreshLiveFrame
          ? `/api/company-admin/live-view/frame?userId=${encodeURIComponent(selected.id)}&t=${frameUpdatedAt}`
          : null,
        fallbackScreenshotUrl: latestScreenshot
          ? `/api/tracker/screenshots/image?id=${encodeURIComponent(latestScreenshot.id)}`
          : null,
        fallbackScreenshotAt: latestScreenshot ? latestScreenshot.createdAt.toISOString() : null,
        activeApp: liveApp || parsePrimaryApp(latestActivity?.activeApps),
        activityScore:
          liveScore && liveScore > 0
            ? Math.round(liveScore)
            : avgRecentScore || Math.round(Number(latestActivity?.productivityScore || 0)),
      },
    });
  } catch (err) {
    console.error('[LiveView] GET error:', err);
    return NextResponse.json({ error: 'Unauthorized or server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/live-view');
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || '';
    if (!userId) {
      return NextResponse.json({ ok: true });
    }

    const target = await prisma.user.findFirst({
      where: { id: userId, companyId: company.companyId },
      select: { id: true },
    });
    if (target) {
      await prisma.setting.deleteMany({ where: { key: liveReqKey(userId) } });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
