'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { updateIdleTimeout } from './actions';

export function IdleTimeoutForm({ companyId, initialValue }: { companyId: string; initialValue: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [idleMinutes, setIdleMinutes] = useState(initialValue);
  const [idleStatus, setIdleStatus] = useState('');
  const [captureInterval, setCaptureInterval] = useState(5);
  const [captureLoading, setCaptureLoading] = useState(false);
  const [captureStatus, setCaptureStatus] = useState('');

  useEffect(() => {
    fetch('/api/company-admin/settings/capture-interval')
      .then(r => r.json())
      .then(d => { if (d.captureIntervalMinutes) setCaptureInterval(d.captureIntervalMinutes); })
      .catch(() => {});
  }, []);

  const handleIdleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIdleStatus('');
    startTransition(async () => {
      const res = await updateIdleTimeout(companyId, idleMinutes);
      if (res.success) {
        setIdleStatus('Saved successfully!');
        router.refresh();
      } else {
        setIdleStatus(res.error || 'Failed to update idle timeout.');
      }
      setTimeout(() => setIdleStatus(''), 3000);
    });
  };

  const handleCaptureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaptureLoading(true);
    setCaptureStatus('');
    try {
      const res = await fetch('/api/company-admin/settings/capture-interval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ captureIntervalMinutes: captureInterval }),
      });
      const data = await res.json();
      if (data.success) {
        setCaptureStatus('Saved successfully!');
        router.refresh();
      } else {
        setCaptureStatus('Failed to save.');
      }
    } catch {
      setCaptureStatus('Error saving.');
    } finally {
      setCaptureLoading(false);
      setTimeout(() => setCaptureStatus(''), 3000);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '0.75rem', border: '1px solid #cbd5e1',
    borderRadius: '6px', fontSize: '1rem',
  };
  const btnStyle: React.CSSProperties = {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.625rem 1.15rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 600,
    border: '1px solid #059669',
    cursor: 'pointer',
    alignSelf: 'flex-start',
    boxShadow: '0 1px 2px rgba(16, 185, 129, 0.2)',
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', marginTop: '0.5rem' }}>
      <form onSubmit={handleIdleSubmit} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem', padding: '1rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.25rem' }}>
            Auto-Pause Idle Timeout
          </label>
          <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.75rem', lineHeight: 1.45 }}>
            Tracker auto-pauses after this many minutes of inactivity (no mouse/keyboard). Set to 0 to disable.
          </p>
          <PremiumSelect
            theme="light"
            value={String(idleMinutes)}
            onChange={(val) => setIdleMinutes(Number(val))}
            options={[
              { value: '0', label: 'Disabled', description: 'Never auto-pause on inactivity' },
              { value: '1', label: '1 minute', description: 'Ultra-strict / testing timeout' },
              { value: '2', label: '2 minutes', description: 'Standard strict idle detection' },
              { value: '3', label: '3 minutes', description: 'Strict idle detection' },
              { value: '5', label: '5 minutes', badge: 'Recommended', description: 'Balanced default for remote teams' },
              { value: '10', label: '10 minutes', description: 'Relaxed idle detection' },
              { value: '15', label: '15 minutes', description: 'Extended idle window' },
              ...([0, 1, 2, 3, 5, 10, 15].includes(idleMinutes)
                ? []
                : [{ value: String(idleMinutes), label: `${idleMinutes} minutes`, description: 'Current custom value' }]),
            ]}
          />
        </div>
        <button type="submit" disabled={isPending} style={{ ...btnStyle, opacity: isPending ? 0.7 : 1, cursor: isPending ? 'not-allowed' : 'pointer' }}>
          {isPending ? 'Saving...' : idleStatus || 'Save Idle Timeout'}
        </button>
      </form>

      <form onSubmit={handleCaptureSubmit} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem', padding: '1rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.25rem' }}>
            Screenshot Capture Interval
          </label>
          <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.75rem', lineHeight: 1.45 }}>
            How often the desktop agent takes a screenshot during active sessions. Applies to all employees unless disabled per user.
          </p>
          <PremiumSelect
            theme="light"
            value={String(captureInterval)}
            onChange={(val) => setCaptureInterval(Number(val))}
            options={[
              { value: '3', label: 'Every 3 minutes', description: 'High frequency monitoring' },
              { value: '5', label: 'Every 5 minutes', badge: 'Recommended', description: 'Standard Trackabi / Hubstaff interval' },
              { value: '10', label: 'Every 10 minutes', description: 'Light bandwidth & storage' },
              { value: '15', label: 'Every 15 minutes', description: 'Minimal capture frequency' },
            ]}
          />
        </div>
        <button type="submit" disabled={captureLoading} style={{ ...btnStyle, opacity: captureLoading ? 0.7 : 1, cursor: captureLoading ? 'not-allowed' : 'pointer' }}>
          {captureLoading ? 'Saving...' : captureStatus || 'Save Capture Interval'}
        </button>
      </form>
    </div>
  );
}
