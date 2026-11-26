import React from 'react';
import { prisma } from '@/lib/prisma';
import { ensureDealMirrorCodesSeeded } from '@/lib/dealmirror-seed';
import DealMirrorManager from './DealMirrorManager';

export const dynamic = 'force-dynamic';

export default async function DealMirrorPage() {
  await ensureDealMirrorCodesSeeded();
  const codes = await prisma.redemptionCode.findMany({
    where: { source: 'DealMirror' },
    orderBy: [{ tier: 'asc' }, { createdAt: 'asc' }],
  });

  return (
    <div style={{ padding: '2rem', backgroundColor: '#0a0f1c', minHeight: '100vh', color: '#e2e8f0' }}>
      <DealMirrorManager initialCodes={JSON.parse(JSON.stringify(codes))} />
    </div>
  );
}
