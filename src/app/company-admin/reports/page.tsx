import React from 'react';
import { prisma } from '@/lib/prisma';
import { clampDateRange, requireAdminCompany } from '@/lib/company-admin';
import { activityMetrics, totalTrackedSeconds } from '@/lib/tracker-metrics';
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
  const [companyRecord, users] = await Promise.all([
    prisma.company.findUnique({
      where: { id: company.companyId },
      select: { dailyTargetHours: true },
    }),
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
  ]);
  const dailyTargetHours = companyRecord?.dailyTargetHours ?? 8.0;
  const userIds = users.map((user) => user.id);

  const [timeEntries, activities, screenshots] =
    userIds.length === 0
      ? [[], [], []]
      : await Promise.all([
          prisma.timeEntry.findMany({
            where: {
              userId: { in: userIds },
              startTime: { lte: toDate },
              OR: [{ endTime: null }, { endTime: { gte: fromDate } }],
            },
            select: { userId: true, startTime: true, endTime: true, duration: true },
            take: 2000,
          }),
          prisma.activityLog.findMany({
            where: {
              userId: { in: userIds },
              createdAt: { gte: fromDate, lte: toDate },
            },
            select: { userId: true, productivityScore: true, createdAt: true, activeApps: true },
            take: 5000,
          }),
          prisma.screenshot.findMany({
            where: {
              userId: { in: userIds },
              createdAt: { gte: fromDate, lte: toDate },
            },
            select: { userId: true },
            take: 5000,
          }),
        ]);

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
  for (const screenshot of screenshots) {
    screenshotCountByUser.set(screenshot.userId, (screenshotCountByUser.get(screenshot.userId) || 0) + 1);
  }

  const rows: ReportRowItem[] = users.map((user) => {
    const userEntries = entriesByUser.get(user.id) || [];
    const totalSeconds = totalTrackedSeconds(userEntries, fromDate, toDate);
    const userActivities = activitiesByUser.get(user.id) || [];
    const metrics = activityMetrics(userActivities, totalSeconds);
    const screenshotCount = screenshotCountByUser.get(user.id) || 0;
    const isLiveNow = userEntries.some((e) => e.endTime === null);

    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      totalSeconds,
      activeSeconds: metrics.activeSeconds,
      idleSeconds: metrics.idleSeconds,
      avgActivity: metrics.averageScore,
      screenshotCount,
      isLiveNow,
    };
  });

  return <ReportsClient fromStr={fromStr} toStr={toStr} rows={rows} companyName={company.companyName} dailyTargetHours={dailyTargetHours} />;
}
