import React from 'react';
import { requireAdminCompany } from '@/lib/company-admin';
import { getCompanyAuditLogs } from '@/lib/audit-log';
import AuditLogsClient from './AuditLogsClient';

export const dynamic = 'force-dynamic';

export default async function AuditLogsPage() {
  const company = await requireAdminCompany('/company-admin/audit-logs');
  const logs = await getCompanyAuditLogs(company.companyId);

  return <AuditLogsClient companyName={company.companyName} logs={logs} />;
}
