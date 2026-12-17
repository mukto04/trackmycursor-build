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

  const [users, timeEntries, activities, screenshotCounts, deptState, projects] = await Promise.all([
    prisma.user.findMany({
      where: userScope,
      select: { id: true, name: true, email: true },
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
      take: 2000,
    }),
    prisma.activityLog.findMany({
      where: {
        user: userScope,
        createdAt: { gte: fromDate, lte: toDate },
      },
      select: { userId: true, productivityScore: true, createdAt: true, activeApps: true },
      orderBy: { createdAt: 'desc' },
      take: 10000,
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
  const activitiesByUser = new Map<string, typeof activities>();
  const screenshotCountByUser = new Map<string, number>();

  for (const entry of timeEntries) {
    const list = entriesByUser.get(entry.userId) || [];
    list.push(entry);
    entriesByUser.set(entry.userId, list);
  }
  for (const activity of activities) {
    const userEntries = entriesByUser.get(activity.userId) || [];
    const logTime = new Date(activity.createdAt).getTime();
    const isValid = userEntries.some((entry) => {
      if (entry.duration === 0) return false;
      const entryStart = new Date(entry.startTime).getTime();
      const entryEnd = entry.endTime ? new Date(entry.endTime).getTime() : Date.now();
      return logTime >= entryStart - 10000 && logTime <= entryEnd + 10000;
    });
    if (isValid) {
      const list = activitiesByUser.get(activity.userId) || [];
      list.push(activity);
      activitiesByUser.set(activity.userId, list);
    }
  }
  for (const group of screenshotCounts) {
    screenshotCountByUser.set(group.userId, group._count._all);
  }

  const rows: ReportRowItem[] = users.map((user) => {
    const userEntries = entriesByUser.get(user.id) || [];
    const totalSeconds = totalTrackedSeconds(userEntries, fromDate, toDate);
    const userActivities = activitiesByUser.get(user.id) || [];
    const metrics = activityMetrics(userActivities, totalSeconds);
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
