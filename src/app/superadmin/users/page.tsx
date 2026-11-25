import React from 'react';
import { prisma } from '@/lib/prisma';
import { requireSuperadmin } from '@/lib/superadmin';
import NewUsersTable, { RegisteredUserItem } from './NewUsersTable';

export const dynamic = 'force-dynamic';

export default async function SuperadminUsersPage() {
  await requireSuperadmin('/superadmin/users');

  const [users, unverifiedSettings] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: 'ADMIN',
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
    }),
    prisma.setting.findMany({
      where: {
        key: { startsWith: 'signup_unverified_' },
      },
    }),
  ]);

  const existingEmails = new Set(users.map((u) => u.email.toLowerCase()));

  const unverifiedUsers: RegisteredUserItem[] = [];
  for (const s of unverifiedSettings) {
    try {
      const data = JSON.parse(s.value);
      const email = String(data.email || '').toLowerCase().trim();
      if (email && !existingEmails.has(email)) {
        unverifiedUsers.push({
          id: `unverified_${email}`,
          name: data.name || '',
          email: email,
          whatsappNumber: data.whatsappNumber || null,
          role: 'PENDING',
          createdAt: data.createdAt || new Date().toISOString(),
          isUnverified: true,
          company: {
            id: 'pending',
            name: data.companyName || 'Pending Setup',
            plan: 'FREE',
            paidSeats: 0,
            subscriptionStatus: 'Unverified',
            trialEndsAt: null,
            createdAt: data.createdAt || new Date().toISOString(),
            teamCount: 0,
            isUnverified: true,
          },
        });
      }
    } catch {}
  }

  const formattedUsers: RegisteredUserItem[] = users.map((u) => ({
    id: u.id,
    name: u.name || '',
    email: u.email,
    whatsappNumber: u.whatsappNumber || u.company?.whatsappNumber || null,
    role: u.role,
    createdAt: u.createdAt.toISOString(),
    isUnverified: false,
    company: {
      id: u.company.id,
      name: u.company.name,
      plan: u.company.plan,
      paidSeats: u.company.paidSeats,
      subscriptionStatus: u.company.subscriptionStatus,
      trialEndsAt: u.company.trialEndsAt ? u.company.trialEndsAt.toISOString() : null,
      createdAt: u.company.createdAt.toISOString(),
      teamCount: u.company._count.users,
      isUnverified: false,
    },
  }));

  const allUsers = [...unverifiedUsers, ...formattedUsers].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <div style={{ padding: '1.75rem 2rem', backgroundColor: '#0a0f1c', minHeight: '100vh', color: '#e2e8f0', width: '100%', boxSizing: 'border-box' }}>
      <NewUsersTable initialUsers={allUsers} />
    </div>
  );
}
