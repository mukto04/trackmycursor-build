import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { aggregateAppUsage, isUnproductiveAppName } from '@/lib/tracker-metrics';
import { getCompanyDepartments } from '@/lib/company-departments';
import AppsUsageClient, { AppUsageRowItem } from './AppsUsageClient';

export const dynamic = 'force-dynamic';

const colorPalette = [
  '#10b981', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#14b8a6', '#f97316', '#6366f1',
];

export default async function CompanyAdminAppsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const query = await searchParams;
  const range = query.range || 'today';
  const company = await requireAdminCompany('/company-admin/apps');

  // Compute date range
  const now = new Date();
  let fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  let toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (range === 'yesterday') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
    toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
  } else if (range === '7days') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
  } else if (range === '30days') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
  }

  const userScope = { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } };

  let employees: { id: string; name: string | null; email: string }[] = [];
  let logs: {
    activeApps: string;
    createdAt: Date;
    productivityScore: number;
    user: { id: string; name: string | null; email: string } | null;
  }[] = [];

  try {
    [employees, logs] = await Promise.all([
      prisma.user.findMany({
        where: userScope,
        select: { id: true, name: true, email: true },
        orderBy: { name: 'asc' },
        take: 200,
      }),
      prisma.activityLog.findMany({
        where: {
          user: userScope,
          createdAt: { gte: fromDate, lte: toDate },
        },
        select: {
          activeApps: true,
          createdAt: true,
          productivityScore: true,
          user: { select: { id: true, name: true, email: true } },
        },
        take: 2500,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
  } catch (err) {
    console.error('Failed to load activity logs:', err);
  }

  interface AppStat {
    name: string;
    totalSeconds: number;
    userMap: Record<string, { id: string; name: string; email: string; seconds: number }>;
  }

  const appMap: Record<string, AppStat> = {};
  const logsByUser = new Map<string, typeof logs>();

  for (const log of logs) {
    if (!log.user) continue;
    const list = logsByUser.get(log.user.id) || [];
    list.push(log);
    logsByUser.set(log.user.id, list);
  }

  logsByUser.forEach((userLogs) => {
    const user = userLogs[0]?.user;
    if (!user) return;
    const usage = aggregateAppUsage(
      userLogs as Array<{ createdAt: Date; productivityScore: number; activeApps: string }>
    );
    Object.entries(usage).forEach(([name, duration]) => {
      if (!appMap[name]) appMap[name] = { name, totalSeconds: 0, userMap: {} };
      appMap[name].totalSeconds += duration;
      if (!appMap[name].userMap[user.id]) {
        appMap[name].userMap[user.id] = {
          id: user.id,
          name: user.name || user.email.split('@')[0],
          email: user.email,
          seconds: 0,
        };
      }
      appMap[name].userMap[user.id].seconds += duration;
    });
  });

  const appList: AppUsageRowItem[] = Object.values(appMap)
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .map((app, idx) => ({
      name: app.name,
      code: (app.name || 'AP').substring(0, 2).toUpperCase(),
      color: colorPalette[idx % colorPalette.length],
      totalSeconds: app.totalSeconds,
      isUnproductive: isUnproductiveAppName(app.name),
      users: Object.values(app.userMap).sort((a, b) => b.seconds - a.seconds),
    }));

  const { getCompanyAppCategories, normalizeAppKey } = await import('@/lib/company-app-categories');
  const [deptState, customCategories] = await Promise.all([
    getCompanyDepartments(company.companyId),
    getCompanyAppCategories(company.companyId),
  ]);

  const appListWithOverrides = appList.map((app) => {
    const override = customCategories[normalizeAppKey(app.name)];
    return {
      ...app,
      isUnproductive: override ? override === 'unproductive' : app.isUnproductive,
    };
  });

  const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));
  const enrichedEmployees = employees.map((e) => {
    const departmentId = deptState.assignments[e.id] || null;
    return {
      ...e,
      departmentId,
      departmentName: departmentId ? deptNameById.get(departmentId) || null : null,
    };
  });

  return (
    <AppsUsageClient
      range={range}
      departments={deptState.departments}
      userDepartments={deptState.assignments}
      employees={enrichedEmployees}
      apps={appListWithOverrides}
    />
  );
}
