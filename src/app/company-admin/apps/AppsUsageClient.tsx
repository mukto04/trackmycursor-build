'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { downloadAppUsageReportPDF } from '@/lib/pdfReportGenerator';
import type { DepartmentItem } from '@/lib/company-departments';
import type { CompanyAppCategoryRules } from '@/lib/company-app-categories';

function normalizeKey(name: string) {
  return String(name || '').trim().toLowerCase();
}

export interface AppUsageRowItem {
  name: string;
  code: string;
  color: string;
  totalSeconds: number;
  isUnproductive: boolean;
  users: { id: string; name: string; email: string; seconds: number }[];
}

interface AppsUsageClientProps {
  range: string;
  departments?: DepartmentItem[];
  userDepartments?: Record<string, string>;
  employees: { id: string; name: string | null; email: string; departmentId?: string | null; departmentName?: string | null }[];
  apps: AppUsageRowItem[];
  initialCategoryRules?: CompanyAppCategoryRules;
}

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0m';
  if (seconds < 60) return `${seconds}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const RANGE_LABELS: Record<string, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7days': 'Last 7 Days',
  '30days': 'Last 30 Days',
};

export default function AppsUsageClient({
  range,
  departments = [],
  userDepartments = {},
  employees,
  apps,
  initialCategoryRules = { global: {}, byDepartment: {} },
}: AppsUsageClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedDeptId, setSelectedDeptId] = useState('all');
  const [selectedUserId, setSelectedUserId] = useState('all');
  const [category, setCategory] = useState<'all' | 'productive' | 'unproductive'>('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [categoryRules, setCategoryRules] = useState<CompanyAppCategoryRules>(initialCategoryRules);
  const [savingApp, setSavingApp] = useState<string | null>(null);

  const selectedDeptObj = useMemo(
    () => departments.find((d) => d.id === selectedDeptId) || null,
    [departments, selectedDeptId]
  );

  const toggleAppCategory = async (appName: string, currentlyUnproductive: boolean) => {
    const nextCategory = currentlyUnproductive ? 'productive' : 'unproductive';
    const deptId = selectedDeptId !== 'all' && selectedDeptId !== 'unassigned' ? selectedDeptId : null;
    const key = normalizeKey(appName);

    setSavingApp(appName);
    const prevRules = categoryRules;
    setCategoryRules((prev) => {
      if (deptId) {
        return {
          ...prev,
          byDepartment: {
            ...prev.byDepartment,
            [deptId]: { ...(prev.byDepartment[deptId] || {}), [key]: nextCategory },
          },
        };
      }
      return { ...prev, global: { ...prev.global, [key]: nextCategory } };
    });

    try {
      const res = await fetch('/api/company-admin/app-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appName,
          category: nextCategory,
          departmentId: deptId,
          departmentName: selectedDeptObj?.name || null,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.rules) setCategoryRules(json.rules);
      } else {
        setCategoryRules(prevRules);
      }
    } catch {
      setCategoryRules(prevRules);
    } finally {
      setSavingApp(null);
    }
  };

  const changeRange = (nextRange: string) => {
    startTransition(() => {
      router.push(`/company-admin/apps?range=${nextRange}`);
    });
  };

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  const deptScopedEmployees = useMemo(() => {
    if (selectedDeptId === 'all') return employees;
    if (selectedDeptId === 'unassigned') return employees.filter((e) => !e.departmentId);
    return employees.filter((e) => e.departmentId === selectedDeptId);
  }, [employees, selectedDeptId]);

  // Recompute per-app durations & department-aware productivity category (ActivTrak hierarchy: Dept -> Global -> Default)
  const scopedApps = useMemo(() => {
    const deptKey = selectedDeptId !== 'all' && selectedDeptId !== 'unassigned' ? selectedDeptId : null;
    const mapped = apps
      .map((app) => {
        const key = normalizeKey(app.name);
        const deptOverride = deptKey ? categoryRules.byDepartment?.[deptKey]?.[key] : undefined;
        const globalOverride = categoryRules.global?.[key];
        const resolvedUnproductive =
          deptOverride !== undefined
            ? deptOverride === 'unproductive'
            : globalOverride !== undefined
            ? globalOverride === 'unproductive'
            : app.isUnproductive;

        if (selectedDeptId === 'all' && selectedUserId === 'all') {
          return { ...app, isUnproductive: resolvedUnproductive, isDeptOverride: Boolean(deptOverride) };
        }
        const matchedUsers = app.users.filter((u) => {
          if (selectedUserId !== 'all' && u.id !== selectedUserId) return false;
          if (selectedDeptId !== 'all') {
            const uDept = userDepartments[u.id] || '';
            if (selectedDeptId === 'unassigned' && uDept) return false;
            if (selectedDeptId !== 'unassigned' && uDept !== selectedDeptId) return false;
          }
          return true;
        });
        const secs = matchedUsers.reduce((s, u) => s + u.seconds, 0);
        return {
          ...app,
          isUnproductive: resolvedUnproductive,
          isDeptOverride: Boolean(deptOverride),
          totalSeconds: secs,
          users: matchedUsers,
        };
      })
      .filter((a) => a.totalSeconds > 0)
      .sort((a, b) => b.totalSeconds - a.totalSeconds);

    const totalSecs = mapped.reduce((s, a) => s + a.totalSeconds, 0);
    return { items: mapped, totalSecs };
  }, [apps, categoryRules, selectedDeptId, selectedUserId, userDepartments]);

  const stats = useMemo(() => {
    const productiveSecs = scopedApps.items
      .filter((a) => !a.isUnproductive)
      .reduce((s, a) => s + a.totalSeconds, 0);
    const unproductiveSecs = scopedApps.totalSecs - productiveSecs;
    const productivePct =
      scopedApps.totalSecs > 0 ? Math.round((productiveSecs / scopedApps.totalSecs) * 100) : 0;
    const topApp = scopedApps.items[0] || null;

    return {
      uniqueCount: scopedApps.items.length,
      totalSecs: scopedApps.totalSecs,
      productiveSecs,
      unproductiveSecs,
      productivePct,
      topApp,
      productiveCount: scopedApps.items.filter((a) => !a.isUnproductive).length,
      unproductiveCount: scopedApps.items.filter((a) => a.isUnproductive).length,
    };
  }, [scopedApps]);

  const visibleApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedApps.items.filter((app) => {
      if (category === 'productive' && app.isUnproductive) return false;
      if (category === 'unproductive' && !app.isUnproductive) return false;
      if (q && !app.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [scopedApps, category, search]);

  const handleExportCsv = () => {
    const header = ['Rank', 'Application', 'Category', 'Duration', 'Share (%)', 'Users'];
    const rows = [
      header.join(','),
      ...visibleApps.map((app, i) => {
        const pct = scopedApps.totalSecs > 0 ? ((app.totalSeconds / scopedApps.totalSecs) * 100).toFixed(1) : '0.0';
        const userList = app.users.map((u) => `${u.name} (${formatDuration(u.seconds)})`).join('; ');
        return [
          i + 1,
          `"${app.name.replace(/"/g, '""')}"`,
          app.isUnproductive ? 'Unproductive' : 'Productive',
          `"${formatDuration(app.totalSeconds)}"`,
          pct,
          `"${userList.replace(/"/g, '""')}"`,
        ].join(',');
      }),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trackmycursor-app-usage-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* HEADER */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
              Application &amp; URL Usage
            </h1>
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 600,
                padding: '0.2rem 0.68rem',
                borderRadius: '999px',
                backgroundColor: '#ecfdf5',
                color: '#059669',
                border: '1px solid #c7d2fe',
              }}
            >
              {RANGE_LABELS[range] || 'Today'}
            </span>
          </div>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.875rem' }}>
            Track desktop software focus, productive vs. unproductive ratios, and per-employee app breakdown.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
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

          <button
            type="button"
            onClick={handleExportCsv}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.55rem 0.95rem',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#475569',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export CSV
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={async () => {
              setExportingPdf(true);
              try {
                await downloadAppUsageReportPDF({
                  dateRange: RANGE_LABELS[range] || 'Today',
                  summary: {
                    uniqueApps: stats.uniqueCount,
                    mostUsedApp: stats.topApp?.name || '—',
                    totalScreenTime: formatDuration(stats.totalSecs),
                    productivePct: stats.productivePct,
                  },
                  rows: visibleApps.map((app) => ({
                    name: app.name,
                    category: app.isUnproductive ? 'Unproductive' : 'Productive',
                    duration: formatDuration(app.totalSeconds),
                    sharePct: scopedApps.totalSecs > 0 ? ((app.totalSeconds / scopedApps.totalSecs) * 100).toFixed(1) : '0.0',
                    users: app.users.map((u) => `${u.name} (${formatDuration(u.seconds)})`).join(', '),
                  })),
                });
              } finally {
                setExportingPdf(false);
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.58rem 1.1rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: exportingPdf ? '#6ee7b7' : '#10b981',
              color: '#ffffff',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: exportingPdf ? 'wait' : 'pointer',
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            {exportingPdf ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* 4 KPI CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}>
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>UNIQUE APPS LOGGED</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#10b981' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{stats.uniqueCount}</div>
          <div style={kpiSub}>
            {stats.productiveCount} productive • {stats.unproductiveCount} unproductive
          </div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>MOST USED APP</span>
            <span style={{ ...kpiIcon, backgroundColor: '#eff6ff', color: '#14b268' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </span>
          </div>
          <div
            style={{
              ...kpiVal,
              fontSize: '1.35rem',
              color: stats.topApp ? '#14b268' : '#94a3b8',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={stats.topApp?.name}
          >
            {stats.topApp ? stats.topApp.name : '—'}
          </div>
          <div style={kpiSub}>
            {stats.topApp && stats.totalSecs > 0
              ? `${formatDuration(stats.topApp.totalSeconds)} (${((stats.topApp.totalSeconds / stats.totalSecs) * 100).toFixed(1)}%)`
              : 'No app usage yet'}
          </div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>TOTAL SCREEN TIME</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#059669' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div style={{ ...kpiVal, color: stats.totalSecs > 0 ? '#059669' : '#94a3b8' }}>
            {formatDuration(stats.totalSecs)}
          </div>
          <div style={kpiSub}>Across tracked active windows</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>PRODUCTIVE SHARE</span>
            <span style={{ ...kpiIcon, backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
            <span style={{ ...kpiVal, color: stats.totalSecs === 0 ? '#94a3b8' : stats.productivePct >= 75 ? '#059669' : '#d97706' }}>
              {stats.productivePct}%
            </span>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              ({formatDuration(stats.unproductiveSecs)} distraction)
            </span>
          </div>
          <div style={{ height: '5px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', display: 'flex' }}>
            <div style={{ width: `${stats.productivePct}%`, height: '100%', backgroundColor: '#10b981' }} />
            {stats.totalSecs > 0 && stats.productivePct < 100 && (
              <div style={{ width: `${100 - stats.productivePct}%`, height: '100%', backgroundColor: '#f43f5e' }} />
            )}
          </div>
        </div>
      </div>

      {/* UNIFIED FILTER TOOLBAR */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          padding: '0.85rem 1.15rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          opacity: isPending ? 0.75 : 1,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Date Range Segmented Bar */}
          <div
            style={{
              display: 'inline-flex',
              backgroundColor: '#f1f5f9',
              padding: '0.25rem',
              borderRadius: '10px',
              gap: '0.2rem',
            }}
          >
            {[
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: '7days', label: 'Last 7 Days' },
              { id: '30days', label: 'Last 30 Days' },
            ].map((tab) => {
              const active = range === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => changeRange(tab.id)}
                  style={{
                    padding: '0.4rem 0.82rem',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: active ? '#ffffff' : 'transparent',
                    color: active ? '#10b981' : '#64748b',
                    fontSize: '0.8rem',
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                    boxShadow: active ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Productivity Category Pills */}
          <div
            style={{
              display: 'inline-flex',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              padding: '0.2rem',
              borderRadius: '9px',
              gap: '0.2rem',
            }}
          >
            {[
              { id: 'all' as const, label: `All (${stats.uniqueCount})` },
              { id: 'productive' as const, label: `Productive (${stats.productiveCount})` },
              { id: 'unproductive' as const, label: `Unproductive (${stats.unproductiveCount})` },
            ].map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  style={{
                    padding: '0.35rem 0.72rem',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: active ? '#ecfdf5' : 'transparent',
                    color: active ? '#059669' : '#64748b',
                    fontSize: '0.76rem',
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                  }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Department + Employee Selector + Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth={false}
            searchable={departments.length >= 6}
            searchPlaceholder="Search department..."
            value={selectedDeptId}
            onChange={(val) => {
              setSelectedDeptId(val);
              setSelectedUserId('all');
            }}
            style={{ minWidth: '175px' }}
            options={[
              { value: 'all', label: 'All Departments' },
              ...departments.map((d) => ({ value: d.id, label: d.name })),
              ...(departments.length > 0 ? [{ value: 'unassigned', label: 'Unassigned' }] : []),
            ]}
          />

          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth={false}
            searchable
            searchPlaceholder="Search employee..."
            value={selectedUserId}
            onChange={setSelectedUserId}
            style={{ minWidth: '185px' }}
            options={[
              { value: 'all', label: `All Employees (${deptScopedEmployees.length})` },
              ...deptScopedEmployees.map((e) => ({
                value: e.id,
                label: e.name || e.email,
                description: e.name ? e.email : undefined,
                badge: e.departmentName || undefined,
              })),
            ]}
          />

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search app or URL..."
            style={{
              padding: '0.45rem 0.85rem',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              fontSize: '0.82rem',
              width: '190px',
              outline: 'none',
            }}
          />
        </div>
      </div>

      {/* AI APPLICATION USAGE ANALYTICS */}
      {scopedApps.items.length > 0 && (
        <div
          style={{
            background: 'linear-gradient(90deg, #f0fdf4 0%, #ffffff 70%)',
            borderRadius: '14px',
            border: '1px solid #bbf7d0',
            padding: '1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', flex: 1, minWidth: '260px' }}>
            <span style={{ fontSize: '1.1rem', lineHeight: 1.2 }}>✨</span>
            <div style={{ fontSize: '0.8rem', color: '#1e293b', lineHeight: 1.5 }}>
              <strong style={{ color: '#065f46' }}>AI Application Usage Insight:</strong>{' '}
              {stats.topApp ? (
                <>
                  <strong>{stats.topApp.name}</strong> leads team focus at{' '}
                  <strong>{formatDuration(stats.topApp.totalSeconds)}</strong> (
                  {Math.round((stats.topApp.totalSeconds / Math.max(1, stats.totalSecs)) * 100)}% of tracked time).{' '}
                </>
              ) : null}
              {stats.unproductiveSecs > 0 ? (
                <>
                  Unproductive tools accounted for <strong>{formatDuration(stats.unproductiveSecs)}</strong> (
                  {100 - stats.productivePct}%) — consider setting department-specific rules to keep focus above 85%.
                </>
              ) : (
                <>
                  <strong>100%</strong> of tracked screen time is currently in productive applications.
                </>
              )}
            </div>
          </div>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              padding: '0.28rem 0.7rem',
              borderRadius: '999px',
              backgroundColor: '#dcfce7',
              color: '#047857',
              whiteSpace: 'nowrap',
            }}
          >
            {stats.productivePct}% Focus Ratio
          </span>
        </div>
      )}

      {/* APPLICATIONS TABLE */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
          overflowX: 'auto',
        }}
      >
        <div
          style={{
            padding: '1rem 1.35rem',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
            Tracked Applications ({visibleApps.length})
          </h2>
          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Ranked by total duration</span>
        </div>

        {visibleApps.length === 0 ? (
          <div
            style={{
              padding: '3.5rem 1.5rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '0.55rem',
            }}
          >
            <div
              style={{
                width: '50px',
                height: '50px',
                borderRadius: '14px',
                backgroundColor: '#f1f5f9',
                color: '#94a3b8',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '0.2rem',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#0f172a' }}>
              No application usage logged for {RANGE_LABELS[range] || 'this period'}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#64748b', maxWidth: '400px' }}>
              Try switching to <strong>Last 7 Days</strong> or <strong>Last 30 Days</strong> to view historical app activity across your team.
            </div>
            {range === 'today' && (
              <button
                type="button"
                onClick={() => changeRange('30days')}
                style={{
                  marginTop: '0.45rem',
                  padding: '0.45rem 0.95rem',
                  borderRadius: '8px',
                  border: '1px solid #c7d2fe',
                  backgroundColor: '#ecfdf5',
                  color: '#059669',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                View Last 30 Days →
              </button>
            )}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '780px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ ...thStyle, width: '52px' }}>#</th>
                <th style={thStyle}>Application</th>
                <th style={thStyle}>Category</th>
                <th style={{ ...thStyle, minWidth: '200px' }}>Share of Time</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Total Duration</th>
                <th style={thStyle}>Team Members</th>
              </tr>
            </thead>
            <tbody>
              {visibleApps.map((app, idx) => {
                const pctNum =
                  scopedApps.totalSecs > 0 ? (app.totalSeconds / scopedApps.totalSecs) * 100 : 0;
                const pctStr = pctNum.toFixed(1);

                return (
                  <tr key={app.name} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#94a3b8', fontSize: '0.82rem' }}>
                      {String(idx + 1).padStart(2, '0')}
                    </td>

                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '9px',
                            backgroundColor: `${app.color}1a`,
                            color: app.color,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {app.code}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>
                          {app.name}
                        </span>
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3px' }}>
                        <button
                          type="button"
                          disabled={savingApp === app.name}
                          onClick={() => toggleAppCategory(app.name, app.isUnproductive)}
                          title={
                            selectedDeptObj
                              ? `Click to set ${app.isUnproductive ? 'Productive' : 'Unproductive'} specifically for ${selectedDeptObj.name} department`
                              : `Click to set ${app.isUnproductive ? 'Productive' : 'Unproductive'} company-wide`
                          }
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.24rem 0.65rem',
                            borderRadius: '999px',
                            backgroundColor: app.isUnproductive ? '#fef2f2' : '#ecfdf5',
                            color: app.isUnproductive ? '#dc2626' : '#059669',
                            border: `1px solid ${app.isUnproductive ? '#fecaca' : '#a7f3d0'}`,
                            cursor: savingApp === app.name ? 'wait' : 'pointer',
                            opacity: savingApp === app.name ? 0.65 : 1,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <span>{app.isUnproductive ? 'Unproductive' : 'Productive'}</span>
                          <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>⇄</span>
                        </button>
                        {selectedDeptObj && (
                          <span style={{ fontSize: '0.64rem', fontWeight: 600, color: app.isDeptOverride ? '#2563eb' : '#94a3b8' }}>
                            {app.isDeptOverride ? `${selectedDeptObj.name} rule` : 'Global default'}
                          </span>
                        )}
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div style={{ flex: 1, height: '7px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.max(2, pctNum)}%`,
                              height: '100%',
                              backgroundColor: app.isUnproductive ? '#f43f5e' : app.color,
                              borderRadius: '999px',
                            }}
                          />
                        </div>
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', minWidth: '42px', textAlign: 'right' }}>
                          {pctStr}%
                        </span>
                      </div>
                    </td>

                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
                      {formatDuration(app.totalSeconds)}
                    </td>

                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {app.users.map((u) => (
                          <span
                            key={u.id}
                            title={`${u.name} (${u.email}): ${formatDuration(u.seconds)}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              backgroundColor: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              borderRadius: '999px',
                              padding: '0.18rem 0.55rem 0.18rem 0.25rem',
                              fontSize: '0.74rem',
                              color: '#334155',
                              fontWeight: 600,
                            }}
                          >
                            <span
                              style={{
                                width: '18px',
                                height: '18px',
                                borderRadius: '50%',
                                backgroundColor: '#ecfdf5',
                                color: '#059669',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.62rem',
                                fontWeight: 700,
                              }}
                            >
                              {u.name.substring(0, 1).toUpperCase()}
                            </span>
                            <span>{u.name}</span>
                            <span style={{ color: '#94a3b8', fontSize: '0.7rem' }}>{formatDuration(u.seconds)}</span>
                          </span>
                        ))}
                      </div>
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

const kpiCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  padding: '1.15rem 1.25rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.42rem',
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
};

const kpiTop: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
};

const kpiLabel: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: '#64748b',
  letterSpacing: '0.05em',
};

const kpiIcon: React.CSSProperties = {
  width: '32px',
  height: '32px',
  borderRadius: '9px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const kpiVal: React.CSSProperties = {
  fontSize: '1.6rem',
  fontWeight: 800,
  color: '#0f172a',
  letterSpacing: '-0.02em',
  lineHeight: 1.15,
};

const kpiSub: React.CSSProperties = {
  fontSize: '0.75rem',
  color: '#64748b',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const thStyle: React.CSSProperties = {
  padding: '0.85rem 1.25rem',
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
