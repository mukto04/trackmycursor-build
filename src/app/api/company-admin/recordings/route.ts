import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getCompanyDepartments } from '@/lib/company-departments';
import { getWorkerRequest } from '@/lib/worker-request';
import {
  getCompanyScreenRecordingConfig,
  SCREEN_RECORDING_RETENTION_DAYS,
} from '@/lib/screen-recording';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/recordings');
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || '';
    const dateStr = url.searchParams.get('date') || '';
    const tzOffset = Number(url.searchParams.get('tzOffset') || '0');

    const [config, deptState, employees] = await Promise.all([
      getCompanyScreenRecordingConfig(company.companyId),
      getCompanyDepartments(company.companyId),
      prisma.user.findMany({
        where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
        select: { id: true, name: true, email: true, avatarUrl: true },
        orderBy: { name: 'asc' },
        take: 200,
      }),
    ]);

    const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));
    const enrichedEmployees = employees.map((e) => {
      const departmentId = deptState.assignments[e.id] || null;
      return {
        ...e,
        departmentId,
        departmentName: departmentId ? deptNameById.get(departmentId) || null : null,
      };
    });

    if (!config.enabled || !userId) {
      return NextResponse.json({
        ok: true,
        config,
        departments: deptState.departments,
        employees: enrichedEmployees,
        frames: [],
      });
    }

    // Enforce strict 3-day rolling backup window
    const threeDaysAgo = new Date(Date.now() - SCREEN_RECORDING_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const tzMs = (Number.isFinite(tzOffset) ? tzOffset : 0) * 60_000;

    let dayStart = threeDaysAgo;
    let dayEnd = new Date();

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const [y, m, d] = dateStr.split('-').map(Number);
      const localStartUtc = Date.UTC(y, m - 1, d, 0, 0, 0, 0) + tzMs;
      const localEndUtc = localStartUtc + 24 * 60 * 60 * 1000 - 1;
      dayStart = new Date(Math.max(threeDaysAgo.getTime(), localStartUtc));
      dayEnd = new Date(localEndUtc);
    }

    // 1. Load the FULL day of continuous recording frames straight from R2 (no 600-frame cap)
    const bucket = getWorkerRequest()?.screenshots;
    const recFrames: { id: string; timestamp: string; imageUrl: string }[] = [];
    if (bucket) {
      try {
        const prefix = `recordings/${userId}/`;
        const startMs = Math.floor(dayStart.getTime());
        const endMs = Math.floor(dayEnd.getTime());
        let cursor: string | undefined;
        let guard = 0;
        while (guard < 30 && recFrames.length < 18000) {
          guard += 1;
          const listing = await bucket.list({
            prefix,
            limit: 1000,
            cursor,
            startAfter: `${prefix}${String(Math.max(0, startMs - 1)).padStart(13, '0')}.jpg`,
          });
          for (const obj of listing.objects || []) {
            const ts = Number(String(obj.key).split('/').pop()?.replace('.jpg', ''));
            if (!Number.isFinite(ts)) continue;
            if (ts < startMs) continue;
            if (ts > endMs) {
              cursor = undefined;
              guard = 999;
              break;
            }
            recFrames.push({
              id: String(ts),
              timestamp: new Date(ts).toISOString(),
              imageUrl: `/api/company-admin/recordings/frame?key=${encodeURIComponent(obj.key)}`,
            });
          }
          if (guard >= 999 || !listing.truncated) break;
          cursor = listing.cursor;
        }
      } catch (err) {
        console.error('[Recordings] R2 list error:', err);
      }
    }

    if (recFrames.length > 0) {
      return NextResponse.json({
        ok: true,
        config,
        departments: deptState.departments,
        employees: enrichedEmployees,
        frames: recFrames,
      });
    }

    // 2. Fallback to regular screenshots if desktop app hasn't uploaded continuous frames yet
    const screenshots = await prisma.screenshot.findMany({
      where: {
        userId,
        user: { companyId: company.companyId },
        createdAt: { gte: dayStart, lte: dayEnd },
      },
      orderBy: { createdAt: 'asc' },
      take: 600,
      select: {
        id: true,
        imageUrl: true,
        createdAt: true,
      },
    });

    const frames = screenshots
      .filter((s) => Boolean(s.imageUrl))
      .map((s) => ({
        id: s.id,
        timestamp: s.createdAt.toISOString(),
        imageUrl: s.imageUrl,
      }));

    return NextResponse.json({
      ok: true,
      config,
      departments: deptState.departments,
      employees: enrichedEmployees,
      frames,
    });
  } catch (err) {
    console.error('[Recordings] GET error:', err);
    return NextResponse.json({ error: 'Failed to load recordings' }, { status: 500 });
  }
}
