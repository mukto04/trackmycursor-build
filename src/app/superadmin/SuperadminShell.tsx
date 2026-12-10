'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import SuperadminNotifications, { NotificationCounts } from './SuperadminNotifications';

const styles = {
  layout: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: '#0a0f1c', // Main dark background
    fontFamily: '"Inter", sans-serif',
    color: '#e2e8f0',
  },
  sidebar: {
    width: '280px',
    backgroundColor: '#0f172a', // Slightly lighter dark for sidebar
    borderRight: '1px solid #1e293b',
    display: 'flex',
    flexDirection: 'column' as const,
    padding: '1.5rem',
    flexShrink: 0,
    position: 'sticky' as const,
    top: 0,
    height: '100vh',
    overflowY: 'auto' as const,
  },
  content: {
    flex: 1,
    overflowY: 'auto' as const,
    backgroundColor: '#0a0f1c',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    marginBottom: '3rem',
  },
  brandIcon: {
    width: '40px',
    height: '40px',
    backgroundColor: '#3b82f6',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
  },
  navItem: {
    display: 'flex',
    flexDirection: 'column' as const,
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    marginBottom: '0.5rem',
    textDecoration: 'none',
    transition: 'all 0.2s',
  },
  navItemActive: {
    backgroundColor: '#3b82f6',
    color: 'white',
  },
  navItemInactive: {
    backgroundColor: 'transparent',
    color: '#94a3b8',
  },
  navTitle: {
    fontSize: '0.9rem',
    fontWeight: 700,
    marginBottom: '0.2rem',
  },
  navSubtitle: {
    fontSize: '0.7rem',
    opacity: 0.7,
  },
  logout: {
    marginTop: 'auto',
    paddingTop: '2rem',
    borderTop: '1px solid #1e293b',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    color: '#3b82f6',
    fontWeight: 600,
    fontSize: '0.875rem',
    textDecoration: 'none',
    cursor: 'pointer',
  }
};

