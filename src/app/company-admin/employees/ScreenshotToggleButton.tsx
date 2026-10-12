'use client';

import React, { useState } from 'react';

interface Props {
  userId: string;
  initialEnabled: boolean;
  employeeName: string;
}

export default function ScreenshotToggleButton({ userId, initialEnabled, employeeName }: Props) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [loading, setLoading] = useState(false);

  const toggle = async () => {
    const nextState = !enabled;
    const confirmMsg = nextState
      ? `Enable screenshot tracking for ${employeeName}?`
      : `Disable screenshot tracking for ${employeeName}? The desktop app will not take any screenshots for this employee.`;

    if (!confirm(confirmMsg)) return;

    setLoading(true);
    try {
      const res = await fetch('/api/company-admin/employees/toggle-screenshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, enabled: nextState }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEnabled(nextState);
      } else {
        alert(data.error || 'Failed to update screenshot setting.');
      }
    } catch {
      alert('Network error. Could not update screenshot setting.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={loading}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '0.25rem 0.65rem',
        borderRadius: '999px',
        fontSize: '0.75rem',
        fontWeight: 600,
        border: 'none',
        cursor: loading ? 'not-allowed' : 'pointer',
        backgroundColor: enabled ? '#f0fdf4' : '#fef2f2',
        color: enabled ? '#16a34a' : '#dc2626',
        transition: 'all 0.15s ease',
        opacity: loading ? 0.6 : 1,
      }}
      title={enabled ? 'Click to disable screenshots for this employee' : 'Click to enable screenshots for this employee'}
    >
      <span
        style={{
          width: '7px',
          height: '7px',
          borderRadius: '50%',
          backgroundColor: enabled ? '#22c55e' : '#ef4444',
          display: 'inline-block',
        }}
      />
      {loading ? 'Updating...' : enabled ? 'Screenshots ON' : 'Screenshots OFF'}
    </button>
  );
}
