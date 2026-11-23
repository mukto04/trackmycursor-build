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
}: {
  companyName: string;
  adminName: string;
  adminEmail: string;
  logoUrl?: string | null;
  avatarUrl?: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const navItems = [
    { href: '/company-admin', icon: '📊', label: 'Dashboard' },
    { href: '/company-admin/timesheets', icon: '⏱️', label: 'Timesheets' },
    { href: '/company-admin/screenshots', icon: '📸', label: 'Screenshots' },
    { href: '/company-admin/apps', icon: '💻', label: 'App Usage' },
    { href: '/company-admin/reports', icon: '📈', label: 'Reports' },
    { href: '/company-admin/employees', icon: '👥', label: 'Employees' },
    { href: '/company-admin/subscriptions', icon: '💳', label: 'Subscriptions' },
    { href: '/company-admin/settings', icon: '⚙️', label: 'Settings' },
  ];

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .admin-sidebar {
          width: 100%;
          background-color: #0f172a;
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
            position: sticky;
            top: 0;
          }
        }
        .admin-nav {
          display: none;
          padding: 1rem;
          flex-direction: column;
          gap: 0.5rem;
          flex: 1;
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
          min-width: 42px;
          min-height: 42px;
          background: #1e293b;
          border: 1px solid #334155;
          color: white;
          cursor: pointer;
          padding: 0.5rem;
          border-radius: 8px;
          font-size: 1.1rem;
          transition: all 0.15s ease;
        }
        .mobile-toggle:hover {
          background: #334155;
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
          padding: 0.75rem 1rem;
          border-radius: 8px;
          color: #cbd5e1;
          text-decoration: none;
          font-size: 0.875rem;
          font-weight: 500;
          transition: all 0.2s ease;
        }
        .nav-link:hover {
          background-color: #1e293b;
          color: white;
        }
        .nav-link.active {
          background-color: #14b268;
          color: white;
        }
        .admin-logout-button {
          width: 100%;
          margin-top: 0.75rem;
          padding: 0.7rem 1rem;
          border: 1px solid #334155;
          border-radius: 8px;
          background: transparent;
          color: #fca5a5;
          cursor: pointer;
          font-size: 0.875rem;
          font-weight: 700;
          text-align: left;
        }
        .admin-logout-button:hover {
          background: #1e293b;
          color: #fecaca;
        }
      `,
        }}
      />
      <div className="admin-sidebar">
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {logoUrl ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', overflow: 'hidden', paddingRight: '0.5rem' }}>
              <img src={logoUrl} alt={companyName} style={{ maxHeight: '40px', maxWidth: '100%', objectFit: 'contain', display: 'block' }} />
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, overflow: 'hidden', paddingRight: '0.5rem' }}>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#f8fafc', margin: 0, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{companyName}</h2>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>Workspace Admin</div>
              </div>
            </div>
          )}
          <button className="mobile-toggle" onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? '✕' : '☰'}
          </button>
        </div>
        
        <nav className={`admin-nav ${isOpen ? 'open' : ''}`}>
          {navItems.map(item => {
            const isActive = pathname === item.href;
            return (
              <Link 
                key={item.href} 
                href={item.href} 
                prefetch={false}
                className={`nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setIsOpen(false)}
              >
                <span>{item.icon}</span> {item.label}
              </Link>
            );
          })}
        </nav>

        <div style={{ padding: '1.25rem 1.5rem', borderTop: '1px solid #1e293b', display: isOpen ? 'block' : 'none' }} className="admin-nav-profile">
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
