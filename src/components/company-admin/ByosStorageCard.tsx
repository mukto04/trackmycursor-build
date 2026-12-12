'use client';

import React, { useEffect, useState } from 'react';
import type { ByosProvider, PublicByosConfig } from '@/lib/byos-storage';
import { PremiumSelect } from '@/components/ui/PremiumSelect';

const PROVIDERS: Array<{ value: ByosProvider; label: string; endpointHint: string; regionHint: string }> = [
  { value: 'r2', label: 'Cloudflare R2', endpointHint: 'https://<account-id>.r2.cloudflarestorage.com', regionHint: 'auto' },
  { value: 's3', label: 'Amazon AWS S3', endpointHint: 'https://s3.us-east-1.amazonaws.com', regionHint: 'us-east-1' },
  { value: 'spaces', label: 'DigitalOcean Spaces', endpointHint: 'https://nyc3.digitaloceanspaces.com', regionHint: 'nyc3' },
  { value: 'wasabi', label: 'Wasabi Cloud', endpointHint: 'https://s3.us-east-1.wasabisys.com', regionHint: 'us-east-1' },
  { value: 'b2', label: 'Backblaze B2', endpointHint: 'https://s3.us-west-004.backblazeb2.com', regionHint: 'us-west-004' },
  { value: 'minio', label: 'MinIO / Self-Hosted Server', endpointHint: 'https://storage.yourcompany.com', regionHint: 'us-east-1' },
];

