'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ScreenRecordingResolvedConfig } from '@/lib/screen-recording';

export function ScreenRecordingSettingsCard() {
  const [config, setConfig] = useState<ScreenRecordingResolvedConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/company-admin/screen-recording/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.config) setConfig(j.config);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async () => {
    if (!config || !config.canEnable) return;
    const next = !config.enabled;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/company-admin/screen-recording/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next }),
      });
      const j = await res.json();
      if (res.ok && j.config) {
        setConfig(j.config);
        setMsg({
          type: 'ok',
          text: next
            ? 'Screen Recording & 3-Day Playback enabled!'
            : 'Screen Recording disabled.',
        });
      } else {
        setMsg({ type: 'err', text: j.error || 'Could not update setting.' });
      }
    } catch {
      setMsg({ type: 'err', text: 'Network error updating screen recording.' });
    } finally {
      setSaving(false);
      setTimeout(() => setMsg(null), 4000);
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)',
        padding: '1.35rem 1.5rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.1rem',
              flexShrink: 0,
            }}
          >
            🎬
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                Screen Recording &amp; 3-Day Playback
              </h2>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  backgroundColor: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #fde68a',
                }}
              >
                PREMIUM · $3/employee/mo
              </span>
            </div>
            <p style={{ color: '#64748b', fontSize: '0.8rem', margin: '0.18rem 0 0' }}>
              HD visual screen playback with automatic 3-day rolling backup. Free with your own Cloud Storage (BYOS) or $3/employee/month on TrackMyCursor Cloud.
            </p>
          </div>
        </div>

        {!loading && config && (
          <button
            type="button"
            role="switch"
            aria-checked={config.enabled}
            disabled={!config.canEnable || saving}
            onClick={handleToggle}
            title={
              config.canEnable
                ? 'Toggle Screen Recording'
                : 'Connect your own Cloud Storage or request SuperAdmin approval to unlock'
            }
            style={{
              position: 'relative',
              width: '50px',
              height: '28px',
              borderRadius: '999px',
              border: 'none',
              backgroundColor: config.enabled ? '#10b981' : '#cbd5e1',
              cursor: !config.canEnable ? 'not-allowed' : saving ? 'wait' : 'pointer',
              opacity: !config.canEnable ? 0.5 : 1,
              flexShrink: 0,
              transition: 'background-color 0.2s ease',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '3px',
                left: config.enabled ? '25px' : '3px',
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                backgroundColor: '#ffffff',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.2)',
                transition: 'left 0.2s ease',
              }}
            />
          </button>
        )}
      </div>

      {!loading && config && (
        <div
          style={{
            marginTop: '1rem',
            padding: '0.85rem 1rem',
            borderRadius: '10px',
            backgroundColor: config.canEnable ? '#f0fdf4' : '#f8fafc',
            border: `1px solid ${config.canEnable ? '#bbf7d0' : '#e2e8f0'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            fontSize: '0.8rem',
          }}
        >
          {config.byosConnected ? (
            <div style={{ color: '#065f46', fontWeight: 600 }}>
              ✓ <strong>Own Cloud Server Connected (BYOS)</strong> — You can enable 3-day Screen Recording at no extra cost.
            </div>
          ) : config.superadminApproved ? (
            <div style={{ color: '#065f46', fontWeight: 600 }}>
              ✓ <strong>TrackMyCursor Cloud Approved ($3/employee/mo)</strong> — 3-day rolling HD playback is unlocked for your workspace.
            </div>
          ) : (
            <div style={{ color: '#475569', lineHeight: 1.5 }}>
              <strong>2 ways to unlock Screen Recording (3-Day Backup):</strong>
              <br />
              1. Connect your own <strong>Custom Cloud Storage (BYOS)</strong> below to unlock it immediately for free.
              <br />
              2. Or contact TrackMyCursor Support to activate <strong>TrackMyCursor Cloud ($3 / employee / month)</strong>.
            </div>
          )}

          {config.enabled && (
            <Link
              href="/company-admin/recordings"
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: '8px',
                backgroundColor: '#10b981',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.78rem',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              Open Screen Playback →
            </Link>
          )}
        </div>
      )}

      {msg && (
        <div
          style={{
            marginTop: '0.65rem',
            fontSize: '0.8rem',
            fontWeight: 600,
            color: msg.type === 'ok' ? '#059669' : '#dc2626',
          }}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}
