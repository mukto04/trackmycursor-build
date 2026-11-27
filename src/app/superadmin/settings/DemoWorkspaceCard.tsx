'use client';

import React, { useState } from 'react';
import { cleanupDealMirrorTestCode, resetAndSeedDemoWorkspace } from './demo-actions';

export function DemoWorkspaceCard() {
  const [seeding, setSeeding] = useState(false);
  const [cleaningTest, setCleaningTest] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleResetDemo = async () => {
    const confirmed = window.confirm(
      'This will wipe all existing data in the "trackmycursor@gmail.com" workspace (keeping its login password intact) and generate fresh 7-day realistic demo data for client previews. Continue?'
    );
    if (!confirmed) return;

    setSeeding(true);
    setStatusMessage(null);
    try {
      const res = await resetAndSeedDemoWorkspace();
      if (res.success && res.summary) {
        setStatusMessage({
          type: 'success',
          text: `Demo workspace ready! Seeded ${res.summary.employees} employees, ${res.summary.projects} projects, ${res.summary.timeEntries} time entries, ${res.summary.activityLogs} activity logs, and ${res.summary.screenshots} screenshots for trackmycursor@gmail.com.`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: res.error || 'Failed to reset demo workspace.',
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Unexpected error while resetting demo workspace.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleCleanupTestCode = async () => {
    const confirmed = window.confirm(
      'Delete the temporary test license code DM1-TEST-LIVE-9999 and any test company redeemed with it?'
    );
    if (!confirmed) return;

    setCleaningTest(true);
    setStatusMessage(null);
    try {
      const res = await cleanupDealMirrorTestCode();
      setStatusMessage({
        type: res.success ? 'success' : 'error',
        text: res.success ? (res.message || 'Test data cleaned up.') : (res.error || 'Failed to clean up test data.'),
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Unexpected error while cleaning up test code.',
      });
    } finally {
      setCleaningTest(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ fontSize: '0.9rem', color: '#cbd5e1', lineHeight: 1.65 }}>
        <div>
          <strong>Company Demo:</strong> <code style={{ color: '#34d399' }}>trackmycursor@gmail.com</code> / <code style={{ color: '#93c5fd' }}>trackmycursor</code>
        </div>
        <div>
          <strong>Employee Demo:</strong> <code style={{ color: '#34d399' }}>empoylee@trackmycursor.com</code> / <code style={{ color: '#93c5fd' }}>trackmycursor</code>
        </div>
        <div style={{ marginTop: '0.45rem', fontSize: '0.82rem', color: '#94a3b8' }}>
          Auto-resets every 1 day with fresh live data &amp; today&apos;s dates. Password changes &amp; resets are permanently locked for both demo accounts.
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleResetDemo}
          disabled={seeding || cleaningTest}
          style={{
            padding: '0.75rem 1.35rem',
            borderRadius: '10px',
            border: 'none',
            backgroundColor: seeding ? '#475569' : '#10b981',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.875rem',
            cursor: seeding || cleaningTest ? 'not-allowed' : 'pointer',
          }}
        >
          {seeding ? 'Resetting & Seeding Demo Data...' : 'Reset & Seed Demo Data (trackmycursor@gmail.com)'}
        </button>

        <button
          type="button"
          onClick={handleCleanupTestCode}
          disabled={seeding || cleaningTest}
          style={{
            padding: '0.75rem 1.25rem',
            borderRadius: '10px',
            border: '1px solid #ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            color: '#fca5a5',
            fontWeight: 700,
            fontSize: '0.875rem',
            cursor: seeding || cleaningTest ? 'not-allowed' : 'pointer',
          }}
        >
          {cleaningTest ? 'Removing Test Code...' : 'Delete Test License (DM1-TEST-LIVE-9999)'}
        </button>
      </div>

      {statusMessage && (
        <div
          style={{
            padding: '0.9rem 1.1rem',
            borderRadius: '10px',
            fontSize: '0.85rem',
            lineHeight: 1.5,
            backgroundColor: statusMessage.type === 'success' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
            border: `1px solid ${statusMessage.type === 'success' ? '#10b981' : '#ef4444'}`,
            color: statusMessage.type === 'success' ? '#6ee7b7' : '#fca5a5',
          }}
        >
          {statusMessage.text}
        </div>
      )}
    </div>
  );
}
