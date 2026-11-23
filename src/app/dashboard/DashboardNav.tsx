'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function DashboardNav({
  companyName,
  employeeName,
  employeeEmail,
  logoUrl,
  avatarUrl,
}: {
  companyName: string;
  employeeName: string;
  employeeEmail: string;
  logoUrl?: string | null;
  avatarUrl?: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const navItems = [
    { href: '/dashboard', icon: '📊', label: 'Dashboard' },
    { href: '/dashboard/timesheets', icon: '⏱️', label: 'Timesheets' },
    { href: '/dashboard/screenshots', icon: '📸', label: 'Screenshots' },
    { href: '/dashboard/reports', icon: '📈', label: 'Reports' },
    { href: '/dashboard/settings', icon: '⚙️', label: 'Settings' },
  ];

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .emp-sidebar {
          width: 100%;
          background-color: #0f172a;
          color: white;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          transition: all 0.3s ease;
        }
        @media (min-width: 768px) {
          .emp-sidebar {
            width: 260px;
            height: 100vh;
            position: sticky;
            top: 0;
          }
        }
        .emp-nav {
          display: none;
          padding: 1rem;
          flex-direction: column;
          gap: 0.5rem;
          flex: 1;
        }
        .emp-nav.open {
          display: flex;
        }
        @media (min-width: 768px) {
          .emp-nav {
            display: flex;
          }
        }
        .emp-mobile-toggle {
          display: block;
          background: none;
          border: 1px solid #334155;
          color: white;
          cursor: pointer;
          padding: 0.5rem 0.75rem;
          border-radius: 6px;
        }
        @media (min-width: 768px) {
          .emp-mobile-toggle {
            display: none;
          }
        }
        .emp-nav-link {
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
        .emp-nav-link:hover {
          background-color: #1e293b;
          color: white;
        }
        .emp-nav-link.active {
          background-color: #14b268;
          color: white;
        }
        .emp-logout-button {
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
          transition: all 0.2s ease;
        }
        .emp-logout-button:hover {
          background: #1e293b;
          color: #fecaca;
          border-color: #ef4444;
        }
        @media (min-width: 768px) {
          .emp-nav-profile {
            display: flex !important;
            flex-direction: column;
          }
        }
      `,
        }}
      />
      <div className="emp-sidebar">
        {/* Brand / Company Logo Section */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {logoUrl ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', overflow: 'hidden', paddingRight: '0.5rem' }}>
              <img
                src={logoUrl}
                alt={companyName}
                style={{ maxHeight: '40px', maxWidth: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, overflow: 'hidden', paddingRight: '0.5rem' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'linear-gradient(135deg, #14b268, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 800, fontSize: '0.9rem', flexShrink: 0 }}>
                {companyName.substring(0, 1).toUpperCase()}
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc', margin: 0, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                  {companyName}
                </h2>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                  Employee Portal
                </div>
              </div>
            </div>
          )}
          <button className="emp-mobile-toggle" onClick={() => setIsOpen(!isOpen)} aria-label="Toggle Navigation">
            {isOpen ? '✕' : '☰'}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className={`emp-nav ${isOpen ? 'open' : ''}`}>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={`emp-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setIsOpen(false)}
              >
                <span>{item.icon}</span> {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User Profile & Logout at Bottom */}
        <div style={{ padding: '1.25rem 1.5rem', borderTop: '1px solid #1e293b', display: isOpen ? 'block' : 'none' }} className="emp-nav-profile">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={employeeName}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  flexShrink: 0,
                  border: '1.5px solid #3b82f6',
                }}
              />
            ) : (
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: '#14b268',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                  color: 'white',
                  flexShrink: 0,
                }}
              >
                {(employeeName || employeeEmail || 'EM').substring(0, 2).toUpperCase()}
              </div>
            )}
            <div style={{ overflow: 'hidden', minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  color: 'white',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {employeeName}
              </div>
              <div
                title={employeeEmail}
                style={{
                  fontSize: '0.725rem',
                  color: '#94a3b8',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {employeeEmail || 'Employee'}
              </div>
            </div>
          </div>
          <button
            className="emp-logout-button"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Log out</span>
          </button>
        </div>
      </div>
    </>
  );
}
