import React from 'react';
import { prisma } from '@/lib/prisma';
import { AdminSidebar } from './AdminSidebar';
import { requireAdminCompany } from '@/lib/company-admin';
import { ImpersonationBanner } from '@/components/ui/ImpersonationBanner';

export const dynamic = 'force-dynamic';

export default async function CompanyAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const adminContext = await requireAdminCompany('/company-admin');
  let company: {
    name: string;
    plan: string;
    logoUrl: string | null;
  } | null = null;
  let adminName = 'Admin';
  let adminEmail = '';
  let adminAvatarUrl: string | null = null;

  try {
    const user = await prisma.user.findUnique({
      where: { id: adminContext.userId },
      select: {
        name: true,
        email: true,
        avatarUrl: true,
        company: {
          select: {
            name: true,
            plan: true,
            logoUrl: true,
          },
        },
      },
    });

    company = user?.company || null;
    adminName = user?.name || user?.email || 'Admin';
    adminEmail = user?.email || '';
    adminAvatarUrl = user?.avatarUrl || null;
  } catch (err) {
    console.error('Failed to load company in admin layout:', err);
  }

  if (!company) {
    company = {
      name: 'Sigma Workspace',
      plan: 'Pro',
      logoUrl: null,
    };
  }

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
        />

        <div className="admin-main-content">
          {adminContext.impersonatedBy && (
            <ImpersonationBanner
              companyName={company.name}
              adminEmail={adminEmail}
              impersonatedBy={adminContext.impersonatedBy}
            />
          )}
          <div className="admin-header-row">
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>Management Console</div>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ padding: '0.5rem 1rem', backgroundColor: '#ecfdf5', color: '#10b981', border: '1px solid #d1fae5', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>
                {company.plan} Plan
              </div>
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
