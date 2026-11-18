'use client';

import React, { useState, useEffect } from 'react';

export function StorageRetentionForm() {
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
      const res = await fetch('/api/tracker/admin/cleanup');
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
        setStatusMessage(`Retention policy saved (${retentionDays} days). No files were deleted.`);
        setTotalScreenshots(data.totalScreenshots ?? totalScreenshots);
        setEligibleForDeletion(data.eligibleForDeletion ?? eligibleForDeletion);
        setEstimatedDiskUsageMB(data.estimatedDiskUsageMB ?? estimatedDiskUsageMB);
      } else {
        setStatusType('error');
        setStatusMessage(data?.error || 'Failed to update policy.');
      }
    } catch {
      setStatusType('error');
      setStatusMessage('Network error.');
    } finally {
      setSaving(false);
    }
  };

  const handleCleanNow = async () => {
    if (!confirm(`Are you sure you want to permanently delete screenshots and logs older than ${retentionDays} days? This cannot be undone.`)) {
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
        setStatusMessage(`Cleaned up ${data.deletedScreenshots} screenshots & ${data.deletedLogs} activity logs (Freed ~${data.freedMB} MB disk space).`);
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
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        <div style={{ backgroundColor: '#f8fafc', padding: '0.875rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Total Screenshots</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginTop: '0.25rem' }}>
            {loading ? '...' : totalScreenshots.toLocaleString()}
          </div>
        </div>
        <div style={{ backgroundColor: '#f8fafc', padding: '0.875rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Est. Disk Storage</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#2563eb', marginTop: '0.25rem' }}>
            {loading ? '...' : `${estimatedDiskUsageMB} MB`}
          </div>
        </div>
        <div style={{ backgroundColor: '#f8fafc', padding: '0.875rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Older than {retentionDays}d</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: eligibleForDeletion > 0 ? '#ea580c' : '#16a34a', marginTop: '0.25rem' }}>
            {loading ? '...' : eligibleForDeletion.toLocaleString()}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 600, color: '#334155' }}>Retention (Days):</label>
          <input
            type="number"
            min={7}
            max={365}
            value={retentionDays}
            onChange={(e) => setRetentionDays(Math.max(7, Math.min(365, parseInt(e.target.value) || 45)))}
            style={{
              width: '80px',
              padding: '0.5rem 0.65rem',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              fontSize: '0.875rem',
              outline: 'none',
            }}
          />
        </div>

        <button
          onClick={handleSavePolicy}
          disabled={saving || cleaning}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#0f172a',
            color: '#ffffff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '0.875rem',
            fontWeight: 600,
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? 'Saving...' : 'Save Policy'}
        </button>

        <button
          onClick={handleCleanNow}
          disabled={cleaning || saving}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: eligibleForDeletion > 0 ? '#dc2626' : '#f1f5f9',
            color: eligibleForDeletion > 0 ? '#ffffff' : '#64748b',
            border: 'none',
            borderRadius: '6px',
            fontSize: '0.875rem',
            fontWeight: 600,
            cursor: cleaning ? 'not-allowed' : 'pointer',
            opacity: cleaning ? 0.7 : 1,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          {cleaning ? 'Cleaning up...' : '🗑 Clean Up Now'}
        </button>
      </div>

      {statusMessage && (
        <div style={{
          padding: '0.625rem 0.875rem',
          borderRadius: '6px',
          fontSize: '0.875rem',
          backgroundColor: statusType === 'success' ? '#f0fdf4' : '#fef2f2',
          color: statusType === 'success' ? '#16a34a' : '#dc2626',
          border: `1px solid ${statusType === 'success' ? '#bbf7d0' : '#fecaca'}`,
        }}>
          {statusMessage}
        </div>
      )}
    </div>
  );
}
