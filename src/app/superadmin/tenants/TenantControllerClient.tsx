'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import {
  toggleFreezeCompany,
  updateWorkspaceOperations,
  forceStopCompanySessions,
  softDeleteCompany,
  restoreCompany,
} from '../actions';

export interface TenantRow {
  id: string;
  name: string;
  adminEmail?: string | null;
  plan: string;
  paidSeats: number;
  idleTimeoutMinutes: number;
  subscriptionStatus: string;
  whatsappNumber?: string | null;
  endDate: string | null;
  usersCount: number;
  liveSessionsCount: number;
}

export default function TenantControllerClient({
  companies,
  initialTab,
}: {
  companies: TenantRow[];
  initialTab: 'live' | 'trash';
}) {
  const [tab, setTab] = useState<'live' | 'trash'>(initialTab);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'frozen'>('all');
  const [search, setSearch] = useState('');
  const [isPending, startTransition] = useTransition();

  // Operational Control Modal state
  const [activeTenant, setActiveTenant] = useState<TenantRow | null>(null);
  const [opsPlan, setOpsPlan] = useState('PRO');
  const [opsStatus, setOpsStatus] = useState('Active');
  const [opsIdle, setOpsIdle] = useState('5');
  const [opsMessage, setOpsMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [opsRecApproved, setOpsRecApproved] = useState(false);
  const [opsRecLoading, setOpsRecLoading] = useState(false);

  React.useEffect(() => {
    if (!activeTenant) return;
    setOpsRecLoading(true);
    fetch(`/api/superadmin/screen-recording?companyId=${encodeURIComponent(activeTenant.id)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.config) setOpsRecApproved(Boolean(j.config.superadminApproved));
      })
      .catch(() => {})
      .finally(() => setOpsRecLoading(false));
  }, [activeTenant]);

  const handleToggleScreenRecPermission = async () => {
    if (!activeTenant) return;
    const next = !opsRecApproved;
    setOpsRecLoading(true);
    try {
      const res = await fetch('/api/superadmin/screen-recording', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId: activeTenant.id, approved: next }),
      });
      if (res.ok) {
        setOpsRecApproved(next);
        setOpsMessage({
          type: 'ok',
          text: next
            ? 'Screen Recording ($3/employee/mo) permission GRANTED for this workspace.'
            : 'Screen Recording permission revoked for TrackMyCursor Cloud.',
        });
      }
    } finally {
      setOpsRecLoading(false);
    }
  };

  // Confirmations
  const [deleteTarget, setDeleteTarget] = useState<TenantRow | null>(null);

  const liveCompanies = useMemo(
    () => companies.filter((c) => c.subscriptionStatus !== 'Deleted'),
    [companies]
  );
  const trashCompanies = useMemo(
    () => companies.filter((c) => c.subscriptionStatus === 'Deleted'),
    [companies]
  );

  const activeCount = useMemo(
    () => liveCompanies.filter((c) => c.subscriptionStatus === 'Active').length,
    [liveCompanies]
  );
  const frozenCount = useMemo(
    () =>
      liveCompanies.filter(
        (c) =>
          c.subscriptionStatus === 'Frozen' ||
          c.subscriptionStatus === 'Expired' ||
          c.subscriptionStatus === 'Terminated'
      ).length,
    [liveCompanies]
  );

  const visibleCompanies = useMemo(() => {
    const base = tab === 'trash' ? trashCompanies : liveCompanies;
    const byStatus =
      tab === 'trash' || statusFilter === 'all'
        ? base
        : statusFilter === 'active'
        ? base.filter((c) => c.subscriptionStatus === 'Active')
        : base.filter((c) => c.subscriptionStatus !== 'Active');

    const q = search.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.adminEmail || '').toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.plan.toLowerCase().includes(q)
    );
  }, [tab, statusFilter, search, liveCompanies, trashCompanies]);

  const openOpsModal = (tenant: TenantRow) => {
    setActiveTenant(tenant);
    setOpsPlan(tenant.plan || 'PRO');
    setOpsStatus(
      tenant.subscriptionStatus === 'Frozen' || tenant.subscriptionStatus === 'Terminated'
        ? tenant.subscriptionStatus
        : 'Active'
    );
    setOpsIdle(String(tenant.idleTimeoutMinutes ?? 5));
    setOpsMessage(null);
  };

  const handleSaveOps = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant) return;
    setOpsMessage(null);
    startTransition(async () => {
      const res = await updateWorkspaceOperations(activeTenant.id, {
        plan: opsPlan,
        idleTimeoutMinutes: Number(opsIdle),
        subscriptionStatus: opsStatus,
      });
      if (res.success) {
        setOpsMessage({ type: 'ok', text: 'Operational controls saved.' });
        setTimeout(() => setActiveTenant(null), 500);
      } else {
        setOpsMessage({ type: 'err', text: res.error || 'Failed to save changes.' });
      }
    });
  };

  const handleQuickFreezeToggle = (tenant: TenantRow) => {
    const shouldFreeze = tenant.subscriptionStatus !== 'Frozen';
    startTransition(async () => {
      await toggleFreezeCompany(tenant.id, shouldFreeze);
    });
  };

  const handleForceStop = () => {
    if (!activeTenant) return;
    setOpsMessage(null);
    startTransition(async () => {
      const res = await forceStopCompanySessions(activeTenant.id);
      if (res.success) {
        setOpsMessage({
          type: 'ok',
          text:
            res.stoppedCount && res.stoppedCount > 0
              ? `Stopped ${res.stoppedCount} active session(s).`
              : 'No running timers found for this workspace.',
        });
      } else {
        setOpsMessage({ type: 'err', text: res.error || 'Failed to stop sessions.' });
      }
    });
  };

  return (
    <div style={styles.container}>
      {/* HEADER CARD */}
      <div style={styles.headerSection}>
        <div style={styles.headerTop}>
          <div style={styles.headerLeft}>
            <div style={styles.iconBox}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div>
              <h1 style={{ fontSize: '1.45rem', fontWeight: 800, margin: '0 0 0.3rem 0', color: '#ffffff' }}>
                Service Controller
              </h1>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#34d399', backgroundColor: 'rgba(16, 185, 129, 0.12)', padding: '2px 9px', borderRadius: '999px' }}>
                  ⚡ {activeCount} Active Workspaces
                </span>
                <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#94a3b8', backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: '2px 9px', borderRadius: '999px' }}>
                  🗄️ Multi-Tenant Operations
                </span>
              </div>
            </div>
          </div>

          <div style={styles.headerRight}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔍 Filter workspaces by name, email or ID..."
              style={styles.searchBox}
            />
            <Link href="/superadmin" style={{ textDecoration: 'none' }}>
              <button type="button" style={styles.deployBtn}>
                + Deploy Instance
              </button>
            </Link>
          </div>
        </div>

        <div style={styles.headerBottom}>
          <div style={styles.tabsLeft}>
            <button
              type="button"
              onClick={() => setTab('live')}
              style={tab === 'live' ? styles.tabBlue : styles.tabDark}
            >
              Live Protocol{' '}
              <span style={tab === 'live' ? styles.tabBadgeWhite : styles.tabBadgeDark}>
                {liveCompanies.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('trash')}
              style={tab === 'trash' ? styles.tabBlue : styles.tabDark}
            >
              Trash Bin{' '}
              <span style={tab === 'trash' ? styles.tabBadgeWhite : styles.tabBadgeDark}>
                {trashCompanies.length}
              </span>
            </button>
          </div>

          {tab === 'live' && (
            <div style={styles.tabsCenter}>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                style={statusFilter === 'all' ? styles.pillTabActive : styles.pillTabInactive}
              >
                All Live <span style={{ opacity: 0.75, marginLeft: '4px' }}>{liveCompanies.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                style={statusFilter === 'active' ? styles.pillTabActive : styles.pillTabInactive}
              >
                Active <span style={{ opacity: 0.75, marginLeft: '4px' }}>{activeCount}</span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('frozen')}
                style={statusFilter === 'frozen' ? styles.pillTabActive : styles.pillTabInactive}
              >
                Frozen / Halted <span style={{ opacity: 0.75, marginLeft: '4px' }}>{frozenCount}</span>
              </button>
            </div>
          )}

          <div style={styles.healthIndicator}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>System Health</div>
              <div style={{ fontSize: '0.84rem', color: frozenCount > 0 ? '#fbbf24' : '#10b981', fontWeight: 700 }}>
                {frozenCount > 0 ? `${frozenCount} Node(s) Suspended` : 'All Nodes Operational'}
              </div>
            </div>
            <div style={styles.healthIcon}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* TABLE */}
      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>#</th>
              <th style={styles.th}>Instance Identity</th>
              <th style={styles.th}>Plan Tier</th>
              <th style={styles.th}>Status Protocol</th>
              <th style={styles.th}>Live Telemetry</th>
              <th style={styles.th}>Service Validity</th>
              <th style={styles.th}>Operational Controls</th>
            </tr>
          </thead>
          <tbody>
            {visibleCompanies.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ ...styles.td, textAlign: 'center', color: '#64748b', padding: '2.5rem' }}>
                  No workspaces match the current filter.
                </td>
              </tr>
            ) : (
              visibleCompanies.map((company, index) => {
                let remainingDays: number | null = null;
                let isExpired = company.subscriptionStatus === 'Expired' || company.subscriptionStatus === 'Terminated';
                if (company.endDate) {
                  const diffTime = new Date(company.endDate).getTime() - Date.now();
                  const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                  if (days <= 0) {
                    remainingDays = 0;
                    isExpired = true;
                  } else {
                    remainingDays = days;
                  }
                }
                const endDateStr = company.endDate
                  ? new Date(company.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'No Expiry';

                let statusLabel = 'Operational';
                let statusColor = '#10b981';
                let bg = 'rgba(16, 185, 129, 0.08)';
                let border = 'rgba(16, 185, 129, 0.2)';

                if (company.subscriptionStatus === 'Deleted') {
                  statusLabel = 'Deleted';
                  statusColor = '#ef4444';
                  bg = 'rgba(239, 68, 68, 0.08)';
                  border = 'rgba(239, 68, 68, 0.2)';
                } else if (company.subscriptionStatus === 'Frozen') {
                  statusLabel = 'Frozen';
                  statusColor = '#60a5fa';
                  bg = 'rgba(59, 130, 246, 0.12)';
                  border = 'rgba(59, 130, 246, 0.3)';
                } else if (company.subscriptionStatus === 'Terminated') {
                  statusLabel = 'Terminated';
                  statusColor = '#ef4444';
                  bg = 'rgba(239, 68, 68, 0.08)';
                  border = 'rgba(239, 68, 68, 0.2)';
                } else if (isExpired || company.subscriptionStatus === 'Expired') {
                  statusLabel = 'Expired';
                  statusColor = '#ef4444';
                  bg = 'rgba(239, 68, 68, 0.08)';
                  border = 'rgba(239, 68, 68, 0.2)';
                }

                const isEnterprise = company.plan === 'ENTERPRISE';
                const isFrozen = company.subscriptionStatus === 'Frozen';
                const isDeleted = company.subscriptionStatus === 'Deleted';

                return (
                  <tr key={company.id}>
                    <td style={{ ...styles.td, color: '#94a3b8', fontWeight: 600 }}>
                      {(index + 1).toString().padStart(2, '0')}
                    </td>

                    <td style={styles.td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                        <div style={styles.avatar}>{company.name.substring(0, 2).toUpperCase()}</div>
                        <div>
                          <div style={{ fontWeight: 700, color: 'white', marginBottom: '2px', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>{company.name}</span>
                            {company.whatsappNumber && (
                              <a
                                href={`https://wa.me/${company.whatsappNumber.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                title={`Chat with ${company.name} on WhatsApp (${company.whatsappNumber})`}
                                style={{
                                  background: '#22c55e',
                                  color: '#fff',
                                  borderRadius: '4px',
                                  padding: '1px 5px',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                }}
                              >
                                💬 WA
                              </a>
                            )}
                          </div>
                          {company.adminEmail && (
                            <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: '2px' }}>
                              {company.adminEmail}
                            </div>
                          )}
                          <div style={{ fontSize: '0.73rem', color: '#64748b' }}>
                            <span style={{ color: '#94a3b8' }}>ID:</span> {company.id.slice(0, 12)}… • Idle {company.idleTimeoutMinutes}m
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <span style={isEnterprise ? styles.tierPill : styles.tierPillStartup}>
                        {company.plan} ({company.paidSeats} seats)
                      </span>
                    </td>

                    <td style={styles.td}>
                      <div style={{ ...styles.statusPill, color: statusColor, backgroundColor: bg, borderColor: border }}>
                        <span style={{ ...styles.statusDot, backgroundColor: statusColor }} /> {statusLabel}
                      </div>
                    </td>

                    <td style={styles.td}>
                      <div style={{ fontSize: '0.83rem', color: '#e2e8f0', fontWeight: 600 }}>
                        {company.usersCount} Users
                      </div>
                      <div style={{ fontSize: '0.73rem', color: company.liveSessionsCount > 0 ? '#34d399' : '#64748b' }}>
                        {company.liveSessionsCount > 0 ? `● ${company.liveSessionsCount} tracking live` : 'Idle right now'}
                      </div>
                    </td>

                    <td style={styles.td}>
                      <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: '2px' }}>Remaining</div>
                          <div style={{ color: isExpired ? '#ef4444' : 'white', fontWeight: 700, fontSize: '0.85rem' }}>
                            {remainingDays !== null ? (isExpired ? '0 Days' : `${remainingDays} Days`) : '—'}
                          </div>
                          {isExpired && (
                            <div style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: 600 }}>Expired</div>
                          )}
                        </div>
                        <div style={{ width: '1px', height: '24px', backgroundColor: '#1f2937' }} />
                        <div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: '2px' }}>Until</div>
                          <div style={{ color: isExpired ? '#ef4444' : '#94a3b8', fontSize: '0.84rem', fontWeight: isExpired ? 600 : 400 }}>
                            {endDateStr}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={styles.td}>
                      {isDeleted ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => startTransition(async () => { await restoreCompany(company.id); })}
                          style={{
                            padding: '0.4rem 0.75rem',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: '#3b82f6',
                            color: '#ffffff',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          ↺ Restore
                        </button>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <a
                            href={`/api/superadmin/impersonate?companyId=${encodeURIComponent(company.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Open ${company.name} admin dashboard in a new tab`}
                            style={{
                              padding: '0.4rem 0.78rem',
                              borderRadius: '8px',
                              border: '1px solid rgba(59, 130, 246, 0.45)',
                              backgroundColor: 'rgba(59, 130, 246, 0.16)',
                              color: '#60a5fa',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                            }}
                          >
                            🔑 Access ↗
                          </a>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => openOpsModal(company)}
                            style={{
                              padding: '0.4rem 0.78rem',
                              borderRadius: '8px',
                              border: '1px solid #334155',
                              backgroundColor: '#1e293b',
                              color: '#e2e8f0',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            ⚙ Configure
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleQuickFreezeToggle(company)}
                            style={{
                              padding: '0.4rem 0.72rem',
                              borderRadius: '8px',
                              border: `1px solid ${isFrozen ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
                              backgroundColor: isFrozen ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.12)',
                              color: isFrozen ? '#34d399' : '#fbbf24',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {isFrozen ? '▶ Unfreeze' : '❄ Freeze'}
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => setDeleteTarget(company)}
                            title="Move to Trash Bin"
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              fontSize: '1.05rem',
                              opacity: 0.75,
                              padding: '0.25rem',
                            }}
                          >
                            🗑️
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* DEDICATED OPERATIONAL CONTROL MODAL */}
      {activeTenant && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '460px',
              padding: '1.75rem',
              color: '#f8fafc',
              boxShadow: '0 24px 50px rgba(0, 0, 0, 0.6)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Service Controller
                </div>
                <h3 style={{ margin: '0.2rem 0 0', fontSize: '1.25rem', fontWeight: 800 }}>
                  {activeTenant.name} — Operations
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTenant(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {opsMessage && (
              <div
                style={{
                  padding: '0.65rem 0.9rem',
                  borderRadius: '8px',
                  marginBottom: '1rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  backgroundColor: opsMessage.type === 'ok' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                  border: `1px solid ${opsMessage.type === 'ok' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                  color: opsMessage.type === 'ok' ? '#34d399' : '#f87171',
                }}
              >
                {opsMessage.text}
              </div>
            )}

            <form onSubmit={handleSaveOps} style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
              <div>
                <label style={modalLabel}>Plan Tier</label>
                <PremiumSelect
                  theme="dark"
                  value={opsPlan}
                  onChange={setOpsPlan}
                  options={[
                    { value: 'FREE', label: 'Free', description: 'Limited trial tier' },
                    { value: 'PRO', label: 'Pro', badge: 'Standard', description: 'Full tracking & automated captures' },
                    { value: 'ENTERPRISE', label: 'Enterprise', badge: 'Scale', description: 'High-volume multi-team tier' },
                  ]}
                />
              </div>

              <div>
                <label style={modalLabel}>Operational Status</label>
                <PremiumSelect
                  theme="dark"
                  value={opsStatus}
                  onChange={setOpsStatus}
                  options={[
                    { value: 'Active', label: 'Operational (Active)', badge: 'Live', description: 'Normal workspace access' },
                    { value: 'Frozen', label: 'Frozen (Suspended)', description: 'Temporarily pause workspace access' },
                    { value: 'Terminated', label: 'Terminated', description: 'Service deactivated' },
                  ]}
                />
              </div>

              <div>
                <label style={modalLabel}>Auto-Pause Idle Timeout</label>
                <PremiumSelect
                  theme="dark"
                  value={opsIdle}
                  onChange={setOpsIdle}
                  options={[
                    { value: '0', label: 'Disabled', description: 'Never auto-pause inactive sessions' },
                    { value: '3', label: '3 minutes', description: 'Strict inactivity cutoff' },
                    { value: '5', label: '5 minutes', badge: 'Recommended', description: 'Balanced default' },
                    { value: '10', label: '10 minutes', description: 'Relaxed timeout' },
                    { value: '15', label: '15 minutes', description: 'Extended timeout' },
                  ]}
                />
              </div>

              {/* Emergency Session Kill Switch */}
              <div
                style={{
                  marginTop: '0.25rem',
                  padding: '0.9rem 1rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(239, 68, 68, 0.07)',
                  border: '1px solid rgba(239, 68, 68, 0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fca5a5' }}>
                    Force Stop Active Timers
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    Currently running: {activeTenant.liveSessionsCount} session(s)
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleForceStop}
                  style={{
                    padding: '0.45rem 0.8rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    backgroundColor: 'rgba(239, 68, 68, 0.16)',
                    color: '#fca5a5',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  ⏹ Stop All
                </button>
              </div>

              {/* Screen Recording ($3/emp/mo) Platform Permission */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '10px',
                  backgroundColor: opsRecApproved ? 'rgba(16, 185, 129, 0.12)' : 'rgba(15, 23, 42, 0.55)',
                  border: `1px solid ${opsRecApproved ? 'rgba(16, 185, 129, 0.4)' : '#334155'}`,
                }}
              >
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f8fafc' }}>
                    🎬 Screen Recording (3-Day Cloud Backup · $3/emp)
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#94a3b8', marginTop: '2px' }}>
                    Grant permission to store 3-day HD screen playback on TrackMyCursor Cloud.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={opsRecLoading}
                  onClick={handleToggleScreenRecPermission}
                  style={{
                    padding: '0.45rem 0.9rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: opsRecApproved ? '#10b981' : '#334155',
                    color: '#ffffff',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: opsRecLoading ? 'wait' : 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {opsRecLoading ? '...' : opsRecApproved ? '✓ Approved' : 'Grant Access'}
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setActiveTenant(null)}
                  style={{
                    padding: '0.6rem 1.1rem',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    backgroundColor: 'transparent',
                    color: '#e2e8f0',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  style={{
                    padding: '0.6rem 1.35rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#3b82f6',
                    color: '#ffffff',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {isPending ? 'Applying...' : 'Apply Operations'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Move workspace to Trash Bin?"
        description={`${deleteTarget?.name || 'This workspace'} will be moved to Trash Bin. You can restore it anytime.`}
        confirmLabel="Move to Trash Bin"
        tone="danger"
        busy={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          setDeleteTarget(null);
          startTransition(async () => {
            await softDeleteCompany(id);
          });
        }}
      />
    </div>
  );
}

const modalLabel: React.CSSProperties = {
  display: 'block',
  fontSize: '0.82rem',
  fontWeight: 600,
  color: '#94a3b8',
  marginBottom: '0.45rem',
};

const styles = {
  container: {
    padding: '2rem 2.25rem',
    color: '#e2e8f0',
    fontFamily: '"Inter", sans-serif',
    maxWidth: '100%',
    boxSizing: 'border-box' as const,
  },
  headerSection: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '16px',
    padding: '1.4rem 1.5rem',
    marginBottom: '1.75rem',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '1.25rem',
  },
  headerTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: '1rem',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  iconBox: {
    width: '48px',
    height: '48px',
    backgroundColor: '#3b82f6',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
    flexShrink: 0,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap' as const,
  },
  searchBox: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '10px',
    padding: '0.62rem 1rem',
    color: 'white',
    width: '260px',
    maxWidth: '100%',
    fontSize: '0.85rem',
    outline: 'none',
  },
  deployBtn: {
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontWeight: 700,
    fontSize: '0.84rem',
    padding: '0.62rem 1.15rem',
    borderRadius: '10px',
    border: 'none',
    cursor: 'pointer',
    whiteSpace: 'nowrap' as const,
  },
  headerBottom: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: '1rem',
    borderTop: '1px solid #1e293b',
    paddingTop: '1.15rem',
  },
  tabsLeft: {
    display: 'flex',
    gap: '0.65rem',
  },
  tabBlue: {
    backgroundColor: '#3b82f6',
    color: 'white',
    padding: '0.48rem 0.95rem',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: 700,
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  tabDark: {
    backgroundColor: '#1e293b',
    color: '#94a3b8',
    padding: '0.48rem 0.95rem',
    borderRadius: '8px',
    fontSize: '0.82rem',
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  tabBadgeWhite: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    color: 'white',
    padding: '1px 7px',
    borderRadius: '999px',
    fontSize: '0.72rem',
  },
  tabBadgeDark: {
    backgroundColor: '#0f172a',
    color: '#94a3b8',
    padding: '1px 7px',
    borderRadius: '999px',
    fontSize: '0.72rem',
  },
  tabsCenter: {
    display: 'flex',
    backgroundColor: '#0b1222',
    border: '1px solid #1e293b',
    padding: '0.25rem',
    borderRadius: '999px',
    gap: '0.25rem',
  },
  pillTabActive: {
    backgroundColor: '#1e293b',
    color: 'white',
    padding: '0.35rem 0.9rem',
    borderRadius: '999px',
    fontSize: '0.76rem',
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer',
  },
  pillTabInactive: {
    backgroundColor: 'transparent',
    color: '#64748b',
    padding: '0.35rem 0.9rem',
    borderRadius: '999px',
    fontSize: '0.76rem',
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer',
  },
  healthIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
  },
  healthIcon: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    color: '#10b981',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid rgba(16, 185, 129, 0.25)',
  },
  tableCard: {
    backgroundColor: '#0f172a',
    borderRadius: '14px',
    border: '1px solid #1e293b',
    overflowX: 'auto' as const,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    textAlign: 'left' as const,
  },
  th: {
    padding: '0.95rem 1.25rem',
    fontSize: '0.7rem',
    fontWeight: 700,
    textTransform: 'uppercase' as const,
    color: '#64748b',
    borderBottom: '1px solid #1e293b',
    letterSpacing: '0.05em',
    whiteSpace: 'nowrap' as const,
  },
  td: {
    padding: '1.1rem 1.25rem',
    borderBottom: '1px solid #1e293b',
    fontSize: '0.86rem',
    verticalAlign: 'middle' as const,
  },
  avatar: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    color: 'white',
    fontSize: '0.85rem',
    flexShrink: 0,
  },
  tierPill: {
    backgroundColor: 'rgba(168, 85, 247, 0.14)',
    color: '#c084fc',
    padding: '0.3rem 0.72rem',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: 700,
    border: '1px solid rgba(168, 85, 247, 0.25)',
    display: 'inline-block',
    whiteSpace: 'nowrap' as const,
  },
  tierPillStartup: {
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    color: '#60a5fa',
    padding: '0.3rem 0.72rem',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: 700,
    border: '1px solid rgba(59, 130, 246, 0.25)',
    display: 'inline-block',
    whiteSpace: 'nowrap' as const,
  },
  statusPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.3rem 0.72rem',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: 700,
    border: '1px solid',
    whiteSpace: 'nowrap' as const,
  },
  statusDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
  },
};
