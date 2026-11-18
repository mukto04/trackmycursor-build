'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';

export interface TimesheetWeekDay {
  dateStr: string;
  dayName: string;
  label: string;
  isToday: boolean;
}

export interface TimesheetRowItem {
  userId: string;
  name: string | null;
  email: string;
  daySeconds: number[];
  totalSeconds: number;
  entriesCount: number;
  isLiveNow: boolean;
}

export interface TimesheetExportItem {
  userId: string;
  employeeName: string;
  employeeEmail: string;
  date: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  durationFormatted: string;
  projectName: string;
}

interface TimesheetsClientProps {
  companyName: string;
  weekOffset: number;
  weekRangeLabel: string;
  mondayStr: string;
  sundayStr: string;
  weekDays: TimesheetWeekDay[];
  rows: TimesheetRowItem[];
  exportData: TimesheetExportItem[];
}

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0h 00m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatHourMin(seconds: number) {
  if (!seconds || seconds <= 0) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}

export default function TimesheetsClient({
  companyName,
  weekOffset,
  weekRangeLabel,
  mondayStr,
  sundayStr,
  weekDays,
  rows,
  exportData,
}: TimesheetsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [refreshing, setRefreshing] = useState(false);

  const [filterTab, setFilterTab] = useState<'all' | 'logged' | 'zero'>('all');
  const [selectedUserId, setSelectedUserId] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('hours');

  const goToWeek = (offset: number) => {
    startTransition(() => {
      router.push(`/company-admin/timesheets?week=${offset}`);
    });
  };

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  const counts = useMemo(() => {
    const logged = rows.filter((r) => r.totalSeconds > 0).length;
    return { all: rows.length, logged, zero: rows.length - logged };
  }, [rows]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (selectedUserId !== 'all' && r.userId !== selectedUserId) return false;
      if (filterTab === 'logged' && r.totalSeconds <= 0) return false;
      if (filterTab === 'zero' && r.totalSeconds > 0) return false;
      if (q && !(r.name || '').toLowerCase().includes(q) && !r.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
    }
    return [...list].sort((a, b) => b.totalSeconds - a.totalSeconds);
  }, [rows, selectedUserId, filterTab, search, sortBy]);

  const stats = useMemo(() => {
    const totalWeekSeconds = visibleRows.reduce((acc, r) => acc + r.totalSeconds, 0);
    const activeEmployees = visibleRows.filter((r) => r.totalSeconds > 0).length;
    const totalEntries = visibleRows.reduce((acc, r) => acc + r.entriesCount, 0);
    const activeDaysCount = weekDays.filter((_, idx) =>
      visibleRows.some((r) => r.daySeconds[idx] > 0)
    ).length;
    const dailyAvgSeconds = activeDaysCount > 0 ? Math.round(totalWeekSeconds / activeDaysCount) : 0;

    return {
      totalWeekSeconds,
      activeEmployees,
      totalEntries,
      dailyAvgSeconds,
    };
  }, [visibleRows, weekDays]);

  const handleExportCsv = () => {
    const visibleIds = new Set(visibleRows.map((r) => r.userId));
    const filteredExport = exportData.filter((d) => visibleIds.has(d.userId));

    const header = ['Employee', 'Email', 'Date', 'Start Time', 'End Time', 'Duration', 'Project'];
    const csvRows = [
      header.join(','),
      ...(filteredExport.length > 0
        ? filteredExport.map((row) =>
            [
              `"${row.employeeName.replace(/"/g, '""')}"`,
              `"${row.employeeEmail}"`,
              row.date,
              `"${row.startTime}"`,
              `"${row.endTime}"`,
              `"${row.durationFormatted}"`,
              `"${row.projectName.replace(/"/g, '""')}"`,
            ].join(',')
          )
        : visibleRows.map((r) =>
            [
              `"${(r.name || 'Unnamed').replace(/"/g, '""')}"`,
              `"${r.email}"`,
              `${mondayStr} to ${sundayStr}`,
              '-',
              '-',
              `"${formatDuration(r.totalSeconds)}"`,
              '-',
            ].join(',')
          )),
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timesheet-${mondayStr}-to-${sundayStr}.csv`;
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
              Team Timesheets
            </h1>
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 600,
                padding: '0.2rem 0.68rem',
                borderRadius: '999px',
                backgroundColor: '#eef2ff',
                color: '#4338ca',
                border: '1px solid #c7d2fe',
              }}
            >
              {weekRangeLabel}
            </span>
          </div>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.875rem' }}>
            Weekly hours matrix and attendance export for {companyName}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {/* Week Switcher */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '0.22rem',
              opacity: isPending ? 0.7 : 1,
            }}
          >
            <button
              type="button"
              onClick={() => goToWeek(weekOffset - 1)}
              style={weekBtnStyle}
              title="Previous Week"
            >
              ← Prev
            </button>
            {weekOffset !== 0 && (
              <button
                type="button"
                onClick={() => goToWeek(0)}
                style={{
                  ...weekBtnStyle,
                  color: '#4f46e5',
                  backgroundColor: '#eef2ff',
                  margin: '0 0.15rem',
                }}
              >
                This Week
              </button>
            )}
            <button
              type="button"
              onClick={() => goToWeek(weekOffset + 1)}
              style={weekBtnStyle}
              title="Next Week"
            >
              Next →
            </button>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.52rem 0.9rem',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '0.82rem',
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
              padding: '0.55rem 1.05rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#4f46e5',
              color: '#ffffff',
              fontSize: '0.83rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export CSV
          </button>
        </div>
      </div>

      {/* 4 KPI CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>TOTAL HOURS THIS WEEK</span>
            <span style={{ ...kpiIcon, backgroundColor: '#eef2ff', color: '#4f46e5' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{formatDuration(stats.totalWeekSeconds)}</div>
          <div style={kpiSub}>Logged across matching team members</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>ACTIVE EMPLOYEES</span>
            <span style={{ ...kpiIcon, backgroundColor: '#eff6ff', color: '#2563eb' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>
            {stats.activeEmployees}
            <span style={{ fontSize: '0.95rem', fontWeight: 500, color: '#94a3b8' }}> / {visibleRows.length}</span>
          </div>
          <div style={kpiSub}>Logged at least 1 session this week</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>DAILY AVERAGE</span>
            <span style={{ ...kpiIcon, backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{formatDuration(stats.dailyAvgSeconds)}</div>
          <div style={kpiSub}>Average per active workday</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>WORK SESSIONS</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#059669' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </span>
          </div>
          <div style={{ ...kpiVal, color: stats.totalEntries > 0 ? '#059669' : '#94a3b8' }}>
            {stats.totalEntries}
          </div>
          <div style={kpiSub}>Individual sessions recorded</div>
        </div>
      </div>

      {/* UNIFIED SEARCH & FILTER TOOLBAR */}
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
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            backgroundColor: '#f1f5f9',
            padding: '0.24rem',
            borderRadius: '10px',
            gap: '0.2rem',
            flexWrap: 'wrap',
          }}
        >
          {[
            { id: 'all' as const, label: `All Employees (${counts.all})` },
            { id: 'logged' as const, label: `Logged Time (${counts.logged})` },
            { id: 'zero' as const, label: `No Hours (${counts.zero})` },
          ].map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                style={{
                  padding: '0.38rem 0.82rem',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: active ? '#ffffff' : 'transparent',
                  color: active ? '#4f46e5' : '#64748b',
                  fontSize: '0.79rem',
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search employee by name or email..."
            style={{
              padding: '0.45rem 0.85rem',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              fontSize: '0.81rem',
              width: '235px',
              maxWidth: '100%',
              outline: 'none',
            }}
          />

          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth={false}
            searchable
            searchPlaceholder="Find employee..."
            value={selectedUserId}
            onChange={setSelectedUserId}
            style={{ minWidth: '175px' }}
            options={[
              { value: 'all', label: `All Team (${rows.length})` },
              ...rows.map((r) => ({
                value: r.userId,
                label: r.name || r.email,
                description: r.name ? r.email : undefined,
              })),
            ]}
          />

          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth={false}
            value={sortBy}
            onChange={setSortBy}
            style={{ minWidth: '142px' }}
            options={[
              { value: 'hours', label: 'Sort: Most Hours' },
              { value: 'name', label: 'Sort: Name A–Z' },
            ]}
          />
        </div>
      </div>

      {/* TIMESHEET WEEKLY MATRIX TABLE */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          overflowX: 'auto',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '840px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              <th style={{ ...thStyle, minWidth: '210px' }}>Employee</th>
              {weekDays.map((wd) => (
                <th
                  key={wd.dateStr}
                  style={{
                    padding: '0.85rem 0.65rem',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    color: wd.isToday ? '#4338ca' : '#64748b',
                    textAlign: 'center',
                    borderLeft: '1px solid #f1f5f9',
                    backgroundColor: wd.isToday ? '#eef2ff' : 'transparent',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    {wd.isToday && (
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#4f46e5' }} />
                    )}
                    {wd.dayName}
                  </div>
                  <div style={{ fontSize: '0.68rem', fontWeight: wd.isToday ? 700 : 500, color: wd.isToday ? '#4f46e5' : '#94a3b8', marginTop: '2px' }}>
                    {wd.label}
                  </div>
                </th>
              ))}
              <th style={{ ...thStyle, textAlign: 'right', borderLeft: '1px solid #e2e8f0', color: '#0f172a' }}>
                Weekly Total
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.userId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '0.9rem 1.25rem' }}>
                  <Link
                    href={`/company-admin/reports/${row.userId}?from=${mondayStr}&to=${sundayStr}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', textDecoration: 'none' }}
                    title={`View ${row.name || row.email}'s detailed weekly report`}
                  >
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          backgroundColor: '#eef2ff',
                          color: '#4338ca',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.8rem',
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
                            width: '9px',
                            height: '9px',
                            borderRadius: '50%',
                            backgroundColor: '#10b981',
                            border: '2px solid #ffffff',
                          }}
                        />
                      )}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.87rem', color: '#0f172a' }}>
                        {row.name || 'Unnamed'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{row.email}</div>
                    </div>
                  </Link>
                </td>

                {row.daySeconds.map((secs, idx) => {
                  const wd = weekDays[idx];
                  const hasHours = secs > 0;
                  return (
                    <td
                      key={wd.dateStr}
                      style={{
                        padding: '0.85rem 0.5rem',
                        textAlign: 'center',
                        borderLeft: '1px solid #f1f5f9',
                        backgroundColor: wd.isToday
                          ? hasHours
                            ? '#ecfdf5'
                            : '#f8fafc'
                          : 'transparent',
                      }}
                    >
                      {hasHours ? (
                        <Link
                          href={`/company-admin/reports/${row.userId}?from=${wd.dateStr}&to=${wd.dateStr}`}
                          style={{
                            display: 'inline-block',
                            padding: '0.24rem 0.55rem',
                            borderRadius: '7px',
                            backgroundColor: wd.isToday ? '#d1fae5' : '#f1f5f9',
                            color: wd.isToday ? '#065f46' : '#0f172a',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            textDecoration: 'none',
                          }}
                          title={`Open ${wd.label} details`}
                        >
                          {formatHourMin(secs)}
                        </Link>
                      ) : (
                        <span style={{ color: '#cbd5e1', fontSize: '0.82rem' }}>—</span>
                      )}
                    </td>
                  );
                })}

                <td
                  style={{
                    padding: '0.9rem 1.25rem',
                    textAlign: 'right',
                    fontWeight: 800,
                    fontSize: '0.92rem',
                    color: row.totalSeconds > 0 ? '#4338ca' : '#94a3b8',
                    borderLeft: '1px solid #e2e8f0',
                  }}
                >
                  {formatDuration(row.totalSeconds)}
                </td>
              </tr>
            ))}

            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: '3rem 1.5rem', color: '#94a3b8', fontSize: '0.9rem' }}>
                  No matching employees found.
                </td>
              </tr>
            ) : (
              <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700, borderTop: '2px solid #e2e8f0' }}>
                <td style={{ padding: '0.9rem 1.25rem', color: '#0f172a', fontSize: '0.86rem' }}>
                  Daily Total
                </td>
                {weekDays.map((wd, dayIdx) => {
                  const dayTotal = visibleRows.reduce((acc, row) => acc + row.daySeconds[dayIdx], 0);
                  return (
                    <td
                      key={wd.dateStr}
                      style={{
                        padding: '0.9rem 0.5rem',
                        textAlign: 'center',
                        fontSize: '0.82rem',
                        color: dayTotal > 0 ? '#0f172a' : '#94a3b8',
                        borderLeft: '1px solid #f1f5f9',
                      }}
                    >
                      {formatHourMin(dayTotal)}
                    </td>
                  );
                })}
                <td style={{ padding: '0.9rem 1.25rem', textAlign: 'right', color: '#0f172a', fontSize: '0.98rem', borderLeft: '1px solid #e2e8f0' }}>
                  {formatDuration(stats.totalWeekSeconds)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const weekBtnStyle: React.CSSProperties = {
  padding: '0.36rem 0.72rem',
  borderRadius: '7px',
  border: 'none',
  backgroundColor: 'transparent',
  color: '#334155',
  fontSize: '0.8rem',
  fontWeight: 600,
  cursor: 'pointer',
};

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

const thStyle: React.CSSProperties = {
  padding: '0.85rem 1.25rem',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
};
