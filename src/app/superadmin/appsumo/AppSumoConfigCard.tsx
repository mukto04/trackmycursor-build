'use client';

import React, { useState } from 'react';

interface Props {
  hasPrivateKey: boolean;
  hasClientId: boolean;
  hasClientSecret: boolean;
}

export default function AppSumoConfigCard({ hasPrivateKey, hasClientId, hasClientSecret }: Props) {
  const [privateKey, setPrivateKey] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch('/api/superadmin/appsumo/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ privateKey, clientId, clientSecret }),
      });
      if (!res.ok) throw new Error('Failed to save');
      setPrivateKey('');
      setClientId('');
      setClientSecret('');
      setStatus('Saved AppSumo Licensing credentials successfully.');
    } catch {
      setStatus('Error saving credentials.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        marginBottom: '1.5rem',
        padding: '1.25rem',
        borderRadius: '12px',
        background: '#111827',
        border: '1px solid #1f2937',
      }}
    >
      <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.5rem', color: '#f8fafc' }}>
        AppSumo Licensing Webhook &amp; OAuth Configuration
      </h2>
      <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.75rem' }}>
        Webhook URL: <code style={{ color: '#34d399' }}>https://trackmycursor.com/api/appsumo/webhook</code> &nbsp;|&nbsp;
        OAuth Redirect URL: <code style={{ color: '#34d399' }}>https://trackmycursor.com/appsumo/callback</code>
      </p>

      <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>
            Private Key {hasPrivateKey ? <span style={{ color: '#34d399' }}>(Saved ✓)</span> : <span style={{ color: '#f87171' }}>(Missing)</span>}
          </label>
          <input
            type="password"
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            placeholder={hasPrivateKey ? '•••••••• (leave blank to keep)' : 'Paste AppSumo Private Key'}
            style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', background: '#0a0f1c', border: '1px solid #334155', color: '#f8fafc', fontSize: '0.85rem' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>
            OAuth Client ID {hasClientId ? <span style={{ color: '#34d399' }}>(Saved ✓)</span> : <span style={{ color: '#f87171' }}>(Missing — Required for OAuth)</span>}
          </label>
          <input
            type="text"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder={hasClientId ? 'Saved (leave blank to keep)' : 'Paste Client ID'}
            style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', background: '#0a0f1c', border: '1px solid #334155', color: '#f8fafc', fontSize: '0.85rem' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>
            OAuth Client Secret {hasClientSecret ? <span style={{ color: '#34d399' }}>(Saved ✓)</span> : <span style={{ color: '#f87171' }}>(Missing — Required for OAuth)</span>}
          </label>
          <input
            type="password"
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
            placeholder={hasClientSecret ? '•••••••• (leave blank to keep)' : 'Paste Client Secret'}
            style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', background: '#0a0f1c', border: '1px solid #334155', color: '#f8fafc', fontSize: '0.85rem' }}
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          style={{
            padding: '9px 16px',
            borderRadius: '8px',
            background: '#10b981',
            color: '#06100c',
            fontWeight: 700,
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.85rem',
          }}
        >
          {saving ? 'Saving...' : 'Save AppSumo Keys'}
        </button>
      </form>
      {status && <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#34d399' }}>{status}</p>}
    </div>
  );
}
