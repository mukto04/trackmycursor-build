'use client';

import React, { useEffect, useState } from 'react';
import type { LeaveQuotaConfig, LeaveRequestItem } from '@/lib/workforce';
import { PremiumSelect } from '@/components/ui/PremiumSelect';

export default function EmployeeLeavesPage() {
  const [quota, setQuota] = useState<LeaveQuotaConfig>({ casualDays: 10, sickDays: 10, annualDays: 14 });
  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaveType, setLeaveType] = useState<'Casual Leave' | 'Sick Leave' | 'Annual Leave' | 'Unpaid Leave'>('Casual Leave');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/tracker/leaves', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok) {
          setQuota(j.quota);
          setLeaves(j.leaves || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currentYear = String(new Date().getFullYear());
  const approvedThisYear = leaves.filter((l) => l.status === 'APPROVED' && l.startDate.startsWith(currentYear));
  const usedCasual = approvedThisYear.filter((l) => l.leaveType === 'Casual Leave').reduce((s, l) => s + l.days, 0);
  const usedSick = approvedThisYear.filter((l) => l.leaveType === 'Sick Leave').reduce((s, l) => s + l.days, 0);
  const usedAnnual = approvedThisYear.filter((l) => l.leaveType === 'Annual Leave').reduce((s, l) => s + l.days, 0);
  const totalQuota = quota.casualDays + quota.sickDays + quota.annualDays;
  const totalUsed = usedCasual + usedSick + usedAnnual;
  const extraDays = Math.max(0, totalUsed - totalQuota);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch('/api/tracker/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leaveType, startDate, endDate, reason }),
      });
      const j = await res.json();
      if (res.ok && j.ok) {
        setLeaves(j.leaves || []);
        setReason('');
        setMsg({ type: 'ok', text: 'Leave application submitted for company approval!' });
      } else {
        setMsg({ type: 'err', text: j.error || 'Could not submit leave request.' });
      }
    } catch {
      setMsg({ type: 'err', text: 'Network error.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div>
        <h1 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>My Leaves ({currentYear})</h1>
        <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '0.2rem 0 0' }}>
          View your yearly leave balance and submit leave applications.
        </p>
      </div>

      {/* Balance Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem' }}>
        <div style={kpiCard}>
          <div style={kpiLbl}>CASUAL LEAVE</div>
          <div style={kpiVal}>{usedCasual} / {quota.casualDays}d</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLbl}>SICK LEAVE</div>
          <div style={kpiVal}>{usedSick} / {quota.sickDays}d</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLbl}>ANNUAL LEAVE</div>
          <div style={kpiVal}>{usedAnnual} / {quota.annualDays}d</div>
        </div>
        <div style={{ ...kpiCard, borderColor: extraDays > 0 ? '#fecaca' : '#a7f3d0', backgroundColor: extraDays > 0 ? '#fef2f2' : '#ecfdf5' }}>
          <div style={{ ...kpiLbl, color: extraDays > 0 ? '#dc2626' : '#047857' }}>
            {extraDays > 0 ? 'EXTRA TAKEN' : 'REMAINING'}
          </div>
          <div style={{ ...kpiVal, color: extraDays > 0 ? '#b91c1c' : '#065f46' }}>
            {extraDays > 0 ? `+${extraDays}d Extra` : `${Math.max(0, totalQuota - totalUsed)}d Left`}
          </div>
        </div>
      </div>

      {/* Apply Form */}
      <form onSubmit={handleSubmit} style={card}>
        <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.85rem' }}>Apply for Leave</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
          <div>
            <label style={lbl}>Leave Type</label>
            <PremiumSelect
              theme="light"
              size="md"
              fullWidth
              searchable={false}
              value={leaveType}
              onChange={(val) => setLeaveType(val as 'Casual Leave' | 'Sick Leave' | 'Annual Leave' | 'Unpaid Leave')}
              options={[
                { value: 'Casual Leave', label: 'Casual Leave' },
                { value: 'Sick Leave', label: 'Sick Leave' },
                { value: 'Annual Leave', label: 'Annual Leave' },
                { value: 'Unpaid Leave', label: 'Unpaid Leave' },
              ]}
            />
          </div>
          <div>
            <label style={lbl}>From Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={inp} required />
          </div>
          <div>
            <label style={lbl}>To Date</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={inp} required />
          </div>
        </div>
        <div style={{ marginTop: '0.75rem' }}>
          <label style={lbl}>Reason</label>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Briefly describe your leave reason..."
            style={{ ...inp, width: '100%' }}
            required
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginTop: '0.9rem' }}>
          <button type="submit" disabled={submitting} style={btnGreen}>
            {submitting ? 'Submitting...' : 'Submit Leave Request'}
          </button>
          {msg && (
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: msg.type === 'ok' ? '#059669' : '#dc2626' }}>
              {msg.text}
            </span>
          )}
        </div>
      </form>

      {/* History */}
      <div style={card}>
        <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.8rem' }}>My Leave History</h2>
        {loading ? (
          <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>Loading...</p>
        ) : leaves.length === 0 ? (
          <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>No leave requests submitted yet.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <th style={th}>Type</th>
                <th style={th}>Dates</th>
                <th style={th}>Days</th>
                <th style={th}>Reason</th>
                <th style={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((l) => (
                <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ ...td, fontWeight: 700 }}>{l.leaveType}</td>
                  <td style={td}>{l.startDate} → {l.endDate}</td>
                  <td style={td}>{l.days}d</td>
                  <td style={td}>{l.reason}</td>
                  <td style={td}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor: l.status === 'APPROVED' ? '#dcfce7' : l.status === 'REJECTED' ? '#fee2e2' : '#fef3c7',
                        color: l.status === 'APPROVED' ? '#15803d' : l.status === 'REJECTED' ? '#b91c1c' : '#92400e',
                      }}
                    >
                      {l.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const card: React.CSSProperties = { backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '1.25rem 1.4rem' };
const kpiCard: React.CSSProperties = { backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '0.95rem 1.1rem' };
const kpiLbl: React.CSSProperties = { fontSize: '0.68rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' };
const kpiVal: React.CSSProperties = { fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' };
const lbl: React.CSSProperties = { display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '4px' };
const inp: React.CSSProperties = { width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.82rem', color: '#0f172a', backgroundColor: '#ffffff' };
const btnGreen: React.CSSProperties = { padding: '0.55rem 1.2rem', borderRadius: '8px', border: 'none', backgroundColor: '#10b981', color: '#ffffff', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' };
const th: React.CSSProperties = { padding: '0.7rem 0.85rem', textAlign: 'left', fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' };
const td: React.CSSProperties = { padding: '0.7rem 0.85rem', fontSize: '0.82rem', color: '#334155' };
