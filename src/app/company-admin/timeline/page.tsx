import React from 'react';
import { requireAdminCompany } from '@/lib/company-admin';
import TimelineClient from './TimelineClient';

export const dynamic = 'force-dynamic';

export default async function CompanyTimelinePage() {
  const company = await requireAdminCompany('/company-admin/timeline');
  return <TimelineClient companyName={company.companyName} />;
}
