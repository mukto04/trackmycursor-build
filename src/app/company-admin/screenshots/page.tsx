import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireAdminCompany } from '@/lib/company-admin';
import { getGlobalRetentionDays } from '@/lib/tracker-api';
import ScreenshotsFeedClient, { ScreenshotFeedItem } from './ScreenshotsFeedClient';

export const dynamic = 'force-dynamic';

export default async function CompanyAdminScreenshotsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; userId?: string }>;
}) {
  const query = await searchParams;
  const range = query.range || 'today';
  const selectedUserId = query.userId || '';

  const company = await requireAdminCompany('/company-admin/screenshots');

  // Compute date range
  const now = new Date();
  let fromDate: Date | undefined = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  let toDate: Date | undefined = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (range === 'yesterday') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
    toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
  } else if (range === '7days') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
  } else if (range === 'all') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
    toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  }

  const whereClause: {
    user?: { companyId: string; role: { in: string[] } };
    userId?: string;
    createdAt?: { gte?: Date; lte?: Date };
  } = { user: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } } };

  if (fromDate || toDate) {
    whereClause.createdAt = {};
    if (fromDate) whereClause.createdAt.gte = fromDate;
    if (toDate) whereClause.createdAt.lte = toDate;
  }

  if (selectedUserId) {
    whereClause.userId = selectedUserId;
  }

  const [retentionDays, employees, rawScreenshots] = await Promise.all([
    getGlobalRetentionDays(),
    prisma.user.findMany({
      where: { companyId: company.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    prisma.screenshot.findMany({
      where: whereClause,
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }),
  ]);

  const validSelectedUserId =
    selectedUserId && employees.some((e) => e.id === selectedUserId) ? selectedUserId : '';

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
      retentionDays={retentionDays}
      employees={employees}
      screenshots={screenshots}
    />
  );
}
