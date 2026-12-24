'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { LocalStorageBackupButton } from '@/components/company-admin/LocalStorageBackupButton';
import { UnifiedScreenshotStream } from './UnifiedScreenshotStream';
import type { DepartmentItem } from '@/lib/company-departments';

export interface ScreenshotFeedItem {
  id: string;
  imageUrl: string;
  createdAt: string;
  activityScore?: number | null;
  user: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl?: string | null;
  };
}

interface ScreenshotsFeedClientProps {
  companyId: string;
  companyName: string;
  range: string;
  selectedUserId: string;
  selectedDepartmentId?: string;
  retentionDays: number;
  departments?: DepartmentItem[];
  employees: { id: string; name: string | null; email: string; departmentId?: string | null; departmentName?: string | null }[];
  screenshots: ScreenshotFeedItem[];
  totalCount?: number;
  currentPage?: number;
  pageSize?: number;
}

const RANGE_LABELS: Record<string, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7days': 'Last 7 Days',
  all: 'Last 30 Days',
};

export default function ScreenshotsFeedClient({
  companyId,
  companyName,
  range,
  selectedUserId,
  selectedDepartmentId = '',
  retentionDays,
  departments = [],
  employees,
  screenshots,
  totalCount,
  currentPage = 1,
  pageSize = 60,
}: ScreenshotsFeedClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [refreshing, setRefreshing] = useState(false);
  const [density, setDensity] = useState<'cozy' | 'compact'>('cozy');
  const [activeDeptId, setActiveDeptId] = useState<string>(selectedDepartmentId);
  const [activeUserId, setActiveUserId] = useState<string>(selectedUserId);

  useEffect(() => {
    setActiveDeptId(selectedDepartmentId);
  }, [selectedDepartmentId]);

  useEffect(() => {
    setActiveUserId(selectedUserId);
  }, [selectedUserId]);

  const deptScopedEmployees = useMemo(() => {
    if (!activeDeptId) return employees;
    if (activeDeptId === 'unassigned') return employees.filter((e) => !e.departmentId);
    return employees.filter((e) => e.departmentId === activeDeptId);
  }, [employees, activeDeptId]);

  const deptScopedEmployeeIds = useMemo(
    () => new Set(deptScopedEmployees.map((e) => e.id)),
    [deptScopedEmployees]
  );

  const filteredScreenshots = useMemo(() => {
    return screenshots.filter((s) => {
      const uid = s.user?.id;
      if (activeUserId && uid !== activeUserId) return false;
      if (activeDeptId && (!uid || !deptScopedEmployeeIds.has(uid))) return false;
      return true;
    });
  }, [screenshots, activeUserId, activeDeptId, deptScopedEmployeeIds]);

  const navigate = (nextRange: string, nextUserId: string, nextDeptId: string = activeDeptId, nextPage: number = 1) => {
    setActiveDeptId(nextDeptId);
    setActiveUserId(nextUserId);
    const qs = new URLSearchParams();
    qs.set('range', nextRange);
    if (nextDeptId) qs.set('department', nextDeptId);
    if (nextUserId) qs.set('userId', nextUserId);
    if (nextPage > 1) qs.set('page', String(nextPage));
    startTransition(() => {
      router.push(`/company-admin/screenshots?${qs.toString()}`);
    });
  };

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  const stats = useMemo(() => {
    const uniqueUsers = new Set(filteredScreenshots.map((s) => s.user?.id).filter(Boolean));
    const latest = filteredScreenshots[0]?.createdAt ? new Date(filteredScreenshots[0].createdAt) : null;
    return {
      total: filteredScreenshots.length,
      activeUsers: uniqueUsers.size,
      latestLabel: latest
        ? latest.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        : '—',
    };
  }, [filteredScreenshots]);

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
              Screenshots Feed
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
            Unified desktop screen captures for {companyName}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <LocalStorageBackupButton companyId={companyId} />

          <div
            title={`Screenshots are automatically retained for up to ${retentionDays} days and pruned afterwards.`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.48rem 0.85rem',
              borderRadius: '10px',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#1e40af',
              fontSize: '0.78rem',
              fontWeight: 600,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <span>{retentionDays}-Day Auto-Backup Policy</span>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.52rem 0.95rem',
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
        </div>
      </div>

      {/* 3 COMPACT KPI CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}>
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>CAPTURES IN RANGE</span>
            <span style={{ ...kpiIcon, backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{(typeof totalCount === 'number' ? totalCount : stats.total).toLocaleString()}</div>
          <div style={kpiSub}>Optimized WebP captures</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>TEAM MEMBERS CAPTURED</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#10b981' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>
            {stats.activeUsers}
            <span style={{ fontSize: '0.95rem', fontWeight: 500, color: '#94a3b8' }}> / {employees.length}</span>
          </div>
          <div style={kpiSub}>Employees with screenshots in range</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>LATEST CAPTURE</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#059669' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div style={{ ...kpiVal, fontSize: '1.3rem', color: stats.total > 0 ? '#0f172a' : '#94a3b8' }}>
            {stats.latestLabel}
          </div>
          <div style={kpiSub}>
            {stats.total > 0 ? 'Click any thumbnail to inspect' : 'No screenshots in this range'}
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
          position: 'relative',
          zIndex: 40,
        }}
      >
        {/* Date Range Segmented Bar */}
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
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: '7days', label: 'Last 7 Days' },
            { id: 'all', label: `Last ${retentionDays || 45} Days` },
          ].map((tab) => {
            const active = range === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(tab.id, selectedUserId)}
                style={{
                  padding: '0.4rem 0.85rem',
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

        {/* Department + Employee Dropdown + Grid Density Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth={false}
            searchable={departments.length >= 6}
            searchPlaceholder="Search department..."
            value={activeDeptId}
            onChange={(val) => navigate(range, '', val)}
            style={{ minWidth: '175px' }}
            options={[
              { value: '', label: 'All Departments' },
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
            value={activeUserId}
            onChange={(val) => navigate(range, val, activeDeptId)}
            style={{ minWidth: '205px' }}
            options={[
              { value: '', label: `All Team Members (${deptScopedEmployees.length})` },
              ...deptScopedEmployees.map((emp) => ({
                value: emp.id,
                label: emp.name || emp.email,
                description: emp.name ? emp.email : undefined,
                badge: emp.departmentName || undefined,
              })),
            ]}
          />

          <div
            style={{
              display: 'inline-flex',
              backgroundColor: '#f1f5f9',
              padding: '0.22rem',
              borderRadius: '9px',
              gap: '0.18rem',
            }}
            title="Switch gallery grid density"
          >
            {[
              { id: 'cozy' as const, label: 'Large' },
              { id: 'compact' as const, label: 'Compact' },
            ].map((d) => {
              const active = density === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDensity(d.id)}
                  style={{
                    padding: '0.32rem 0.68rem',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: active ? '#ffffff' : 'transparent',
                    color: active ? '#0f172a' : '#64748b',
                    fontSize: '0.75rem',
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                    boxShadow: active ? '0 1px 2px rgba(15, 23, 42, 0.07)' : 'none',
                  }}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* STREAM OR REFINED EMPTY STATE */}
      {filteredScreenshots.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '4rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '0.55rem',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '16px',
              backgroundColor: '#f1f5f9',
              color: '#94a3b8',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.25rem',
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </div>
          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
            No screenshots captured for {RANGE_LABELS[range] || 'this period'}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#64748b', maxWidth: '420px' }}>
            No desktop captures were recorded for the selected employee or date range.
          </div>
          {range === 'today' && (
            <button
              type="button"
              onClick={() => navigate('all', selectedUserId)}
              style={{
                marginTop: '0.5rem',
                padding: '0.48rem 1rem',
                borderRadius: '9px',
                border: '1px solid #c7d2fe',
                backgroundColor: '#ecfdf5',
                color: '#059669',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Browse Last {retentionDays || 45} Days →
            </button>
          )}
        </div>
      ) : (
        <>
          <UnifiedScreenshotStream
            key={`${activeDeptId}-${activeUserId}-${range}-${currentPage}`}
            screenshots={filteredScreenshots}
            density={density}
          />
          {typeof totalCount === 'number' && totalCount > pageSize && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '0.85rem 1.25rem',
                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>
                Showing <strong style={{ color: '#0f172a' }}>{(currentPage - 1) * pageSize + 1}</strong>–
                <strong style={{ color: '#0f172a' }}>{Math.min(currentPage * pageSize, totalCount)}</strong> of{' '}
                <strong style={{ color: '#0f172a' }}>{totalCount.toLocaleString()}</strong> captures
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  type="button"
                  disabled={currentPage <= 1 || isPending}
                  onClick={() => navigate(range, activeUserId, activeDeptId, currentPage - 1)}
                  style={{
                    padding: '0.45rem 0.9rem',
                    borderRadius: '9px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: currentPage <= 1 ? '#f8fafc' : '#ffffff',
                    color: currentPage <= 1 ? '#94a3b8' : '#0f172a',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                  }}
                >
                  ← Previous
                </button>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', padding: '0 0.4rem' }}>
                  Page {currentPage} of {Math.max(1, Math.ceil(totalCount / pageSize))}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= Math.ceil(totalCount / pageSize) || isPending}
                  onClick={() => navigate(range, activeUserId, activeDeptId, currentPage + 1)}
                  style={{
                    padding: '0.45rem 0.9rem',
                    borderRadius: '9px',
                    border: '1px solid #10b981',
                    backgroundColor: currentPage >= Math.ceil(totalCount / pageSize) ? '#f8fafc' : '#10b981',
                    color: currentPage >= Math.ceil(totalCount / pageSize) ? '#94a3b8' : '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: currentPage >= Math.ceil(totalCount / pageSize) ? 'not-allowed' : 'pointer',
                  }}
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </>
      )}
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
  gap: '0.4rem',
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
};
