import React from 'react';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import EmployeeTimesheetsClient, { TimesheetEntryItem } from './EmployeeTimesheetsClient';

export const dynamic = 'force-dynamic';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default async function TimesheetsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/dashboard/timesheets');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, companyId: true },
  });

  if (!user) redirect('/login');
  if (user.role === 'ADMIN') redirect('/company-admin/timesheets');
  if (user.role === 'SUPERADMIN') redirect('/superadmin');

  const params = await searchParams;
  const today = new Date();
  const todayStr = getLocalDateStr(today);

  // If no params specified, check if user has entries today; if not, check last 30 days
  let fromStr = params.from;
  let toStr = params.to || todayStr;

  if (!fromStr) {
    fromStr = todayStr;
  }

  const fromDate = new Date(`${fromStr}T00:00:00`);
  const toDate = new Date(`${toStr}T23:59:59.999`);

  const [rawEntries, allProjects, companyRecord] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: {
          gte: fromDate,
          lte: toDate,
        },
      },
      select: {
        id: true,
        startTime: true,
        endTime: true,
        duration: true,
        description: true,
        projectId: true,
      },
      orderBy: { startTime: 'desc' },
      take: 5000,
    }),
    prisma.project.findMany({
      where: {
        companyId: user.companyId,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
    }),
    user.companyId
      ? prisma.company.findUnique({
          where: { id: user.companyId },
          select: { dailyTargetHours: true },
        })
      : null,
  ]);
  const dailyTargetHours = companyRecord?.dailyTargetHours ?? 8.0;
  const projectById = new Map(allProjects.map((p) => [p.id, p]));

  const serializedEntries: TimesheetEntryItem[] = rawEntries.map((e) => {
    const proj = e.projectId ? projectById.get(e.projectId) || null : null;
    return {
      id: e.id,
      startTime: e.startTime.toISOString(),
      endTime: e.endTime ? e.endTime.toISOString() : null,
      duration: e.duration,
      description: e.description,
      project: proj ? { id: proj.id, name: proj.name } : null,
    };
  });

  return (
    <EmployeeTimesheetsClient
      fromStr={fromStr}
      toStr={toStr}
      entries={serializedEntries}
      allProjects={allProjects}
      dailyTargetHours={dailyTargetHours}
    />
  );
}
