import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { getCompanyCaptureInterval, UserTrackerOverride } from '@/lib/tracker-api';
import { getCompanyDepartments } from '@/lib/company-departments';
import EmployeesManagerClient, { EmployeeRowItem } from './EmployeesManagerClient';

export const dynamic = 'force-dynamic';

export default async function EmployeesPage() {
  const company = await requireAdminCompany('/company-admin/employees');

  const [companyMeta, companyDefaultCapture, employees, deptState] = await Promise.all([
    prisma.company.findUnique({
      where: { id: company.companyId },
      select: { paidSeats: true, plan: true, idleTimeoutMinutes: true },
    }),
    getCompanyCaptureInterval(company.companyId),
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true, avatarUrl: true, role: true, screenshotsEnabled: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
      take: 200,
    }),
    getCompanyDepartments(company.companyId),
  ]);

  // Batch load per-employee tracker overrides in a single query
  const prefKeys = employees.map((e) => `user_tracker_prefs_${e.id}`);
  const prefSettings =
    prefKeys.length > 0
      ? await prisma.setting.findMany({ where: { key: { in: prefKeys } } })
      : [];

  const prefMap = new Map<string, UserTrackerOverride>();
  for (const s of prefSettings) {
    const uid = s.key.replace('user_tracker_prefs_', '');
    try {
      prefMap.set(uid, JSON.parse(s.value) as UserTrackerOverride);
    } catch {}
  }

  const rows: EmployeeRowItem[] = employees.map((user) => {
    const pref = prefMap.get(user.id);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      role: user.role,
      departmentId: deptState.assignments[user.id] || null,
      disabled: pref?.disabled === true,
      screenshotsEnabled: user.screenshotsEnabled !== false,
      customCaptureInterval:
        typeof pref?.captureIntervalMinutes === 'number' ? pref.captureIntervalMinutes : null,
      customIdleTimeout:
        typeof pref?.idleTimeoutMinutes === 'number' ? pref.idleTimeoutMinutes : null,
      createdAt: user.createdAt.toISOString(),
    };
  });

  return (
    <EmployeesManagerClient
      companyId={company.companyId}
      plan={companyMeta?.plan || 'PRO'}
      paidSeats={companyMeta?.paidSeats || 0}
      companyDefaultCapture={companyDefaultCapture}
      companyDefaultIdle={companyMeta?.idleTimeoutMinutes ?? 10}
      initialEmployees={rows}
      initialDepartments={deptState.departments}
    />
  );
}
