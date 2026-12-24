import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { getGlobalRetentionDays } from '@/lib/tracker-api';
import { getCompanyDepartments } from '@/lib/company-departments';
import ScreenshotsFeedClient, { ScreenshotFeedItem } from './ScreenshotsFeedClient';

export const dynamic = 'force-dynamic';

export default async function CompanyAdminScreenshotsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; userId?: string; department?: string; page?: string }>;
}) {
  const query = await searchParams;
  const range = query.range || 'today';
  const selectedUserId = query.userId || '';
  const selectedDepartmentId = query.department || '';
  const PAGE_SIZE = 60;
  const parsedPage = Number.parseInt(query.page || '1', 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const company = await requireAdminCompany('/company-admin/screenshots');

  const [retentionDays, employees, deptState] = await Promise.all([
    getGlobalRetentionDays(),
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    getCompanyDepartments(company.companyId),
  ]);

  // Compute date range using company/global retentionDays for full backup window
  const now = new Date();
  let fromDate: Date | undefined = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  let toDate: Date | undefined = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (range === 'yesterday') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
    toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
  } else if (range === '7days') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
  } else if (range === 'all') {
    const lookbackDays = Math.max(1, (retentionDays || 45) - 1);
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - lookbackDays, 0, 0, 0, 0);
    toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  }

  const deptNameById = new Map(deptState.departments.map((d) => [d.id, d.name]));
  const enrichedEmployees = employees.map((e) => {
    const departmentId = deptState.assignments[e.id] || null;
    return {
      ...e,
      departmentId,
      departmentName: departmentId ? deptNameById.get(departmentId) || null : null,
    };
  });

  const validDeptId =
    selectedDepartmentId === 'unassigned' ||
    deptState.departments.some((d) => d.id === selectedDepartmentId)
      ? selectedDepartmentId
      : '';

  const deptScopedEmployees = validDeptId
    ? enrichedEmployees.filter((e) =>
        validDeptId === 'unassigned' ? !e.departmentId : e.departmentId === validDeptId
      )
    : enrichedEmployees;

  const validSelectedUserId =
    selectedUserId && deptScopedEmployees.some((e) => e.id === selectedUserId) ? selectedUserId : '';

  const whereClause: {
    user?: { companyId: string; role: { in: string[] } };
    userId?: string | { in: string[] };
    createdAt?: { gte?: Date; lte?: Date };
  } = { user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } } };

  if (fromDate || toDate) {
    whereClause.createdAt = {};
    if (fromDate) whereClause.createdAt.gte = fromDate;
    if (toDate) whereClause.createdAt.lte = toDate;
  }

  if (validSelectedUserId) {
    whereClause.userId = validSelectedUserId;
  } else if (validDeptId) {
    whereClause.userId = { in: deptScopedEmployees.map((e) => e.id) };
  }

  const totalCount = await prisma.screenshot.count({ where: whereClause });
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);

  const rawScreenshots = await prisma.screenshot.findMany({
    where: whereClause,
    include: {
      user: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const screenshots: ScreenshotFeedItem[] = rawScreenshots.map((s) => {
    let imageUrl = s.imageUrl;
    if (imageUrl && imageUrl.includes('pub-your-r2-dev-url.r2.dev')) {
      const parts = imageUrl.split('/');
      const filename = parts.slice(parts.length - 3).join('/');
      imageUrl = `/api/tracker/screenshots/image?file=${filename}`;
    }
    return {
      id: s.id,
      imageUrl,
      activityScore: s.activityScore ?? 0,
      createdAt: s.createdAt.toISOString(),
      user: s.user,
    };
  });

  return (
    <ScreenshotsFeedClient
      companyId={company.companyId}
      companyName={company.companyName}
      range={range}
      selectedUserId={validSelectedUserId}
      selectedDepartmentId={validDeptId}
      retentionDays={retentionDays}
      departments={deptState.departments}
      employees={enrichedEmployees}
      screenshots={screenshots}
      totalCount={totalCount}
      currentPage={currentPage}
      pageSize={PAGE_SIZE}
    />
  );
}
