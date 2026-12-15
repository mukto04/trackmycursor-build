'use client';

import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { downloadTimesheetsReportPDF } from '@/lib/pdfReportGenerator';
import { CompanyManualTimeRequestsPanel } from '@/components/timesheets/CompanyManualTimeRequestsPanel';
import type { DepartmentItem } from '@/lib/company-departments';

export type TimesheetMode = 'week' | 'month' | 'custom';
export type WeekStartKey = 'sat' | 'sun' | 'mon';

export interface TimesheetDayColumn {
  dateStr: string;
  dayName: string;
  dayNum: number;
  label: string;
  isToday: boolean;
  isWeekend: boolean;
}

export interface TimesheetRowItem {
  userId: string;
  name: string | null;
  email: string;
  departmentId?: string | null;
  departmentName?: string | null;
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
  startTimeIso?: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  durationFormatted: string;
  projectName: string;
}

interface TimesheetsClientProps {
  companyName: string;
  mode: TimesheetMode;
  offset: number;
  weekStart: WeekStartKey;
  rangeLabel: string;
  fromStr: string;
  toStr: string;
  days: TimesheetDayColumn[];
  rows: TimesheetRowItem[];
  departments?: DepartmentItem[];
  exportData: TimesheetExportItem[];
  dailyTargetHours?: number;
  workStartTime?: string;
  userShiftCutoffs?: Record<string, number>;
  onLeaveUserIds?: string[];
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
  mode,
  offset,
  weekStart,
  rangeLabel,
  fromStr,
  toStr,
  days,
  rows,
  departments = [],
  exportData,
  dailyTargetHours = 8.0,
  workStartTime = '09:30',
  userShiftCutoffs = {},
  onLeaveUserIds = [],
}: TimesheetsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const targetSecondsPerDay = dailyTargetHours * 3600;
  const workdayCount = days.filter((d) => !d.isWeekend).length || days.length;
  const totalExpectedSeconds = workdayCount * targetSecondsPerDay;

  const [filterTab, setFilterTab] = useState<'all' | 'logged' | 'zero'>('all');
  const [viewSection, setViewSection] = useState<'timesheets' | 'manual_requests'>('timesheets');
  const [pendingManualCount, setPendingManualCount] = useState(0);
  const [approvals, setApprovals] = useState<Record<string, { status: 'APPROVED' | 'REJECTED'; reviewedBy: string; reviewedAt: string }>>({});
  const [savingApprovalId, setSavingApprovalId] = useState<string | null>(null);
  const rangeKey = `${fromStr}_${toStr}`;

  useEffect(() => {
    let active = true;
    fetch(`/api/company-admin/timesheet-approvals?rangeKey=${encodeURIComponent(rangeKey)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { approvals?: Record<string, { status: 'APPROVED' | 'REJECTED'; reviewedBy: string; reviewedAt: string }> } | null) => {
        if (active && data?.approvals) setApprovals(data.approvals);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [rangeKey]);

  const handleTimesheetApproval = async (
    userId: string,
    employeeName: string,
    status: 'APPROVED' | 'REJECTED' | 'PENDING'
  ) => {
    setSavingApprovalId(userId);
    try {
      const res = await fetch('/api/company-admin/timesheet-approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, employeeName, rangeKey, status }),
      });
      if (res.ok) {
        const json = await res.json();
        setApprovals((prev) => {
          const next = { ...prev };
          if (status === 'PENDING' || !json.record) delete next[userId];
          else next[userId] = json.record;
          return next;
        });
      }
    } finally {
      setSavingApprovalId(null);
    }
  };

  // Compute attendance status (On-time / Late / On Leave / Absent) per user using assigned Shift (or company workStartTime + 15m grace)
  const attendanceByUser = useMemo(() => {
    const map: Record<string, 'On-time' | 'Late' | 'On Leave' | 'Absent'> = {};
    const leaveSet = new Set(onLeaveUserIds);
    const [wsH, wsM] = String(workStartTime || '09:30').split(':').map(Number);
    const defaultCutoffMins = (wsH || 9) * 60 + (wsM || 30) + 15;
    const earliestMinutes = new Map<string, number>();

    for (const item of exportData) {
      let mins: number | null = null;
      if (item.startTimeIso) {
        const d = new Date(item.startTimeIso);
        if (!Number.isNaN(d.getTime())) {
          mins = d.getHours() * 60 + d.getMinutes();
        }
      }
      if (mins === null) {
        const m = String(item.startTime || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
        if (!m) continue;
        let hh = Number(m[1]);
        const mm = Number(m[2]);
        const ampm = (m[3] || '').toUpperCase();
        if (ampm === 'PM' && hh < 12) hh += 12;
        if (ampm === 'AM' && hh === 12) hh = 0;
        mins = hh * 60 + mm;
      }
      const prev = earliestMinutes.get(item.userId);
      if (prev === undefined || mins < prev) earliestMinutes.set(item.userId, mins);
    }
    for (const r of rows) {
      if (r.totalSeconds <= 0) {
        map[r.userId] = leaveSet.has(r.userId) ? 'On Leave' : 'Absent';
      } else {
        const cutoff = userShiftCutoffs[r.userId] ?? defaultCutoffMins;
        const firstMin = earliestMinutes.get(r.userId);
        map[r.userId] = firstMin !== undefined && firstMin > cutoff ? 'Late' : 'On-time';
      }
    }
    return map;
  }, [exportData, rows, workStartTime, userShiftCutoffs, onLeaveUserIds]);

  useEffect(() => {
    let active = true;
    fetch('/api/company-admin/manual-time-requests', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { requests?: Array<{ status?: string }> } | null) => {
        if (!active || !data?.requests) return;
        setPendingManualCount(data.requests.filter((r) => r.status === 'PENDING').length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [selectedDeptId, setSelectedDeptId] = useState('all');
  const [selectedUserId, setSelectedUserId] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('hours');

  // Custom date range inputs
  const [customFrom, setCustomFrom] = useState(fromStr);
  const [customTo, setCustomTo] = useState(toStr);

  // Horizontal smooth drag-to-scroll for wide Monthly / Custom matrices
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ active: false, startX: 0, scrollLeft: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const isWideMatrix = days.length > 7;

  const navigateParams = (next: {
    mode?: TimesheetMode;
    offset?: number;
    weekStart?: WeekStartKey;
    from?: string;
    to?: string;
  }) => {
    const targetMode = next.mode ?? mode;
    const targetWeekStart = next.weekStart ?? weekStart;
    const qs = new URLSearchParams();
    qs.set('mode', targetMode);
    if (targetMode === 'week') {
      qs.set('weekStart', targetWeekStart);
      qs.set('offset', String(next.offset ?? offset));
    } else if (targetMode === 'month') {
      qs.set('offset', String(next.offset ?? offset));
    } else {
      qs.set('from', next.from ?? customFrom);
      qs.set('to', next.to ?? customTo);
    }

    startTransition(() => {
      router.push(`/company-admin/timesheets?${qs.toString()}`);
    });
  };

  const handleMonthPickerChange = (monthValue: string) => {
    if (!/^\d{4}-\d{2}$/.test(monthValue)) return;
    const [y, m] = monthValue.split('-').map(Number);
    const now = new Date();
    const monthDiff = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
    navigateParams({ mode: 'month', offset: monthDiff });
  };

  const handleScrollHorizontal = (delta: number) => {
    tableScrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const scrollToToday = () => {
    const container = tableScrollRef.current;
    if (!container) return;
    const todayEl = container.querySelector('[data-today-col="true"]') as HTMLElement | null;
    if (todayEl) {
      const targetLeft = Math.max(0, todayEl.offsetLeft - container.clientWidth / 2);
      container.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }
  };

  const onMouseDownScroll = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isWideMatrix || !tableScrollRef.current) return;
    // Do not hijack link clicks
    if ((e.target as HTMLElement).closest('a, button')) return;
    dragState.current = {
      active: true,
      startX: e.pageX - tableScrollRef.current.offsetLeft,
      scrollLeft: tableScrollRef.current.scrollLeft,
    };
    setIsDragging(true);
  };

  const onMouseMoveScroll = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragState.current.active || !tableScrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - tableScrollRef.current.offsetLeft;
    const walk = (x - dragState.current.startX) * 1.25;
    tableScrollRef.current.scrollLeft = dragState.current.scrollLeft - walk;
  };

  const stopDragging = () => {
    dragState.current.active = false;
    setIsDragging(false);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  const deptScopedRows = useMemo(() => {
    if (selectedDeptId === 'all') return rows;
    if (selectedDeptId === 'unassigned') return rows.filter((r) => !r.departmentId);
    return rows.filter((r) => r.departmentId === selectedDeptId);
  }, [rows, selectedDeptId]);

  const counts = useMemo(() => {
    const logged = deptScopedRows.filter((r) => r.totalSeconds > 0).length;
    return { all: deptScopedRows.length, logged, zero: deptScopedRows.length - logged };
  }, [deptScopedRows]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = deptScopedRows.filter((r) => {
      if (selectedUserId !== 'all' && r.userId !== selectedUserId) return false;
      if (filterTab === 'logged' && r.totalSeconds <= 0) return false;
      if (filterTab === 'zero' && r.totalSeconds > 0) return false;
      if (
        q &&
        !(r.name || '').toLowerCase().includes(q) &&
        !r.email.toLowerCase().includes(q) &&
        !(r.departmentName || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
    }
    return [...list].sort((a, b) => b.totalSeconds - a.totalSeconds);
  }, [deptScopedRows, selectedUserId, filterTab, search, sortBy]);

  const stats = useMemo(() => {
    const totalPeriodSeconds = visibleRows.reduce((acc, r) => acc + r.totalSeconds, 0);
    const activeEmployees = visibleRows.filter((r) => r.totalSeconds > 0).length;
    const totalEntries = visibleRows.reduce((acc, r) => acc + r.entriesCount, 0);
    const activeDaysCount = days.filter((_, idx) =>
      visibleRows.some((r) => r.daySeconds[idx] > 0)
    ).length;
    const dailyAvgSeconds = activeDaysCount > 0 ? Math.round(totalPeriodSeconds / activeDaysCount) : 0;

    return { totalPeriodSeconds, activeEmployees, totalEntries, dailyAvgSeconds };
  }, [visibleRows, days]);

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
              `${fromStr} to ${toStr}`,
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
    a.download = `timesheet-${fromStr}-to-${toStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasTodayInView = days.some((d) => d.isToday);
  const currentMonthInputVal = fromStr.slice(0, 7); // YYYY-MM

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* HEADER ROW */}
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
                backgroundColor: '#ecfdf5',
                color: '#059669',
                border: '1px solid #c7d2fe',
              }}
            >
              {rangeLabel}
            </span>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 600,
                padding: '0.18rem 0.55rem',
                borderRadius: '999px',
                backgroundColor: '#f1f5f9',
                color: '#64748b',
              }}
            >
              {days.length} days
            </span>
          </div>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.875rem' }}>
            Weekly, monthly, and custom attendance timesheets for {companyName}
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
              padding: '0.55rem 0.95rem',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#475569',
              fontSize: '0.83rem',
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
                const visibleIds = new Set(visibleRows.map((r) => r.userId));
                const filteredExport = exportData.filter((d) => visibleIds.has(d.userId));
                await downloadTimesheetsReportPDF({
                  companyName,
                  dateRange: rangeLabel,
                  summary: {
                    totalTime: formatDuration(stats.totalPeriodSeconds),
                    activeEmployees: `${stats.activeEmployees} / ${visibleRows.length}`,
                    dailyAverage: formatDuration(stats.dailyAvgSeconds),
                    totalSessions: stats.totalEntries,
                  },
                  memberRows: visibleRows.map((r) => ({
                    name: r.name || r.email,
                    email: r.email,
                    sessions: r.entriesCount,
                    totalTime: formatDuration(r.totalSeconds),
                    status: r.isLiveNow ? 'Live Now' : r.totalSeconds > 0 ? 'Logged' : 'No Hours',
                  })),
                  entries: filteredExport.map((e) => ({
                    employeeName: e.employeeName,
                    date: e.date,
                    startTime: e.startTime,
                    endTime: e.endTime,
                    duration: e.durationFormatted,
                    project: e.projectName,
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
              padding: '0.55rem 1.05rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: exportingPdf ? '#6ee7b7' : '#10b981',
              color: '#ffffff',
              fontSize: '0.83rem',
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

      {/* PERIOD CONTROLLER BAR (WEEKLY / MONTHLY / CUSTOM + WEEK START + DATE PICKER) */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          padding: '0.8rem 1.15rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          opacity: isPending ? 0.75 : 1,
        }}
      >
        {/* View Mode Switcher */}
        <div
          style={{
            display: 'inline-flex',
            backgroundColor: '#f1f5f9',
            padding: '0.24rem',
            borderRadius: '10px',
            gap: '0.2rem',
          }}
        >
          {[
            { id: 'week' as const, label: 'Weekly' },
            { id: 'month' as const, label: 'Monthly' },
            { id: 'custom' as const, label: 'Custom Range' },
          ].map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => navigateParams({ mode: m.id, offset: 0 })}
                style={{
                  padding: '0.38rem 0.9rem',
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
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Mode-Specific Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {mode === 'week' && (
            <>
              <PremiumSelect
                theme="light"
                size="sm"
                fullWidth={false}
                value={weekStart}
                onChange={(val) => navigateParams({ mode: 'week', weekStart: val as WeekStartKey, offset })}
                style={{ minWidth: '175px' }}
                options={[
                  { value: 'sat', label: 'Week: Sat – Fri' },
                  { value: 'sun', label: 'Week: Sun – Sat' },
                  { value: 'mon', label: 'Week: Mon – Sun' },
                ]}
              />

              <div style={navPillGroup}>
                <button type="button" onClick={() => navigateParams({ mode: 'week', offset: offset - 1 })} style={weekBtnStyle}>
                  ← Prev
                </button>
                <button
                  type="button"
                  onClick={() => navigateParams({ mode: 'week', offset: 0 })}
                  style={{
                    ...weekBtnStyle,
                    color: offset === 0 ? '#10b981' : '#334155',
                    backgroundColor: offset === 0 ? '#ecfdf5' : 'transparent',
                  }}
                >
                  This Week
                </button>
                <button type="button" onClick={() => navigateParams({ mode: 'week', offset: offset + 1 })} style={weekBtnStyle}>
                  Next →
                </button>
              </div>
            </>
          )}

          {mode === 'month' && (
            <>
              <input
                type="month"
                value={currentMonthInputVal}
                onChange={(e) => handleMonthPickerChange(e.target.value)}
                style={dateInputStyle}
                title="Pick any month"
              />
              <div style={navPillGroup}>
                <button type="button" onClick={() => navigateParams({ mode: 'month', offset: offset - 1 })} style={weekBtnStyle}>
                  ← Prev
                </button>
                <button
                  type="button"
                  onClick={() => navigateParams({ mode: 'month', offset: 0 })}
                  style={{
                    ...weekBtnStyle,
                    color: offset === 0 ? '#10b981' : '#334155',
                    backgroundColor: offset === 0 ? '#ecfdf5' : 'transparent',
                  }}
                >
                  This Month
                </button>
                <button type="button" onClick={() => navigateParams({ mode: 'month', offset: offset + 1 })} style={weekBtnStyle}>
                  Next →
                </button>
              </div>
            </>
          )}

          {mode === 'custom' && (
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
                onClick={() => navigateParams({ mode: 'custom', from: customFrom, to: customTo })}
                style={{
                  padding: '0.45rem 0.95rem',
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
        </div>
      </div>

      {/* TOP SECTION SWITCHER: Timesheets vs Manual Time Requests */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setViewSection('timesheets')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '10px',
            border: viewSection === 'timesheets' ? '1px solid #14b268' : '1px solid #e2e8f0',
            backgroundColor: viewSection === 'timesheets' ? '#14b268' : '#ffffff',
            color: viewSection === 'timesheets' ? '#ffffff' : '#334155',
            fontSize: '0.84rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Timesheets
        </button>
        <button
          type="button"
          onClick={() => setViewSection('manual_requests')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.5rem 1rem',
            borderRadius: '10px',
            border: viewSection === 'manual_requests' ? '1px solid #14b268' : '1px solid #e2e8f0',
            backgroundColor: viewSection === 'manual_requests' ? '#14b268' : '#ffffff',
            color: viewSection === 'manual_requests' ? '#ffffff' : '#334155',
            fontSize: '0.84rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <span>Manual Time Requests</span>
          {pendingManualCount > 0 && (
            <span
              style={{
                padding: '1px 7px',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 800,
                backgroundColor: viewSection === 'manual_requests' ? '#ffffff' : '#fef3c7',
                color: viewSection === 'manual_requests' ? '#047857' : '#b45309',
              }}
            >
              {pendingManualCount}
            </span>
          )}
        </button>
      </div>

      {viewSection === 'manual_requests' ? (
        <CompanyManualTimeRequestsPanel onPendingCountChange={setPendingManualCount} />
      ) : (
        <>
      {/* 4 KPI CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>
              {mode === 'month' ? 'TOTAL HOURS THIS MONTH' : mode === 'custom' ? 'TOTAL HOURS IN RANGE' : 'TOTAL HOURS THIS WEEK'}
            </span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#10b981' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{formatDuration(stats.totalPeriodSeconds)}</div>
          <div style={kpiSub}>Logged across matching team members</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>ACTIVE EMPLOYEES</span>
            <span style={{ ...kpiIcon, backgroundColor: '#eff6ff', color: '#14b268' }}>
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
          <div style={kpiSub}>Logged at least 1 session in period</div>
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

      {/* EMPLOYEE SEARCH & FILTER TOOLBAR */}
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
                  color: active ? '#10b981' : '#64748b',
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
              width: '225px',
              maxWidth: '100%',
              outline: 'none',
            }}
          />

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
            searchPlaceholder="Find employee..."
            value={selectedUserId}
            onChange={setSelectedUserId}
            style={{ minWidth: '170px' }}
            options={[
              { value: 'all', label: `All Team (${deptScopedRows.length})` },
              ...deptScopedRows.map((r) => ({
                value: r.userId,
                label: r.name || r.email,
                description: r.name ? r.email : undefined,
                badge: r.departmentName || undefined,
              })),
            ]}
          />

          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth={false}
            value={sortBy}
            onChange={setSortBy}
            style={{ minWidth: '140px' }}
            options={[
              { value: 'hours', label: 'Sort: Most Hours' },
              { value: 'name', label: 'Sort: Name A–Z' },
            ]}
          />
        </div>
      </div>

      {/* TIMESHEET MATRIX WITH FROZEN LEFT/RIGHT COLUMNS & SMOOTH HORIZONTAL SCROLL */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
          overflow: 'hidden',
        }}
      >
        {/* Scroll Navigation Strip for Monthly / Custom wide matrices */}
        {isWideMatrix && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.65rem 1.15rem',
              borderBottom: '1px solid #f1f5f9',
              backgroundColor: '#fafbff',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div style={{ fontSize: '0.76rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span>↔</span>
              <span>
                Drag horizontally or use arrows to browse all <strong>{days.length} days</strong> (Employee &amp; Total stay pinned)
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {hasTodayInView && (
                <button
                  type="button"
                  onClick={scrollToToday}
                  style={{
                    padding: '0.3rem 0.7rem',
                    borderRadius: '7px',
                    border: '1px solid #c7d2fe',
                    backgroundColor: '#ecfdf5',
                    color: '#059669',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Jump to Today
                </button>
              )}
              <button
                type="button"
                onClick={() => handleScrollHorizontal(-360)}
                style={scrollArrowBtn}
                title="Scroll dates left"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => handleScrollHorizontal(360)}
                style={scrollArrowBtn}
                title="Scroll dates right"
              >
                ›
              </button>
            </div>
          </div>
        )}

        <div
          ref={tableScrollRef}
          onMouseDown={onMouseDownScroll}
          onMouseMove={onMouseMoveScroll}
          onMouseUp={stopDragging}
          onMouseLeave={stopDragging}
          style={{
            overflowX: 'auto',
            cursor: isWideMatrix ? (isDragging ? 'grabbing' : 'grab') : 'default',
            userSelect: isDragging ? 'none' : 'auto',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'separate',
              borderSpacing: 0,
              textAlign: 'left',
              minWidth: isWideMatrix ? `${340 + days.length * 64}px` : '820px',
            }}
          >
            <thead>
              <tr>
                {/* Pinned Left Header */}
                <th
                  style={{
                    ...thStyle,
                    position: 'sticky',
                    left: 0,
                    zIndex: 20,
                    backgroundColor: '#f8fafc',
                    minWidth: '215px',
                    maxWidth: '240px',
                    borderBottom: '1px solid #e2e8f0',
                    boxShadow: isWideMatrix ? '4px 0 10px -4px rgba(15, 23, 42, 0.08)' : undefined,
                  }}
                >
                  Employee
                </th>

                {/* Scrollable Date Columns */}
                {days.map((wd) => (
                  <th
                    key={wd.dateStr}
                    data-today-col={wd.isToday ? 'true' : undefined}
                    style={{
                      padding: isWideMatrix ? '0.75rem 0.4rem' : '0.85rem 0.65rem',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: wd.isToday ? '#059669' : wd.isWeekend ? '#94a3b8' : '#64748b',
                      textAlign: 'center',
                      borderLeft: '1px solid #f1f5f9',
                      borderBottom: '1px solid #e2e8f0',
                      backgroundColor: wd.isToday ? '#ecfdf5' : wd.isWeekend ? '#f8fafc' : '#f8fafc',
                      minWidth: isWideMatrix ? '62px' : '82px',
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      {wd.isToday && (
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                      )}
                      <span>{wd.dayName}</span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: wd.isToday ? 700 : 500,
                        color: wd.isToday ? '#10b981' : '#94a3b8',
                        marginTop: '2px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isWideMatrix ? wd.dayNum : wd.label}
                    </div>
                  </th>
                ))}

                {/* Pinned Right Header */}
                <th
                  style={{
                    ...thStyle,
                    position: 'sticky',
                    right: 0,
                    zIndex: 20,
                    backgroundColor: '#f8fafc',
                    textAlign: 'right',
                    minWidth: '115px',
                    borderLeft: '1px solid #e2e8f0',
                    borderBottom: '1px solid #e2e8f0',
                    color: '#0f172a',
                    boxShadow: isWideMatrix ? '-4px 0 10px -4px rgba(15, 23, 42, 0.08)' : undefined,
                  }}
                >
                  <div>{mode === 'month' ? 'Month Total' : mode === 'custom' ? 'Total' : 'Weekly Total'}</div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 500, color: '#64748b' }}>
                    Target: {dailyTargetHours}h/d
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.userId}>
                  {/* Pinned Left Employee Cell */}
                  <td
                    style={{
                      padding: '0.85rem 1.25rem',
                      position: 'sticky',
                      left: 0,
                      zIndex: 10,
                      backgroundColor: '#ffffff',
                      borderBottom: '1px solid #f1f5f9',
                      boxShadow: isWideMatrix ? '4px 0 10px -4px rgba(15, 23, 42, 0.08)' : undefined,
                    }}
                  >
                    <Link
                      href={`/company-admin/reports/${row.userId}?from=${fromStr}&to=${toStr}`}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', textDecoration: 'none' }}
                      title={`View ${row.name || row.email}'s detailed report`}
                    >
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <div
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            backgroundColor: '#ecfdf5',
                            color: '#059669',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.78rem',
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
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {row.name || 'Unnamed'}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '145px' }}>
                          {row.email}
                        </div>
                      </div>
                    </Link>
                  </td>

                  {/* Scrollable Day Cells */}
                  {row.daySeconds.map((secs, idx) => {
                    const wd = days[idx];
                    const hasHours = secs > 0;
                    return (
                      <td
                        key={wd.dateStr}
                        style={{
                          padding: isWideMatrix ? '0.75rem 0.3rem' : '0.85rem 0.5rem',
                          textAlign: 'center',
                          borderLeft: '1px solid #f1f5f9',
                          borderBottom: '1px solid #f1f5f9',
                          backgroundColor: wd.isToday
                            ? hasHours
                              ? '#ecfdf5'
                              : '#f5f7ff'
                            : wd.isWeekend
                            ? '#fafafa'
                            : '#ffffff',
                        }}
                      >
                        {hasHours ? (
                          <Link
                            href={`/company-admin/reports/${row.userId}?from=${wd.dateStr}&to=${wd.dateStr}`}
                            style={{
                              display: 'inline-block',
                              padding: isWideMatrix ? '0.2rem 0.38rem' : '0.24rem 0.55rem',
                              borderRadius: '6px',
                              backgroundColor: secs >= targetSecondsPerDay ? '#d1fae5' : wd.isToday ? '#ecfdf5' : '#f1f5f9',
                              color: secs >= targetSecondsPerDay ? '#065f46' : '#334155',
                              border: `1px solid ${secs >= targetSecondsPerDay ? '#a7f3d0' : '#e2e8f0'}`,
                              fontWeight: 700,
                              fontSize: isWideMatrix ? '0.74rem' : '0.8rem',
                              textDecoration: 'none',
                            }}
                            title={`${wd.label}: ${formatDuration(secs)} (${secs >= targetSecondsPerDay ? 'Target met' : `${formatDuration(targetSecondsPerDay - secs)} under ${dailyTargetHours}h target`})`}
                          >
                            {formatHourMin(secs)}
                          </Link>
                        ) : (
                          <span style={{ color: '#cbd5e1', fontSize: '0.8rem' }}>—</span>
                        )}
                      </td>
                    );
                  })}

                  {/* Pinned Right Total Cell */}
                  <td
                    style={{
                      padding: '0.85rem 1.25rem',
                      position: 'sticky',
                      right: 0,
                      zIndex: 10,
                      backgroundColor: '#ffffff',
                      textAlign: 'right',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      color: row.totalSeconds > 0 ? '#0f172a' : '#94a3b8',
                      borderLeft: '1px solid #e2e8f0',
                      borderBottom: '1px solid #f1f5f9',
                      boxShadow: isWideMatrix ? '-4px 0 10px -4px rgba(15, 23, 42, 0.08)' : undefined,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <div>{formatDuration(row.totalSeconds)}</div>
                    {row.totalSeconds > 0 && (
                      <div
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          color: row.totalSeconds >= totalExpectedSeconds ? '#1d4ed8' : '#b91c1c',
                          marginTop: '2px',
                        }}
                        title={
                          row.totalSeconds >= totalExpectedSeconds
                            ? `+${formatDuration(row.totalSeconds - totalExpectedSeconds)} overtime above ${formatDuration(totalExpectedSeconds)} target`
                            : `-${formatDuration(totalExpectedSeconds - row.totalSeconds)} below ${formatDuration(totalExpectedSeconds)} target`
                        }
                      >
                        {row.totalSeconds >= totalExpectedSeconds
                          ? `+${formatDuration(row.totalSeconds - totalExpectedSeconds)} OT`
                          : `-${formatDuration(totalExpectedSeconds - row.totalSeconds)}`}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', marginTop: '5px', flexWrap: 'wrap' }}>
                      {(() => {
                        const att = attendanceByUser[row.userId] || (row.totalSeconds > 0 ? 'On-time' : 'Absent');
                        const attStyle =
                          att === 'On-time'
                            ? { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' }
                            : att === 'Late'
                            ? { bg: '#fffbeb', color: '#b45309', border: '#fde68a' }
                            : { bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0' };
                        return (
                          <span
                            style={{
                              fontSize: '0.64rem',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '999px',
                              backgroundColor: attStyle.bg,
                              color: attStyle.color,
                              border: `1px solid ${attStyle.border}`,
                            }}
                          >
                            {att}
                          </span>
                        );
                      })()}

                      {(() => {
                        const appr = approvals[row.userId];
                        const busy = savingApprovalId === row.userId;
                        if (appr?.status === 'APPROVED') {
                          return (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTimesheetApproval(row.userId, row.name || row.email, 'PENDING')}
                              title={`Approved by ${appr.reviewedBy}. Click to reset.`}
                              style={{
                                fontSize: '0.64rem',
                                fontWeight: 700,
                                padding: '1px 7px',
                                borderRadius: '999px',
                                backgroundColor: '#dcfce7',
                                color: '#15803d',
                                border: '1px solid #86efac',
                                cursor: busy ? 'wait' : 'pointer',
                              }}
                            >
                              ✓ Approved
                            </button>
                          );
                        }
                        if (appr?.status === 'REJECTED') {
                          return (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTimesheetApproval(row.userId, row.name || row.email, 'PENDING')}
                              title={`Rejected by ${appr.reviewedBy}. Click to reset.`}
                              style={{
                                fontSize: '0.64rem',
                                fontWeight: 700,
                                padding: '1px 7px',
                                borderRadius: '999px',
                                backgroundColor: '#fee2e2',
                                color: '#b91c1c',
                                border: '1px solid #fca5a5',
                                cursor: busy ? 'wait' : 'pointer',
                              }}
                            >
                              ✕ Rejected
                            </button>
                          );
                        }
                        return (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTimesheetApproval(row.userId, row.name || row.email, 'APPROVED')}
                              style={{
                                fontSize: '0.64rem',
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: '6px',
                                backgroundColor: '#ffffff',
                                color: '#059669',
                                border: '1px solid #a7f3d0',
                                cursor: busy ? 'wait' : 'pointer',
                              }}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTimesheetApproval(row.userId, row.name || row.email, 'REJECTED')}
                              style={{
                                fontSize: '0.64rem',
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: '6px',
                                backgroundColor: '#ffffff',
                                color: '#dc2626',
                                border: '1px solid #fecaca',
                                cursor: busy ? 'wait' : 'pointer',
                              }}
                            >
                              Reject
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  </td>
                </tr>
              ))}

              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={days.length + 2} style={{ textAlign: 'center', padding: '3rem 1.5rem', color: '#94a3b8', fontSize: '0.9rem' }}>
                    No matching employees found.
                  </td>
                </tr>
              ) : (
                <tr>
                  {/* Pinned Left Footer */}
                  <td
                    style={{
                      padding: '0.9rem 1.25rem',
                      position: 'sticky',
                      left: 0,
                      zIndex: 10,
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      borderTop: '2px solid #e2e8f0',
                      boxShadow: isWideMatrix ? '4px 0 10px -4px rgba(15, 23, 42, 0.08)' : undefined,
                    }}
                  >
                    Daily Total
                  </td>

                  {days.map((wd, dayIdx) => {
                    const dayTotal = visibleRows.reduce((acc, row) => acc + row.daySeconds[dayIdx], 0);
                    return (
                      <td
                        key={wd.dateStr}
                        style={{
                          padding: isWideMatrix ? '0.9rem 0.3rem' : '0.9rem 0.5rem',
                          textAlign: 'center',
                          fontSize: isWideMatrix ? '0.75rem' : '0.82rem',
                          fontWeight: 700,
                          color: dayTotal > 0 ? '#0f172a' : '#94a3b8',
                          backgroundColor: wd.isToday ? '#ecfdf5' : '#f8fafc',
                          borderLeft: '1px solid #f1f5f9',
                          borderTop: '2px solid #e2e8f0',
                        }}
                      >
                        {formatHourMin(dayTotal)}
                      </td>
                    );
                  })}

                  {/* Pinned Right Footer */}
                  <td
                    style={{
                      padding: '0.9rem 1.25rem',
                      position: 'sticky',
                      right: 0,
                      zIndex: 10,
                      backgroundColor: '#f8fafc',
                      textAlign: 'right',
                      color: '#0f172a',
                      fontSize: '0.96rem',
                      fontWeight: 800,
                      borderLeft: '1px solid #e2e8f0',
                      borderTop: '2px solid #e2e8f0',
                      boxShadow: isWideMatrix ? '-4px 0 10px -4px rgba(15, 23, 42, 0.08)' : undefined,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatDuration(stats.totalPeriodSeconds)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
}

const navPillGroup: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '10px',
  padding: '0.2rem',
  gap: '0.15rem',
};

const weekBtnStyle: React.CSSProperties = {
  padding: '0.35rem 0.72rem',
  borderRadius: '7px',
  border: 'none',
  backgroundColor: 'transparent',
  color: '#334155',
  fontSize: '0.79rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const dateInputStyle: React.CSSProperties = {
  padding: '0.42rem 0.7rem',
  borderRadius: '9px',
  border: '1px solid #cbd5e1',
  fontSize: '0.8rem',
  color: '#0f172a',
  backgroundColor: '#ffffff',
  outline: 'none',
};

const scrollArrowBtn: React.CSSProperties = {
  width: '28px',
  height: '28px',
  borderRadius: '7px',
  border: '1px solid #cbd5e1',
  backgroundColor: '#ffffff',
  color: '#334155',
  fontSize: '1rem',
  fontWeight: 700,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  lineHeight: 1,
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
