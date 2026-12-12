import React from 'react';
import { requireAdminCompany } from '@/lib/company-admin';
import LiveViewClient from './LiveViewClient';

export const dynamic = 'force-dynamic';

export default async function CompanyLiveViewPage() {
  const company = await requireAdminCompany('/company-admin/live-view');
  return <LiveViewClient companyName={company.companyName} />;
}
