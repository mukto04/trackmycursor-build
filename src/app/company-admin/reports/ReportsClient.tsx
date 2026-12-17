'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { downloadCompanyReportPDF } from '@/lib/pdfReportGenerator';
import type { DepartmentItem } from '@/lib/company-departments';

export interface ReportRowItem {
  userId: string;
  name: string | null;
  email: string;
  departmentId?: string | null;
  departmentName?: string | null;
  totalSeconds: number;
  activeSeconds: number;
  idleSeconds: number;
  avgActivity: number;
  screenshotCount: number;
  isLiveNow: boolean;
  projectSeconds?: Record<string, number>;
}

interface ReportsClientProps {
  fromStr: string;
  toStr: string;
  rows: ReportRowItem[];
  departments?: DepartmentItem[];
  projects?: { id: string; name: string }[];
  companyName?: string;
  dailyTargetHours?: number;
}

type Preset = 'today' | 'yesterday' | 'last7' | 'last30' | 'custom';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0m';
  if (seconds < 60) return `${seconds}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatDateReadable(iso: string) {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getActivityHealth(avgActivity: number, totalSeconds: number) {
  if (totalSeconds <= 0) {
    return {
      label: 'No Activity',
      color: '#94a3b8',
      bg: '#f1f5f9',
    };
  }
  if (avgActivity >= 70) {
    return {
      label: 'Healthy',
      color: '#059669',
      bg: '#ecfdf5',
    };
  }
  if (avgActivity >= 40) {
    return {
      label: 'Moderate',
      color: '#d97706',
      bg: '#fef3c7',
    };
  }
  return {
    label: 'Low Health',
    color: '#dc2626',
    bg: '#fef2f2',
  };
}

export default function ReportsClient({ fromStr, toStr, rows, departments = [], projects = [], companyName, dailyTargetHours = 8.0 }: ReportsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedDeptId, setSelectedDeptId] = useState<string>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('hours');
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const daysInRange = useMemo(() => {
    try {
      const [fy, fm, fd] = fromStr.split('-').map(Number);
      const [ty, tm, td] = toStr.split('-').map(Number);
      const d1 = new Date(fy, fm - 1, fd);
      const d2 = new Date(ty, tm - 1, td);
      const diffDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      return Math.max(1, diffDays);
    } catch {
      return 1;
    }
  }, [fromStr, toStr]);
  const expectedSeconds = Math.round(daysInRange * dailyTargetHours * 3600);

  const [preset, setPreset] = useState<Preset>(() => {
    const todayStr = getLocalDateStr(new Date());
    if (fromStr === todayStr && toStr === todayStr) return 'today';
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    if (fromStr === getLocalDateStr(yest) && toStr === getLocalDateStr(yest)) return 'yesterday';
    const d7 = new Date();
    d7.setDate(d7.getDate() - 6);
    if (fromStr === getLocalDateStr(d7) && toStr === todayStr) return 'last7';
    const d30 = new Date();
    d30.setDate(d30.getDate() - 29);
    if (fromStr === getLocalDateStr(d30) && toStr === todayStr) return 'last30';
    return 'custom';
  });

  const [customFrom, setCustomFrom] = useState(fromStr);
  const [customTo, setCustomTo] = useState(toStr);

  const applyPreset = (p: Preset) => {
    setPreset(p);
    const today = new Date();
    const todayStr = getLocalDateStr(today);
    let nextFrom = todayStr;
    let nextTo = todayStr;

    if (p === 'yesterday') {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      nextFrom = getLocalDateStr(y);
      nextTo = nextFrom;
    } else if (p === 'last7') {
      const d = new Date(today);
      d.setDate(d.getDate() - 6);
      nextFrom = getLocalDateStr(d);
    } else if (p === 'last30') {
      const d = new Date(today);
      d.setDate(d.getDate() - 29);
      nextFrom = getLocalDateStr(d);
    }

    setCustomFrom(nextFrom);
    setCustomTo(nextTo);

    if (p !== 'custom') {
      startTransition(() => {
        router.push(`/company-admin/reports?from=${nextFrom}&to=${nextTo}`);
      });
    }
  };

  const applyCustomRange = () => {
    startTransition(() => {
      router.push(`/company-admin/reports?from=${customFrom}&to=${customTo}`);
    });
  };

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  const deptOnlyRows = useMemo(() => {
    if (selectedDeptId === 'all') return rows;
    if (selectedDeptId === 'unassigned') return rows.filter((r) => !r.departmentId);
    return rows.filter((r) => r.departmentId === selectedDeptId);
  }, [rows, selectedDeptId]);

  const deptScopedRows = useMemo(() => {
    if (selectedProjectId === 'all') return deptOnlyRows;
    return deptOnlyRows
      .map((r) => {
        const projSec = r.projectSeconds?.[selectedProjectId] || 0;
        if (projSec <= 0) return null;
        const ratio = r.totalSeconds > 0 ? projSec / r.totalSeconds : 0;
        return {
          ...r,
          totalSeconds: projSec,
          activeSeconds: Math.round(r.activeSeconds * ratio),
          idleSeconds: Math.round(r.idleSeconds * ratio),
        };
      })
      .filter((r): r is ReportRowItem => r !== null);
  }, [deptOnlyRows, selectedProjectId]);

  const projectBreakdown = useMemo(() => {
    const map = new Map<string, { id: string; name: string; totalSeconds: number; members: { userId: string; name: string; seconds: number }[] }>();
    for (const p of projects) {
      map.set(p.id, { id: p.id, name: p.name, totalSeconds: 0, members: [] });
    }
    for (const r of deptOnlyRows) {
      const ps = r.projectSeconds || {};
      for (const [pid, sec] of Object.entries(ps)) {
        if (sec <= 0) continue;
        if (!map.has(pid)) {
          map.set(pid, { id: pid, name: pid === 'unassigned' ? 'General / No Project' : 'Other Project', totalSeconds: 0, members: [] });
        }
        const entry = map.get(pid)!;
        entry.totalSeconds += sec;
        entry.members.push({ userId: r.userId, name: r.name || r.email, seconds: sec });
      }
    }
    return Array.from(map.values())
      .filter((p) => p.totalSeconds > 0)
      .map((p) => ({ ...p, members: p.members.sort((a, b) => b.seconds - a.seconds) }))
      .sort((a, b) => b.totalSeconds - a.totalSeconds);
  }, [projects, deptOnlyRows]);

  // Summary KPIs
  const summary = useMemo(() => {
    const totalSeconds = deptScopedRows.reduce((acc, r) => acc + r.totalSeconds, 0);
    const totalActiveSeconds = deptScopedRows.reduce((acc, r) => acc + r.activeSeconds, 0);
    const totalIdleSeconds = deptScopedRows.reduce((acc, r) => acc + r.idleSeconds, 0);
    const totalScreenshots = deptScopedRows.reduce((acc, r) => acc + r.screenshotCount, 0);
    const activeContributors = deptScopedRows.filter((r) => r.totalSeconds > 0).length;
    const weightedActivity =
      totalSeconds > 0
        ? Math.min(100, Math.round((totalActiveSeconds / totalSeconds) * 100))
        : 0;
    const topPerformer = [...deptScopedRows].sort((a, b) => b.totalSeconds - a.totalSeconds)[0];

    return {
      totalSeconds,
      totalActiveSeconds,
      totalIdleSeconds,
      totalScreenshots,
      activeContributors,
      weightedActivity,
      topPerformer: topPerformer && topPerformer.totalSeconds > 0 ? topPerformer : null,
    };
  }, [deptScopedRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = deptScopedRows.filter((r) => {
      if (!q) return true;
      return (
        (r.name || '').toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.departmentName || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'activity') {
      return [...list].sort((a, b) => b.avgActivity - a.avgActivity || b.totalSeconds - a.totalSeconds);
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
    }
    return [...list].sort((a, b) => b.totalSeconds - a.totalSeconds);
  }, [deptScopedRows, search, sortBy]);

  const handleExportCsv = () => {
    const header = ['Employee', 'Email', 'Time Logged', 'Active Time', 'Idle Time', 'Avg Activity (%)', 'Health Status', 'Screenshots'];
    const csvRows = [
      header.join(','),
      ...filteredRows.map((r) =>
        [
          `"${(r.name || '—').replace(/"/g, '""')}"`,
          `"${r.email}"`,
          `"${formatDuration(r.totalSeconds)}"`,
          `"${formatDuration(r.activeSeconds)}"`,
          `"${formatDuration(r.idleSeconds)}"`,
          r.avgActivity,
          `"${getActivityHealth(r.avgActivity, r.totalSeconds).label}"`,
          r.screenshotCount,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trackmycursor-report-${fromStr}-to-${toStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async () => {
    if (filteredRows.length === 0) {
      alert('No employee data found for this date range.');
      return;
    }
    try {
      setExportingPdf(true);
      await downloadCompanyReportPDF({
        companyName: companyName || 'Company Workspace',
        dateRange: rangeLabel,
        summary: {
          totalTime: formatDuration(summary.totalSeconds),
          activeTime: formatDuration(summary.totalActiveSeconds),
          idleTime: formatDuration(summary.totalIdleSeconds),
          avgActivity: summary.weightedActivity,
          teamHealth: getActivityHealth(summary.weightedActivity, summary.totalSeconds).label,
          activeEmployees: summary.activeContributors,
          totalScreenshots: summary.totalScreenshots,
        },
        rows: filteredRows.map((r) => ({
          name: r.name || '—',
          email: r.email,
          totalTime: formatDuration(r.totalSeconds),
          activeTime: formatDuration(r.activeSeconds),
          idleTime: formatDuration(r.idleSeconds),
          avgActivity: r.avgActivity,
          healthStatus: getActivityHealth(r.avgActivity, r.totalSeconds).label,
          screenshots: r.screenshotCount,
        })),
      });
    } catch (err) {
      console.error('Failed to generate PDF report:', err);
      alert('Could not generate PDF. Please try again.');
    } finally {
      setExportingPdf(false);
    }
  };

  const rangeLabel =
    fromStr === toStr
      ? formatDateReadable(fromStr)
      : `${formatDateReadable(fromStr)} — ${formatDateReadable(toStr)}`;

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
              Productivity Reports
            </h1>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '0.22rem 0.7rem',
                borderRadius: '999px',
                backgroundColor: '#ecfdf5',
                color: '#059669',
                border: '1px solid #c7d2fe',
              }}
            >
              {rangeLabel}
            </span>
          </div>
          <p style={{ color: '#64748b', fontSize: '0.875rem', margin: '0.25rem 0 0' }}>
            Analyze employee hours, activity scores, and visual capture logs across any date range.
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
            title="Download report as CSV spreadsheet"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 0.95rem',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#475569',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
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
            onClick={handleExportPdf}
            disabled={exportingPdf}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.58rem 1.15rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: exportingPdf ? '#6ee7b7' : '#10b981',
              color: '#ffffff',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: exportingPdf ? 'wait' : 'pointer',
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
              transition: 'all 0.15s ease',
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

      {/* 4 EXECUTIVE KPI CARDS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* Total Time */}
        <div style={kpiCard}>
          <div style={kpiHeader}>
            <span style={kpiLabel}>TOTAL TIME LOGGED</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#10b981' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div style={kpiValue}>{formatDuration(summary.totalSeconds)}</div>
          <div style={kpiFoot}>
            Active {formatDuration(summary.totalActiveSeconds)} • Idle {formatDuration(summary.totalIdleSeconds)}
            <span style={{ display: 'block', marginTop: '0.25rem', color: '#059669', fontWeight: 600, fontSize: '0.72rem' }}>
              🎯 Target: {dailyTargetHours}h / day per employee
            </span>
          </div>
        </div>

        {/* Team Avg Activity */}
        <div style={kpiCard}>
          <div style={kpiHeader}>
            <span style={kpiLabel}>TEAM AVG ACTIVITY</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#059669' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </span>
          </div>
          {(() => {
            const teamHealth = getActivityHealth(summary.weightedActivity, summary.totalSeconds);
            return (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem', marginBottom: '0.45rem', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      ...kpiValue,
                      color: teamHealth.color,
                    }}
                  >
                    {summary.weightedActivity}%
                  </span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: teamHealth.color,
                      backgroundColor: teamHealth.bg,
                      padding: '0.12rem 0.55rem',
                      borderRadius: '999px',
                      border: `1px solid ${teamHealth.color}30`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                    }}
                  >
                    <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: teamHealth.color }} />
                    Health: {teamHealth.label}
                  </span>
                </div>
                <div style={{ height: '5px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', marginTop: '0.2rem' }}>
                  <div
                    style={{
                      width: `${summary.weightedActivity}%`,
                      height: '100%',
                      backgroundColor: teamHealth.color,
                      borderRadius: '999px',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </>
            );
          })()}
        </div>

        {/* Screenshots Captured */}
        <div style={kpiCard}>
          <div style={kpiHeader}>
            <span style={kpiLabel}>SCREENSHOTS</span>
            <span style={{ ...kpiIcon, backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
          </div>
          <div style={kpiValue}>{summary.totalScreenshots.toLocaleString()}</div>
          <div style={kpiFoot}>Captured within selected range</div>
        </div>

        {/* Active Contributors */}
        <div style={kpiCard}>
          <div style={kpiHeader}>
            <span style={kpiLabel}>ACTIVE TEAM</span>
            <span style={{ ...kpiIcon, backgroundColor: '#eff6ff', color: '#14b268' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <div style={kpiValue}>
            {summary.activeContributors}
            <span style={{ fontSize: '0.95rem', fontWeight: 500, color: '#94a3b8' }}> / {deptScopedRows.length}</span>
          </div>
          <div style={kpiFoot}>
            {summary.topPerformer
              ? `Top: ${summary.topPerformer.name || summary.topPerformer.email}`
              : 'No hours logged in range'}
          </div>
        </div>
      </div>

      {/* UNIFIED FILTER, SEARCH & SORT BAR */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          padding: '0.9rem 1.15rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              backgroundColor: '#f1f5f9',
              padding: '0.25rem',
              borderRadius: '10px',
              gap: '0.2rem',
              flexWrap: 'wrap',
            }}
          >
            {[
              { id: 'today' as const, label: 'Today' },
              { id: 'yesterday' as const, label: 'Yesterday' },
              { id: 'last7' as const, label: 'Last 7 Days' },
              { id: 'last30' as const, label: 'Last 30 Days' },
              { id: 'custom' as const, label: 'Custom' },
            ].map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id)}
                  style={{
                    padding: '0.42rem 0.85rem',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: active ? '#ffffff' : 'transparent',
                    color: active ? '#10b981' : '#64748b',
                    fontSize: '0.8rem',
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                    boxShadow: active ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                style={dateInputStyle}
              />
              <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>→</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                style={dateInputStyle}
              />
              <button
                type="button"
                disabled={isPending}
                onClick={applyCustomRange}
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#10b981',
                  color: '#ffffff',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: isPending ? 'wait' : 'pointer',
                }}
              >
                {isPending ? 'Loading...' : 'Apply'}
              </button>
            </div>
          )}

          {isPending && preset !== 'custom' && (
            <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 500 }}>Updating...</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <div style={{ minWidth: '185px' }}>
            <PremiumSelect
              theme="light"
              size="sm"
              searchable={departments.length >= 6}
              searchPlaceholder="Search department..."
              value={selectedDeptId}
              onChange={(val) => setSelectedDeptId(val)}
              options={[
                { value: 'all', label: 'All Departments' },
                ...departments.map((d) => ({ value: d.id, label: d.name })),
                ...(departments.length > 0 ? [{ value: 'unassigned', label: 'Unassigned' }] : []),
              ]}
            />
          </div>

          <div style={{ minWidth: '195px' }}>
            <PremiumSelect
              theme="light"
              size="sm"
              searchable={projects.length >= 6}
              searchPlaceholder="Search project..."
              value={selectedProjectId}
              onChange={(val) => setSelectedProjectId(val)}
              options={[
                { value: 'all', label: `All Projects (${projects.length})` },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
                { value: 'unassigned', label: 'General / No Project' },
              ]}
            />
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search employee..."
            style={{
              padding: '0.46rem 0.85rem',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              fontSize: '0.82rem',
              width: '200px',
              outline: 'none',
            }}
          />

          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth={false}
            value={sortBy}
            onChange={setSortBy}
            style={{ minWidth: '148px' }}
            options={[
              { value: 'hours', label: 'Sort: Most Hours' },
              { value: 'activity', label: 'Sort: Top Activity' },
              { value: 'name', label: 'Sort: Name A–Z' },
            ]}
          />
        </div>
      </div>

      {/* PROJECT-WISE EMPLOYEE BREAKDOWN */}
      {projectBreakdown.length > 0 && (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.15rem 1.35rem',
            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>
                Project-Wise Time Breakdown
              </h2>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                Click any project to filter the entire report and see exact employee hours on that project.
              </p>
            </div>
            {selectedProjectId !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedProjectId('all')}
                style={{
                  padding: '0.32rem 0.72rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  color: '#334155',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Show All Projects
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.75rem' }}>
            {projectBreakdown.map((proj) => {
              const isSelected = selectedProjectId === proj.id;
              return (
                <div
                  key={proj.id}
                  onClick={() => setSelectedProjectId(isSelected ? 'all' : proj.id)}
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '12px',
                    border: isSelected ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                    backgroundColor: isSelected ? '#ecfdf5' : '#f8fafc',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.55rem' }}>
                    <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {proj.name}
                    </span>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#059669', flexShrink: 0 }}>
                      {formatDuration(proj.totalSeconds)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    {proj.members.map((m) => (
                      <span
                        key={m.userId}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.2rem 0.52rem',
                          borderRadius: '999px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #e2e8f0',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          color: '#334155',
                        }}
                      >
                        <span>{m.name}</span>
                        <span style={{ color: '#059669', fontWeight: 700 }}>{formatDuration(m.seconds)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* EMPLOYEE PERFORMANCE TABLE */}
      {/* DEPARTMENT COMPARISON & PERFORMANCE TRENDS */}
      {rows.length > 0 && (() => {
        const deptMap = new Map<string, { name: string; members: number; totalSeconds: number; activeSum: number; activeCount: number }>();
        for (const r of rows) {
          const dName = r.departmentName || 'Unassigned';
          const cur = deptMap.get(dName) || { name: dName, members: 0, totalSeconds: 0, activeSum: 0, activeCount: 0 };
          cur.members += 1;
          cur.totalSeconds += r.totalSeconds;
          if (r.totalSeconds > 0) {
            cur.activeSum += r.avgActivity;
            cur.activeCount += 1;
          }
          deptMap.set(dName, cur);
        }
        const deptStats = Array.from(deptMap.values()).sort((a, b) => b.totalSeconds - a.totalSeconds);
        const maxDeptSec = Math.max(1, ...deptStats.map((d) => d.totalSeconds));

        const topPerf = [...filteredRows].sort((a, b) => b.totalSeconds - a.totalSeconds).slice(0, 6);
        const maxEmpSec = Math.max(expectedSeconds || 1, ...topPerf.map((r) => r.totalSeconds));

        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
            {/* Department Comparison Card */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '1.15rem 1.25rem',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>Department Comparison</div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Total hours &amp; average focus across departments</div>
                </div>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '999px', backgroundColor: '#f1f5f9', color: '#475569' }}>
                  {deptStats.length} groups
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                {deptStats.map((d) => {
                  const avgAct = d.activeCount > 0 ? Math.round(d.activeSum / d.activeCount) : 0;
                  const widthPct = Math.round((d.totalSeconds / maxDeptSec) * 100);
                  return (
                    <div key={d.name}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                          {d.name} <span style={{ fontWeight: 500, color: '#94a3b8' }}>({d.members})</span>
                        </span>
                        <span style={{ fontWeight: 700, color: '#334155' }}>
                          {formatDuration(d.totalSeconds)} · <span style={{ color: avgAct >= 70 ? '#059669' : avgAct >= 40 ? '#d97706' : '#64748b' }}>{avgAct}% focus</span>
                        </span>
                      </div>
                      <div style={{ height: '8px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.max(d.totalSeconds > 0 ? 4 : 0, widthPct)}%`,
                            height: '100%',
                            background: avgAct >= 70 ? 'linear-gradient(90deg, #10b981, #34d399)' : 'linear-gradient(90deg, #3b82f6, #60a5fa)',
                            borderRadius: '999px',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Performance Trends & Target Attainment Card */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '1.15rem 1.25rem',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>Performance &amp; Overtime Trends</div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Logged hours vs. target ({formatDuration(expectedSeconds)})</div>
                </div>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#047857' }}>
                  Top {topPerf.length}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                {topPerf.map((r) => {
                  const pct = Math.min(100, Math.round((r.totalSeconds / maxEmpSec) * 100));
                  const overtimeSec = Math.max(0, r.totalSeconds - expectedSeconds);
                  return (
                    <div key={r.userId}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', marginBottom: '0.25rem', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.name || r.email.split('@')[0]}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                          <span style={{ fontWeight: 700, color: '#334155' }}>{formatDuration(r.totalSeconds)}</span>
                          {overtimeSec >= 60 && (
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '1px 6px', borderRadius: '999px', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
                              +{formatDuration(overtimeSec)} OT
                            </span>
                          )}
                        </span>
                      </div>
                      <div style={{ height: '8px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.max(r.totalSeconds > 0 ? 4 : 0, pct)}%`,
                            height: '100%',
                            background: overtimeSec >= 60 ? 'linear-gradient(90deg, #2563eb, #60a5fa)' : 'linear-gradient(90deg, #10b981, #34d399)',
                            borderRadius: '999px',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* WORKLOAD ANALYSIS, UNUSUAL ACTIVITY DETECTION & AI PRODUCTIVITY INSIGHTS */}
      {filteredRows.length > 0 && (() => {
        const overworked = filteredRows.filter((r) => expectedSeconds > 0 && r.totalSeconds > expectedSeconds * 1.1);
        const balanced = filteredRows.filter(
          (r) => expectedSeconds > 0 && r.totalSeconds >= expectedSeconds * 0.75 && r.totalSeconds <= expectedSeconds * 1.1
        );
        const underutilized = filteredRows.filter(
          (r) => expectedSeconds > 0 && r.totalSeconds > 0 && r.totalSeconds < expectedSeconds * 0.75
        );
        const inactive = filteredRows.filter((r) => r.totalSeconds <= 0);

        const anomalies: Array<{ userId: string; name: string; severity: 'high' | 'warn'; badge: string; detail: string }> = [];
        for (const r of filteredRows) {
          const empName = r.name || r.email.split('@')[0];
          const idlePct = r.totalSeconds > 0 ? Math.round((r.idleSeconds / r.totalSeconds) * 100) : 0;
          if (r.totalSeconds >= 1800 && r.avgActivity < 40) {
            anomalies.push({
              userId: r.userId,
              name: empName,
              severity: 'high',
              badge: 'Low Focus',
              detail: `${r.avgActivity}% avg activity across ${formatDuration(r.totalSeconds)} logged`,
            });
          } else if (r.totalSeconds >= 1800 && idlePct >= 35) {
            anomalies.push({
              userId: r.userId,
              name: empName,
              severity: 'warn',
              badge: 'High Idle',
              detail: `${idlePct}% idle time (${formatDuration(r.idleSeconds)} idle)`,
            });
          }
          if (expectedSeconds > 0 && r.totalSeconds > expectedSeconds * 1.25) {
            anomalies.push({
              userId: r.userId,
              name: empName,
              severity: 'warn',
              badge: 'Burnout Risk',
              detail: `${formatDuration(r.totalSeconds)} logged (+${formatDuration(r.totalSeconds - expectedSeconds)} overtime)`,
            });
          }
        }

        const totalIdleSec = filteredRows.reduce((s, r) => s + r.idleSeconds, 0);
        const totalLoggedSec = filteredRows.reduce((s, r) => s + r.totalSeconds, 0);
        const activeEmps = filteredRows.filter((r) => r.totalSeconds > 0);
        const avgTeamFocus =
          activeEmps.length > 0
            ? Math.round(activeEmps.reduce((s, r) => s + r.avgActivity, 0) / activeEmps.length)
            : 0;
        const topPerformer = [...activeEmps].sort((a, b) => b.avgActivity - a.avgActivity || b.totalSeconds - a.totalSeconds)[0];

        const aiInsights: string[] = [];
        if (topPerformer) {
          aiInsights.push(
            `Top focus leader: ${topPerformer.name || topPerformer.email.split('@')[0]} achieved ${topPerformer.avgActivity}% active focus across ${formatDuration(topPerformer.totalSeconds)}.`
          );
        }
        if (overworked.length > 0 && underutilized.length > 0) {
          aiInsights.push(
            `Workload rebalance opportunity: ${overworked.length} member(s) are above target capacity while ${underutilized.length} member(s) have available bandwidth.`
          );
        } else if (overworked.length > 0) {
          aiInsights.push(
            `Capacity alert: ${overworked.length} team member(s) exceeded 110% of daily target hours — monitor for overtime fatigue.`
          );
        }
        if (totalIdleSec >= 1800 && totalLoggedSec > 0) {
          const idleRatio = Math.round((totalIdleSec / totalLoggedSec) * 100);
          aiInsights.push(
            `Focus recovery: ${formatDuration(totalIdleSec)} (${idleRatio}% of tracked time) was idle — tightening focus blocks can boost output without extra hours.`
          );
        }
        if (aiInsights.length === 0) {
          aiInsights.push(
            `Team productivity is steady at ${avgTeamFocus}% average focus across ${activeEmps.length} active member(s).`
          );
        }

        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
            {/* Workload Analysis */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '1.15rem 1.25rem',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.2rem' }}>
                Workload Analysis
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748b', marginBottom: '0.85rem' }}>
                Capacity balance vs. {formatDuration(expectedSeconds)} target
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.55rem' }}>
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '10px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#1d4ed8' }}>OVERWORKED (&gt;110%)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1e3a8a', marginTop: '2px' }}>{overworked.length}</div>
                </div>
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '10px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#047857' }}>BALANCED (75–110%)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#065f46', marginTop: '2px' }}>{balanced.length}</div>
                </div>
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '10px', backgroundColor: '#fffbeb', border: '1px solid #fde68a' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#b45309' }}>UNDERUTILIZED (&lt;75%)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#92400e', marginTop: '2px' }}>{underutilized.length}</div>
                </div>
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b' }}>INACTIVE (0m)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#334155', marginTop: '2px' }}>{inactive.length}</div>
                </div>
              </div>
            </div>

            {/* Unusual Activity Detection */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '1.15rem 1.25rem',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>Unusual Activity Detection</div>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: anomalies.length > 0 ? '#fef2f2' : '#ecfdf5',
                    color: anomalies.length > 0 ? '#dc2626' : '#059669',
                  }}
                >
                  {anomalies.length > 0 ? `${anomalies.length} Flagged` : 'All Clear'}
                </span>
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748b', marginBottom: '0.8rem' }}>
                Automatic detection of low focus, high idle, or burnout risk
              </div>
              {anomalies.length === 0 ? (
                <div style={{ padding: '1rem', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', color: '#065f46', fontSize: '0.8rem', fontWeight: 600 }}>
                  ✓ No unusual activity patterns detected in this period.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '155px', overflowY: 'auto' }}>
                  {anomalies.slice(0, 5).map((a, idx) => (
                    <div
                      key={`${a.userId}-${idx}`}
                      style={{
                        padding: '0.55rem 0.7rem',
                        borderRadius: '9px',
                        backgroundColor: a.severity === 'high' ? '#fef2f2' : '#fffbeb',
                        border: `1px solid ${a.severity === 'high' ? '#fecaca' : '#fde68a'}`,
                        fontSize: '0.76rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#0f172a' }}>
                        <span>{a.name}</span>
                        <span style={{ color: a.severity === 'high' ? '#dc2626' : '#b45309' }}>{a.badge}</span>
                      </div>
                      <div style={{ color: '#475569', marginTop: '2px' }}>{a.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* AI Productivity Analytics */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #d1fae5',
                background: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 65%)',
                padding: '1.15rem 1.25rem',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem' }}>
                <span style={{ fontSize: '0.95rem' }}>✨</span>
                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#065f46' }}>AI Productivity Analytics</div>
              </div>
              <div style={{ fontSize: '0.74rem', color: '#047857', marginBottom: '0.8rem' }}>
                Automated executive insights from live tracked metrics
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {aiInsights.map((tip, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontSize: '0.78rem',
                      color: '#1e293b',
                      lineHeight: 1.48,
                      paddingLeft: '0.65rem',
                      borderLeft: '2.5px solid #10b981',
                    }}
                  >
                    {tip}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* EMPLOYEE TABLE */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '760px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              <th style={thStyle}>Employee</th>
              <th style={thStyle}>
                Time Logged
                <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: 500, color: '#64748b' }}>
                  Target: {dailyTargetHours}h/day ({formatDuration(expectedSeconds)})
                </span>
              </th>
              <th style={thStyle}>Avg Activity & Health</th>
              <th style={thStyle}>Screenshots</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row) => {
              const hasTime = row.totalSeconds > 0;
              const health = getActivityHealth(row.avgActivity, row.totalSeconds);
              const actColor = health.color;
              const actBg = health.bg;

              return (
                <tr key={row.userId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      <div style={{ position: 'relative', flexShrink: 0 }}>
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
                          }}
                        >
                          {(row.name || row.email).substring(0, 2).toUpperCase()}
                        </div>
                        {row.isLiveNow && (
                          <span
                            title="Tracking live right now"
                            style={{
                              position: 'absolute',
                              right: 0,
                              bottom: 0,
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundColor: '#10b981',
                              border: '2px solid #ffffff',
                            }}
                          />
                        )}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                            {row.name || '—'}
                          </span>
                          {row.departmentName && (
                            <span
                              style={{
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                color: '#334155',
                                backgroundColor: '#f1f5f9',
                                border: '1px solid #e2e8f0',
                                padding: '0.08rem 0.48rem',
                                borderRadius: '999px',
                              }}
                            >
                              {row.departmentName}
                            </span>
                          )}
                          {row.isLiveNow && (
                            <span
                              style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                color: '#059669',
                                backgroundColor: '#ecfdf5',
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                              }}
                            >
                              LIVE
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{row.email}</div>
                      </div>
                    </div>
                  </td>

                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.95rem', color: hasTime ? '#0f172a' : '#94a3b8' }}>
                        {formatDuration(row.totalSeconds)}
                      </span>
                      {(() => {
                        const diff = row.totalSeconds - expectedSeconds;
                        if (row.totalSeconds >= expectedSeconds) {
                          return (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                color: '#059669',
                                backgroundColor: '#ecfdf5',
                                border: '1px solid #a7f3d0',
                                padding: '0.12rem 0.4rem',
                                borderRadius: '999px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '2px',
                              }}
                              title={`Target reached! +${formatDuration(diff)} above ${formatDuration(expectedSeconds)} target`}
                            >
                              ✓ Target Met (+{formatDuration(diff)})
                            </span>
                          );
                        } else {
                          const shortfall = expectedSeconds - row.totalSeconds;
                          return (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                color: '#b91c1c',
                                backgroundColor: '#fef2f2',
                                border: '1px solid #fecaca',
                                padding: '0.12rem 0.4rem',
                                borderRadius: '999px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '2px',
                              }}
                              title={`Shortfall: -${formatDuration(shortfall)} below ${formatDuration(expectedSeconds)} target`}
                            >
                              -{formatDuration(shortfall)}
                            </span>
                          );
                        }
                      })()}
                    </div>
                    {hasTime && (
                      <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.12rem' }}>
                        Active {formatDuration(row.activeSeconds)} • Idle {formatDuration(row.idleSeconds)}
                      </div>
                    )}
                  </td>

                  <td style={tdStyle}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div
                          style={{
                            height: '7px',
                            width: '84px',
                            borderRadius: '999px',
                            backgroundColor: '#f1f5f9',
                            overflow: 'hidden',
                            flexShrink: 0,
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${row.avgActivity}%`,
                              borderRadius: '999px',
                              backgroundColor: actColor,
                              transition: 'width 0.3s ease',
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: actColor,
                            minWidth: '36px',
                          }}
                        >
                          {row.avgActivity}%
                        </span>
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: actColor,
                            backgroundColor: actBg,
                            padding: '0.12rem 0.52rem',
                            borderRadius: '999px',
                            border: `1px solid ${actColor}25`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            lineHeight: 1.3,
                          }}
                        >
                          <span
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '50%',
                              backgroundColor: actColor,
                            }}
                          />
                          Health: {health.label}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td style={tdStyle}>
                    <Link
                      href={`/company-admin/reports/${row.userId}/screenshots?from=${fromStr}&to=${toStr}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.38rem 0.78rem',
                        backgroundColor: row.screenshotCount > 0 ? '#f0fdf4' : '#f8fafc',
                        color: row.screenshotCount > 0 ? '#15803d' : '#64748b',
                        border: `1px solid ${row.screenshotCount > 0 ? '#bbf7d0' : '#e2e8f0'}`,
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        textDecoration: 'none',
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                      <span>{row.screenshotCount} taken</span>
                      <span style={{ opacity: 0.7 }}>→</span>
                    </Link>
                  </td>

                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <Link
                      href={`/company-admin/reports/${row.userId}?from=${fromStr}&to=${toStr}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.42rem 0.9rem',
                        backgroundColor: '#ecfdf5',
                        color: '#059669',
                        border: '1px solid #c7d2fe',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      View Details →
                    </Link>
                  </td>
                </tr>
              );
            })}

            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '3rem 1.5rem', color: '#94a3b8', fontSize: '0.9rem' }}>
                  No matching employees found for this date range.
                </td>
              </tr>
            )}
          </tbody>
        </table>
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
  gap: '0.45rem',
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
};

const kpiHeader: React.CSSProperties = {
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

const kpiValue: React.CSSProperties = {
  fontSize: '1.65rem',
  fontWeight: 800,
  color: '#0f172a',
  letterSpacing: '-0.02em',
  lineHeight: 1.15,
};

const kpiFoot: React.CSSProperties = {
  fontSize: '0.75rem',
  color: '#64748b',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const dateInputStyle: React.CSSProperties = {
  padding: '0.42rem 0.65rem',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  fontSize: '0.8rem',
  color: '#0f172a',
  backgroundColor: '#ffffff',
  outline: 'none',
};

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
  padding: '1rem 1.25rem',
  verticalAlign: 'middle',
};
