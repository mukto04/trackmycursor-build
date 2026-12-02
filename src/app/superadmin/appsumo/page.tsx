import React from 'react';
import { prisma } from '@/lib/prisma';
import { ensureAppSumoCodesSeeded } from '@/lib/appsumo-seed';
import DealMirrorManager from '../dealmirror/DealMirrorManager';
import AppSumoConfigCard from './AppSumoConfigCard';

export const dynamic = 'force-dynamic';

export default async function AppSumoPage() {
  await ensureAppSumoCodesSeeded();
  const [codes, appSumoSettings] = await Promise.all([
    prisma.redemptionCode.findMany({
      where: { source: 'AppSumo' },
      orderBy: [{ tier: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.setting.findMany({
      where: { key: { in: ['appsumo_private_key', 'appsumo_client_id', 'appsumo_client_secret'] } },
    }),
  ]);
  const settingKeys = new Set(appSumoSettings.filter((s) => s.value.trim()).map((s) => s.key));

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
      <AppSumoConfigCard
        hasPrivateKey={settingKeys.has('appsumo_private_key') || Boolean(process.env.APPSUMO_WEBHOOK_SECRET)}
        hasClientId={settingKeys.has('appsumo_client_id') || Boolean(process.env.APPSUMO_CLIENT_ID)}
        hasClientSecret={settingKeys.has('appsumo_client_secret') || Boolean(process.env.APPSUMO_CLIENT_SECRET)}
      />
      <DealMirrorManager initialCodes={JSON.parse(JSON.stringify(enriched))} partner="AppSumo" />
    </div>
  );
}
