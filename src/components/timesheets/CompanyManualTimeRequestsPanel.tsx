'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ManualTimeRequestRecord } from '@/lib/manual-time-requests';
import { EmployeeAvatar } from '@/components/ui/EmployeeAvatar';

type EnrichedManualRequest = ManualTimeRequestRecord & { userAvatarUrl?: string | null };

function formatDurationShort(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function CompanyManualTimeRequestsPanel({
  onPendingCountChange,
}: {
  onPendingCountChange?: (count: number) => void;
}) {
  const router = useRouter();
  const [requests, setRequests] = useState<EnrichedManualRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadRequests = useCallback(async () => {
    try {
      const res = await fetch('/api/company-admin/manual-time-requests', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { requests?: EnrichedManualRequest[] };
      const list = Array.isArray(data.requests) ? data.requests : [];
      setRequests(list);
      onPendingCountChange?.(list.filter((r) => r.status === 'PENDING').length);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleReview = async (requestId: string, action: 'APPROVE' | 'REJECT') => {
    if (busyId) return;
    setBusyId(requestId);
    setError('');
    try {
      const res = await fetch('/api/company-admin/manual-time-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; request?: ManualTimeRequestRecord };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not update request.');
        return;
      }
      if (data.request) {
        setRequests((prev) => {
          const next = prev.map((r) => (r.id === requestId ? data.request! : r));
          const nextPending = next.filter((r) => r.status === 'PENDING').length;
          onPendingCountChange?.(nextPending);
          window.dispatchEvent(new CustomEvent('tmc-manual-requests-updated', { detail: nextPending }));
          return next;
        });
      }
      if (action === 'APPROVE') {
        router.refresh();
      }
    } catch {
      setError('Network error while processing request.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const visible = filter === 'PENDING' ? requests.filter((r) => r.status === 'PENDING') : requests;

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '1rem 1.35rem',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div>
          <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
            Manual Time Requests
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
            Approve offline or physical work hours. Approved time is added to that day while preserving the employee&apos;s Activity %.
          </div>
        </div>

        <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
          <button
            type="button"
            onClick={() => setFilter('PENDING')}
            style={{
              padding: '0.4rem 0.85rem',
              borderRadius: '8px',
              border: filter === 'PENDING' ? '1px solid #14b268' : '1px solid #cbd5e1',
              backgroundColor: filter === 'PENDING' ? '#ecfdf5' : '#ffffff',
              color: filter === 'PENDING' ? '#047857' : '#475569',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            style={{
              padding: '0.4rem 0.85rem',
              borderRadius: '8px',
              border: filter === 'ALL' ? '1px solid #14b268' : '1px solid #cbd5e1',
              backgroundColor: filter === 'ALL' ? '#ecfdf5' : '#ffffff',
              color: filter === 'ALL' ? '#047857' : '#475569',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            All History ({requests.length})
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1.35rem', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '0.82rem', fontWeight: 600 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b', fontSize: '0.86rem' }}>
          Loading manual time requests...
        </div>
      ) : visible.length === 0 ? (
        <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#64748b' }}>
          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
            {filter === 'PENDING' ? 'No pending manual time requests' : 'No manual time requests yet'}
          </div>
          <div style={{ fontSize: '0.82rem', marginTop: '4px' }}>
            When employees submit offline or physical work hours, they will appear here for your approval.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {visible.map((req) => {
            const isBusy = busyId === req.id;
            const badge =
              req.status === 'APPROVED'
                ? { bg: '#ecfdf5', color: '#047857', label: `Approved${typeof req.preservedActivityScore === 'number' ? ` · ${req.preservedActivityScore}% Activity` : ''}` }
                : req.status === 'REJECTED'
                ? { bg: '#fef2f2', color: '#dc2626', label: 'Rejected' }
                : { bg: '#fffbeb', color: '#b45309', label: 'Pending' };

            return (
              <div
                key={req.id}
                style={{
                  padding: '1rem 1.35rem',
                  borderBottom: '1px solid #f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.8rem', minWidth: 0, flex: '1 1 320px' }}>
                  <EmployeeAvatar
                    name={req.userName}
                    email={req.userEmail}
                    avatarUrl={req.userAvatarUrl}
                    size={36}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
                        {req.userName}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: '#64748b' }}>({req.userEmail})</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1e293b', marginTop: '4px' }}>
                      {req.date} &nbsp;·&nbsp; {req.startTime} – {req.endTime}{' '}
                      <span style={{ color: '#059669', fontWeight: 700 }}>
                        ({formatDurationShort(req.durationSeconds)})
                      </span>
                      {req.projectName ? ` · ${req.projectName}` : ''}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '4px' }}>
                      {req.reason}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                  {req.status === 'PENDING' ? (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReview(req.id, 'APPROVE')}
                        style={{
                          padding: '0.48rem 0.95rem',
                          borderRadius: '8px',
                          border: 'none',
                          backgroundColor: '#14b268',
                          color: '#ffffff',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: isBusy ? 'wait' : 'pointer',
                          opacity: isBusy ? 0.7 : 1,
                        }}
                      >
                        {isBusy ? 'Saving...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReview(req.id, 'REJECT')}
                        style={{
                          padding: '0.48rem 0.85rem',
                          borderRadius: '8px',
                          border: '1px solid #fecaca',
                          backgroundColor: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: isBusy ? 'wait' : 'pointer',
                          opacity: isBusy ? 0.7 : 1,
                        }}
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        backgroundColor: badge.bg,
                        color: badge.color,
                      }}
                    >
                      {badge.label}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
