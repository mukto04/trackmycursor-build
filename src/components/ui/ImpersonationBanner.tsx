'use client';

import React, { useState } from 'react';

export function ImpersonationBanner({
  companyName,
  adminEmail,
  impersonatedBy,
}: {
  companyName: string;
  adminEmail: string;
  impersonatedBy: string;
}) {
  const [exiting, setExiting] = useState(false);

  const handleExit = async () => {
    setExiting(true);
    try {
      const res = await fetch('/api/superadmin/impersonate/exit', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.redirectTo) {
        window.location.href = data.redirectTo;
        return;
      }
      alert(data.error || 'Could not restore Superadmin session.');
    } catch {
      alert('Network error returning to Superadmin.');
    } finally {
      setExiting(false);
    }
  };

  return (
    <div
      style={{
        background: 'linear-gradient(90deg, #064e3b 0%, #059669 50%, #064e3b 100%)',
        color: '#ffffff',
        padding: '0.6rem 1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        flexWrap: 'wrap',
        borderBottom: '1px solid rgba(167, 243, 208, 0.3)',
        fontSize: '0.84rem',
        position: 'sticky',
        top: 0,
        zIndex: 999,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <span
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.2)',
            padding: '0.18rem 0.6rem',
            borderRadius: '999px',
            fontWeight: 700,
            fontSize: '0.72rem',
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
          }}
        >
          🛡️ Support Access Mode
        </span>
        <span>
          Viewing <strong>{companyName}</strong> ({adminEmail}) as Superadmin ({impersonatedBy})
        </span>
      </div>

      <button
        type="button"
        disabled={exiting}
        onClick={handleExit}
        style={{
          backgroundColor: '#ffffff',
          color: '#065f46',
          border: 'none',
          borderRadius: '8px',
          padding: '0.38rem 0.9rem',
          fontSize: '0.8rem',
          fontWeight: 700,
          cursor: exiting ? 'wait' : 'pointer',
          whiteSpace: 'nowrap',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
        }}
      >
        {exiting ? 'Returning...' : '← Return to Superadmin'}
      </button>
    </div>
  );
}
