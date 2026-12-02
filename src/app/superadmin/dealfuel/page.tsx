import React from 'react';
import { prisma } from '@/lib/prisma';
import { ensureDealFuelCodesSeeded } from '@/lib/dealfuel-seed';
import DealMirrorManager from '../dealmirror/DealMirrorManager';

export const dynamic = 'force-dynamic';

export default async function DealFuelPage() {
  await ensureDealFuelCodesSeeded();
  const codes = await prisma.redemptionCode.findMany({
    where: { source: 'DealFuel' },
    orderBy: [{ tier: 'asc' }, { createdAt: 'asc' }],
  });

  const companyIds = codes.map((c) => c.companyId).filter((id): id is string => Boolean(id));
  const companies = companyIds.length
    ? await prisma.company.findMany({
        where: { id: { in: companyIds } },
        select: { id: true, subscriptionStatus: true },
      })
    : [];
  const statusMap = new Map(companies.map((c) => [c.id, c.subscriptionStatus]));

  const enriched = codes.map((c) => ({
    ...c,
    companyStatus: c.companyId ? statusMap.get(c.companyId) || null : null,
  }));

  return (
    <div style={{ padding: '2rem', backgroundColor: '#0a0f1c', minHeight: '100vh', color: '#e2e8f0' }}>
      <DealMirrorManager initialCodes={JSON.parse(JSON.stringify(enriched))} partner="DealFuel" />
    </div>
  );
}
