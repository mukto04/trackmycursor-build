'use client';

import React, { useEffect, useState } from 'react';
import type { ByosProvider, PublicByosConfig } from '@/lib/byos-storage';
import { PremiumSelect } from '@/components/ui/PremiumSelect';

const PROVIDERS: Array<{
  value: ByosProvider;
  label: string;
  endpointHint: string;
  regionHint: string;
  badge: string;
  steps: string[];
}> = [
  {
    value: 'r2',
    label: 'Cloudflare R2',
    endpointHint: 'https://<account-id>.r2.cloudflarestorage.com',
    regionHint: 'auto',
    badge: '10 GB Free / No Egress Fees',
    steps: [
      'Open Cloudflare Dashboard → R2 Object Storage → click Create bucket and name it (e.g. company-tracker-backups).',
      'Go back to R2 Object Storage → click Manage R2 API Tokens → Create Account API token.',
      'Set Permissions to "Object Read & Write", select your bucket, and click Create API Token.',
      'Under "Use the following credentials for S3 clients", copy Access Key ID, Secret Access Key, and the Default S3 Endpoint URL into the fields below (keep Region as "auto").',
    ],
  },
  {
    value: 's3',
    label: 'Amazon AWS S3',
    endpointHint: 'https://s3.us-east-1.amazonaws.com',
    regionHint: 'us-east-1',
    badge: 'Enterprise Standard',
    steps: [
      'Open AWS Console → S3 → click Create bucket (keep "Block all public access" ON for privacy).',
      'Go to IAM → Users → Create user (or select existing) → attach S3 Read/Write policy for your bucket.',
      'Open the user → Security credentials → Create access key → copy Access Key ID and Secret Access Key.',
      'Enter your Bucket Name, Region (e.g. us-east-1), and Endpoint URL (https://s3.<your-region>.amazonaws.com), then click Test Connection.',
    ],
  },
  {
    value: 'spaces',
    label: 'DigitalOcean Spaces',
    endpointHint: 'https://nyc3.digitaloceanspaces.com',
    regionHint: 'nyc3',
    badge: 'Simple S3-Compatible',
    steps: [
      'Open DigitalOcean Control Panel → Spaces Object Storage → Create a Space (choose a datacenter region like nyc3 or sgp1).',
      'Go to API → Spaces Keys → click Generate New Key.',
      'Copy the Access Key and Secret Key, set Region to your Space region (e.g. nyc3), and Endpoint URL to https://<region>.digitaloceanspaces.com.',
      'Click Test Connection to verify Read/Write/Delete access, then click Connect & Enable.',
    ],
  },
  {
    value: 'wasabi',
    label: 'Wasabi Cloud',
    endpointHint: 'https://s3.us-east-1.wasabisys.com',
    regionHint: 'us-east-1',
    badge: 'Zero Egress Fees',
    steps: [
      'Log in to Wasabi Console → Buckets → Create Bucket in your preferred region.',
      'Go to Access Keys (left menu) → Create New Access Key → copy Access Key and Secret Key.',
      'Set Region (e.g. us-east-1) and Endpoint URL (https://s3.<region>.wasabisys.com).',
      'Click Test Connection, then Connect & Enable Unlimited Retention.',
    ],
  },
  {
    value: 'b2',
    label: 'Backblaze B2',
    endpointHint: 'https://s3.us-west-004.backblazeb2.com',
    regionHint: 'us-west-004',
    badge: 'Low-Cost Archival',
    steps: [
      'Open Backblaze B2 Console → Buckets → Create a Bucket (set Private) and note the Endpoint shown on the bucket card.',
      'Go to Application Keys → Add a New Application Key → grant Read and Write access to your bucket.',
      'Paste keyID into Access Key ID, applicationKey into Secret Access Key, and your B2 S3 Endpoint (with https://) below.',
      'Set Region to the region part of your endpoint (e.g. us-west-004) and click Test Connection.',
    ],
  },
  {
    value: 'minio',
    label: 'MinIO / Self-Hosted Server',
    endpointHint: 'https://storage.yourcompany.com',
    regionHint: 'us-east-1',
    badge: '100% On-Premise / Own VPS',
    steps: [
      'Open your MinIO Console → Buckets → Create Bucket (keep it private).',
      'Go to Access Keys → Create access key → copy the generated Access Key and Secret Key.',
      'Enter your MinIO HTTPS API URL (e.g. https://storage.yourcompany.com) in S3 Endpoint URL and keep Region as us-east-1.',
      'Click Test Connection to confirm TrackMyCursor can reach your server, then Connect & Enable.',
    ],
  },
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
  const [showGuide, setShowGuide] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/company-admin/byos', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { config?: PublicByosConfig } | null) => {
        if (!active || !data?.config) return;
        const c = data.config;
        setEnabled(c.enabled);
        if (c.enabled) setShowGuide(false);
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

          {/* Dynamic Per-Provider Setup Guide */}
          <div
            style={{
              borderRadius: '12px',
              border: '1px solid #dbeafe',
              backgroundColor: '#f8fafc',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                padding: '0.7rem 1rem',
                border: 'none',
                backgroundColor: '#eff6ff',
                color: '#1e3a8a',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 800 }}>
                  How to connect {currentProvider.label}
                </span>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: '#dbeafe',
                    color: '#1d4ed8',
                  }}
                >
                  {currentProvider.badge}
                </span>
              </div>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#2563eb', flexShrink: 0 }}>
                {showGuide ? 'Hide Guide ▲' : 'Show Guide ▼'}
              </span>
            </button>

            {showGuide && (
              <div style={{ padding: '0.85rem 1.05rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <ol style={{ margin: 0, paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.5 }}>
                  {currentProvider.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
                <div style={{ marginTop: '0.25rem', fontSize: '0.74rem', color: '#64748b' }}>
                  🔒 Keep your bucket <strong>Private</strong> — TrackMyCursor encrypts your Secret Access Key with AES-256 and streams screenshots securely to authorized admins only.
                </div>
              </div>
            )}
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
