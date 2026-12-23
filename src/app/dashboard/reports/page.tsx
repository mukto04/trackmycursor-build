import React from 'react';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import {
  activityMetrics,
  aggregateAppUsage,
  isUnproductiveAppName,
  totalTrackedSeconds,
} from '@/lib/tracker-metrics';
import EmployeeReportsClient, {
  AppUsageItem,
  DayReportItem,
  ProjectTimeItem,
} from './EmployeeReportsClient';

export const dynamic = 'force-dynamic';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default async function EmployeeReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; preset?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/dashboard/reports');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, companyId: true },
  });

  if (!user) redirect('/login');
  if (user.role === 'ADMIN') redirect('/company-admin/reports');
  if (user.role === 'SUPERADMIN') redirect('/superadmin');

  const params = await searchParams;
  const today = new Date();
  const todayStr = getLocalDateStr(today);

  let fromStr = params.from || todayStr;
  let toStr = params.to || todayStr;
  const preset = params.preset || (fromStr === todayStr && toStr === todayStr ? 'today' : 'custom');

  const fromDate = new Date(`${fromStr}T00:00:00`);
  const toDate = new Date(`${toStr}T23:59:59.999`);

  // Parallel data fetching
  const [timeEntries, activityLogs, screenshots, companyProjects] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { gte: fromDate, lte: toDate },
      },
      include: {
        project: { select: { id: true, name: true } },
      },
      orderBy: { startTime: 'asc' },
    }),
    prisma.activityLog.findMany({
      where: {
        userId: user.id,
        createdAt: { gte: fromDate, lte: toDate },
      },
      select: {
        activeApps: true,
        productivityScore: true,
        createdAt: true,
      },
      take: 30000,
    }),
    prisma.screenshot.findMany({
      where: {
        userId: user.id,
        createdAt: { gte: fromDate, lte: toDate },
      },
      select: {
        id: true,
        createdAt: true,
      },
    }),
    prisma.project.findMany({
      where: { companyId: user.companyId },
      select: { id: true, name: true },
    }),
  ]);

  const overallSeconds = totalTrackedSeconds(timeEntries, fromDate, toDate);
  const overallActivityScore = activityMetrics(activityLogs, overallSeconds).averageScore;

  // Project breakdown
  const projectSecondsMap = new Map<string, { id: string; name: string; seconds: number }>();
  let generalSeconds = 0;

  timeEntries.forEach((e) => {
    const dur = e.duration || 0;
    if (e.project) {
      const cur = projectSecondsMap.get(e.project.id) || { id: e.project.id, name: e.project.name, seconds: 0 };
      cur.seconds += dur;
      projectSecondsMap.set(e.project.id, cur);
    } else {
      generalSeconds += dur;
    }
  });

  if (generalSeconds > 0) {
    projectSecondsMap.set('general', { id: 'general', name: 'General Work', seconds: generalSeconds });
  }

  const projectBreakdown: ProjectTimeItem[] = Array.from(projectSecondsMap.values())
    .map((p) => ({
      ...p,
      percent: overallSeconds > 0 ? Math.round((p.seconds / overallSeconds) * 100) : 0,
    }))
    .sort((a, b) => b.seconds - a.seconds);

  // App Usage breakdown
  const appMap = aggregateAppUsage(activityLogs);
  const totalAppSecs = Object.values(appMap).reduce((a, b) => a + b, 0);
  const appUsageList: AppUsageItem[] = Object.keys(appMap)
    .map((name) => ({
      name,
      seconds: appMap[name],
      percent: totalAppSecs > 0 ? Math.round((appMap[name] / totalAppSecs) * 100) : 0,
      isUnproductive: isUnproductiveAppName(name),
    }))
    .sort((a, b) => b.seconds - a.seconds);

  // Daily attendance breakdown
  const daysMap = new Map<
    string,
    {
      entries: typeof timeEntries;
      activities: typeof activityLogs;
      screenshotsCount: number;
    }
  >();

  timeEntries.forEach((entry) => {
    const dayStr = getLocalDateStr(new Date(entry.startTime));
    const cur = daysMap.get(dayStr) || { entries: [], activities: [], screenshotsCount: 0 };
    cur.entries.push(entry);
    daysMap.set(dayStr, cur);
  });

  activityLogs.forEach((act) => {
    const dayStr = getLocalDateStr(new Date(act.createdAt));
    const cur = daysMap.get(dayStr) || { entries: [], activities: [], screenshotsCount: 0 };
    cur.activities.push(act);
    daysMap.set(dayStr, cur);
  });

  screenshots.forEach((shot) => {
    const dayStr = getLocalDateStr(new Date(shot.createdAt));
    const cur = daysMap.get(dayStr) || { entries: [], activities: [], screenshotsCount: 0 };
    cur.screenshotsCount += 1;
    daysMap.set(dayStr, cur);
  });

  const dailyReports: DayReportItem[] = Array.from(daysMap.entries())
    .map(([dateStr, data]) => {
      const dayStart = new Date(`${dateStr}T00:00:00`);
      const dayEnd = new Date(`${dateStr}T23:59:59.999`);
      const daySecs = totalTrackedSeconds(data.entries, dayStart, dayEnd);
      const score = activityMetrics(data.activities, daySecs).averageScore;

      const firstStart = data.entries[0]?.startTime ? data.entries[0].startTime.toISOString() : null;
      const lastEntry = data.entries[data.entries.length - 1];
      const lastEnd = lastEntry?.endTime
        ? lastEntry.endTime.toISOString()
        : lastEntry?.startTime
        ? lastEntry.startTime.toISOString()
        : null;

      const projNames = Array.from(
        new Set(data.entries.map((e) => e.project?.name).filter(Boolean) as string[])
      );

      return {
        dateStr,
        firstStart,
        lastEnd,
        totalSeconds: daySecs,
        activityScore: score,
        screenshotCount: data.screenshotsCount,
        sessionsCount: data.entries.length,
        projects: projNames,
      };
    })
    .sort((a, b) => (a.dateStr < b.dateStr ? 1 : -1));

  return (
    <EmployeeReportsClient
      fromStr={fromStr}
      toStr={toStr}
      rangePreset={preset}
      dailyReports={dailyReports}
      projectBreakdown={projectBreakdown}
      appUsageList={appUsageList}
      overallSeconds={overallSeconds}
      overallActivityScore={overallActivityScore}
      employeeName={user.name || user.email}
      employeeEmail={user.email}
    />
  );
}
