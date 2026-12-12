import React from 'react';
import { requireAdminCompany } from '@/lib/company-admin';
import NotesClient from './NotesClient';

export const dynamic = 'force-dynamic';

export default async function CompanyNotesPage() {
  const company = await requireAdminCompany('/company-admin/notes');
  return <NotesClient companyName={company.companyName} />;
}
