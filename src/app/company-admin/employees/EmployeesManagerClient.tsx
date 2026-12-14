'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { addEmployee } from '../actions';
import ResetPasswordButton from './ResetPasswordButton';
import type { DepartmentItem } from '@/lib/company-departments';

export interface EmployeeRowItem {
  id: string;
  name: string | null;
  email: string;
  avatarUrl?: string | null;
  role: string;
  departmentId?: string | null;
  disabled: boolean;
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
  initialDepartments?: DepartmentItem[];
}

export default function EmployeesManagerClient({
  companyId,
  plan,
  paidSeats,
  companyDefaultCapture,
  companyDefaultIdle,
  initialEmployees,
  initialDepartments = [],
}: EmployeesManagerProps) {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeRowItem[]>(initialEmployees);
  const [departments, setDepartments] = useState<DepartmentItem[]>(initialDepartments);
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('all');
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'disabled' | 'custom'>('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Manage Departments modal state
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [deptLoading, setDeptLoading] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [renamingDeptId, setRenamingDeptId] = useState<string | null>(null);
  const [renamingDeptName, setRenamingDeptName] = useState('');

  // Per-employee Tracker Settings modal state
  const [editingEmp, setEditingEmp] = useState<EmployeeRowItem | null>(null);
  const [modalDepartmentId, setModalDepartmentId] = useState<string>('');
  const [modalScreenshotsOn, setModalScreenshotsOn] = useState(true);
  const [modalCapture, setModalCapture] = useState<string>('default');
  const [modalIdle, setModalIdle] = useState<string>('default');
  const [savingSettings, setSavingSettings] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Add Employee modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPaywallModal, setShowPaywallModal] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', password: '', departmentId: '' });
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, startAddTransition] = useTransition();

  const handleGenerateAddPassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const nums = '23456789';
    const syms = '@#$%&*';
    const all = upper + lower + nums + syms;
    const picks = [
      upper[Math.floor(Math.random() * upper.length)],
      lower[Math.floor(Math.random() * lower.length)],
      nums[Math.floor(Math.random() * nums.length)],
      syms[Math.floor(Math.random() * syms.length)],
    ];
    for (let i = 0; i < 6; i++) {
      picks.push(all[Math.floor(Math.random() * all.length)]);
    }
    const generated = picks.sort(() => Math.random() - 0.5).join('');
    setAddForm((prev) => ({ ...prev, password: generated }));
    setShowAddPassword(true);
  };

  // Quick inline toggle loading
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const active = employees.filter((e) => !e.disabled).length;
    const disabled = employees.length - active;
    const custom = employees.filter(
      (e) => e.customCaptureInterval !== null || e.customIdleTimeout !== null
    ).length;
    return { all: employees.length, active, disabled, custom };
  }, [employees]);

  const deptNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of departments) m.set(d.id, d.name);
    return m;
  }, [departments]);

  const handleCreateDepartment = async (presetName?: string) => {
    const clean = (presetName ?? newDeptName).trim();
    if (!clean || deptLoading) return;
    setDeptLoading(true);
    setDeptError(null);
    try {
      const res = await fetch('/api/company-admin/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', name: clean }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setDeptError(json.error || 'Failed to create department.');
        return;
      }
      setDepartments(json.departments || []);
      if (!presetName) setNewDeptName('');
      if (json.department?.id && showAddModal && !addForm.departmentId) {
        setAddForm((prev) => ({ ...prev, departmentId: json.department.id }));
      }
      router.refresh();
    } catch {
      setDeptError('Network error while creating department.');
    } finally {
      setDeptLoading(false);
    }
  };

  const handleRenameDepartment = async (id: string) => {
    const clean = renamingDeptName.trim();
    if (!clean || deptLoading) return;
    setDeptLoading(true);
    setDeptError(null);
    try {
      const res = await fetch('/api/company-admin/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rename', id, name: clean }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setDeptError(json.error || 'Failed to rename department.');
        return;
      }
      setDepartments(json.departments || []);
      setRenamingDeptId(null);
      setRenamingDeptName('');
      router.refresh();
    } catch {
      setDeptError('Network error while renaming department.');
    } finally {
      setDeptLoading(false);
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    if (deptLoading) return;
    setDeptLoading(true);
    setDeptError(null);
    try {
      const res = await fetch(`/api/company-admin/departments?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setDepartments(json.departments || []);
        setEmployees((prev) =>
          prev.map((e) => (e.departmentId === id ? { ...e, departmentId: null } : e))
        );
        if (selectedDeptFilter === id) setSelectedDeptFilter('all');
        router.refresh();
      }
    } finally {
      setDeptLoading(false);
    }
  };

  const visibleEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (filterTab === 'active' && emp.disabled) return false;
      if (filterTab === 'disabled' && !emp.disabled) return false;
      if (filterTab === 'custom' && emp.customCaptureInterval === null && emp.customIdleTimeout === null) {
        return false;
      }
      if (selectedDeptFilter === 'unassigned' && emp.departmentId) return false;
      if (
        selectedDeptFilter !== 'all' &&
        selectedDeptFilter !== 'unassigned' &&
        emp.departmentId !== selectedDeptFilter
      ) {
        return false;
      }
      if (!q) return true;
      const deptName = emp.departmentId ? deptNameById.get(emp.departmentId) || '' : '';
      return (
        (emp.name || '').toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        deptName.toLowerCase().includes(q)
      );
    });
  }, [employees, filterTab, selectedDeptFilter, search, deptNameById]);

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  const openSettingsModal = (emp: EmployeeRowItem) => {
    setEditingEmp(emp);
    setModalDepartmentId(emp.departmentId || '');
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
      const [res] = await Promise.all([
        fetch('/api/company-admin/employees/tracker-settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: editingEmp.id,
            screenshotsEnabled: modalScreenshotsOn,
            captureIntervalMinutes: captureVal,
            idleTimeoutMinutes: idleVal,
          }),
        }),
        fetch('/api/company-admin/departments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'assign',
            userId: editingEmp.id,
            departmentId: modalDepartmentId || null,
          }),
        }),
      ]);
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
                departmentId: modalDepartmentId || null,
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

  const handleToggleEmployeeAccess = async (emp: EmployeeRowItem) => {
    const nextDisabled = !emp.disabled;
    setTogglingId(emp.id);
    try {
      const res = await fetch('/api/company-admin/employees/tracker-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: emp.id,
          disabled: nextDisabled,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEmployees((prev) =>
          prev.map((item) =>
            item.id === emp.id ? { ...item, disabled: nextDisabled } : item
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
      const res = await addEmployee(
        companyId,
        addForm.name,
        addForm.email,
        addForm.password,
        addForm.departmentId || undefined
      );
      if (res.success) {
        setAddForm({ name: '', email: '', password: '', departmentId: '' });
        setShowAddModal(false);
        // Reload fresh list from server
        window.location.reload();
      } else {
        if ((res as any).requiresSubscription) {
          setShowAddModal(false);
          setShowPaywallModal(true);
          return;
        }
        setAddError(res.error || 'Failed to add employee.');
      }
    });
  };

  const paidActiveCount = useMemo(
    () => employees.filter((e) => e.role !== 'ADMIN' && !e.disabled).length,
    [employees]
  );
  const seatPct = paidSeats > 0 ? Math.min(100, Math.round((paidActiveCount / paidSeats) * 100)) : 0;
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
              color: '#14b268',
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
              setDeptError(null);
              setShowDeptModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.56rem 1.05rem',
              borderRadius: '10px',
              border: '1px solid #a7f3d0',
              backgroundColor: '#ecfdf5',
              color: '#047857',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            + Add Department{departments.length > 0 ? ` (${departments.length})` : ''}
          </button>

          <button
            type="button"
            onClick={() => {
              if (paidSeats <= 0) {
                setShowPaywallModal(true);
              } else {
                setAddError(null);
                setShowAddModal(true);
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.58rem 1.15rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#10b981',
              color: '#ffffff',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
            }}
          >
            + Add Employee
          </button>
        </div>
      </div>

      {/* FREE EXPLORATION UPGRADE BANNER */}
      {paidSeats <= 0 && (
        <div
          style={{
            backgroundColor: '#052e16',
            border: '1px solid #166534',
            borderRadius: '14px',
            padding: '1.25rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            boxShadow: '0 6px 16px rgba(16, 185, 129, 0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.35rem',
                flexShrink: 0,
              }}
            >
              💎
            </div>
            <div>
              <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#f8fafc' }}>
                Free Exploration Workspace (1 Free Admin Test Seat Active)
              </div>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                Log into the Desktop Tracker with your admin account to test live tracking for free. Subscribe anytime to invite team members.
              </div>
            </div>
          </div>
          <Link
            href="/company-admin/subscriptions"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.62rem 1.35rem',
              borderRadius: '9px',
              backgroundColor: '#10b981',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.85rem',
              textDecoration: 'none',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
            }}
          >
            Choose Subscription Plan →
          </Link>
        </div>
      )}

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
              backgroundColor: '#ecfdf5',
              color: '#10b981',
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
                <strong style={{ color: '#0f172a' }}>{paidActiveCount}</strong> active of{' '}
                <strong style={{ color: '#0f172a' }}>{paidSeats}</strong> paid seats
              </span>
              <div style={{ width: '110px', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${seatPct}%`,
                    height: '100%',
                    backgroundColor: seatPct >= 95 ? '#f59e0b' : '#10b981',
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
              backgroundColor: '#ecfdf5',
              border: '1px solid #c7d2fe',
              color: '#059669',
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
            { id: 'active' as const, label: `● Active / Allowed (${counts.active})` },
            { id: 'disabled' as const, label: `Disabled (${counts.disabled})` },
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <div style={{ minWidth: '195px' }}>
            <PremiumSelect
              theme="light"
              size="sm"
              searchable={departments.length >= 6}
              searchPlaceholder="Search department..."
              value={selectedDeptFilter}
              onChange={(val) => setSelectedDeptFilter(val)}
              options={[
                { value: 'all', label: 'All Departments' },
                ...departments.map((d) => ({ value: d.id, label: d.name })),
                { value: 'unassigned', label: 'Unassigned' },
              ]}
            />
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
              width: '265px',
              maxWidth: '100%',
              outline: 'none',
            }}
          />
        </div>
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
              <th style={thStyle}>Department</th>
              <th style={thStyle}>Tracker Status</th>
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
                          backgroundColor: '#ecfdf5',
                          color: '#059669',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          flexShrink: 0,
                          overflow: 'hidden',
                          border: emp.avatarUrl ? '1px solid #cbd5e1' : 'none',
                        }}
                      >
                        {emp.avatarUrl ? (
                          <img
                            src={emp.avatarUrl}
                            alt={emp.name || emp.email}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          (emp.name || emp.email).substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                            {emp.name || '—'}
                          </span>
                          {emp.role === 'ADMIN' && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '0.12rem 0.45rem',
                                borderRadius: '999px',
                                backgroundColor: '#eef2ff',
                                color: '#4f46e5',
                                border: '1px solid #c7d2fe',
                              }}
                            >
                              Admin · Free Seat
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{emp.email}</div>
                      </div>
                    </div>
                  </td>

                  <td style={tdStyle}>
                    {emp.departmentId && deptNameById.get(emp.departmentId) ? (
                      <button
                        type="button"
                        onClick={() => openSettingsModal(emp)}
                        title="Click to change department"
                        style={{
                          padding: '0.26rem 0.68rem',
                          borderRadius: '999px',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#f8fafc',
                          color: '#0f172a',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {deptNameById.get(emp.departmentId)}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openSettingsModal(emp)}
                        style={{
                          padding: '0.24rem 0.62rem',
                          borderRadius: '999px',
                          border: '1px dashed #cbd5e1',
                          backgroundColor: 'transparent',
                          color: '#64748b',
                          fontSize: '0.73rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        + Assign
                      </button>
                    )}
                  </td>

                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.28rem 0.72rem',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          backgroundColor: !emp.disabled ? '#ecfdf5' : '#f1f5f9',
                          color: !emp.disabled ? '#059669' : '#64748b',
                          border: `1px solid ${!emp.disabled ? '#a7f3d0' : '#cbd5e1'}`,
                        }}
                      >
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: !emp.disabled ? '#10b981' : '#94a3b8',
                          }}
                        />
                        {!emp.disabled ? 'Active / Allowed' : 'Disabled'}
                      </span>
                      {!emp.disabled && !emp.screenshotsEnabled && (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            padding: '0.16rem 0.5rem',
                            borderRadius: '999px',
                            backgroundColor: '#fef3c7',
                            color: '#b45309',
                          }}
                        >
                          No Screenshots
                        </span>
                      )}
                    </div>
                  </td>

                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ color: '#10b981', fontSize: '0.7rem' }}>●</span>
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
                        onClick={() => handleToggleEmployeeAccess(emp)}
                        style={{
                          padding: '0.38rem 0.82rem',
                          borderRadius: '8px',
                          border: !emp.disabled ? '1px solid #cbd5e1' : 'none',
                          backgroundColor: !emp.disabled ? '#ffffff' : '#10b981',
                          color: !emp.disabled ? '#334155' : '#ffffff',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: togglingId === emp.id ? 'wait' : 'pointer',
                        }}
                        title={!emp.disabled ? 'Disable this employee account and stop tracking' : 'Enable this employee account'}
                      >
                        {togglingId === emp.id ? '...' : !emp.disabled ? 'Disable' : 'Enable'}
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
                <td colSpan={7} style={{ textAlign: 'center', padding: '3rem 1.5rem', color: '#94a3b8', fontSize: '0.9rem' }}>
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
          onClick={() => setEditingEmp(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1.25rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '460px',
              padding: '2rem',
              boxShadow: '0 24px 60px -12px rgba(15, 23, 42, 0.28)',
              color: '#0f172a',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '1.15rem',
                marginBottom: '1.5rem',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '10px',
                    backgroundColor: '#ecfdf5',
                    color: '#10b981',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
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
                </div>
                <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.01em' }}>
                  {editingEmp.name || editingEmp.email}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                aria-label="Close"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {modalError && (
              <div
                style={{
                  marginBottom: '1.25rem',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '10px',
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

            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1.3rem' }}>
              {/* Department */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#334155' }}>
                    Department
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setDeptError(null);
                      setShowDeptModal(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#059669',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    + Manage Departments
                  </button>
                </div>
                <PremiumSelect
                  theme="light"
                  searchable={departments.length >= 6}
                  value={modalDepartmentId}
                  onChange={setModalDepartmentId}
                  options={[
                    { value: '', label: 'Unassigned (No Department)' },
                    ...departments.map((d) => ({ value: d.id, label: d.name })),
                  ]}
                />
              </div>

              {/* Screenshots Monitoring */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#334155' }}>
                    Screenshots Monitoring
                  </label>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '0.18rem 0.6rem',
                      borderRadius: '999px',
                      backgroundColor: modalScreenshotsOn ? '#ecfdf5' : '#f1f5f9',
                      color: modalScreenshotsOn ? '#059669' : '#64748b',
                    }}
                  >
                    {modalScreenshotsOn ? 'Active' : 'Paused'}
                  </span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '0.5rem',
                    padding: '0.3rem',
                    backgroundColor: '#f1f5f9',
                    borderRadius: '12px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModalScreenshotsOn(true)}
                    style={{
                      padding: '0.6rem 0.9rem',
                      borderRadius: '9px',
                      border: 'none',
                      backgroundColor: modalScreenshotsOn ? '#10b981' : 'transparent',
                      color: modalScreenshotsOn ? '#ffffff' : '#64748b',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      boxShadow: modalScreenshotsOn ? '0 2px 6px rgba(16, 185, 129, 0.25)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                    Enabled
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalScreenshotsOn(false)}
                    style={{
                      padding: '0.6rem 0.9rem',
                      borderRadius: '9px',
                      border: 'none',
                      backgroundColor: !modalScreenshotsOn ? '#ffffff' : 'transparent',
                      color: !modalScreenshotsOn ? '#0f172a' : '#64748b',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      boxShadow: !modalScreenshotsOn ? '0 1px 4px rgba(15, 23, 42, 0.1)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="1" y1="1" x2="23" y2="23" />
                      <path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34" />
                    </svg>
                    Disabled
                  </button>
                </div>
              </div>

              {/* Capture Interval */}
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
                  Capture Interval
                </label>
                <PremiumSelect
                  theme="light"
                  value={modalCapture}
                  onChange={setModalCapture}
                  options={[
                    { value: 'default', label: `Company Default (${companyDefaultCapture} mins)` },
                    { value: '3', label: 'Every 3 minutes' },
                    { value: '5', label: 'Every 5 minutes' },
                    { value: '10', label: 'Every 10 minutes' },
                    { value: '15', label: 'Every 15 minutes' },
                  ]}
                />
              </div>

              {/* Idle Timeout */}
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>
                  Idle Timeout
                </label>
                <PremiumSelect
                  theme="light"
                  value={modalIdle}
                  onChange={setModalIdle}
                  options={[
                    { value: 'default', label: `Company Default (${formatIdleLabel(companyDefaultIdle)})` },
                    { value: '0', label: 'Disabled' },
                    { value: '1', label: '1 minute' },
                    { value: '2', label: '2 minutes' },
                    { value: '3', label: '3 minutes' },
                    { value: '5', label: '5 minutes' },
                    { value: '10', label: '10 minutes' },
                    { value: '15', label: '15 minutes' },
                  ]}
                />
              </div>

              {/* Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: modalCapture !== 'default' || modalIdle !== 'default' ? 'space-between' : 'flex-end',
                  paddingTop: '1.15rem',
                  marginTop: '0.25rem',
                  borderTop: '1px solid #f1f5f9',
                  gap: '0.75rem',
                }}
              >
                {(modalCapture !== 'default' || modalIdle !== 'default') && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalCapture('default');
                      setModalIdle('default');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#64748b',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    Reset to default
                  </button>
                )}

                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button
                    type="button"
                    onClick={() => setEditingEmp(null)}
                    style={{
                      padding: '0.6rem 1.1rem',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#ffffff',
                      color: '#475569',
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
                      padding: '0.6rem 1.3rem',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: savingSettings ? 'wait' : 'pointer',
                      boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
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
                  Seats used: {paidActiveCount} / {paidSeats} • Inherits company defaults automatically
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ ...modalFieldLabel, marginBottom: 0 }}>Department</label>
                  <button
                    type="button"
                    onClick={() => {
                      setDeptError(null);
                      setShowDeptModal(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#059669',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    + Add Department
                  </button>
                </div>
                <PremiumSelect
                  theme="light"
                  searchable={departments.length >= 6}
                  placeholder={departments.length === 0 ? 'Create a department first (+ Add Department)' : 'Select department...'}
                  value={addForm.departmentId}
                  onChange={(val) => setAddForm({ ...addForm, departmentId: val })}
                  options={[
                    { value: '', label: departments.length === 0 ? 'No department created yet' : 'Select a department...' },
                    ...departments.map((d) => ({ value: d.id, label: d.name })),
                  ]}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ ...modalFieldLabel, marginBottom: 0 }}>Temporary Password</label>
                  <button
                    type="button"
                    onClick={handleGenerateAddPassword}
                    style={{
                      background: '#ecfdf5',
                      border: '1px solid #a7f3d0',
                      color: '#059669',
                      borderRadius: '6px',
                      padding: '0.18rem 0.55rem',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ⚡ Generate
                  </button>
                </div>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showAddPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    placeholder="Minimum 6 characters"
                    style={{ ...modalInput, paddingRight: '2.6rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPassword((v) => !v)}
                    aria-label={showAddPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '0.6rem',
                      background: 'none',
                      border: 'none',
                      color: '#64748b',
                      cursor: 'pointer',
                      padding: '0.2rem',
                      fontSize: '0.85rem',
                    }}
                  >
                    {showAddPassword ? '🙈' : '👁️'}
                  </button>
                </div>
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
                    backgroundColor: '#10b981',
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

      {/* MANAGE DEPARTMENTS MODAL */}
      {showDeptModal && (
        <div
          onClick={() => setShowDeptModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1200,
            padding: '1rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '470px',
              padding: '1.65rem',
              boxShadow: '0 24px 55px rgba(15, 23, 42, 0.28)',
              color: '#0f172a',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800 }}>Manage Departments</h3>
                <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.15rem' }}>
                  Create departments so you can assign employees and filter all reports easily.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDeptModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.15rem', color: '#64748b', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {deptError && (
              <div
                style={{
                  marginBottom: '0.85rem',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '8px',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                {deptError}
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem' }}>
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreateDepartment();
                  }
                }}
                placeholder="e.g. Engineering, Design, Sales..."
                style={{ ...modalInput, flex: 1 }}
              />
              <button
                type="button"
                disabled={deptLoading || !newDeptName.trim()}
                onClick={() => void handleCreateDepartment()}
                style={{
                  padding: '0 1.1rem',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#10b981',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: deptLoading || !newDeptName.trim() ? 'not-allowed' : 'pointer',
                  opacity: deptLoading || !newDeptName.trim() ? 0.6 : 1,
                  whiteSpace: 'nowrap',
                }}
              >
                + Add
              </button>
            </div>

            {departments.length === 0 && (
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b', marginBottom: '0.45rem' }}>
                  Quick presets (1-click add):
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {['Engineering', 'Design & UI/UX', 'Marketing', 'Sales', 'Customer Support', 'HR & Operations'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={deptLoading}
                      onClick={() => void handleCreateDepartment(preset)}
                      style={{
                        padding: '0.28rem 0.65rem',
                        borderRadius: '999px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#f8fafc',
                        color: '#334155',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              style={{
                maxHeight: '260px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                borderTop: '1px solid #f1f5f9',
                paddingTop: '0.85rem',
              }}
            >
              {departments.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem', fontSize: '0.82rem', color: '#94a3b8' }}>
                  No departments created yet. Type a name above to add your first department.
                </div>
              ) : (
                departments.map((dept) => {
                  const memberCount = employees.filter((e) => e.departmentId === dept.id).length;
                  const isRenaming = renamingDeptId === dept.id;
                  return (
                    <div
                      key={dept.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#f8fafc',
                      }}
                    >
                      {isRenaming ? (
                        <div style={{ display: 'flex', gap: '0.4rem', flex: 1 }}>
                          <input
                            type="text"
                            value={renamingDeptName}
                            onChange={(e) => setRenamingDeptName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && void handleRenameDepartment(dept.id)}
                            style={{ ...modalInput, padding: '0.35rem 0.6rem', fontSize: '0.82rem' }}
                          />
                          <button
                            type="button"
                            onClick={() => void handleRenameDepartment(dept.id)}
                            style={{
                              padding: '0.32rem 0.7rem',
                              borderRadius: '7px',
                              border: 'none',
                              backgroundColor: '#10b981',
                              color: '#fff',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingDeptId(null)}
                            style={{
                              padding: '0.32rem 0.55rem',
                              borderRadius: '7px',
                              border: '1px solid #cbd5e1',
                              backgroundColor: '#fff',
                              color: '#475569',
                              fontSize: '0.75rem',
                              cursor: 'pointer',
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {dept.name}
                            </span>
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '1px 7px',
                                borderRadius: '999px',
                                backgroundColor: '#ecfdf5',
                                color: '#047857',
                                border: '1px solid #a7f3d0',
                                flexShrink: 0,
                              }}
                            >
                              {memberCount} {memberCount === 1 ? 'member' : 'members'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingDeptId(dept.id);
                                setRenamingDeptName(dept.name);
                              }}
                              style={{
                                padding: '0.26rem 0.55rem',
                                borderRadius: '7px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#ffffff',
                                color: '#334155',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteDepartment(dept.id)}
                              style={{
                                padding: '0.26rem 0.55rem',
                                borderRadius: '7px',
                                border: '1px solid #fecaca',
                                backgroundColor: '#fef2f2',
                                color: '#dc2626',
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBSCRIPTION PAYWALL MODAL */}
      {showPaywallModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '1rem',
          }}
          onClick={() => setShowPaywallModal(false)}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '480px',
              padding: '2rem',
              boxShadow: '0 25px 60px rgba(15, 23, 42, 0.35)',
              color: '#0f172a',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.75rem',
                  boxShadow: '0 8px 20px rgba(16, 185, 129, 0.3)',
                  marginBottom: '1rem',
                }}
              >
                💎
              </div>
              <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                Subscribe to Add Team Members
              </h3>
              <p style={{ margin: '0.5rem 0 0', fontSize: '0.88rem', color: '#64748b', lineHeight: 1.5 }}>
                You are currently exploring TrackMyCursor on a Free Workspace plan. Choose an affordable subscription plan to invite employees, capture automated screenshots, and track focus velocity.
              </p>
            </div>

            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '1rem',
                marginBottom: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.84rem', color: '#334155', fontWeight: 600 }}>
                <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> Automated dual-screen panoramic screenshots
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.84rem', color: '#334155', fontWeight: 600 }}>
                <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> Real-time cursor & keyboard focus monitoring
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.84rem', color: '#334155', fontWeight: 600 }}>
                <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> Automated daily target missed alert emails
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.84rem', color: '#334155', fontWeight: 600 }}>
                <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> Exportable verified timesheets & payroll reports
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => {
                  setShowPaywallModal(false);
                  router.push('/company-admin/subscriptions?reason=add_employee');
                }}
                style={{
                  width: '100%',
                  padding: '0.85rem 1.5rem',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#10b981',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'background-color 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#059669')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#10b981')}
              >
                Go to Subscriptions & Upgrade →
              </button>

              <button
                type="button"
                onClick={() => setShowPaywallModal(false)}
                style={{
                  width: '100%',
                  padding: '0.7rem',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  color: '#64748b',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Continue Exploring Free Features
              </button>
            </div>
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
  backgroundColor: '#ecfdf5',
  color: '#10b981',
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
