'use client';

import React, { useState, useEffect } from 'react';

export function GlobalStorageRetentionForm() {
  const [retentionDays, setRetentionDays] = useState(45);
  const [totalScreenshots, setTotalScreenshots] = useState(0);
  const [eligibleForDeletion, setEligibleForDeletion] = useState(0);
  const [estimatedDiskUsageMB, setEstimatedDiskUsageMB] = useState('0.00');
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusType, setStatusType] = useState<'success' | 'error' | ''>('');

  const loadInfo = async () => {
    try {
      const res = await fetch('/api/tracker/admin/cleanup', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setRetentionDays(data.retentionDays || 45);
        setTotalScreenshots(data.totalScreenshots || 0);
        setEligibleForDeletion(data.eligibleForDeletion || 0);
        setEstimatedDiskUsageMB(data.estimatedDiskUsageMB || '0.00');
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInfo();
  }, []);

  const handleSavePolicy = async () => {
    setSaving(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/tracker/admin/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retentionDays, saveOnly: true }),
      });
      const data = await res.json();
      if (data?.success) {
        setStatusType('success');
        setStatusMessage(`Global backup limit updated to ${retentionDays} days across all workspaces.`);
        setTotalScreenshots(data.totalScreenshots ?? totalScreenshots);
        setEligibleForDeletion(data.eligibleForDeletion ?? eligibleForDeletion);
        setEstimatedDiskUsageMB(data.estimatedDiskUsageMB ?? estimatedDiskUsageMB);
      } else {
        setStatusType('error');
        setStatusMessage(data?.error || 'Failed to update retention policy.');
      }
    } catch {
      setStatusType('error');
      setStatusMessage('Network error.');
    } finally {
      setSaving(false);
    }
  };

  const handleCleanNow = async () => {
    if (
      !confirm(
        `Permanently delete screenshots & activity logs older than ${retentionDays} days across ALL companies? This cannot be undone.`
      )
    ) {
      return;
    }
    setCleaning(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/tracker/admin/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retentionDays, saveOnly: false }),
      });
      const data = await res.json();
      if (data?.success) {
        setStatusType('success');
        setStatusMessage(
          `Purged ${data.deletedScreenshots} screenshots & ${data.deletedLogs} logs (Freed ~${data.freedMB} MB).`
        );
        loadInfo();
      } else {
        setStatusType('error');
        setStatusMessage(data?.error || 'Cleanup failed.');
      }
    } catch {
      setStatusType('error');
      setStatusMessage('Network error during cleanup.');
    } finally {
      setCleaning(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
        <div style={statBox}>
          <div style={statLabel}>TOTAL SCREENSHOTS</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#ffffff', marginTop: '0.25rem' }}>
            {loading ? '...' : totalScreenshots.toLocaleString()}
          </div>
        </div>
        <div style={statBox}>
          <div style={statLabel}>EST. SERVER STORAGE</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#38bdf8', marginTop: '0.25rem' }}>
            {loading ? '...' : `${estimatedDiskUsageMB} MB`}
          </div>
        </div>
        <div style={statBox}>
          <div style={statLabel}>OLDER THAN {retentionDays} DAYS</div>
          <div
            style={{
              fontSize: '1.35rem',
              fontWeight: 800,
              color: eligibleForDeletion > 0 ? '#fb923c' : '#34d399',
              marginTop: '0.25rem',
            }}
          >
            {loading ? '...' : eligibleForDeletion.toLocaleString()}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#cbd5e1' }}>
            Max Backup Window (Days):
          </label>
          <input
            type="number"
            min={7}
            max={365}
            value={retentionDays}
            onChange={(e) => setRetentionDays(Math.max(7, Math.min(365, parseInt(e.target.value, 10) || 45)))}
            style={{
              width: '86px',
              padding: '0.55rem 0.75rem',
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#ffffff',
              fontSize: '0.9rem',
              fontWeight: 700,
              outline: 'none',
            }}
          />
        </div>

        <button
          type="button"
          onClick={handleSavePolicy}
          disabled={saving || cleaning}
          style={{
            padding: '0.58rem 1.1rem',
            backgroundColor: '#3b82f6',
            color: '#ffffff',
            border: 'none',
            borderRadius: '8px',
            fontSize: '0.84rem',
            fontWeight: 700,
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? 'Saving...' : 'Save Global Policy'}
        </button>

        <button
          type="button"
          onClick={handleCleanNow}
          disabled={cleaning || saving}
          style={{
            padding: '0.58rem 1.1rem',
            backgroundColor: eligibleForDeletion > 0 ? '#dc2626' : '#1e293b',
            color: eligibleForDeletion > 0 ? '#ffffff' : '#94a3b8',
            border: eligibleForDeletion > 0 ? 'none' : '1px solid #334155',
            borderRadius: '8px',
            fontSize: '0.84rem',
            fontWeight: 700,
            cursor: cleaning ? 'not-allowed' : 'pointer',
            opacity: cleaning ? 0.7 : 1,
          }}
        >
          {cleaning ? 'Cleaning up...' : '🗑 Run Global Cleanup'}
        </button>
      </div>

      {statusMessage && (
        <div
          style={{
            padding: '0.7rem 0.95rem',
            borderRadius: '8px',
            fontSize: '0.84rem',
            fontWeight: 600,
            backgroundColor: statusType === 'success' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
            color: statusType === 'success' ? '#34d399' : '#f87171',
            border: `1px solid ${statusType === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
          }}
        >
          {statusMessage}
        </div>
      )}
    </div>
  );
}

const statBox: React.CSSProperties = {
  backgroundColor: '#0b1222',
  padding: '0.9rem 1rem',
  borderRadius: '10px',
  border: '1px solid #1e293b',
};

const statLabel: React.CSSProperties = {
  fontSize: '0.7rem',
  color: '#64748b',
  fontWeight: 700,
  letterSpacing: '0.05em',
};
