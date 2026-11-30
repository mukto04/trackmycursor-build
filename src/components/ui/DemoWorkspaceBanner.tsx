import React from 'react';
import Link from 'next/link';

export function DemoWorkspaceBanner() {
  return (
    <div
      style={{
        background: 'linear-gradient(90deg, #064e3b 0%, #065f46 60%, #047857 100%)',
        color: '#ecfdf5',
        padding: '0.65rem 1.25rem',
        borderBottom: '1px solid rgba(16, 185, 129, 0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        fontSize: '0.82rem',
        lineHeight: 1.45,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            backgroundColor: 'rgba(16, 185, 129, 0.22)',
            border: '1px solid rgba(110, 231, 183, 0.4)',
            color: '#6ee7b7',
            padding: '0.18rem 0.6rem',
            borderRadius: '999px',
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.03em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: '#34d399',
              display: 'inline-block',
            }}
          />
          Live Demo Mode
        </span>
        <span style={{ color: '#e2e8f0' }}>
          Test the desktop tracker app, live activity, and screenshots just like a real workspace.
          <strong style={{ color: '#ffffff', marginLeft: '0.35rem' }}>
            Demo data resets automatically every day
          </strong>{' '}
          — real accounts keep all data permanently.
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
        <Link
          href="/download"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            color: '#ffffff',
            border: '1px solid rgba(255, 255, 255, 0.28)',
            padding: '0.32rem 0.75rem',
            borderRadius: '6px',
            fontSize: '0.76rem',
            fontWeight: 600,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          Download App
        </Link>
        <Link
          href="/signup"
          style={{
            backgroundColor: '#10b981',
            color: '#022c22',
            padding: '0.32rem 0.75rem',
            borderRadius: '6px',
            fontSize: '0.76rem',
            fontWeight: 700,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          Start Real Account
        </Link>
      </div>
    </div>
  );
}
