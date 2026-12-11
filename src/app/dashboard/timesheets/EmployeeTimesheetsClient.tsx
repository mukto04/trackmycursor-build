'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { PremiumSelect, SelectOption } from '@/components/ui/PremiumSelect';
import { EmployeeManualTimeRequest } from '@/components/timesheets/EmployeeManualTimeRequest';

export interface TimesheetEntryItem {
  id: string;
  startTime: string; // ISO string
  endTime: string | null;
  duration: number | null;
  description: string | null;
  project: { id: string; name: string } | null;
}

interface EmployeeTimesheetsClientProps {
  fromStr: string;
  toStr: string;
  entries: TimesheetEntryItem[];
  allProjects: { id: string; name: string }[];
  dailyTargetHours?: number;
}

type Preset = 'today' | 'yesterday' | 'thisWeek' | 'last7' | 'thisMonth' | 'last30' | 'all' | 'custom';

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

function formatClockTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateHeader(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const cardStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
  padding: '1.25rem 1.4rem',
};

const kpiCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
  padding: '1.15rem 1.35rem',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: '0.65rem',
};

export default function EmployeeTimesheetsClient({
  fromStr,
  toStr,
  entries,
  allProjects,
  dailyTargetHours = 8.0,
}: EmployeeTimesheetsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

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

  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');

  // Determine active preset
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

    const mStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    if (fromStr === getLocalDateStr(mStart) && toStr === todayStr) return 'thisMonth';

    return 'custom';
  });

  const [customFrom, setCustomFrom] = useState(fromStr);
  const [customTo, setCustomTo] = useState(toStr);

  const applyRange = (from: string, to: string) => {
    startTransition(() => {
      router.push(`/dashboard/timesheets?from=${from}&to=${to}`);
    });
  };

  const handlePreset = (p: Preset) => {
    setPreset(p);
    const today = new Date();
    const todayStr = getLocalDateStr(today);
    let nextFrom = todayStr;
    let nextTo = todayStr;

    if (p === 'today') {
      nextFrom = todayStr;
      nextTo = todayStr;
    } else if (p === 'yesterday') {
      const yest = new Date(today);
      yest.setDate(yest.getDate() - 1);
      nextFrom = getLocalDateStr(yest);
      nextTo = nextFrom;
    } else if (p === 'thisWeek') {
      // Current week (Monday start)
      const day = today.getDay();
      const diff = today.getDate() - day + (day === 0 ? -6 : 1);
      const mon = new Date(today);
      mon.setDate(diff);
      nextFrom = getLocalDateStr(mon);
      nextTo = todayStr;
    } else if (p === 'last7') {
      const d = new Date(today);
      d.setDate(d.getDate() - 6);
      nextFrom = getLocalDateStr(d);
      nextTo = todayStr;
    } else if (p === 'thisMonth') {
      const mStart = new Date(today.getFullYear(), today.getMonth(), 1);
      nextFrom = getLocalDateStr(mStart);
      nextTo = todayStr;
    } else if (p === 'last30') {
      const d = new Date(today);
      d.setDate(d.getDate() - 29);
      nextFrom = getLocalDateStr(d);
      nextTo = todayStr;
    } else if (p === 'all') {
      const d = new Date(today);
      d.setFullYear(d.getFullYear() - 1);
      nextFrom = getLocalDateStr(d);
      nextTo = todayStr;
    } else {
      // custom
      return;
    }

    setCustomFrom(nextFrom);
    setCustomTo(nextTo);
    applyRange(nextFrom, nextTo);
  };

  const handleCustomApply = () => {
    if (!customFrom || !customTo) return;
    setPreset('custom');
    applyRange(customFrom, customTo);
  };

  // Filter entries
  const projectOptions: SelectOption[] = useMemo(() => {
    return [
      {
        value: 'ALL',
        label: `All Projects (${entries.length})`,
        description: 'View entries across all workspace projects',
      },
      ...allProjects.map((p) => {
        const count = entries.filter((e) => e.project?.id === p.id).length;
        return {
          value: p.id,
          label: p.name,
          badge: `${count} session${count === 1 ? '' : 's'}`,
        };
      }),
    ];
  }, [entries, allProjects]);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (selectedProjectId !== 'ALL') {
        if (!entry.project || entry.project.id !== selectedProjectId) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const pName = entry.project?.name?.toLowerCase() || '';
        const desc = entry.description?.toLowerCase() || '';
        if (!pName.includes(q) && !desc.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedProjectId, search]);

  // Aggregate metrics
  const totalSeconds = useMemo(() => {
    return filteredEntries.reduce((sum, e) => sum + (e.duration || 0), 0);
  }, [filteredEntries]);

  const uniqueProjectsCount = useMemo(() => {
    const s = new Set<string>();
    filteredEntries.forEach((e) => {
      if (e.project?.id) s.add(e.project.id);
    });
    return s.size;
  }, [filteredEntries]);

  // Group by Date
  const groupedByDay = useMemo(() => {
    const map = new Map<string, TimesheetEntryItem[]>();
    filteredEntries.forEach((entry) => {
      const dateKey = getLocalDateStr(new Date(entry.startTime));
      const list = map.get(dateKey) || [];
      list.push(entry);
      map.set(dateKey, list);
    });

    // Sort descending by date
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filteredEntries]);

  const uniqueDaysCount = groupedByDay.length;
  const avgSecondsPerDay = uniqueDaysCount > 0 ? Math.round(totalSeconds / uniqueDaysCount) : 0;

  // CSV Export
  const exportCSV = () => {
    if (filteredEntries.length === 0) return;

    const headers = ['Date', 'Start Time', 'End Time', 'Project', 'Task / Memo', 'Duration (Seconds)', 'Formatted Duration', 'Status'];
    const rows = filteredEntries.map((e) => {
      const dateStr = new Date(e.startTime).toLocaleDateString('en-CA');
      const startClock = formatClockTime(e.startTime);
      const endClock = e.endTime ? formatClockTime(e.endTime) : 'Active Now';
      const proj = e.project?.name || 'General Task';
      const memo = (e.description || '').replace(/"/g, '""');
      const dur = e.duration || 0;
      const durFormatted = formatDuration(dur);
      const status = e.endTime ? 'Completed' : 'Active Now';

      return `"${dateStr}","${startClock}","${endClock}","${proj}","${memo}",${dur},"${durFormatted}","${status}"`;
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `My_Timesheet_${fromStr}_to_${toStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem', width: '100%', paddingBottom: '3rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .ts-pill {
          padding: 0.45rem 0.85rem;
          border-radius: 8px;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid #cbd5e1;
          background-color: #ffffff;
          color: #475569;
          transition: all 0.15s ease;
        }
        .ts-pill:hover {
          background-color: #f1f5f9;
          color: #0f172a;
        }
        .ts-pill.active {
          background-color: #14b268;
          color: #ffffff;
          border-color: #14b268;
          box-shadow: 0 2px 4px rgba(37, 99, 235, 0.25);
        }
        .ts-btn-export {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.5rem 1rem;
          background-color: #10b981;
          color: #ffffff;
          border-radius: 9px;
          font-size: 0.825rem;
          font-weight: 700;
          cursor: pointer;
          border: none;
          box-shadow: 0 2px 5px rgba(16, 185, 129, 0.25);
          transition: all 0.15s ease;
        }
        .ts-btn-export:hover {
          background-color: #059669;
        }
        .ts-row:hover {
          background-color: #f8fafc;
        }
        @media (max-width: 900px) {
          .ts-kpi-grid {
            grid-template-columns: 1fr 1fr !important;
          }
        }
        @media (max-width: 600px) {
          .ts-kpi-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `,
        }}
      />

      {/* HEADER & QUICK RANGE TOOLBAR */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
              My Timesheets
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.86rem', margin: '0.25rem 0 0' }}>
              Showing records from{' '}
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                {new Date(fromStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>{' '}
              to{' '}
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                {new Date(toStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            {filteredEntries.length > 0 && (
              <button onClick={exportCSV} className="ts-btn-export">
                <span>📥</span> Export CSV
              </button>
            )}
            <Link
              href="/dashboard"
              prefetch={false}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.95rem',
                backgroundColor: '#f1f5f9',
                color: '#334155',
                borderRadius: '9px',
                fontSize: '0.825rem',
                fontWeight: 600,
                textDecoration: 'none',
                border: '1px solid #cbd5e1',
              }}
            >
              ← Back to Dashboard
            </Link>
          </div>
        </div>

        {/* Manual / Offline Time Requests */}
        <div style={{ marginTop: '1rem' }}>
          <EmployeeManualTimeRequest projects={allProjects} />
        </div>

        {/* Quick Range Presets */}
        <div style={{ marginTop: '1.15rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', marginRight: '0.25rem' }}>Range:</span>
            <button
              onClick={() => handlePreset('today')}
              className={`ts-pill ${preset === 'today' ? 'active' : ''}`}
            >
              Today
            </button>
            <button
              onClick={() => handlePreset('yesterday')}
              className={`ts-pill ${preset === 'yesterday' ? 'active' : ''}`}
            >
              Yesterday
            </button>
            <button
              onClick={() => handlePreset('thisWeek')}
              className={`ts-pill ${preset === 'thisWeek' ? 'active' : ''}`}
            >
              This Week
            </button>
            <button
              onClick={() => handlePreset('last7')}
              className={`ts-pill ${preset === 'last7' ? 'active' : ''}`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => handlePreset('thisMonth')}
              className={`ts-pill ${preset === 'thisMonth' ? 'active' : ''}`}
            >
              This Month
            </button>
            <button
              onClick={() => handlePreset('last30')}
              className={`ts-pill ${preset === 'last30' ? 'active' : ''}`}
            >
              Last 30 Days
            </button>
            <button
              onClick={() => handlePreset('all')}
              className={`ts-pill ${preset === 'all' ? 'active' : ''}`}
            >
              All Records
            </button>
          </div>

          {/* Custom Date Range Picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b' }}>Custom:</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              style={{
                padding: '0.4rem 0.65rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.8rem',
                color: '#334155',
                outline: 'none',
              }}
            />
            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>to</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              style={{
                padding: '0.4rem 0.65rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.8rem',
                color: '#334155',
                outline: 'none',
              }}
            />
            <button
              onClick={handleCustomApply}
              style={{
                padding: '0.42rem 0.85rem',
                backgroundColor: '#14b268',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI SUMMARY CARDS */}
      <div className="ts-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
        {/* Total Time */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Total Logged Time
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#eff6ff', color: '#14b268', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              ⏱️
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              {formatDuration(totalSeconds)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                Target: {dailyTargetHours}h/day ({formatDuration(expectedSeconds)})
              </span>
              {totalSeconds >= expectedSeconds ? (
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', padding: '0.1rem 0.4rem', borderRadius: '6px' }}>
                  ✓ Target Met (+{formatDuration(totalSeconds - expectedSeconds)})
                </span>
              ) : (
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.1rem 0.4rem', borderRadius: '6px' }}>
                  -{formatDuration(expectedSeconds - totalSeconds)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Total Sessions */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Work Sessions
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#eef2ff', color: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              📋
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              {filteredEntries.length}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Individual intervals tracked
            </div>
          </div>
        </div>

        {/* Unique Projects */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Projects Worked
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#f5f3ff', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              📁
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              {uniqueProjectsCount}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Active workspace projects
            </div>
          </div>
        </div>

        {/* Daily Average */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Daily Average
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              📊
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              {formatDuration(avgSecondsPerDay)}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Across {uniqueDaysCount} active work day(s)
            </div>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH TOOLBAR */}
      <div style={{ ...cardStyle, padding: '1rem 1.4rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1, minWidth: '280px', flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
              <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '0.85rem' }}>
                🔍
              </span>
              <input
                type="text"
                placeholder="Search by project or task memo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem 0.5rem 2.25rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.825rem',
                  outline: 'none',
                  color: '#0f172a',
                }}
              />
            </div>

            {/* Project Filter (PremiumSelect) */}
            <div style={{ minWidth: '220px', maxWidth: '280px' }}>
              <PremiumSelect
                options={projectOptions}
                value={selectedProjectId}
                onChange={(val) => setSelectedProjectId(val)}
                theme="light"
                size="sm"
                searchable={true}
                searchPlaceholder="Search project..."
                placeholder="Filter by project"
                fullWidth={true}
              />
            </div>
          </div>

          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>
            Showing <span style={{ color: '#0f172a', fontWeight: 800 }}>{filteredEntries.length}</span> session(s)
          </div>
        </div>
      </div>

      {/* SESSIONS CONTENT: GROUPED BY DAY */}
      {filteredEntries.length === 0 ? (
        <div style={{ ...cardStyle, padding: '4rem 1.5rem', textAlign: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: '#f1f5f9', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', margin: '0 auto 1rem' }}>
            ⏱️
          </div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.35rem' }}>
            No Timesheet Records Found
          </h3>
          <p style={{ color: '#64748b', fontSize: '0.85rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            No work sessions were tracked for the selected range. Try switching to Last 30 Days or start tracking from the desktop agent.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button onClick={() => handlePreset('last30')} className="ts-btn-export" style={{ backgroundColor: '#14b268' }}>
              <span>📅</span> View Last 30 Days Records
            </button>
            <a
              href="/TrackMyCursor-setup.exe"
              download="TrackMyCursor-setup.exe"
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#f8fafc',
                color: '#334155',
                borderRadius: '9px',
                fontSize: '0.825rem',
                fontWeight: 600,
                textDecoration: 'none',
                border: '1px solid #cbd5e1',
              }}
            >
              💻 Download Desktop App
            </a>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {groupedByDay.map(([dayDateStr, dayEntries]) => {
            const dayTotalSeconds = dayEntries.reduce((s, e) => s + (e.duration || 0), 0);

            return (
              <div key={dayDateStr} style={cardStyle}>
                {/* Day Header Banner */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.9rem', borderBottom: '1px solid #f1f5f9', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '1.1rem' }}>📅</span>
                    <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      {formatDateHeader(dayDateStr)}
                    </h2>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>
                      {dayEntries.length} session(s)
                    </span>
                    <span style={{ fontSize: '0.825rem', fontWeight: 800, color: '#14b268', backgroundColor: '#eff6ff', padding: '0.2rem 0.65rem', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                      Daily Total: {formatDuration(dayTotalSeconds)}
                    </span>
                  </div>
                </div>

                {/* Day Table */}
                <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', marginTop: '0.5rem' }}>
                  <table style={{ width: '100%', minWidth: '580px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ color: '#94a3b8', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid #f1f5f9' }}>
                        <th style={{ padding: '0.75rem 0.5rem 0.75rem 0' }}>Time Interval</th>
                        <th style={{ padding: '0.75rem 0.5rem' }}>Project</th>
                        <th style={{ padding: '0.75rem 0.5rem' }}>Task Memo</th>
                        <th style={{ padding: '0.75rem 0.5rem' }}>Duration</th>
                        <th style={{ padding: '0.75rem 0 0.75rem 0.5rem', textAlign: 'right' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayEntries.map((entry) => {
                        const isTrackingNow = !entry.endTime;
                        const durationSecs = entry.duration || 0;

                        return (
                          <tr key={entry.id} className="ts-row" style={{ borderBottom: '1px solid #f8fafc' }}>
                            <td style={{ padding: '0.85rem 0.5rem 0.85rem 0', whiteSpace: 'nowrap' }}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>
                                {formatClockTime(entry.startTime)}
                                {entry.endTime ? ` – ${formatClockTime(entry.endTime)}` : ' – Now'}
                              </div>
                            </td>
                            <td style={{ padding: '0.85rem 0.5rem' }}>
                              {entry.project ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.2rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700, backgroundColor: '#eef2ff', color: '#4338ca', border: '1px solid #c7d2fe' }}>
                                  📁 {entry.project.name}
                                </span>
                              ) : (
                                <span style={{ display: 'inline-flex', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: '#f1f5f9', color: '#64748b' }}>
                                  General Task
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '0.85rem 0.5rem', color: '#475569', fontSize: '0.825rem' }}>
                              {entry.description ? (
                                <span>{entry.description}</span>
                              ) : (
                                <span style={{ color: '#cbd5e1', fontStyle: 'italic' }}>No task description</span>
                              )}
                            </td>
                            <td style={{ padding: '0.85rem 0.5rem', fontFamily: 'monospace', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                              {isTrackingNow ? (
                                <span style={{ color: '#059669', fontWeight: 800 }}>Tracking...</span>
                              ) : (
                                formatDuration(durationSecs)
                              )}
                            </td>
                            <td style={{ padding: '0.85rem 0 0.85rem 0.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              {isTrackingNow ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}>
                                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                                  Active Now
                                </span>
                              ) : (
                                <span style={{ display: 'inline-flex', padding: '0.15rem 0.55rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, backgroundColor: '#f1f5f9', color: '#64748b' }}>
                                  ✓ Completed
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
