import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireSuperadmin } from '@/lib/superadmin';
import NewUsersTable, { RegisteredUserItem } from './NewUsersTable';

export const dynamic = 'force-dynamic';

export default async function SuperadminUsersPage() {
  await requireSuperadmin('/superadmin/users');

  const users = await prisma.user.findMany({
    where: {
      company: {
        name: { not: 'Superadmin HQ' },
      },
    },
    include: {
      company: {
        include: {
          _count: { select: { users: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const formattedUsers: RegisteredUserItem[] = users.map((u) => ({
    id: u.id,
    name: u.name || '',
    email: u.email,
    whatsappNumber: u.whatsappNumber || u.company?.whatsappNumber || null,
    role: u.role,
    createdAt: u.createdAt.toISOString(),
    company: {
      id: u.company.id,
      name: u.company.name,
      plan: u.company.plan,
      paidSeats: u.company.paidSeats,
      subscriptionStatus: u.company.subscriptionStatus,
      trialEndsAt: u.company.trialEndsAt ? u.company.trialEndsAt.toISOString() : null,
      createdAt: u.company.createdAt.toISOString(),
      teamCount: u.company._count.users,
    },
  }));

  return (
    <div style={{ padding: '1.75rem 2rem', backgroundColor: '#0a0f1c', minHeight: '100vh', color: '#e2e8f0', width: '100%', boxSizing: 'border-box' }}>
      <NewUsersTable initialUsers={formattedUsers} />
    </div>
  );
}
