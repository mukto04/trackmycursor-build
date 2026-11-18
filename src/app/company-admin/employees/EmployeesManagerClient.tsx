'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { addEmployee } from '../actions';
import ResetPasswordButton from './ResetPasswordButton';

export interface EmployeeRowItem {
  id: string;
  name: string | null;
  email: string;
  role: string;
  screenshotsEnabled: boolean;
  customCaptureInterval: number | null;
  customIdleTimeout: number | null;
  createdAt: string;
}

interface EmployeesManagerProps {
  companyId: string;
  plan: string;
  paidSeats: number;
  companyDefaultCapture: number;
  companyDefaultIdle: number;
  initialEmployees: EmployeeRowItem[];
}

export default function EmployeesManagerClient({
  companyId,
  plan,
  paidSeats,
  companyDefaultCapture,
  companyDefaultIdle,
  initialEmployees,
}: EmployeesManagerProps) {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeRowItem[]>(initialEmployees);
  const [filterTab, setFilterTab] = useState<'all' | 'on' | 'off' | 'custom'>('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Per-employee Tracker Settings modal state
  const [editingEmp, setEditingEmp] = useState<EmployeeRowItem | null>(null);
  const [modalScreenshotsOn, setModalScreenshotsOn] = useState(true);
  const [modalCapture, setModalCapture] = useState<string>('default');
  const [modalIdle, setModalIdle] = useState<string>('default');
  const [savingSettings, setSavingSettings] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Add Employee modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', password: '' });
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, startAddTransition] = useTransition();

  // Quick inline toggle loading
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const on = employees.filter((e) => e.screenshotsEnabled).length;
    const off = employees.length - on;
    const custom = employees.filter(
      (e) => e.customCaptureInterval !== null || e.customIdleTimeout !== null
    ).length;
    return { all: employees.length, on, off, custom };
  }, [employees]);

  const visibleEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (filterTab === 'on' && !emp.screenshotsEnabled) return false;
      if (filterTab === 'off' && emp.screenshotsEnabled) return false;
      if (filterTab === 'custom' && emp.customCaptureInterval === null && emp.customIdleTimeout === null) {
        return false;
      }
      if (!q) return true;
      return (
        (emp.name || '').toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q)
      );
    });
  }, [employees, filterTab, search]);

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  const openSettingsModal = (emp: EmployeeRowItem) => {
    setEditingEmp(emp);
    setModalScreenshotsOn(emp.screenshotsEnabled);
    setModalCapture(emp.customCaptureInterval !== null ? String(emp.customCaptureInterval) : 'default');
    setModalIdle(emp.customIdleTimeout !== null ? String(emp.customIdleTimeout) : 'default');
    setModalError(null);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setSavingSettings(true);
    setModalError(null);

    const captureVal = modalCapture === 'default' ? null : Number(modalCapture);
    const idleVal = modalIdle === 'default' ? null : Number(modalIdle);

    try {
      const res = await fetch('/api/company-admin/employees/tracker-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editingEmp.id,
          screenshotsEnabled: modalScreenshotsOn,
          captureIntervalMinutes: captureVal,
          idleTimeoutMinutes: idleVal,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setModalError(data.error || 'Failed to save tracker settings.');
        return;
      }

      setEmployees((prev) =>
        prev.map((item) =>
          item.id === editingEmp.id
            ? {
                ...item,
                screenshotsEnabled: modalScreenshotsOn,
                customCaptureInterval: captureVal,
                customIdleTimeout: idleVal,
              }
            : item
        )
      );
      setEditingEmp(null);
      router.refresh();
    } catch {
      setModalError('Network error while saving settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleQuickToggleScreenshots = async (emp: EmployeeRowItem) => {
    const nextEnabled = !emp.screenshotsEnabled;
    setTogglingId(emp.id);
    try {
      const res = await fetch('/api/company-admin/employees/tracker-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: emp.id,
          screenshotsEnabled: nextEnabled,
          captureIntervalMinutes: emp.customCaptureInterval,
          idleTimeoutMinutes: emp.customIdleTimeout,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEmployees((prev) =>
          prev.map((item) =>
            item.id === emp.id ? { ...item, screenshotsEnabled: nextEnabled } : item
          )
        );
        router.refresh();
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    startAddTransition(async () => {
      const res = await addEmployee(companyId, addForm.name, addForm.email, addForm.password);
      if (res.success) {
        setAddForm({ name: '', email: '', password: '' });
        setShowAddModal(false);
        // Reload fresh list from server
        window.location.reload();
      } else {
        setAddError(res.error || 'Failed to add employee.');
      }
    });
  };

  const seatPct = paidSeats > 0 ? Math.min(100, Math.round((employees.length / paidSeats) * 100)) : 0;
  const formatIdleLabel = (mins: number) => (mins === 0 ? 'Disabled' : `${mins} min${mins === 1 ? '' : 's'}`);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* TOP HEADER */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
            Employees &amp; Tracker Permissions
          </h1>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.875rem' }}>
            Manage team seats and customize per-employee screenshot, interval, and idle timeout rules.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleRefresh}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 0.95rem',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span style={{ display: 'inline-block', transform: refreshing ? 'rotate(180deg)' : 'none', transition: 'transform 0.3s' }}>
              ↻
            </span>
            Refresh
          </button>

          <Link
            href="/company-admin/subscriptions"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 1rem',
              borderRadius: '10px',
              backgroundColor: '#eff6ff',
              color: '#2563eb',
              textDecoration: 'none',
              fontSize: '0.84rem',
              fontWeight: 700,
              border: '1px solid #bfdbfe',
            }}
          >
            👥 Adjust Seats
          </Link>

          <button
            type="button"
            onClick={() => {
              setAddError(null);
              setShowAddModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.58rem 1.15rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#4f46e5',
              color: '#ffffff',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(79, 70, 229, 0.28)',
            }}
          >
            + Add Employee
          </button>
        </div>
      </div>

      {/* SEAT ALLOCATION & COMPANY DEFAULTS BANNER */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#eef2ff',
              color: '#4f46e5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.15rem',
              flexShrink: 0,
            }}
          >
            👥
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>
              Tracker Seats Allocation
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                <strong style={{ color: '#0f172a' }}>{employees.length}</strong> of{' '}
                <strong style={{ color: '#0f172a' }}>{paidSeats}</strong> seats active
              </span>
              <div style={{ width: '110px', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${seatPct}%`,
                    height: '100%',
                    backgroundColor: seatPct >= 95 ? '#f59e0b' : '#4f46e5',
                    borderRadius: '999px',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Link
            href="/company-admin/settings"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.42rem 0.85rem',
              borderRadius: '999px',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              color: '#475569',
              fontSize: '0.76rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
            title="Edit global company defaults in Settings"
          >
            <span>⚙️ Company Defaults:</span>
            <strong style={{ color: '#0f172a' }}>Every {companyDefaultCapture}m</strong>
            <span>•</span>
            <strong style={{ color: '#0f172a' }}>Idle {formatIdleLabel(companyDefaultIdle)}</strong>
          </Link>

          <span
            style={{
              padding: '0.42rem 0.85rem',
              borderRadius: '999px',
              backgroundColor: '#eef2ff',
              border: '1px solid #c7d2fe',
              color: '#4338ca',
              fontSize: '0.75rem',
              fontWeight: 700,
              letterSpacing: '0.02em',
            }}
          >
            {plan} PLAN • MONTHLY
          </span>
        </div>
      </div>

      {/* FILTER TABS & SEARCH ROW */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '0.25rem',
            gap: '0.25rem',
            flexWrap: 'wrap',
          }}
        >
          {[
            { id: 'all' as const, label: `All Employees (${counts.all})` },
            { id: 'on' as const, label: `● Screenshots ON (${counts.on})` },
            { id: 'off' as const, label: `Screenshots OFF (${counts.off})` },
            { id: 'custom' as const, label: `Custom Rules (${counts.custom})` },
          ].map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                style={{
                  padding: '0.42rem 0.85rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: active ? '#f1f5f9' : 'transparent',
                  color: active ? '#0f172a' : '#64748b',
                  fontSize: '0.8rem',
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Search by employee name or email..."
          style={{
            padding: '0.52rem 0.95rem',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            backgroundColor: '#ffffff',
            color: '#0f172a',
            fontSize: '0.84rem',
            width: '280px',
            maxWidth: '100%',
            outline: 'none',
          }}
        />
      </div>

      {/* EMPLOYEES TABLE */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '820px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              <th style={thStyle}>Employee</th>
              <th style={thStyle}>Tracker / Screenshots</th>
              <th style={thStyle}>Capture Interval</th>
              <th style={thStyle}>Idle Timeout</th>
              <th style={thStyle}>Joined</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {visibleEmployees.map((emp) => {
              const effCapture = emp.customCaptureInterval ?? companyDefaultCapture;
              const effIdle = emp.customIdleTimeout ?? companyDefaultIdle;
              const isCustomCapture = emp.customCaptureInterval !== null;
              const isCustomIdle = emp.customIdleTimeout !== null;

              return (
                <tr key={emp.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '50%',
                          backgroundColor: '#eef2ff',
                          color: '#4338ca',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          flexShrink: 0,
                        }}
                      >
                        {(emp.name || emp.email).substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                          {emp.name || '—'}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{emp.email}</div>
                      </div>
                    </div>
                  </td>

                  <td style={tdStyle}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.28rem 0.72rem',
                        borderRadius: '999px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        backgroundColor: emp.screenshotsEnabled ? '#ecfdf5' : '#f1f5f9',
                        color: emp.screenshotsEnabled ? '#059669' : '#64748b',
                        border: `1px solid ${emp.screenshotsEnabled ? '#a7f3d0' : '#cbd5e1'}`,
                      }}
                    >
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: emp.screenshotsEnabled ? '#10b981' : '#94a3b8',
                        }}
                      />
                      {emp.screenshotsEnabled ? 'Screenshots ON' : 'Screenshots OFF'}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ color: '#4f46e5', fontSize: '0.7rem' }}>●</span>
                      <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.84rem' }}>
                        Every {effCapture} mins
                      </span>
                      <span style={isCustomCapture ? customBadge : defaultBadge}>
                        {isCustomCapture ? 'Custom' : 'Default'}
                      </span>
                    </div>
                  </td>

                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.84rem' }}>
                        {formatIdleLabel(effIdle)}
                      </span>
                      <span style={isCustomIdle ? customBadge : defaultBadge}>
                        {isCustomIdle ? 'Custom' : 'Default'}
                      </span>
                    </div>
                  </td>

                  <td style={{ ...tdStyle, color: '#64748b', fontSize: '0.82rem' }}>
                    {new Date(emp.createdAt).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>

                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        disabled={togglingId === emp.id}
                        onClick={() => handleQuickToggleScreenshots(emp)}
                        style={{
                          padding: '0.38rem 0.78rem',
                          borderRadius: '8px',
                          border: emp.screenshotsEnabled ? '1px solid #cbd5e1' : 'none',
                          backgroundColor: emp.screenshotsEnabled ? '#ffffff' : '#10b981',
                          color: emp.screenshotsEnabled ? '#334155' : '#ffffff',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: togglingId === emp.id ? 'wait' : 'pointer',
                        }}
                        title={emp.screenshotsEnabled ? 'Disable screenshots for this employee' : 'Enable screenshots for this employee'}
                      >
                        {emp.screenshotsEnabled ? 'Disable' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openSettingsModal(emp)}
                        title="Customize individual tracker settings"
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          backgroundColor: '#f8fafc',
                          color: '#334155',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="4" y1="21" x2="4" y2="14" />
                          <line x1="4" y1="10" x2="4" y2="3" />
                          <line x1="12" y1="21" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12" y2="3" />
                          <line x1="20" y1="21" x2="20" y2="16" />
                          <line x1="20" y1="12" x2="20" y2="3" />
                          <line x1="1" y1="14" x2="7" y2="14" />
                          <line x1="9" y1="8" x2="15" y2="8" />
                          <line x1="17" y1="16" x2="23" y2="16" />
                        </svg>
                      </button>

                      <ResetPasswordButton userId={emp.id} employeeName={emp.name || emp.email} />
                    </div>
                  </td>
                </tr>
              );
            })}

            {visibleEmployees.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '3rem 1.5rem', color: '#94a3b8', fontSize: '0.9rem' }}>
                  {employees.length === 0
                    ? 'No employees yet. Click "+ Add Employee" to invite your first team member.'
                    : 'No employees match your filter or search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* PER-EMPLOYEE TRACKER SETTINGS MODAL */}
      {editingEmp && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '500px',
              padding: '1.75rem',
              boxShadow: '0 24px 55px rgba(15, 23, 42, 0.25)',
              color: '#0f172a',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '1rem',
                marginBottom: '1.25rem',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ color: '#4f46e5', fontSize: '1.15rem' }}>🎛️</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                    Tracker Settings: {editingEmp.name || editingEmp.email}
                  </h3>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Override company defaults for this individual employee
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.15rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div
                style={{
                  marginBottom: '1rem',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '8px',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Screenshots Monitoring Toggle */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e293b' }}>
                    Screenshots Monitoring
                  </label>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.65rem',
                      borderRadius: '999px',
                      backgroundColor: modalScreenshotsOn ? '#ecfdf5' : '#f1f5f9',
                      color: modalScreenshotsOn ? '#059669' : '#64748b',
                      border: `1px solid ${modalScreenshotsOn ? '#a7f3d0' : '#cbd5e1'}`,
                    }}
                  >
                    {modalScreenshotsOn ? 'Screenshots ON' : 'Screenshots OFF'}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <button
                    type="button"
                    onClick={() => setModalScreenshotsOn(true)}
                    style={{
                      padding: '0.68rem 1rem',
                      borderRadius: '10px',
                      border: modalScreenshotsOn ? 'none' : '1px solid #e2e8f0',
                      backgroundColor: modalScreenshotsOn ? '#4f46e5' : '#ffffff',
                      color: modalScreenshotsOn ? '#ffffff' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    📷 Enabled (On)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalScreenshotsOn(false)}
                    style={{
                      padding: '0.68rem 1rem',
                      borderRadius: '10px',
                      border: !modalScreenshotsOn ? 'none' : '1px solid #e2e8f0',
                      backgroundColor: !modalScreenshotsOn ? '#334155' : '#ffffff',
                      color: !modalScreenshotsOn ? '#ffffff' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    🚫 Disabled (Off)
                  </button>
                </div>
              </div>

              {/* Capture Interval */}
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.45rem' }}>
                  Capture Interval (Minutes)
                </label>
                <PremiumSelect
                  theme="light"
                  value={modalCapture}
                  onChange={setModalCapture}
                  options={[
                    {
                      value: 'default',
                      label: `Company Default (Every ${companyDefaultCapture} mins)`,
                      badge: 'Default',
                      description: 'Inherits global company setting automatically',
                    },
                    { value: '3', label: 'Every 3 minutes', description: 'High frequency capture' },
                    { value: '5', label: 'Every 5 minutes', description: 'Standard interval' },
                    { value: '10', label: 'Every 10 minutes', description: 'Light capture frequency' },
                    { value: '15', label: 'Every 15 minutes', description: 'Minimal capture frequency' },
                  ]}
                />
                <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.35rem' }}>
                  Screenshots will be taken at this frequency for this employee.
                </div>
              </div>

              {/* Idle Detection Timeout */}
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.45rem' }}>
                  Idle Detection Timeout (Minutes)
                </label>
                <PremiumSelect
                  theme="light"
                  value={modalIdle}
                  onChange={setModalIdle}
                  options={[
                    {
                      value: 'default',
                      label: `Company Default (${formatIdleLabel(companyDefaultIdle)})`,
                      badge: 'Default',
                      description: 'Inherits global company setting automatically',
                    },
                    { value: '0', label: 'Disabled (Never auto-pause)', description: 'Do not auto-pause on inactivity' },
                    { value: '1', label: '1 minute', description: 'Ultra-strict timeout' },
                    { value: '3', label: '3 minutes', description: 'Strict idle timeout' },
                    { value: '5', label: '5 minutes', description: 'Balanced default' },
                    { value: '10', label: '10 minutes', description: 'Relaxed timeout' },
                    { value: '15', label: '15 minutes', description: 'Extended timeout' },
                  ]}
                />
                <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.35rem' }}>
                  Auto-pause tracker after this many minutes of inactivity.
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '1rem',
                  borderTop: '1px solid #f1f5f9',
                  gap: '0.75rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setModalCapture('default');
                    setModalIdle('default');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#4f46e5',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  ↺ Reset to Defaults
                </button>

                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button
                    type="button"
                    onClick={() => setEditingEmp(null)}
                    style={{
                      padding: '0.58rem 1.05rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#334155',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    style={{
                      padding: '0.58rem 1.25rem',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: '#4f46e5',
                      color: '#ffffff',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      cursor: savingSettings ? 'wait' : 'pointer',
                    }}
                  >
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD NEW EMPLOYEE MODAL */}
      {showAddModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '450px',
              padding: '1.75rem',
              boxShadow: '0 24px 55px rgba(15, 23, 42, 0.25)',
              color: '#0f172a',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Add New Employee</h3>
                <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.15rem' }}>
                  Seats used: {employees.length} / {paidSeats} • Inherits company defaults automatically
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.15rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {addError && (
              <div
                style={{
                  marginBottom: '1rem',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '8px',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {addError}
              </div>
            )}

            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={modalFieldLabel}>Full Name</label>
                <input
                  type="text"
                  required
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="e.g. Arif Hossain"
                  style={modalInput}
                />
              </div>
              <div>
                <label style={modalFieldLabel}>Email Address</label>
                <input
                  type="email"
                  required
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  placeholder="employee@company.com"
                  style={modalInput}
                />
              </div>
              <div>
                <label style={modalFieldLabel}>Temporary Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  placeholder="Minimum 6 characters"
                  style={modalInput}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    padding: '0.58rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdding}
                  style={{
                    padding: '0.58rem 1.25rem',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: '#4f46e5',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: isAdding ? 'wait' : 'pointer',
                  }}
                >
                  {isAdding ? 'Adding...' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const thStyle: React.CSSProperties = {
  padding: '0.9rem 1.25rem',
  textAlign: 'left',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
};

const tdStyle: React.CSSProperties = {
  padding: '0.95rem 1.25rem',
  verticalAlign: 'middle',
};

const defaultBadge: React.CSSProperties = {
  fontSize: '0.66rem',
  fontWeight: 600,
  padding: '0.12rem 0.45rem',
  borderRadius: '999px',
  backgroundColor: '#f1f5f9',
  color: '#64748b',
};

const customBadge: React.CSSProperties = {
  fontSize: '0.66rem',
  fontWeight: 700,
  padding: '0.12rem 0.48rem',
  borderRadius: '999px',
  backgroundColor: '#eef2ff',
  color: '#4f46e5',
  border: '1px solid #c7d2fe',
};

const modalFieldLabel: React.CSSProperties = {
  display: 'block',
  fontSize: '0.82rem',
  fontWeight: 600,
  color: '#334155',
  marginBottom: '0.4rem',
};

const modalInput: React.CSSProperties = {
  width: '100%',
  padding: '0.65rem 0.85rem',
  borderRadius: '10px',
  border: '1px solid #cbd5e1',
  fontSize: '0.88rem',
  outline: 'none',
  boxSizing: 'border-box',
};
