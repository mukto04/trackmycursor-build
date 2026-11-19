import { getSession } from '@/lib/auth';
import React from 'react';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import EmployeeSettingsClient from './EmployeeSettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const session = await getSession();

  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/dashboard/settings');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarUrl: true,
      createdAt: true,
      company: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!user) redirect('/login');
  if (user.role === 'ADMIN') redirect('/company-admin/settings');
  if (user.role === 'SUPERADMIN') redirect('/superadmin');

  return (
    <EmployeeSettingsClient
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        companyName: user.company?.name || 'Workspace',
        createdAt: user.createdAt.toISOString(),
      }}
    />
  );
}
