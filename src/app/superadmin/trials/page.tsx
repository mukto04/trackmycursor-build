import React from 'react';
import { prisma } from '@/lib/prisma';
import { isTrialAutoApproveEnabled } from '@/lib/trial-approval';
import TrialsQueueManager, { type TrialRequestItem } from './TrialsQueueManager';

export const dynamic = 'force-dynamic';

export default async function TrialsPage() {
  const [requests, autoApprove] = await Promise.all([
    prisma.trialRequest.findMany({
      orderBy: { createdAt: 'desc' },
    }),
    isTrialAutoApproveEnabled(),
  ]);

  const companyIds = Array.from(
    new Set(requests.map((r) => r.companyId).filter((id): id is string => Boolean(id)))
  );

  const companies = companyIds.length
    ? await prisma.company.findMany({
        where: { id: { in: companyIds } },
        select: {
          id: true,
          plan: true,
          subscriptionStatus: true,
          payments: {
            where: { status: 'Paid', amount: { gt: 0 } },
            select: { id: true },
            take: 1,
          },
          subscriptions: {
            where: { status: 'Active' },
            select: { id: true },
            take: 1,
          },
        },
      })
    : [];

  const companyById = new Map(companies.map((c) => [c.id, c]));

  const enrichedRequests: TrialRequestItem[] = requests.map((req) => {
    let lifecycleStatus: TrialRequestItem['lifecycleStatus'] = 'PENDING';

    if (req.status === 'REJECTED') {
      lifecycleStatus = 'REJECTED';
    } else if (req.status === 'APPROVED') {
      const comp = req.companyId ? companyById.get(req.companyId) : undefined;
      const isPurchased = Boolean(
        comp &&
          (comp.payments.length > 0 ||
            comp.subscriptions.length > 0 ||
            (comp.subscriptionStatus === 'Active' && comp.plan !== 'FREE'))
      );
      lifecycleStatus = isPurchased ? 'PURCHASED' : 'FREE';
    }

    return {
      id: req.id,
      companyName: req.companyName,
      adminEmail: req.adminEmail,
      whatsappNumber: req.whatsappNumber,
      seatCount: req.seatCount,
      status: req.status,
      lifecycleStatus,
      approvedAt: req.approvedAt ? req.approvedAt.toISOString() : null,
      rejectedAt: req.rejectedAt ? req.rejectedAt.toISOString() : null,
      companyId: req.companyId,
      notes: req.notes,
      createdAt: req.createdAt.toISOString(),
    };
  });

  return (
    <div style={{ padding: '1.75rem 2rem', backgroundColor: '#0a0f1c', minHeight: '100vh', color: '#e2e8f0', width: '100%', boxSizing: 'border-box' }}>
      <TrialsQueueManager
        initialRequests={enrichedRequests}
        initialAutoApprove={autoApprove}
      />
    </div>
  );
}
