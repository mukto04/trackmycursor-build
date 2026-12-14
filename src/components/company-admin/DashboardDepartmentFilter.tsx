'use client';

import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import type { DepartmentItem } from '@/lib/company-departments';

export function DashboardDepartmentFilter({
  departments,
  selectedDepartmentId,
}: {
  departments: DepartmentItem[];
  selectedDepartmentId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (departments.length === 0) return null;

  return (
    <div style={{ minWidth: '185px', opacity: isPending ? 0.7 : 1 }}>
      <PremiumSelect
        theme="light"
        size="sm"
        searchable={departments.length >= 6}
        searchPlaceholder="Search department..."
        value={selectedDepartmentId}
        onChange={(val) => {
          startTransition(() => {
            if (!val) {
              router.push('/company-admin');
            } else {
              router.push(`/company-admin?department=${encodeURIComponent(val)}`);
            }
          });
        }}
        options={[
          { value: '', label: 'All Departments' },
          ...departments.map((d) => ({ value: d.id, label: d.name })),
          { value: 'unassigned', label: 'Unassigned' },
        ]}
      />
    </div>
  );
}