export default function SuperadminShell({ children, name, email }: { children: React.ReactNode; name: string; email: string }) {
  const [isMobileOpen, setIsMobileOpen] = React.useState(false);
  const [counts, setCounts] = React.useState<NotificationCounts>({
    newUsers: 0,
    trials: 0,
    purchases: 0,
    dealmirror: 0,
    appsumo: 0,
    dealfuel: 0,
    total: 0,
  });
  const pathname = usePathname();

  const navLinks = [
    {
      href: '/superadmin/dashboard',
      title: 'Dashboard',
      subtitle: 'KPIs, revenue & live telemetry',
      isActive: pathname === '/superadmin/dashboard',
    },
    {
      href: '/superadmin/users',
      title: 'New Users',
      subtitle: 'Registered accounts & status',
      isActive: pathname.startsWith('/superadmin/users'),
      badge: counts.newUsers,
      badgeColor: '#facc15',
    },
    {
      href: '/superadmin/purchases',
      title: 'New Purchases',
      subtitle: 'View recent orders',
      isActive: pathname === '/superadmin/purchases',
      badge: counts.purchases,
      badgeColor: '#4ade80',
    },
    {
      href: '/superadmin/trials',
      title: 'Free Trial Requests',
      subtitle: 'Review & approve trials',
      isActive: pathname.startsWith('/superadmin/trials'),
      badge: counts.trials,
      badgeColor: '#38bdf8',
    },
    {
      href: '/superadmin',
      title: 'Manage Subscriptions',
      subtitle: 'View active & cancelled',
      isActive: pathname === '/superadmin',
    },
    {
      href: '/superadmin/tenants',
      title: 'Service Controller',
      subtitle: 'Manage Instances & DBs',
      isActive: pathname.startsWith('/superadmin/tenants'),
    },
    {
      href: '/superadmin/pricing',
      title: 'Pricing & Plans',
      subtitle: 'Seat price & plan settings',
      isActive: pathname.startsWith('/superadmin/pricing'),
    },
    {
      href: '/superadmin/dealmirror',
      title: 'DealMirror Licenses',
      subtitle: 'Manage 300 purchase codes',
      isActive: pathname.startsWith('/superadmin/dealmirror'),
      badge: counts.dealmirror,
      badgeColor: '#c084fc',
    },
    {
      href: '/superadmin/appsumo',
      title: 'AppSumo Licenses',
      subtitle: 'Manage 300 lifetime codes',
      isActive: pathname.startsWith('/superadmin/appsumo'),
      badge: counts.appsumo,
      badgeColor: '#eab308',
    },
    {
      href: '/superadmin/dealfuel',
      title: 'DealFuel Licenses',
      subtitle: 'Manage 300 lifetime codes',
      isActive: pathname.startsWith('/superadmin/dealfuel'),
      badge: counts.dealfuel,
      badgeColor: '#f97316',
    },
    {
      href: '/superadmin/settings',
      title: 'System Settings',
      subtitle: 'Change admin password',
      isActive: pathname.startsWith('/superadmin/settings'),
    },
  ];

  return (
    <div className="sa-layout">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .sa-layout {
              display: flex;
              flex-direction: column;
              min-height: 100vh;
              background-color: #0a0f1c;
              font-family: "Inter", sans-serif;
              color: #e2e8f0;
            }
            @media (min-width: 900px) {
              .sa-layout {
                flex-direction: row;
              }
            }
            .sa-sidebar {
              width: 100%;
              background-color: #0f172a;
              border-bottom: 1px solid #1e293b;
              flex-shrink: 0;
            }
            @media (min-width: 900px) {
              .sa-sidebar {
                width: 280px;
                height: 100vh;
                position: sticky;
                top: 0;
                border-bottom: none;
                border-right: 1px solid #1e293b;
                overflow-y: auto;
                scrollbar-width: none;
                -ms-overflow-style: none;
              }
              .sa-sidebar::-webkit-scrollbar {
                display: none;
              }
            }
            .sa-mobile-bar {
              display: flex;
              align-items: center;
              justify-content: space-between;
              padding: 1rem 1.25rem;
            }
            @media (min-width: 900px) {
              .sa-mobile-bar {
                display: none;
              }
            }
            .sa-nav-container {
              display: none;
              padding: 1.25rem;
              flex-direction: column;
            }
            .sa-nav-container.open {
              display: flex;
            }
            @media (min-width: 900px) {
              .sa-nav-container {
                display: flex;
                padding: 1.5rem;
                height: 100%;
              }
            }
            .sa-mobile-btn {
              display: flex;
              align-items: center;
              justify-content: center;
              min-width: 40px;
              min-height: 40px;
              border-radius: 8px;
              border: 1px solid #334155;
              background: #1e293b;
              color: #ffffff;
              cursor: pointer;
              font-size: 1.1rem;
            }
            .sa-main-content {
              flex: 1;
              min-width: 0;
              width: 100%;
              overflow-y: auto;
              background-color: #0a0f1c;
            }
          `,
        }}
      />
      
      {/* SIDEBAR */}
      <aside className="sa-sidebar">
        
        {/* Mobile Header Bar */}
        <div className="sa-mobile-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={styles.brandIcon}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </div>
            <div>
              <div style={{ fontWeight: 800, color: 'white', fontSize: '1rem' }}>Superadmin Master</div>
              <div style={{ fontSize: '0.7rem', color: '#3b82f6', fontWeight: 700 }}>Root Console</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <SuperadminNotifications onCountsUpdate={setCounts} />
            <button
              type="button"
              className="sa-mobile-btn"
              onClick={() => setIsMobileOpen(!isMobileOpen)}
              aria-label="Toggle Navigation"
            >
              {isMobileOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        <div className={`sa-nav-container ${isMobileOpen ? 'open' : ''}`}>
          {/* Brand/Profile (Desktop) with Notification Bell */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={styles.brandIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <div>
                <div style={{ fontWeight: 800, color: 'white', fontSize: '1.05rem' }}>Master</div>
                <div style={{ fontSize: '0.72rem', color: '#3b82f6', fontWeight: 700 }}>Root Access</div>
                <div title={email} style={{ marginTop: '0.2rem', maxWidth: '130px', fontSize: '0.7rem', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
                <div title={email} style={{ maxWidth: '130px', fontSize: '0.65rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{email}</div>
              </div>
            </div>
            <SuperadminNotifications onCountsUpdate={setCounts} />
          </div>

          {/* Navigation Links with Notification Badges */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            {navLinks.map((link) => (
              <Link 
                key={link.href} 
                href={link.href} 
                prefetch={false}
                onClick={() => setIsMobileOpen(false)}
                style={{
                  ...styles.navItem,
                  ...(link.isActive ? styles.navItemActive : styles.navItemInactive)
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={styles.navTitle}>{link.title}</span>
                    <span style={styles.navSubtitle}>{link.subtitle}</span>
                  </div>
                  {typeof link.badge === 'number' && link.badge > 0 && (
                    <span
                      style={{
                        backgroundColor: link.isActive ? '#ffffff' : (link.badgeColor || '#3b82f6'),
                        color: link.isActive ? '#0f172a' : '#0f172a',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        padding: '0.15rem 0.5rem',
                        borderRadius: '999px',
                        marginLeft: '0.5rem',
                        flexShrink: 0,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                      }}
                    >
                      {link.badge}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </nav>

          {/* Logout */}
          <button 
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            style={{ ...styles.logout, background: 'none', border: 'none', width: '100%', textAlign: 'left', marginTop: 'auto' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
            Secure Logout
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="sa-main-content">
        {children}
      </main>

    </div>
  );
}
