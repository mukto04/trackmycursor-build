import React from 'react';
import { prisma } from '@/lib/prisma';
import TrialsQueueManager from './TrialsQueueManager';

export const dynamic = 'force-dynamic';

export default async function TrialsPage() {
  const requests = await prisma.trialRequest.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div style={{ padding: '1.75rem 2rem', backgroundColor: '#0a0f1c', minHeight: '100vh', color: '#e2e8f0', width: '100%', boxSizing: 'border-box' }}>
      <TrialsQueueManager initialRequests={JSON.parse(JSON.stringify(requests))} />
    </div>
  );
}
