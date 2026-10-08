import React from 'react';
import { requireSuperadmin } from '@/lib/superadmin';
import SuperadminShell from '../SuperadminShell';
import PricingManager from './PricingManager';
import { getPricingData } from './actions';

export const dynamic = 'force-dynamic';

export default async function SuperadminPricingPage() {
  const admin = await requireSuperadmin('/superadmin/pricing');
  const pricingData = await getPricingData();

  return (
    <SuperadminShell name={admin.name || 'Superadmin'} email={admin.email}>
      <div style={{ padding: '2.5rem', minHeight: '100vh', backgroundColor: '#0a0f1c', color: '#e2e8f0' }}>
        <header style={{ marginBottom: '2.5rem', borderBottom: '1px solid #1e293b', paddingBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '1.8rem' }}>💰</span>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#ffffff', margin: 0, letterSpacing: '-0.02em' }}>
              Pricing & Plan Controller
            </h1>
          </div>
          <p style={{ color: '#94a3b8', margin: 0, fontSize: '0.95rem' }}>
            Control global seat pricing for SigmaTracker. Update prices in real-time without editing any code or restarting the server.
          </p>
        </header>

        <PricingManager initialData={pricingData} />
      </div>
    </SuperadminShell>
  );
}
