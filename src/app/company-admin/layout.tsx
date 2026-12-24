import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import '../brand.css';
import { AdminSidebar } from './AdminSidebar';
import { getAdminShellData, requireAdminCompany } from '@/lib/company-admin';
import { ImpersonationBanner } from '@/components/ui/ImpersonationBanner';
import { DemoWorkspaceBanner } from '@/components/ui/DemoWorkspaceBanner';
import { isDemoProtectedEmail } from '@/lib/demo-workspace';
import { getSubscriptionStatusMeta } from '@/lib/subscription-status';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Management Console',
  robots: { index: false, follow: false },
};

export default async function CompanyAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const adminContext = await requireAdminCompany('/company-admin', false);
  const shell = await getAdminShellData();
  const user = shell?.user;

  const company: any = user?.company || {
    name: 'Sigma Workspace',
    plan: 'Pro',
    logoUrl: null,
    subscriptionStatus: 'Active',
    subscriptions: [],
  };
  const adminName = user?.name || user?.email || 'Admin';
  const adminEmail = user?.email || '';
  const adminAvatarUrl: string | null = user?.avatarUrl || null;

  const latestSub = (company as any)?.subscriptions?.[0];
  const subStatus = latestSub?.status || (company as any)?.subscriptionStatus || 'Active';
  const statusMeta = getSubscriptionStatusMeta(subStatus);

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .admin-layout-wrapper {
          display: flex;
          min-height: 100vh;
          background-color: #f1f5f9;
          font-family: 'Inter', sans-serif;
          flex-direction: column;
        }
        @media (min-width: 768px) {
          .admin-layout-wrapper {
            flex-direction: row;
          }
        }
        .admin-main-content {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          width: 100%;
        }
        .admin-header-row {
          min-height: 72px;
          background-color: white;
          border-bottom: 1px solid #e2e8f0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem 1.5rem;
          flex-wrap: wrap;
          gap: 1rem;
        }
        @media (min-width: 768px) {
          .admin-header-row {
            padding: 0 2rem;
          }
        }
        .admin-content-area {
          flex: 1;
          padding: 1.5rem;
          overflow-y: auto;
          overflow-x: hidden;
          max-width: 100vw;
        }
        @media (min-width: 768px) {
          .admin-content-area {
            padding: 2rem;
          }
        }
        @media (max-width: 640px) {
          .admin-content-area {
            padding: 1rem 0.75rem;
          }
          .admin-header-row {
            padding: 0.75rem 1rem;
            min-height: 56px;
          }
        }
      `,
        }}
      />
      <div className="admin-layout-wrapper">
        <AdminSidebar
          companyName={company.name}
          adminName={adminName}
          adminEmail={adminEmail}
          logoUrl={company.logoUrl}
          avatarUrl={adminAvatarUrl}
          subscriptionStatus={subStatus}
        />

        <div className="admin-main-content">
          {adminContext.impersonatedBy && (
            <ImpersonationBanner
              companyName={company.name}
              adminEmail={adminEmail}
              impersonatedBy={adminContext.impersonatedBy}
            />
          )}
          {(isDemoProtectedEmail(adminEmail) || company.name === 'TrackMyCursor Demo') && (
            <DemoWorkspaceBanner />
          )}
          <div className="admin-header-row">
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>Management Console</div>
            <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ padding: '0.45rem 0.85rem', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #d1fae5', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 700 }}>
                {company.plan === 'DEALMIRROR_T1'
                  ? 'DealMirror Tier 1'
                  : company.plan === 'DEALMIRROR_T2'
                  ? 'DealMirror Tier 2'
                  : company.plan === 'DEALMIRROR_T3'
                  ? 'DealMirror Tier 3'
                  : company.plan === 'APPSUMO_T1'
                  ? 'AppSumo Tier 1'
                  : company.plan === 'APPSUMO_T2'
                  ? 'AppSumo Tier 2'
                  : company.plan === 'APPSUMO_T3'
                  ? 'AppSumo Tier 3'
                  : `${company.plan} Plan`}
              </div>
              <Link
                href="/company-admin/subscriptions"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.45rem 0.9rem',
                  backgroundColor: statusMeta.bg,
                  color: statusMeta.color,
                  border: `1px solid ${statusMeta.border}`,
                  borderRadius: '99px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                }}
                title="Manage Subscription"
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: statusMeta.dot, display: 'inline-block' }} />
                <span>Subscription: {statusMeta.label}</span>
              </Link>
            </div>
          </div>
          <div className="admin-content-area">
            {children}
          </div>
        </div>
      </div>
    </>
  );
}
