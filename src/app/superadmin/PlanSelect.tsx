'use client';

import React, { useTransition } from 'react';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { updateCompanyPlan } from './actions';

export default function PlanSelect({ companyId, currentPlan }: { companyId: string; currentPlan: string }) {
  const [isPending, startTransition] = useTransition();

  const handleChange = (newPlan: string) => {
    startTransition(() => {
      updateCompanyPlan(companyId, newPlan);
    });
  };

  return (
    <PremiumSelect
      theme="dark"
      size="sm"
      fullWidth={false}
      value={currentPlan}
      onChange={handleChange}
      disabled={isPending}
      style={{ minWidth: '132px' }}
      options={[
        { value: 'FREE', label: 'Free' },
        { value: 'PRO', label: 'Pro', badge: 'Popular' },
        { value: 'ENTERPRISE', label: 'Enterprise' },
      ]}
    />
  );
}
