import React from 'react';
import type { Metadata } from 'next';
import { requireSuperadmin } from '@/lib/superadmin';
import SuperadminShell from './SuperadminShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Superadmin Console',
  robots: { index: false, follow: false },
};

export default async function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSuperadmin('/superadmin');
  return <SuperadminShell name={user.name || user.email} email={user.email}>{children}</SuperadminShell>;
}
