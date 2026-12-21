'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminSidebar({
  companyName,
  adminName,
  adminEmail,
  logoUrl,
  avatarUrl,
  subscriptionStatus,
}: {
  companyName: string;
  adminName: string;
  adminEmail: string;
  logoUrl?: string | null;
  avatarUrl?: string | null;
  subscriptionStatus?: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [pendingManualCount, setPendingManualCount] = useState(0);
  const pathname = usePathname();

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  React.useEffect(() => {
    let active = true;
    const loadPending = () => {
      fetch('/api/company-admin/manual-time-requests', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { requests?: Array<{ status?: string }> } | null) => {
          if (!active || !data?.requests) return;
          setPendingManualCount(data.requests.filter((r) => r.status === 'PENDING').length);
        })
        .catch(() => {});
    };

    loadPending();
    const timer = setInterval(loadPending, 60_000);
    const onCountEvent = (e: Event) => {
      const count = (e as CustomEvent<number>).detail;
      if (typeof count === 'number') setPendingManualCount(count);
    };
    window.addEventListener('tmc-manual-requests-updated', onCountEvent);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('tmc-manual-requests-updated', onCountEvent);
    };
  }, []);

  const navItems = [
    {
      href: '/company-admin',
      label: 'Dashboard',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      ),
    },
    {
      href: '/company-admin/timesheets',
      label: 'Timesheets',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
    {
      href: '/company-admin/attendance',
      label: 'Attendance',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <path d="M9 16l2 2 4-4" />
        </svg>
      ),
    },
    {
      href: '/company-admin/timeline',
      label: 'Activity Timeline',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      ),
    },
    {
      href: '/company-admin/screenshots',
      label: 'Screenshots',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      ),
    },
    {
      href: '/company-admin/live-view',
      label: 'Live View',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="2" />
          <path d="M16.24 7.76a6 6 0 0 1 0 8.49" />
          <path d="M7.76 16.24a6 6 0 0 1 0-8.49" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
        </svg>
      ),
    },
    {
      href: '/company-admin/recordings',
      label: 'Playback',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      ),
    },
    {
      href: '/company-admin/apps',
      label: 'App Usage',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      ),
    },
    {
      href: '/company-admin/reports',
      label: 'Reports',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      ),
    },
    {
      href: '/company-admin/notes',
      label: 'Notes',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      ),
    },
    {
      href: '/company-admin/employees',
      label: 'Employees',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      href: '/company-admin/workforce',
      label: 'Workforce',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      ),
    },
    {
      href: '/company-admin/deduction-overtime',
      label: 'Deduction & Overtime',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2v20" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      ),
    },
    {
      href: '/company-admin/payroll',
      label: 'Payroll',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      ),
    },
    {
      href: '/company-admin/audit-logs',
      label: 'Audit Logs',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      ),
    },
    {
      href: '/company-admin/subscriptions',
      label: 'Subscriptions',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
          <line x1="1" y1="10" x2="23" y2="10" />
        </svg>
      ),
    },
    {
      href: '/company-admin/settings',
      label: 'Settings',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      ),
    },
  ];

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .admin-sidebar {
          width: 100%;
          background-color: #0c1512;
          border-right: 1px solid #162c23;
          color: white;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          transition: all 0.3s ease;
        }
        @media (min-width: 768px) {
          .admin-sidebar {
            width: 260px;
            height: 100vh;
            max-height: 100vh;
            position: sticky;
            top: 0;
            overflow: hidden;
          }
        }
        .admin-nav {
          display: none;
          padding: 0.75rem 0.85rem;
          flex-direction: column;
          gap: 0.25rem;
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          scrollbar-color: #1f3d30 transparent;
        }
        .admin-nav::-webkit-scrollbar {
          width: 5px;
        }
        .admin-nav::-webkit-scrollbar-thumb {
          background-color: #1f3d30;
          border-radius: 999px;
        }
        .admin-nav.open {
          display: flex;
        }
        @media (min-width: 768px) {
          .admin-nav {
            display: flex;
          }
        }
        .mobile-toggle {
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 40px;
          min-height: 40px;
          background: #142a21;
          border: 1px solid #1f3d30;
          color: #10b981;
          cursor: pointer;
          padding: 0.5rem;
          border-radius: 8px;
          font-size: 1.1rem;
          transition: all 0.15s ease;
        }
        .mobile-toggle:hover {
          background: #1a382b;
          color: #34d399;
        }
        @media (min-width: 768px) {
          .mobile-toggle {
            display: none;
          }
        }
        .nav-link {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.65rem 0.85rem;
          border-radius: 8px;
          color: #94a3b8;
          text-decoration: none;
          font-size: 0.875rem;
          font-weight: 500;
          transition: all 0.15s ease;
        }
        .nav-link:hover {
          background-color: #142a21;
          color: #ecfdf5;
        }
        .nav-link.active {
          background-color: #10b981;
          color: white;
          font-weight: 600;
          box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
        }
        .admin-logout-button {
          width: 100%;
          margin-top: 0.75rem;
          padding: 0.65rem 1rem;
          border: 1px solid #332024;
          border-radius: 8px;
          background: rgba(239, 68, 68, 0.08);
          color: #fca5a5;
          cursor: pointer;
          font-size: 0.84rem;
          font-weight: 600;
          text-align: left;
          transition: all 0.15s ease;
        }
        .admin-logout-button:hover {
          background: rgba(239, 68, 68, 0.2);
          color: #fecaca;
          border-color: #ef4444;
        }
      `,
        }}
      />
      <div className="admin-sidebar">
        <div style={{ padding: '1.25rem 1.25rem', borderBottom: '1px solid #162c23', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {logoUrl ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', overflow: 'hidden', paddingRight: '0.5rem' }}>
              <img src={logoUrl} alt={companyName} style={{ maxHeight: '38px', maxWidth: '100%', objectFit: 'contain', display: 'block' }} />
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, overflow: 'hidden', paddingRight: '0.5rem' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1rem', color: '#fff', flexShrink: 0 }}>
                {companyName.substring(0, 1).toUpperCase()}
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc', margin: 0, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{companyName}</h2>
                <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 600, marginTop: '0.15rem' }}>Workspace Admin</div>
              </div>
            </div>
          )}
          <button className="mobile-toggle" onClick={() => setIsOpen(!isOpen)} aria-label="Toggle navigation">
            {isOpen ? '✕' : '☰'}
          </button>
        </div>
        
        <nav className={`admin-nav ${isOpen ? 'open' : ''}`}>
          {navItems.map((item) => {
            const isActive = pendingHref ? pendingHref === item.href : pathname === item.href;
            return (
              <a 
                key={item.href} 
                href={item.href} 
                className={`nav-link ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setIsOpen(false);
                  if (pathname !== item.href) setPendingHref(item.href);
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: isActive ? 1 : 0.85 }}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
                {item.href === '/company-admin/timesheets' && pendingManualCount > 0 && (
                  <span
                    title={`${pendingManualCount} pending manual time request${pendingManualCount === 1 ? '' : 's'}`}
                    style={{
                      marginLeft: 'auto',
                      minWidth: '20px',
                      height: '20px',
                      padding: '0 6px',
                      borderRadius: '999px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      backgroundColor: isActive ? '#ffffff' : '#f59e0b',
                      color: isActive ? '#047857' : '#0f172a',
                      boxShadow: isActive ? 'none' : '0 2px 6px rgba(245, 158, 11, 0.4)',
                    }}
                  >
                    {pendingManualCount}
                  </span>
                )}
                {item.href === '/company-admin/subscriptions' && subscriptionStatus && (
                  <span
                    style={{
                      marginLeft: 'auto',
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.12rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : 'rgba(16,185,129,0.16)',
                      color: isActive ? '#ffffff' : '#34d399',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {subscriptionStatus}
                  </span>
                )}
              </a>
            );
          })}
        </nav>

        <div style={{ padding: '1.25rem 1.25rem', borderTop: '1px solid #162c23', display: isOpen ? 'block' : 'none' }} className="admin-nav-profile">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={adminName}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  flexShrink: 0,
                  border: '1.5px solid #10b981',
                }}
              />
            ) : (
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.875rem', flexShrink: 0 }}>
                {(adminName || adminEmail || 'AD').substring(0, 2).toUpperCase()}
              </div>
            )}
            <div style={{ overflow: 'hidden', minWidth: 0 }}>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'white', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{adminName}</div>
              <div title={adminEmail} style={{ fontSize: '0.75rem', color: '#94a3b8', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{adminEmail || 'Administrator'}</div>
            </div>
          </div>
          <button
            className="admin-logout-button"
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
          >
            Log out
          </button>
        </div>
      </div>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media (min-width: 768px) {
          .admin-nav-profile {
            display: flex !important;
            flex-direction: column;
          }
        }
      `,
        }}
      />
    </>
  );
}
