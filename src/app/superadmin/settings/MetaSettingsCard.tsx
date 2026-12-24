'use client';

import React, { useEffect, useState } from 'react';

interface MetaDiag {
  id: string;
  timestamp: string;
  eventName: string;
  eventId: string;
  stripeEventId?: string;
  status: string;
  httpStatus?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  testMode: boolean;
  value?: number;
  currency?: string;
  reason?: string;
}

export function MetaSettingsCard() {
  const [pixelId, setPixelId] = useState('');
  const [pixelLocked, setPixelLocked] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [tokenConfigured, setTokenConfigured] = useState(false);
  const [testEventCode, setTestEventCode] = useState('');
  const [liveEnabled, setLiveEnabled] = useState(false);
  const [liveLocked, setLiveLocked] = useState(false);
  const [diagnostics, setDiagnostics] = useState<MetaDiag[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const load = () => {
    fetch('/api/superadmin/meta', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.success) return;
        setPixelId(d.config.pixelId || '');
        setPixelLocked(Boolean(d.config.pixelLocked));
        setTokenConfigured(Boolean(d.config.accessTokenConfigured));
        setLiveLocked(Boolean(d.config.liveLocked));
        setTestEventCode(d.config.testEventCode || '');
        setLiveEnabled(Boolean(d.config.liveEnabled));
        setDiagnostics(Array.isArray(d.diagnostics) ? d.diagnostics : []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch('/api/superadmin/meta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pixelId,
          ...(accessToken.trim() ? { accessToken: accessToken.trim() } : {}),
          testEventCode,
          liveEnabled,
        }),
      });
      if (res.ok) {
        setAccessToken('');
        setMessage('Meta Pixel & CAPI settings saved.');
        load();
      } else {
        setMessage('Failed to save settings.');
      }
    } catch {
      setMessage('Network error.');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.6rem 0.75rem',
    borderRadius: '8px',
    border: '1px solid #334155',
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    fontSize: '0.875rem',
    boxSizing: 'border-box',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem', fontWeight: 600 }}>
              META_PIXEL_ID
            </label>
            <input value={pixelId} disabled={pixelLocked} onChange={(e) => setPixelId(e.target.value)} placeholder="e.g. 123456789012345" style={inputStyle} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem', fontWeight: 600 }}>
              META_TEST_EVENT_CODE (Optional)
            </label>
            <input value={testEventCode} onChange={(e) => setTestEventCode(e.target.value)} placeholder="e.g. TEST12345" style={inputStyle} />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem', fontWeight: 600 }}>
            META_CAPI_ACCESS_TOKEN {tokenConfigured ? '(Configured)' : ''}
          </label>
          <input
            type="password"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder={tokenConfigured ? 'Leave blank to keep existing token' : 'Paste Meta Conversions API access token'}
            style={inputStyle}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.85rem', color: '#cbd5e1', cursor: 'pointer' }}>
          <input type="checkbox" checked={liveEnabled} disabled={liveLocked} onChange={(e) => setLiveEnabled(e.target.checked)} />
          <span>Enable Live Conversion Delivery {liveLocked && '(disabled by deployment configuration)'}</span>
        </label>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              padding: '0.6rem 1.25rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#10b981',
              color: '#06120e',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {saving ? 'Saving...' : 'Save Meta Configuration'}
          </button>
          {message && <span style={{ fontSize: '0.82rem', color: '#34d399' }}>{message}</span>}
        </div>
      </form>

      {/* Safe Event-Delivery Diagnostics */}
      <div style={{ borderTop: '1px solid #1f2937', paddingTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#e2e8f0' }}>
            Recent CAPI Delivery Diagnostics ({diagnostics.length})
          </span>
          <button
            type="button"
            onClick={load}
            style={{ background: 'transparent', border: '1px solid #334155', color: '#94a3b8', borderRadius: '6px', padding: '0.25rem 0.6rem', fontSize: '0.75rem', cursor: 'pointer' }}
          >
            Refresh
          </button>
        </div>
        {diagnostics.length === 0 ? (
          <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>No CAPI events recorded yet.</p>
        ) : (
          <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {diagnostics.slice(0, 15).map((d) => (
              <div
                key={d.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  backgroundColor: '#0f172a',
                  border: '1px solid #1e293b',
                  fontSize: '0.76rem',
                  color: '#cbd5e1',
                }}
              >
                <span>
                  <strong style={{ color: '#fff' }}>{d.eventName}</strong> ·{' '}
                  <span style={{ color: d.status === 'sent' ? '#34d399' : d.status === 'error' ? '#f87171' : '#fbbf24' }}>
                    {d.status}
                  </span>
                  {d.testMode ? ' [TEST]' : ''}
                  {typeof d.value === 'number' ? ` · ${d.value} ${(d.currency || 'USD').toUpperCase()}` : ''}
                </span>
                <span style={{ color: '#64748b' }}>
                  {d.stripeEventId && <small title={d.eventId}>{d.stripeEventId} · </small>}
                  {d.httpStatus && <small>HTTP {d.httpStatus} · </small>}
                  {typeof d.eventsReceived === 'number' && <small>{d.eventsReceived} received · </small>}
                  {d.fbtraceId ? `trace: ${d.fbtraceId} · ` : ''}
                  {new Date(d.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