export function ByosStorageCard() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState<ByosProvider>('r2');
  const [endpoint, setEndpoint] = useState('');
  const [bucket, setBucket] = useState('');
  const [region, setRegion] = useState('auto');
  const [accessKeyId, setAccessKeyId] = useState('');
  const [secretAccessKey, setSecretAccessKey] = useState('');
  const [hasSecretKey, setHasSecretKey] = useState(false);
  const [keyPrefix, setKeyPrefix] = useState('trackmycursor');

  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/company-admin/byos', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { config?: PublicByosConfig } | null) => {
        if (!active || !data?.config) return;
        const c = data.config;
        setEnabled(c.enabled);
        setProvider(c.provider);
        setEndpoint(c.endpoint);
        setBucket(c.bucket);
        setRegion(c.region || 'auto');
        setAccessKeyId(c.accessKeyId);
        setHasSecretKey(c.hasSecretKey);
        setKeyPrefix(c.keyPrefix || 'trackmycursor');
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentProvider = PROVIDERS.find((p) => p.value === provider) || PROVIDERS[0];

  const handleAction = async (action: 'test' | 'save' | 'disconnect' | 'backup-now') => {
    setStatusMsg(null);
    if (action === 'test') setTesting(true);
    if (action === 'save' || action === 'disconnect') setSaving(true);
    if (action === 'backup-now') setBackingUp(true);

    try {
      const res = await fetch('/api/company-admin/byos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          enabled: true,
          provider,
          endpoint,
          bucket,
          region,
          accessKeyId,
          secretAccessKey: secretAccessKey || undefined,
          keyPrefix,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        config?: PublicByosConfig;
        backupKey?: string;
        counts?: { employees: number; timeEntries: number; activityLogs: number };
      };

      if (!res.ok || !data.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Operation failed. Please check credentials.' });
        return;
      }

      if (action === 'disconnect') {
        setEnabled(false);
        setEndpoint('');
        setBucket('');
        setAccessKeyId('');
        setSecretAccessKey('');
        setHasSecretKey(false);
        setStatusMsg({ type: 'ok', text: 'Custom Cloud Storage disconnected. Reverted to default 45-day storage.' });
      } else if (action === 'save' && data.config) {
        setEnabled(data.config.enabled);
        setHasSecretKey(data.config.hasSecretKey);
        setSecretAccessKey('');
        setStatusMsg({ type: 'ok', text: data.message || 'Custom Cloud Storage connected & active!' });
      } else if (action === 'backup-now') {
        setStatusMsg({
          type: 'ok',
          text: `Full company data backed up to ${data.backupKey} (${data.counts?.timeEntries ?? 0} timesheets, ${data.counts?.activityLogs ?? 0} activity logs).`,
        });
      } else {
        setStatusMsg({ type: 'ok', text: data.message || 'Connection verified!' });
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error. Please try again.' });
    } finally {
      setTesting(false);
      setSaving(false);
      setBackingUp(false);
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: enabled ? '1px solid #86efac' : '1px solid #e2e8f0',
        padding: '1.5rem',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
              Custom Cloud Storage (BYOS)
            </h2>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '3px 10px',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 700,
                backgroundColor: enabled ? '#ecfdf5' : '#f1f5f9',
                color: enabled ? '#047857' : '#64748b',
                border: enabled ? '1px solid #86efac' : '1px solid #cbd5e1',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: enabled ? '#10b981' : '#94a3b8',
                }}
              />
              {enabled ? 'Connected' : 'Not Connected'}
            </span>
          </div>
          <p style={{ margin: '0.3rem 0 0', fontSize: '0.84rem', color: '#64748b', lineHeight: 1.5 }}>
            Connect your own <strong>AWS S3, Cloudflare R2, DigitalOcean Spaces, Wasabi, Backblaze B2, or self-hosted MinIO</strong> server.
            All new screenshots are saved directly to your private bucket with <strong>no 45-day auto-delete</strong>, and you can back up all timesheets &amp; activity logs to your server anytime.
          </p>
        </div>
      </div>

      {loading ? (
        <div style={{ fontSize: '0.84rem', color: '#64748b' }}>Loading storage configuration...</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Cloud Provider</label>
              <PremiumSelect
                value={provider}
                onChange={(val) => {
                  const next = val as ByosProvider;
                  setProvider(next);
                  const found = PROVIDERS.find((p) => p.value === next);
                  if (found) setRegion(found.regionHint);
                }}
                options={PROVIDERS.map((p) => ({
                  value: p.value,
                  label: p.label,
                }))}
              />
            </div>

            <div>
              <label style={labelStyle}>Bucket Name</label>
              <input
                type="text"
                placeholder="e.g. my-company-tracker-backups"
                value={bucket}
                onChange={(e) => setBucket(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Region</label>
              <input
                type="text"
                placeholder={currentProvider.regionHint}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Folder Prefix (Optional)</label>
              <input
                type="text"
                placeholder="trackmycursor"
                value={keyPrefix}
                onChange={(e) => setKeyPrefix(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>S3 Endpoint URL</label>
            <input
              type="url"
              placeholder={currentProvider.endpointHint}
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Access Key ID</label>
              <input
                type="text"
                placeholder="AKIA... or R2 Access Key ID"
                value={accessKeyId}
                onChange={(e) => setAccessKeyId(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>
                Secret Access Key {hasSecretKey && <span style={{ color: '#059669' }}>(Saved · leave blank to keep)</span>}
              </label>
              <input
                type="password"
                placeholder={hasSecretKey ? '••••••••••••••••••••' : 'Paste Secret Access Key'}
                value={secretAccessKey}
                onChange={(e) => setSecretAccessKey(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {statusMsg && (
            <div
              style={{
                padding: '0.65rem 0.9rem',
                borderRadius: '10px',
                fontSize: '0.82rem',
                fontWeight: 600,
                backgroundColor: statusMsg.type === 'ok' ? '#ecfdf5' : '#fef2f2',
                color: statusMsg.type === 'ok' ? '#047857' : '#dc2626',
                border: statusMsg.type === 'ok' ? '1px solid #86efac' : '1px solid #fecaca',
              }}
            >
              {statusMsg.text}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
            <button
              type="button"
              disabled={testing || saving}
              onClick={() => void handleAction('test')}
              style={{
                padding: '0.55rem 1rem',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#334155',
                fontSize: '0.83rem',
                fontWeight: 700,
                cursor: testing ? 'wait' : 'pointer',
              }}
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </button>

            <button
              type="button"
              disabled={saving || testing}
              onClick={() => void handleAction('save')}
              style={{
                padding: '0.55rem 1.15rem',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#14b268',
                color: '#ffffff',
                fontSize: '0.83rem',
                fontWeight: 700,
                cursor: saving ? 'wait' : 'pointer',
              }}
            >
              {saving ? 'Saving...' : enabled ? 'Update Cloud Storage' : 'Connect & Enable Unlimited Retention'}
            </button>

            {enabled && (
              <>
                <button
                  type="button"
                  disabled={backingUp}
                  onClick={() => void handleAction('backup-now')}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid #bfdbfe',
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    fontSize: '0.83rem',
                    fontWeight: 700,
                    cursor: backingUp ? 'wait' : 'pointer',
                  }}
                >
                  {backingUp ? 'Backing up...' : 'Backup Timesheets & Data Now'}
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (window.confirm('Disconnect Custom Cloud Storage and revert to default 45-day cloud storage?')) {
                      void handleAction('disconnect');
                    }
                  }}
                  style={{
                    marginLeft: 'auto',
                    padding: '0.55rem 0.95rem',
                    borderRadius: '10px',
                    border: '1px solid #fecaca',
                    backgroundColor: '#fef2f2',
                    color: '#dc2626',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Disconnect
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 700,
  color: '#334155',
  marginBottom: '4px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.55rem 0.75rem',
  borderRadius: '10px',
  border: '1px solid #cbd5e1',
  fontSize: '0.86rem',
  color: '#0f172a',
  backgroundColor: '#ffffff',
};
