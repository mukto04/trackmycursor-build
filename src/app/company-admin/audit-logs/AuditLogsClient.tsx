'use client';

import React, { useMemo, useState } from 'react';
import type { AuditLogEntry } from '@/lib/audit-log';

const CATEGORY_META: Record<AuditLogEntry['category'], { label: string; bg: string; color: string; border: string }> = {
  timesheet: { label: 'Timesheet', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  app_category: { label: 'App Category', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  department: { label: 'Department', bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe' },
  employee: { label: 'Employee', bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  settings: { label: 'Settings', bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' },
  manual_time: { label: 'Manual Time', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
};

export default function AuditLogsClient({
  companyName,
  logs,
}: {
  companyName: string;
  logs: AuditLogEntry[];
}) {
  const [category, setCategory] = useState<'all' | AuditLogEntry['category']>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (category !== 'all' && l.category !== category) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        (l.target || '').toLowerCase().includes(q)
      );
    });
  }, [logs, category, search]);

  const exportCsv = () => {
    const header = ['Timestamp', 'Actor', 'Email', 'Category', 'Action', 'Target', 'Details'];
    const lines = [
      header.join(','),
      ...filtered.map((l) =>
        [
          new Date(l.timestamp).toLocaleString(),
          l.actorName,
          l.actorEmail,
          l.category,
          l.action,
          l.target || '',
          l.details,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TrackMyCursor_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Header */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.25rem 1.4rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            Admin Audit &amp; Compliance Logs
          </h1>
          <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0' }}>
            Immutable activity trail of administrative actions across {companyName}.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          style={{
            padding: '0.52rem 1rem',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            backgroundColor: '#ffffff',
            color: '#0f172a',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: filtered.length === 0 ? 'not-allowed' : 'pointer',
            opacity: filtered.length === 0 ? 0.5 : 1,
          }}
        >
          Export CSV ({filtered.length})
        </button>
      </div>

      {/* Filters */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          {(['all', 'timesheet', 'app_category', 'department', 'employee', 'settings'] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                style={{
                  padding: '0.38rem 0.78rem',
                  borderRadius: '999px',
                  border: `1px solid ${active ? '#10b981' : '#e2e8f0'}`,
                  backgroundColor: active ? '#ecfdf5' : '#ffffff',
                  color: active ? '#047857' : '#475569',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {cat === 'all' ? 'All Events' : CATEGORY_META[cat].label}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor, action, or details..."
          style={{
            padding: '0.48rem 0.85rem',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            backgroundColor: '#ffffff',
            fontSize: '0.8rem',
            color: '#0f172a',
            minWidth: '240px',
            outline: 'none',
          }}
        />
      </div>

      {/* Table */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          overflowX: 'auto',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        }}
      >
        {filtered.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#64748b', fontSize: '0.86rem' }}>
            No audit log entries recorded yet. Admin actions such as timesheet approvals and app categorisations will appear here automatically.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={thStyle}>Timestamp</th>
                <th style={thStyle}>Admin</th>
                <th style={thStyle}>Category</th>
                <th style={thStyle}>Action</th>
                <th style={thStyle}>Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => {
                const meta = CATEGORY_META[l.category] || CATEGORY_META.settings;
                return (
                  <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ ...tdStyle, whiteSpace: 'nowrap', color: '#64748b', fontSize: '0.78rem' }}>
                      {new Date(l.timestamp).toLocaleString()}
                    </td>
                    <td style={tdStyle}>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.82rem' }}>{l.actorName}</div>
                      <div style={{ color: '#64748b', fontSize: '0.72rem' }}>{l.actorEmail}</div>
                    </td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: meta.bg,
                          color: meta.color,
                          border: `1px solid ${meta.border}`,
                        }}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#0f172a', fontSize: '0.82rem' }}>
                      {l.action}
                    </td>
                    <td style={{ ...tdStyle, color: '#475569', fontSize: '0.8rem' }}>
                      {l.details}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const thStyle: React.CSSProperties = {
  padding: '0.8rem 1rem',
  textAlign: 'left',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

const tdStyle: React.CSSProperties = {
  padding: '0.8rem 1rem',
  verticalAlign: 'middle',
};
