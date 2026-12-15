import React from 'react';
import { requireAdminCompany } from '@/lib/company-admin';
import RecordingsClient from './RecordingsClient';

export const dynamic = 'force-dynamic';

export default async function RecordingsPage() {
  const company = await requireAdminCompany('/company-admin/recordings');
  return <RecordingsClient companyName={company.companyName} />;
}
