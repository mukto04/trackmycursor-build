'use client';

import React, { useState, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { refundDealMirrorCode, restoreDealMirrorCode } from './actions';

interface CodeItem {
  id: string;
  code: string;
  tier: number;
  planName: string;
  priceUsd: number;
  seatCount: number;
  durationDays: number;
  isRedeemed: boolean;
  redeemedAt: string | null;
  redeemedByEmail: string | null;
  redeemedByWhatsapp?: string | null;
  companyName: string | null;
  companyStatus?: string | null;
}

export default function DealMirrorManager({
  initialCodes,
  partner = 'DealMirror',
}: {
  initialCodes: CodeItem[];
  partner?: 'DealMirror' | 'AppSumo';
}) {
  const isAppSumo = partner === 'AppSumo';
  const filePrefix = isAppSumo ? 'appsumo' : 'dealmirror';
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'redeemed' | 'refunded'>('all');

  const isRefundedItem = (c: CodeItem) => c.isRedeemed && c.companyStatus === 'Frozen';

  const handleRefund = (item: CodeItem) => {
    if (!window.confirm(`Mark ${item.code} (${item.companyName || item.redeemedByEmail || 'workspace'}) as Refunded and FREEZE their subscription?`)) {
      return;
    }
    setBusyId(item.id);
    startTransition(async () => {
      const res = await refundDealMirrorCode(item.id);
      setBusyId(null);
      if (!res.success) {
        alert(res.error || 'Failed to mark refunded.');
      } else {
        router.refresh();
      }
    });
  };

  const handleRestore = (item: CodeItem) => {
    if (!window.confirm(`Restore ${item.code} (${item.companyName || 'workspace'}) back to Active?`)) {
      return;
    }
    setBusyId(item.id);
    startTransition(async () => {
      const res = await restoreDealMirrorCode(item.id);
      setBusyId(null);
      if (!res.success) {
        alert(res.error || 'Failed to restore workspace.');
      } else {
        router.refresh();
      }
    });
  };

  const stats = useMemo(() => {
    const total = initialCodes.length;
    const redeemed = initialCodes.filter((c) => c.isRedeemed).length;
    const available = total - redeemed;

    const t1 = initialCodes.filter((c) => c.tier === 1);
    const t2 = initialCodes.filter((c) => c.tier === 2);
    const t3 = initialCodes.filter((c) => c.tier === 3);

    return {
      total,
      redeemed,
      available,
      t1Total: t1.length,
      t1Redeemed: t1.filter((c) => c.isRedeemed).length,
      t2Total: t2.length,
      t2Redeemed: t2.filter((c) => c.isRedeemed).length,
      t3Total: t3.length,
      t3Redeemed: t3.filter((c) => c.isRedeemed).length,
    };
  }, [initialCodes]);

  const filteredCodes = useMemo(() => {
    return initialCodes.filter((item) => {
      if (tierFilter !== 'all' && item.tier !== parseInt(tierFilter, 10)) return false;
      if (statusFilter === 'available' && item.isRedeemed) return false;
      if (statusFilter === 'redeemed' && (!item.isRedeemed || isRefundedItem(item))) return false;
      if (statusFilter === 'refunded' && !isRefundedItem(item)) return false;
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchesCode = item.code.toLowerCase().includes(q);
        const matchesEmail = item.redeemedByEmail?.toLowerCase().includes(q);
        const matchesCompany = item.companyName?.toLowerCase().includes(q);
        return matchesCode || matchesEmail || matchesCompany;
      }
      return true;
    });
  }, [initialCodes, tierFilter, statusFilter, searchTerm]);

  const downloadCsv = (tier?: number) => {
    let exportItems = initialCodes;
    let filename = `${filePrefix}_all_300_codes.csv`;

    if (tier) {
      exportItems = initialCodes.filter((c) => c.tier === tier);
      filename = `${filePrefix}_tier${tier}_codes.csv`;
    }

    const headers = ['Code', 'Tier', 'Plan', 'PriceUSD', 'Seats', 'Duration', 'Status', 'RedeemedBy', 'Company', 'RedeemedAt'];
    const rows = exportItems.map((c) => [
      c.code,
      c.tier,
      `"${c.planName}"`,
      `$${c.priceUsd}`,
      c.seatCount,
      c.durationDays >= 36500 ? 'Lifetime' : `${c.durationDays / 365} Year(s)`,
      c.isRedeemed ? 'Redeemed' : 'Available',
      c.redeemedByEmail || '',
      `"${c.companyName || ''}"`,
      c.redeemedAt ? new Date(c.redeemedAt).toISOString() : '',
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 900, margin: '0 0 0.5rem', color: '#f8fafc' }}>
            {isAppSumo ? '🌮 AppSumo License Codes' : '🎟️ DealMirror License Codes'}
          </h1>
          <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.95rem' }}>
            Manage, search, and export the 300 cryptographic purchase codes for {partner}.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => downloadCsv(1)}
            style={{ background: '#1e293b', border: '1px solid #334155', color: '#60a5fa', padding: '0.55rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 700 }}
          >
            ⬇ Tier 1 CSV
          </button>
          <button
            onClick={() => downloadCsv(2)}
            style={{ background: '#1e293b', border: '1px solid #334155', color: '#34d399', padding: '0.55rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 700 }}
          >
            ⬇ Tier 2 CSV
          </button>
          <button
            onClick={() => downloadCsv(3)}
            style={{ background: '#1e293b', border: '1px solid #334155', color: '#a78bfa', padding: '0.55rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 700 }}
          >
            ⬇ Tier 3 CSV
          </button>
          <button
            onClick={() => downloadCsv()}
            style={{ background: '#2563eb', border: 'none', color: '#ffffff', padding: '0.55rem 1.15rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 800 }}
          >
            ⬇ Download All 300 CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>Total Codes</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#f8fafc', marginTop: '0.25rem' }}>{stats.total}</div>
          <div style={{ fontSize: '0.75rem', color: '#10b981', marginTop: '0.25rem' }}>{stats.available} Available • {stats.redeemed} Redeemed</div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
          <div style={{ fontSize: '0.75rem', color: '#60a5fa', fontWeight: 800, textTransform: 'uppercase' }}>
            {isAppSumo ? 'Tier 1 ($69 • 25 Seats • Lifetime)' : 'Tier 1 ($69 • 50 Seats • 1 Yr)'}
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#f8fafc', marginTop: '0.25rem' }}>{stats.t1Total} Codes</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>{stats.t1Redeemed} redeemed</div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.75rem', color: '#34d399', fontWeight: 800, textTransform: 'uppercase' }}>
            {isAppSumo ? 'Tier 2 ($139 • 75 Seats • Lifetime)' : 'Tier 2 ($139 • 100 Seats • 2 Yrs)'}
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#f8fafc', marginTop: '0.25rem' }}>{stats.t2Total} Codes</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>{stats.t2Redeemed} redeemed</div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem', borderLeft: '4px solid #8b5cf6' }}>
          <div style={{ fontSize: '0.75rem', color: '#a78bfa', fontWeight: 800, textTransform: 'uppercase' }}>
            {isAppSumo ? 'Tier 3 ($229 • 200 Seats • Lifetime)' : 'Tier 3 ($199 • 300 Seats • 5 Yrs)'}
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#f8fafc', marginTop: '0.25rem' }}>{stats.t3Total} Codes</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>{stats.t3Redeemed} redeemed</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <input
          type="text"
          placeholder="Search by code, company, or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ flex: 1, minWidth: '220px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '0.65rem 1rem', color: '#f8fafc', fontSize: '0.9rem', outline: 'none' }}
        />

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 700 }}>Tier:</span>
          {(['all', '1', '2', '3'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTierFilter(t)}
              style={{
                background: tierFilter === t ? '#2563eb' : '#1e293b',
                color: tierFilter === t ? '#fff' : '#94a3b8',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '0.4rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {t === 'all' ? 'All Tiers' : `Tier ${t}`}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 700 }}>Status:</span>
          {(['all', 'available', 'redeemed', 'refunded'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              style={{
                background: statusFilter === s ? '#2563eb' : '#1e293b',
                color: statusFilter === s ? '#fff' : '#94a3b8',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '0.4rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                textTransform: 'capitalize',
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ background: '#1e293b', borderBottom: '1px solid #334155', color: '#94a3b8', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase' }}>
              <th style={{ padding: '0.85rem 1rem' }}>Code</th>
              <th style={{ padding: '0.85rem 1rem' }}>Plan Tier</th>
              <th style={{ padding: '0.85rem 1rem' }}>Seats</th>
              <th style={{ padding: '0.85rem 1rem' }}>Duration</th>
              <th style={{ padding: '0.85rem 1rem' }}>Status</th>
              <th style={{ padding: '0.85rem 1rem' }}>Company</th>
              <th style={{ padding: '0.85rem 1rem' }}>Redeemed Email</th>
              <th style={{ padding: '0.85rem 1rem' }}>WhatsApp</th>
              <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredCodes.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
                  No codes found matching your filters.
                </td>
              </tr>
            ) : (
              filteredCodes.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #1e293b' }}>
                  <td style={{ padding: '0.85rem 1rem', fontFamily: 'monospace', fontWeight: 700, color: '#f8fafc', letterSpacing: '0.05em' }}>
                    {item.code}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: item.tier === 1 ? '#60a5fa' : item.tier === 2 ? '#34d399' : '#a78bfa' }}>
                    Tier {item.tier} (${item.priceUsd})
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 600 }}>{item.seatCount} Seats</td>
                  <td style={{ padding: '0.85rem 1rem', color: '#94a3b8' }}>
                    {item.durationDays >= 36500 ? 'Lifetime' : `${item.durationDays / 365} Year(s)`}
                  </td>
                  <td style={{ padding: '0.85rem 1rem' }}>
                    {isRefundedItem(item) ? (
                      <span style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.72rem', fontWeight: 800 }}>
                        ● Refunded (Frozen)
                      </span>
                    ) : item.isRedeemed ? (
                      <span style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.3)', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.72rem', fontWeight: 800 }}>
                        ● Redeemed
                      </span>
                    ) : (
                      <span style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.72rem', fontWeight: 800 }}>
                        ● Available
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', color: item.companyName ? '#f8fafc' : '#64748b' }}>
                    {item.companyName || '—'}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', color: item.redeemedByEmail ? '#94a3b8' : '#64748b' }}>
                    {item.redeemedByEmail || '—'}
                  </td>
                  <td style={{ padding: '0.85rem 1rem' }}>
                    {item.redeemedByWhatsapp ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.8rem', color: '#e2e8f0' }}>{item.redeemedByWhatsapp}</span>
                        <a
                          href={`https://wa.me/${item.redeemedByWhatsapp.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            background: '#22c55e',
                            color: '#ffffff',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          💬
                        </a>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                    {!item.isRedeemed ? (
                      <span style={{ color: '#475569', fontSize: '0.75rem' }}>—</span>
                    ) : isRefundedItem(item) ? (
                      <button
                        type="button"
                        disabled={isPending && busyId === item.id}
                        onClick={() => handleRestore(item)}
                        style={{
                          background: 'rgba(16, 185, 129, 0.14)',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          color: '#34d399',
                          padding: '0.32rem 0.65rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {isPending && busyId === item.id ? 'Restoring...' : 'Restore'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isPending && busyId === item.id}
                        onClick={() => handleRefund(item)}
                        style={{
                          background: 'rgba(239, 68, 68, 0.14)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          color: '#f87171',
                          padding: '0.32rem 0.65rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {isPending && busyId === item.id ? 'Freezing...' : 'Mark Refunded'}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
