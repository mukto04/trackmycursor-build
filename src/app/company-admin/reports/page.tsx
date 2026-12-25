import React from 'react';
import { prisma } from '@/lib/prisma';
import { clampDateRange, getAdminShellData, requireAdminCompany } from '@/lib/company-admin';
import { cleanupStaleCompanySessions } from '@/lib/tracker-api';
import { activityMetrics, totalTrackedSeconds } from '@/lib/tracker-metrics';
import { getCompanyDepartments } from '@/lib/company-departments';
import ReportsClient, { ReportRowItem } from './ReportsClient';

export const dynamic = 'force-dynamic';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;

  const todayStr = getLocalDateStr(new Date());
  const fromStr = params.from || todayStr;
  const toStr = params.to || todayStr;

  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  let toDate = new Date(ty, tm - 1, td, 23, 59, 59, 999);
  let fromDate = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
  ({ fromDate, toDate } = clampDateRange(fromDate, toDate));

  const company = await requireAdminCompany('/company-admin/reports');
  await cleanupStaleCompanySessions(company.companyId);
  const shell = await getAdminShellData();
  const dailyTargetHours = shell?.user?.company?.dailyTargetHours ?? 8.0;
  const userScope = { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } };

  const [users, timeEntries, actGroups, screenshotCounts, deptState, projects] = await Promise.all([
    prisma.user.findMany({
      where: userScope,
      select: { id: true, name: true, email: true, avatarUrl: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    prisma.timeEntry.findMany({
      where: {
        user: userScope,
        startTime: { lte: toDate },
        OR: [{ endTime: null }, { endTime: { gte: fromDate } }],
      },
      select: { userId: true, projectId: true, startTime: true, endTime: true, duration: true },
      take: 10000,
    }),
    prisma.activityLog.groupBy({
      by: ['userId'],
      where: {
        user: userScope,
        createdAt: { gte: fromDate, lte: toDate },
      },
      _avg: { productivityScore: true },
      _count: { _all: true },
    }),
    prisma.screenshot.groupBy({
      by: ['userId'],
      where: {
        user: userScope,
        createdAt: { gte: fromDate, lte: toDate },
      },
      _count: { _all: true },
    }),
    getCompanyDepartments(company.companyId),
    prisma.project.findMany({
      where: { companyId: company.companyId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 100,
    }),
  ]);

  const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));

  const entriesByUser = new Map<string, typeof timeEntries>();
  const actStatsByUser = new Map<string, { avg: number; count: number }>();
  const screenshotCountByUser = new Map<string, number>();

  for (const entry of timeEntries) {
    const list = entriesByUser.get(entry.userId) || [];
    list.push(entry);
    entriesByUser.set(entry.userId, list);
  }
  for (const g of actGroups) {
    if (typeof g._avg.productivityScore === 'number' && g._count._all > 0) {
      actStatsByUser.set(g.userId, {
        avg: Math.max(0, Math.min(100, g._avg.productivityScore)),
        count: g._count._all,
      });
    }
  }
  for (const group of screenshotCounts) {
    screenshotCountByUser.set(group.userId, group._count._all);
  }

  const rows: ReportRowItem[] = users.map((user) => {
    const userEntries = entriesByUser.get(user.id) || [];
    const totalSeconds = totalTrackedSeconds(userEntries, fromDate, toDate);
    const st = actStatsByUser.get(user.id);
    const sampledSec = st ? Math.min(totalSeconds, st.count * 30) : 0;
    const activeSeconds = st ? Math.round(Math.min(totalSeconds, sampledSec * (st.avg / 100))) : 0;
    const idleSeconds = Math.max(0, totalSeconds - activeSeconds);
    const averageScore = totalSeconds > 0 ? Math.min(100, Math.max(0, Math.round((activeSeconds / totalSeconds) * 100))) : 0;
    const metrics = { activeSeconds, idleSeconds, averageScore };
    const screenshotCount = screenshotCountByUser.get(user.id) || 0;
    const isLiveNow = userEntries.some((e) => e.endTime === null);

    const departmentId = deptState.assignments[user.id] || null;

    // Group tracked seconds by projectId for this employee
    const byProject = new Map<string, typeof userEntries>();
    for (const e of userEntries) {
      const pid = e.projectId || 'unassigned';
      const arr = byProject.get(pid) || [];
      arr.push(e);
      byProject.set(pid, arr);
    }
    const projectSeconds: Record<string, number> = {};
    for (const [pid, list] of byProject.entries()) {
      const sec = totalTrackedSeconds(list, fromDate, toDate);
      if (sec > 0) projectSeconds[pid] = sec;
    }

    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      departmentId,
      departmentName: departmentId ? deptNameById.get(departmentId) || null : null,
      totalSeconds,
      activeSeconds: metrics.activeSeconds,
      idleSeconds: metrics.idleSeconds,
      avgActivity: metrics.averageScore,
      screenshotCount,
      isLiveNow,
      projectSeconds,
    };
  });

  return (
    <ReportsClient
      fromStr={fromStr}
      toStr={toStr}
      rows={rows}
      departments={deptState.departments}
      projects={projects}
      companyName={company.companyName}
      dailyTargetHours={dailyTargetHours}
    />
  );
}
