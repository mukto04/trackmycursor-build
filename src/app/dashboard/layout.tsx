import React from 'react';
import { requireEmployee } from '@/lib/employee';
import { DashboardNav } from './DashboardNav';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireEmployee('/dashboard');

  const companyName = user.company?.name || 'Sigma Workspace';
  const logoUrl = user.company?.logoUrl || null;
  const employeeName = user.name || user.email || 'Employee';
  const employeeEmail = user.email || '';
  const avatarUrl = user.avatarUrl || null;

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .emp-layout-wrapper {
          display: flex;
          min-height: 100vh;
          background-color: #f1f5f9;
          font-family: 'Inter', sans-serif;
          flex-direction: column;
        }
        @media (min-width: 768px) {
          .emp-layout-wrapper {
            flex-direction: row;
          }
        }
        .emp-main-content {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          width: 100%;
        }
        .emp-header-row {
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
          .emp-header-row {
            padding: 0 2rem;
          }
        }
        .emp-content-area {
          flex: 1;
          padding: 1.5rem;
          overflow-y: auto;
          overflow-x: hidden;
          max-width: 100vw;
        }
        @media (min-width: 768px) {
          .emp-content-area {
            padding: 2rem;
          }
        }
      `,
        }}
      />
      <div className="emp-layout-wrapper">
        <DashboardNav
          companyName={companyName}
          employeeName={employeeName}
          employeeEmail={employeeEmail}
          logoUrl={logoUrl}
          avatarUrl={avatarUrl}
        />

        <div className="emp-main-content">
          <div className="emp-header-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                Employee Portal
              </div>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: '#475569',
                  background: '#f1f5f9',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '999px',
                  border: '1px solid #e2e8f0',
                }}
              >
                Personal Workspace
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div
                style={{
                  padding: '0.45rem 0.9rem',
                  backgroundColor: '#f8fafc',
                  color: '#475569',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <span>🏢</span> {companyName}
              </div>

              <a
                href="/desktop"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.9rem',
                  backgroundColor: '#2563eb',
                  color: 'white',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  boxShadow: '0 1px 3px rgba(37,99,235,0.2)',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <span>⏱️</span> Open Web Tracker ↗
              </a>
            </div>
          </div>

          <div className="emp-content-area">
            {children}
          </div>
        </div>
      </div>
    </>
  );
}
