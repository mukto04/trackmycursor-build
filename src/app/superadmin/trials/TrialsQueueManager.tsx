'use client';

import React, { useState, useMemo, useTransition } from 'react';
import {
  approveTrialRequest,
  rejectTrialRequest,
  deleteTrialRequest,
  setTrialAutoApprove,
} from './actions';

export type TrialLifecycleStatus = 'PENDING' | 'FREE' | 'PURCHASED' | 'REJECTED';

export interface TrialRequestItem {
  id: string;
  companyName: string;
  adminEmail: string;
  whatsappNumber: string;
  seatCount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  lifecycleStatus: TrialLifecycleStatus;
  approvedAt: string | null;
  rejectedAt: string | null;
  companyId: string | null;
  notes: string | null;
  createdAt: string;
}

export default function TrialsQueueManager({
  initialRequests,
  initialAutoApprove,
}: {
  initialRequests: TrialRequestItem[];
  initialAutoApprove: boolean;
}) {
  const [requests, setRequests] = useState<TrialRequestItem[]>(initialRequests);
  const [autoApprove, setAutoApprove] = useState<boolean>(initialAutoApprove);
  const [modeFeedback, setModeFeedback] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TrialLifecycleStatus>('all');
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

  // Approval Result Modal
  const [approvedDetails, setApprovedDetails] = useState<{
    companyName: string;
    adminEmail: string;
    whatsappNumber: string;
    tempPassword?: string;
  } | null>(null);

  const stats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.lifecycleStatus === 'PENDING').length;
    const free = requests.filter((r) => r.lifecycleStatus === 'FREE').length;
    const purchased = requests.filter((r) => r.lifecycleStatus === 'PURCHASED').length;
    const rejected = requests.filter((r) => r.lifecycleStatus === 'REJECTED').length;
    return { total, pending, free, purchased, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((item) => {
      if (statusFilter !== 'all' && item.lifecycleStatus !== statusFilter) return false;
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchesComp = item.companyName.toLowerCase().includes(q);
        const matchesEmail = item.adminEmail.toLowerCase().includes(q);
        const matchesPhone = item.whatsappNumber.toLowerCase().includes(q);
        return matchesComp || matchesEmail || matchesPhone;
      }
      return true;
    });
  }, [requests, statusFilter, searchTerm]);

  function handleToggleApprovalMode(nextAuto: boolean) {
    if (nextAuto === autoApprove) return;
    setActionError(null);
    setModeFeedback(null);
    const previous = autoApprove;
    setAutoApprove(nextAuto);
    startTransition(async () => {
      const res = await setTrialAutoApprove(nextAuto);
      if (res.success) {
        setModeFeedback(
          nextAuto
            ? 'Auto Approve enabled — new landing page trial requests will activate automatically.'
            : 'Manual Approve enabled — new trial requests will wait in Pending Review.'
        );
      } else {
        setAutoApprove(previous);
        setActionError(res.error || 'Failed to update approval mode.');
      }
    });
  }

  function cleanPhone(phone: string) {
    return phone.replace(/[^0-9]/g, '');
  }

  function handleApprove(item: TrialRequestItem) {
    if (!confirm(`Are you sure you want to approve the 14-day Free Trial for "${item.companyName}" (${item.seatCount} seats)?`)) {
      return;
    }
    setActionError(null);
    startTransition(async () => {
      const res = await approveTrialRequest(item.id);
      if (res.success) {
        setRequests((prev) =>
          prev.map((r) =>
            r.id === item.id
              ? {
                  ...r,
                  status: 'APPROVED',
                  lifecycleStatus: 'FREE',
                  approvedAt: new Date().toISOString(),
                  companyId: res.companyId || null,
                }
              : r
          )
        );
        setApprovedDetails({
          companyName: item.companyName,
          adminEmail: item.adminEmail,
          whatsappNumber: item.whatsappNumber,
          tempPassword: res.tempPassword,
        });
      } else {
        setActionError(res.error || 'Failed to approve request');
      }
    });
  }

  function handleReject(item: TrialRequestItem) {
    const reason = prompt(`Enter optional reason for rejecting "${item.companyName}":`, 'Did not meet trial verification criteria');
    if (reason === null) return;

    setActionError(null);
    startTransition(async () => {
      const res = await rejectTrialRequest(item.id, reason);
      if (res.success) {
        setRequests((prev) =>
          prev.map((r) =>
            r.id === item.id
              ? {
                  ...r,
                  status: 'REJECTED',
                  lifecycleStatus: 'REJECTED',
                  rejectedAt: new Date().toISOString(),
                  notes: reason,
                }
              : r
          )
        );
      } else {
        setActionError(res.error || 'Failed to reject request');
      }
    });
  }

  function handleDelete(item: TrialRequestItem) {
    if (!confirm(`Permanently delete request from "${item.companyName}"?`)) return;
    setActionError(null);
    startTransition(async () => {
      const res = await deleteTrialRequest(item.id);
      if (res.success) {
        setRequests((prev) => prev.filter((r) => r.id !== item.id));
      } else {
        setActionError(res.error || 'Failed to delete request');
      }
    });
  }

  return (
    <div style={{ width: '100%', boxSizing: 'border-box' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(234, 179, 8, 0.15)', border: '1px solid rgba(234, 179, 8, 0.3)', padding: '4px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: 700, color: '#facc15', marginBottom: '8px' }}>
            ⏳ Lead Verification & Approvals
          </div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 800, color: '#f8fafc', margin: '0 0 6px 0', letterSpacing: '-0.025em' }}>
            Free Trial Request Queue
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.925rem', margin: 0 }}>
            New 14-day free trials submitted from the landing page. Switch between Manual or Auto Approve anytime.
          </p>
        </div>

        {/* Auto / Manual Approve Toggle */}
        <div
          style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '12px',
            padding: '0.65rem 0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            minWidth: '260px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Trial Approval Mode
            </span>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                color: autoApprove ? '#34d399' : '#facc15',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: autoApprove ? '#10b981' : '#eab308',
                  boxShadow: autoApprove ? '0 0 8px #10b981' : '0 0 8px #eab308',
                  display: 'inline-block',
                }}
              />
              {autoApprove ? 'Auto Active' : 'Manual Review'}
            </span>
          </div>
          <div
            role="group"
            aria-label="Trial approval mode"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '4px',
              background: '#0a0f1c',
              border: '1px solid #1e293b',
              borderRadius: '8px',
              padding: '3px',
            }}
          >
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleToggleApprovalMode(false)}
              style={{
                background: !autoApprove ? '#eab308' : 'transparent',
                color: !autoApprove ? '#0a0f1c' : '#94a3b8',
                border: 'none',
                borderRadius: '6px',
                padding: '0.45rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: isPending ? 'wait' : 'pointer',
                transition: 'all 0.15s',
              }}
            >
              Manual Approve
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleToggleApprovalMode(true)}
              style={{
                background: autoApprove ? '#10b981' : 'transparent',
                color: autoApprove ? '#022c22' : '#94a3b8',
                border: 'none',
                borderRadius: '6px',
                padding: '0.45rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: isPending ? 'wait' : 'pointer',
                transition: 'all 0.15s',
              }}
            >
              Auto Approve
            </button>
          </div>
        </div>
      </div>

      {modeFeedback && (
        <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '10px', padding: '10px 16px', color: '#6ee7b7', marginBottom: '1.25rem', fontSize: '13.5px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>✓ {modeFeedback}</span>
          <button onClick={() => setModeFeedback(null)} style={{ background: 'none', border: 'none', color: '#6ee7b7', cursor: 'pointer', fontSize: '15px' }}>✕</button>
        </div>
      )}

      {actionError && (
        <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', borderRadius: '10px', padding: '12px 18px', color: '#fca5a5', marginBottom: '1.5rem', fontSize: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>⚠️ {actionError}</span>
          <button onClick={() => setActionError(null)} style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', fontSize: '16px' }}>✕</button>
        </div>
      )}

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Submissions</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#f8fafc', marginTop: '0.5rem' }}>{stats.total}</div>
        </div>

        <div style={{ background: 'linear-gradient(135deg, rgba(234, 179, 8, 0.12) 0%, rgba(202, 138, 4, 0.05) 100%)', border: '1px solid rgba(234, 179, 8, 0.4)', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#facc15', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#eab308', display: 'inline-block', boxShadow: '0 0 8px #eab308' }} />
            Pending
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fef08a', marginTop: '0.5rem' }}>{stats.pending}</div>
          <div style={{ fontSize: '0.75rem', color: '#ca8a04', marginTop: '0.25rem' }}>Awaiting approval</div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Free Trial</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#38bdf8', marginTop: '0.5rem' }}>{stats.free}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Currently using free trial</div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Purchased</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', marginTop: '0.5rem' }}>{stats.purchased}</div>
          <div style={{ fontSize: '0.75rem', color: '#059669', marginTop: '0.25rem' }}>Converted to paid plan</div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#f87171', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Rejected</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#ef4444', marginTop: '0.5rem' }}>{stats.rejected}</div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {(['all', 'PENDING', 'FREE', 'PURCHASED', 'REJECTED'] as const).map((filter) => {
            const count =
              filter === 'all'
                ? stats.total
                : filter === 'PENDING'
                ? stats.pending
                : filter === 'FREE'
                ? stats.free
                : filter === 'PURCHASED'
                ? stats.purchased
                : stats.rejected;
            const isActive = statusFilter === filter;
            return (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                style={{
                  background: isActive ? '#3b82f6' : '#1e293b',
                  color: isActive ? '#ffffff' : '#94a3b8',
                  border: 'none',
                  padding: '0.5rem 0.9rem',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>
                  {filter === 'all'
                    ? 'All Requests'
                    : filter === 'PENDING'
                    ? 'Pending'
                    : filter === 'FREE'
                    ? 'Free'
                    : filter === 'PURCHASED'
                    ? 'Purchased'
                    : 'Rejected'}
                </span>
                <span
                  style={{
                    background: isActive ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.3)',
                    padding: '2px 7px',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ minWidth: '280px', flex: '1 1 300px' }}>
          <input
            type="text"
            placeholder="Search by company, email or WhatsApp..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              background: '#0a0f1c',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '0.55rem 0.9rem',
              color: '#f8fafc',
              fontSize: '0.875rem',
              outline: 'none',
            }}
          />
        </div>
      </div>

      {/* Table */}
      <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ background: '#0a0f1c', borderBottom: '1px solid #1e293b', color: '#94a3b8', textTransform: 'uppercase', fontSize: '0.725rem', letterSpacing: '0.05em' }}>
                <th style={{ padding: '1rem 1.25rem' }}>Date</th>
                <th style={{ padding: '1rem 1.25rem' }}>Company / Workspace</th>
                <th style={{ padding: '1rem 1.25rem' }}>Admin Email</th>
                <th style={{ padding: '1rem 1.25rem' }}>WhatsApp Contact</th>
                <th style={{ padding: '1rem 1.25rem' }}>Seats</th>
                <th style={{ padding: '1rem 1.25rem' }}>Status</th>
                <th style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#64748b' }}>
                    No trial requests found matching the selected filter.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((item) => {
                  const rawPhone = cleanPhone(item.whatsappNumber);
                  const waUrl = rawPhone
                    ? `https://wa.me/${rawPhone}?text=${encodeURIComponent(
                        `Hello from TrackMyCursor! We received your 14-day free trial request for "${item.companyName}". How can we assist you?`
                      )}`
                    : null;

                  return (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: '1px solid #1e293b',
                        background: item.status === 'PENDING' ? 'rgba(234, 179, 8, 0.03)' : 'transparent',
                        transition: 'background 0.15s',
                      }}
                    >
                      {/* Date */}
                      <td style={{ padding: '1rem 1.25rem', color: '#94a3b8', whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                        {new Date(item.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      {/* Company */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ fontWeight: 700, color: '#f8fafc' }}>{item.companyName}</div>
                        {item.companyId && (
                          <div style={{ fontSize: '0.725rem', color: '#64748b', fontFamily: 'monospace', marginTop: '2px' }}>
                            ID: {item.companyId}
                          </div>
                        )}
                        {item.notes && (
                          <div style={{ fontSize: '0.75rem', color: '#f87171', marginTop: '3px' }}>
                            Note: {item.notes}
                          </div>
                        )}
                      </td>

                      {/* Email */}
                      <td style={{ padding: '1rem 1.25rem', color: '#e2e8f0', fontFamily: 'monospace', fontSize: '0.825rem' }}>
                        <a href={`mailto:${item.adminEmail}`} style={{ color: '#93c5fd', textDecoration: 'none' }}>
                          {item.adminEmail}
                        </a>
                      </td>

                      {/* WhatsApp */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.85rem' }}>
                            {item.whatsappNumber}
                          </span>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: '#22c55e',
                                color: '#ffffff',
                                textDecoration: 'none',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                boxShadow: '0 2px 6px rgba(34, 197, 94, 0.3)',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              <span>💬 Chat</span>
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Seats */}
                      <td style={{ padding: '1rem 1.25rem', whiteSpace: 'nowrap' }}>
                        <span style={{ background: '#1e293b', padding: '3px 8px', borderRadius: '6px', fontWeight: 700, color: '#38bdf8', fontSize: '0.8rem' }}>
                          {item.seatCount} Seats
                        </span>
                      </td>

                      {/* Status */}
                      <td style={{ padding: '1rem 1.25rem', whiteSpace: 'nowrap' }}>
                        {item.lifecycleStatus === 'PENDING' && (
                          <span style={{ background: 'rgba(234, 179, 8, 0.15)', color: '#facc15', border: '1px solid rgba(234, 179, 8, 0.3)', padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#eab308' }} />
                            Pending
                          </span>
                        )}
                        {item.lifecycleStatus === 'FREE' && (
                          <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.35)', padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            ★ Free
                          </span>
                        )}
                        {item.lifecycleStatus === 'PURCHASED' && (
                          <span style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.4)', padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            ✓ Purchased
                          </span>
                        )}
                        {item.lifecycleStatus === 'REJECTED' && (
                          <span style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700 }}>
                            ✕ Rejected
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', alignItems: 'center' }}>
                          {item.status === 'PENDING' && (
                            <>
                              <button
                                disabled={isPending}
                                onClick={() => handleApprove(item)}
                                style={{
                                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                  color: 'white',
                                  border: 'none',
                                  padding: '5px 12px',
                                  borderRadius: '6px',
                                  fontSize: '0.785rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  boxShadow: '0 2px 6px rgba(16, 185, 129, 0.3)',
                                }}
                              >
                                ✓ Approve & Activate
                              </button>
                              <button
                                disabled={isPending}
                                onClick={() => handleReject(item)}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.15)',
                                  color: '#f87171',
                                  border: '1px solid rgba(239, 68, 68, 0.3)',
                                  padding: '5px 10px',
                                  borderRadius: '6px',
                                  fontSize: '0.785rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Reject
                              </button>
                            </>
                          )}

                          <button
                            disabled={isPending}
                            onClick={() => handleDelete(item)}
                            title="Delete record"
                            style={{
                              background: 'transparent',
                              color: '#64748b',
                              border: 'none',
                              padding: '5px 8px',
                              cursor: 'pointer',
                              fontSize: '0.85rem',
                            }}
                          >
                            🗑
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Success Modal showing credentials after approval */}
      {approvedDetails && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ background: '#0f172a', border: '1px solid #22c55e', borderRadius: '16px', maxWidth: '540px', width: '100%', padding: '2rem', boxShadow: '0 20px 40px rgba(0,0,0,0.5)', color: '#f8fafc' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', color: '#22c55e', marginBottom: '1rem' }}>
                ✓
              </div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '0 0 6px 0', color: '#ffffff' }}>
                Workspace Activated!
              </h2>
              <p style={{ fontSize: '0.875rem', color: '#94a3b8', margin: 0 }}>
                14-Day Free Trial for <strong>{approvedDetails.companyName}</strong> is now live.
              </p>
            </div>

            <div style={{ background: '#0a0f1c', border: '1px solid #1e293b', borderRadius: '10px', padding: '1.25rem', marginBottom: '1.5rem', fontSize: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#94a3b8' }}>Admin Email:</span>
                <span style={{ fontWeight: 700, color: '#f8fafc', fontFamily: 'monospace' }}>{approvedDetails.adminEmail}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#94a3b8' }}>WhatsApp:</span>
                <span style={{ fontWeight: 700, color: '#f8fafc' }}>{approvedDetails.whatsappNumber}</span>
              </div>
              {approvedDetails.tempPassword && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(234, 179, 8, 0.1)', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(234, 179, 8, 0.25)', marginTop: '8px' }}>
                  <span style={{ color: '#facc15', fontWeight: 600 }}>Temporary Password:</span>
                  <span style={{ fontWeight: 800, color: '#fef08a', fontFamily: 'monospace', fontSize: '1rem' }}>{approvedDetails.tempPassword}</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {approvedDetails.whatsappNumber && (
                <a
                  href={`https://wa.me/${cleanPhone(approvedDetails.whatsappNumber)}?text=${encodeURIComponent(
                    `🎉 Great news! Your 14-day free trial workspace for "${approvedDetails.companyName}" has been approved and activated!\n\n` +
                    `🌐 Login URL: https://trackmycursor.com/login\n` +
                    `📧 Email: ${approvedDetails.adminEmail}\n` +
                    (approvedDetails.tempPassword ? `🔑 Temporary Password: ${approvedDetails.tempPassword}\n\n` : '\n') +
                    `Please sign in and change your password. Let us know if you need any assistance!`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    background: '#22c55e',
                    color: '#ffffff',
                    textDecoration: 'none',
                    padding: '12px',
                    borderRadius: '8px',
                    textAlign: 'center',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  💬 Send Access Credentials on WhatsApp
                </a>
              )}

              <button
                onClick={() => setApprovedDetails(null)}
                style={{
                  background: '#1e293b',
                  color: '#94a3b8',
                  border: 'none',
                  padding: '10px',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
