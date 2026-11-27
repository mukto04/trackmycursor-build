import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireSuperadmin } from '@/lib/superadmin';
import TenantControllerClient, { TenantRow } from './TenantControllerClient';

export const dynamic = 'force-dynamic';

export default async function TenantsControllerPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireSuperadmin('/superadmin/tenants');
  const resolvedParams = await searchParams;
  const initialTab = resolvedParams?.tab === 'trash' ? 'trash' : 'live';

  const [companies, activeEntries] = await Promise.all([
    prisma.company.findMany({
      where: { name: { not: 'Superadmin HQ' } },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { users: true } },
        users: {
          orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
          take: 1,
          select: { email: true },
        },
        subscriptions: { orderBy: { createdAt: 'desc' }, take: 1, select: { currentPeriodEnd: true } },
      },
    }),
    prisma.timeEntry.findMany({
      where: { endTime: null },
      select: { user: { select: { companyId: true } } },
    }),
  ]);

  const liveCountByCompany = new Map<string, number>();
  for (const entry of activeEntries) {
    const cid = entry.user.companyId;
    liveCountByCompany.set(cid, (liveCountByCompany.get(cid) || 0) + 1);
  }

  const rows: TenantRow[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    adminEmail: c.users?.[0]?.email || null,
    plan: c.plan,
    paidSeats: c.paidSeats,
    idleTimeoutMinutes: c.idleTimeoutMinutes,
    subscriptionStatus: c.subscriptionStatus,
    whatsappNumber: c.whatsappNumber || null,
    endDate: (c.endDate || c.subscriptions?.[0]?.currentPeriodEnd) ? new Date(c.endDate || c.subscriptions[0].currentPeriodEnd!).toISOString() : null,
    usersCount: c._count.users,
    liveSessionsCount: liveCountByCompany.get(c.id) || 0,
  }));

  return <TenantControllerClient companies={rows} initialTab={initialTab} />;
}
