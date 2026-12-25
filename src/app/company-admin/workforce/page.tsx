import React from 'react';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getCompanyWorkforce } from '@/lib/workforce';
import { totalTrackedSeconds } from '@/lib/tracker-metrics';
import WorkforceClient from './WorkforceClient';

export const dynamic = 'force-dynamic';

export default async function WorkforcePage() {
  const company = await requireAdminCompany('/company-admin/workforce');

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

  const [companyRec, employees, projects, entries, workforce] = await Promise.all([
    prisma.company.findUnique({
      where: { id: company.companyId },
      select: { dailyTargetHours: true },
    }),
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true, avatarUrl: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    prisma.project.findMany({
      where: { companyId: company.companyId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 100,
    }),
    prisma.timeEntry.findMany({
      where: {
        user: { companyId: company.companyId },
        startTime: { gte: monthStart, lte: now },
      },
      select: { userId: true, projectId: true, startTime: true, endTime: true, duration: true },
      take: 5000,
    }),
    getCompanyWorkforce(company.companyId),
  ]);

  const userSeconds: Record<string, number> = {};
  const projectSeconds: Record<string, number> = {};

  for (const emp of employees) {
    const empEntries = entries.filter((e) => e.userId === emp.id);
    userSeconds[emp.id] = totalTrackedSeconds(empEntries, monthStart, now);
  }
  for (const proj of projects) {
    const projEntries = entries.filter((e) => e.projectId === proj.id);
    projectSeconds[proj.id] = totalTrackedSeconds(projEntries, monthStart, now);
  }

  return (
    <WorkforceClient
      companyName={company.companyName}
      dailyTargetHours={companyRec?.dailyTargetHours || 8}
      employees={employees}
      projects={projects}
      userSeconds={userSeconds}
      projectSeconds={projectSeconds}
      initialState={workforce}
    />
  );
}
