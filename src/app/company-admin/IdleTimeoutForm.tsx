'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { updateIdleTimeout } from './actions';

export function IdleTimeoutForm({ companyId, initialValue }: { companyId: string; initialValue: number }) {
  const [isPending, startTransition] = useTransition();
  const [idleMinutes, setIdleMinutes] = useState(initialValue);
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
    startTransition(async () => {
      const res = await updateIdleTimeout(companyId, idleMinutes);
      if (res.success) alert('Idle Timeout updated successfully!');
      else alert('Failed to update idle timeout.');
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
      if (data.success) setCaptureStatus('Saved!');
      else setCaptureStatus('Failed to save.');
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
    backgroundColor: '#3b82f6', color: 'white', padding: '0.75rem',
    borderRadius: '6px', fontWeight: 600, border: 'none', cursor: 'pointer',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', marginTop: '1rem' }}>
      <form onSubmit={handleIdleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
            Auto-Pause Idle Timeout
          </label>
          <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '1rem' }}>
            Tracker auto-pauses after this many minutes of inactivity (no mouse/keyboard). Set to 0 to disable.
          </p>
          <select value={idleMinutes} onChange={e => setIdleMinutes(Number(e.target.value))} style={inputStyle}>
            <option value={0}>Disabled</option>
            <option value={3}>3 minutes</option>
            <option value={5}>5 minutes</option>
            <option value={10}>10 minutes</option>
          </select>
        </div>
        <button type="submit" disabled={isPending} style={{ ...btnStyle, opacity: isPending ? 0.7 : 1, cursor: isPending ? 'not-allowed' : 'pointer' }}>
          {isPending ? 'Saving...' : 'Save Idle Timeout'}
        </button>
      </form>

      <form onSubmit={handleCaptureSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
            Screenshot Capture Interval
          </label>
          <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '1rem' }}>
            How often the desktop agent takes a screenshot during active sessions. Applies to all employees unless screenshots are disabled for a specific user.
          </p>
          <select value={captureInterval} onChange={e => setCaptureInterval(Number(e.target.value))} style={inputStyle}>
            <option value={3}>Every 3 minutes</option>
            <option value={5}>Every 5 minutes</option>
            <option value={10}>Every 10 minutes</option>
            <option value={15}>Every 15 minutes</option>
          </select>
        </div>
        <button type="submit" disabled={captureLoading} style={{ ...btnStyle, opacity: captureLoading ? 0.7 : 1, cursor: captureLoading ? 'not-allowed' : 'pointer' }}>
          {captureLoading ? 'Saving...' : captureStatus || 'Save Capture Interval'}
        </button>
      </form>
    </div>
  );
}
