import { getSession } from '@/lib/auth';
import React from 'react';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import EmployeeScreenshotsClient, { EmployeeScreenshotItem } from './EmployeeScreenshotsClient';

export const dynamic = 'force-dynamic';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default async function ScreenshotsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; preset?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/dashboard/screenshots');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true },
  });

  if (!user) redirect('/login');
  if (user.role === 'ADMIN') redirect('/company-admin/screenshots');
  if (user.role === 'SUPERADMIN') redirect('/superadmin');

  const params = await searchParams;
  const today = new Date();
  const todayStr = getLocalDateStr(today);

  let fromStr = params.from || todayStr;
  let toStr = params.to || todayStr;
  const preset = params.preset || (fromStr === todayStr && toStr === todayStr ? 'today' : 'custom');

  const fromDate = new Date(`${fromStr}T00:00:00`);
  const toDate = new Date(`${toStr}T23:59:59.999`);

  const rawScreenshots = await prisma.screenshot.findMany({
    where: {
      userId: user.id,
      createdAt: {
        gte: fromDate,
        lte: toDate,
      },
    },
    include: {
      user: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 300,
  });

  const screenshots: EmployeeScreenshotItem[] = rawScreenshots.map((s) => {
    let imageUrl = s.imageUrl;
    if (imageUrl && imageUrl.includes('pub-your-r2-dev-url.r2.dev')) {
      const parts = imageUrl.split('/');
      const filename = parts.slice(parts.length - 3).join('/');
      imageUrl = `/api/tracker/screenshots/image?file=${filename}`;
    }
    return {
      id: s.id,
      imageUrl,
      createdAt: s.createdAt.toISOString(),
      activityScore: s.activityScore,
      user: s.user,
    };
  });

  return (
    <EmployeeScreenshotsClient
      fromStr={fromStr}
      toStr={toStr}
      rangePreset={preset}
      screenshots={screenshots}
      employeeName={user.name || user.email}
    />
  );
}
