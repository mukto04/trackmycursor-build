'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { downloadEmployeeReportPDF } from '@/lib/pdfReportGenerator';

export interface DayReportItem {
  dateStr: string;
  firstStart: string | null;
  lastEnd: string | null;
  totalSeconds: number;
  activityScore: number;
  screenshotCount: number;
  sessionsCount: number;
  projects: string[];
}

export interface ProjectTimeItem {
  id: string;
  name: string;
  seconds: number;
  percent: number;
}

export interface AppUsageItem {
  name: string;
  seconds: number;
  percent: number;
  isUnproductive: boolean;
}

interface EmployeeReportsClientProps {
  fromStr: string;
  toStr: string;
  rangePreset: string;
  dailyReports: DayReportItem[];
  projectBreakdown: ProjectTimeItem[];
  appUsageList: AppUsageItem[];
  overallSeconds: number;
  overallActivityScore: number;
  employeeName: string;
  employeeEmail?: string;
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

function formatClockTime(isoStr: string | null) {
  if (!isoStr) return '—';
  return new Date(isoStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateHeader(dateStr: string) {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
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

export default function EmployeeReportsClient({
  fromStr,
  toStr,
  rangePreset,
  dailyReports,
  projectBreakdown,
  appUsageList,
  overallSeconds,
  overallActivityScore,
  employeeName,
  employeeEmail,
}: EmployeeReportsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [exportingPdf, setExportingPdf] = useState(false);

  const [preset, setPreset] = useState<Preset>(() => {
    if (['today', 'yesterday', 'thisWeek', 'last7', 'thisMonth', 'last30', 'all'].includes(rangePreset)) {
      return rangePreset as Preset;
    }
    return 'custom';
  });

  const [customFrom, setCustomFrom] = useState(fromStr);
  const [customTo, setCustomTo] = useState(toStr);

  const applyRange = (from: string, to: string, pr: string) => {
    startTransition(() => {
      router.push(`/dashboard/reports?from=${from}&to=${to}&preset=${pr}`);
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
      return;
    }

    setCustomFrom(nextFrom);
    setCustomTo(nextTo);
    applyRange(nextFrom, nextTo, p);
  };

  const handleCustomApply = () => {
    if (!customFrom || !customTo) return;
    setPreset('custom');
    applyRange(customFrom, customTo, 'custom');
  };

  const activeDaysCount = dailyReports.length;
  const avgSecondsPerDay = activeDaysCount > 0 ? Math.round(overallSeconds / activeDaysCount) : 0;

  // Export CSV
  const exportReportCSV = () => {
    if (dailyReports.length === 0) return;

    const headers = ['Date', 'Clock In', 'Clock Out', 'Duration (Seconds)', 'Formatted Duration', 'Focus Score (%)', 'Screenshots Taken', 'Projects'];
    const rows = dailyReports.map((d) => {
      const dateVal = d.dateStr;
      const cin = formatClockTime(d.firstStart);
      const cout = formatClockTime(d.lastEnd);
      const dur = d.totalSeconds;
      const durF = formatDuration(dur);
      const score = d.activityScore;
      const shots = d.screenshotCount;
      const projs = (d.projects.join(', ') || 'General Task').replace(/"/g, '""');

      return `"${dateVal}","${cin}","${cout}",${dur},"${durF}",${score},${shots},"${projs}"`;
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `My_Productivity_Report_${fromStr}_to_${toStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getHealthLabel = (score: number, secs: number) => {
    if (secs <= 0) return 'No Activity';
    if (score >= 70) return 'Healthy';
    if (score >= 40) return 'Moderate';
    return 'Low Health';
  };

  const exportReportPDF = async () => {
    if (dailyReports.length === 0) {
      alert('No daily records found to export for this period.');
      return;
    }
    try {
      setExportingPdf(true);
      const totalScreenshots = dailyReports.reduce((sum, d) => sum + d.screenshotCount, 0);
      const rangeText = fromStr === toStr ? fromStr : `${fromStr} — ${toStr}`;

      await downloadEmployeeReportPDF({
        employeeName: employeeName || 'Employee',
        employeeEmail: employeeEmail || '—',
        dateRange: rangeText,
        summary: {
          totalTime: formatDuration(overallSeconds),
          activeDays: activeDaysCount,
          avgDailyTime: formatDuration(avgSecondsPerDay),
          avgActivity: overallActivityScore,
          healthStatus: getHealthLabel(overallActivityScore, overallSeconds),
          totalScreenshots,
        },
        dailyRows: dailyReports.map((d) => ({
          date: d.dateStr,
          clockIn: formatClockTime(d.firstStart),
          clockOut: formatClockTime(d.lastEnd),
          duration: formatDuration(d.totalSeconds),
          activityScore: d.activityScore,
          healthStatus: getHealthLabel(d.activityScore, d.totalSeconds),
          screenshots: d.screenshotCount,
          projects: d.projects.join(', ') || 'General Task',
        })),
      });
    } catch (err) {
      console.error('Failed to export employee report PDF:', err);
      alert('Could not generate PDF. Please try again.');
    } finally {
      setExportingPdf(false);
    }
  };

  const colorPalette = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem', width: '100%', paddingBottom: '3rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .rp-pill {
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
        .rp-pill:hover {
          background-color: #f1f5f9;
          color: #0f172a;
        }
        .rp-pill.active {
          background-color: #14b268;
          color: #ffffff;
          border-color: #14b268;
          box-shadow: 0 2px 4px rgba(37, 99, 235, 0.25);
        }
        .rp-btn-export {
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
        .rp-btn-export:hover {
          background-color: #059669;
        }
        .rp-table-row:hover {
          background-color: #f8fafc;
        }
        @media (max-width: 900px) {
          .rp-kpi-grid {
            grid-template-columns: 1fr 1fr !important;
          }
          .rp-analytics-grid {
            grid-template-columns: 1fr !important;
          }
        }
        @media (max-width: 600px) {
          .rp-kpi-grid {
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
              My Productivity Report
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.86rem', margin: '0.25rem 0 0' }}>
              Attendance summary, project hours, and software analytics from{' '}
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
            {dailyReports.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={exportReportCSV}
                  title="Download CSV spreadsheet"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.5rem 0.95rem',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    borderRadius: '9px',
                    fontSize: '0.825rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: '1px solid #cbd5e1',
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
                  onClick={exportReportPDF}
                  disabled={exportingPdf}
                  className="rp-btn-export"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    backgroundColor: exportingPdf ? '#6ee7b7' : '#10b981',
                    cursor: exportingPdf ? 'wait' : 'pointer',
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
              </>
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

        {/* Quick Range Presets */}
        <div style={{ marginTop: '1.15rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', marginRight: '0.25rem' }}>Range:</span>
            <button
              onClick={() => handlePreset('today')}
              className={`rp-pill ${preset === 'today' ? 'active' : ''}`}
            >
              Today
            </button>
            <button
              onClick={() => handlePreset('yesterday')}
              className={`rp-pill ${preset === 'yesterday' ? 'active' : ''}`}
            >
              Yesterday
            </button>
            <button
              onClick={() => handlePreset('thisWeek')}
              className={`rp-pill ${preset === 'thisWeek' ? 'active' : ''}`}
            >
              This Week
            </button>
            <button
              onClick={() => handlePreset('last7')}
              className={`rp-pill ${preset === 'last7' ? 'active' : ''}`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => handlePreset('thisMonth')}
              className={`rp-pill ${preset === 'thisMonth' ? 'active' : ''}`}
            >
              This Month
            </button>
            <button
              onClick={() => handlePreset('last30')}
              className={`rp-pill ${preset === 'last30' ? 'active' : ''}`}
            >
              Last 30 Days
            </button>
            <button
              onClick={() => handlePreset('all')}
              className={`rp-pill ${preset === 'all' ? 'active' : ''}`}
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

      {/* 4 KPI CARDS */}
      <div className="rp-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
        {/* Total Time */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Total Work Hours
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#eff6ff', color: '#14b268', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              ⏱️
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              {formatDuration(overallSeconds)}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Total recorded in range
            </div>
          </div>
        </div>

        {/* Daily Average */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Daily Average
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#f5f3ff', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              📊
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              {formatDuration(avgSecondsPerDay)}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Across {activeDaysCount} active work day(s)
            </div>
          </div>
        </div>

        {/* Focus Score */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Average Focus Score
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              ⚡
            </span>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
                {overallActivityScore}%
              </div>
              {overallSeconds === 0 ? (
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b' }}>No data</span>
              ) : overallActivityScore >= 75 ? (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                  Optimal
                </span>
              ) : overallActivityScore >= 50 ? (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#d97706', backgroundColor: '#fffbeb', border: '1px solid #fde68a', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                  Moderate
                </span>
              ) : (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#e11d48', backgroundColor: '#fff1f2', border: '1px solid #fecdd3', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                  Low
                </span>
              )}
            </div>
            <div style={{ width: '100%', backgroundColor: '#f1f5f9', borderRadius: '999px', height: '6px', marginTop: '0.5rem', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  borderRadius: '999px',
                  width: `${Math.min(100, overallActivityScore)}%`,
                  backgroundColor: overallActivityScore >= 75 ? '#10b981' : overallActivityScore >= 50 ? '#f59e0b' : '#f43f5e',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>
        </div>

        {/* Project & Software */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Active Allocation
            </span>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#f0f9ff', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              💼
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a' }}>
              {projectBreakdown.length}{' '}
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>Projects</span>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              {appUsageList.length} software tools detected
            </div>
          </div>
        </div>
      </div>

      {/* 2-COLUMN ANALYTICS: PROJECT BREAKDOWN + SOFTWARE USAGE */}
      <div className="rp-analytics-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        {/* Project Allocation */}
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem' }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Project Time Allocation
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' }}>
                How your hours were distributed across tasks
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', backgroundColor: '#f1f5f9', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
              {projectBreakdown.length} active
            </span>
          </div>

          {projectBreakdown.length === 0 ? (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem' }}>
              📁 No project work recorded for this range.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              {projectBreakdown.map((p, idx) => {
                const color = colorPalette[idx % colorPalette.length];
                return (
                  <div key={p.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.825rem', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: '#1e293b' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color }} />
                        <span>📁 {p.name}</span>
                      </div>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>
                        {formatDuration(p.seconds)} ({p.percent}%)
                      </div>
                    </div>
                    <div style={{ width: '100%', backgroundColor: '#f1f5f9', borderRadius: '999px', height: '7px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          borderRadius: '999px',
                          width: `${p.percent}%`,
                          backgroundColor: color,
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Software & Application Usage */}
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem' }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Active Applications &amp; Tools
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' }}>
                Tools used during your logged work sessions
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', backgroundColor: '#f1f5f9', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
              {appUsageList.length} detected
            </span>
          </div>

          {appUsageList.length === 0 ? (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.8rem' }}>
              💻 No application activity logged for this range.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              {appUsageList.slice(0, 5).map((app, idx) => {
                const color = colorPalette[idx % colorPalette.length];
                return (
                  <div key={app.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.825rem', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }} title={app.name}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color, flexShrink: 0 }} />
                        <span style={{ fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {app.name}
                        </span>
                        {app.isUnproductive && (
                          <span style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem', backgroundColor: '#fff1f2', color: '#e11d48', border: '1px solid #fecdd3', borderRadius: '4px', fontWeight: 600 }}>
                            Unproductive
                          </span>
                        )}
                      </div>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>
                        {formatDuration(app.seconds)} ({app.percent}%)
                      </div>
                    </div>
                    <div style={{ width: '100%', backgroundColor: '#f1f5f9', borderRadius: '999px', height: '7px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          borderRadius: '999px',
                          width: `${app.percent}%`,
                          backgroundColor: app.isUnproductive ? '#f43f5e' : color,
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* DAILY ATTENDANCE & PERFORMANCE TABLE */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Daily Attendance Breakdown
            </h2>
            <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' }}>
              Day-by-day record of clock-in, clock-out, total hours, and activity
            </p>
          </div>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#14b268', backgroundColor: '#eff6ff', padding: '0.25rem 0.65rem', borderRadius: '6px' }}>
            {dailyReports.length} Active Days
          </span>
        </div>

        {dailyReports.length === 0 ? (
          <div style={{ padding: '3.5rem 1rem', textAlign: 'center' }}>
            <div style={{ width: '52px', height: '52px', borderRadius: '50%', backgroundColor: '#f1f5f9', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.65rem', margin: '0 auto 0.75rem' }}>
              📋
            </div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>No Reports In Selected Range</div>
            <p style={{ fontSize: '0.825rem', color: '#64748b', marginTop: '0.35rem', maxWidth: '360px', margin: '0.35rem auto 1.25rem' }}>
              No work attendance or activity records found for this period. Try switching to &quot;All Records&quot; or track time today.
            </p>
            <button onClick={() => handlePreset('all')} className="rp-pill active" style={{ padding: '0.55rem 1.15rem' }}>
              <span>📅</span> View All My Records
            </button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ color: '#94a3b8', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ padding: '0.75rem 0.5rem 0.75rem 0' }}>Date</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Clock In</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Clock Out</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Tracked Time</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Focus Score</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Captures</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Projects</th>
                  <th style={{ padding: '0.75rem 0 0.75rem 0.5rem', textAlign: 'right' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {dailyReports.map((row) => (
                  <tr key={row.dateStr} className="rp-table-row" style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.85rem 0.5rem 0.85rem 0', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                      {formatDateHeader(row.dateStr)}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', color: '#334155', whiteSpace: 'nowrap' }}>
                      {formatClockTime(row.firstStart)}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', color: '#334155', whiteSpace: 'nowrap' }}>
                      {formatClockTime(row.lastEnd)}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', fontFamily: 'monospace', fontWeight: 800, color: '#14b268', whiteSpace: 'nowrap' }}>
                      {formatDuration(row.totalSeconds)}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          padding: '0.15rem 0.5rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          backgroundColor: row.activityScore >= 75 ? '#ecfdf5' : row.activityScore >= 50 ? '#fffbeb' : '#fff1f2',
                          color: row.activityScore >= 75 ? '#059669' : row.activityScore >= 50 ? '#d97706' : '#e11d48',
                          border: `1px solid ${row.activityScore >= 75 ? '#a7f3d0' : row.activityScore >= 50 ? '#fde68a' : '#fecdd3'}`,
                        }}
                      >
                        {row.activityScore}%
                      </span>
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem', color: '#64748b' }}>
                      📸 {row.screenshotCount}
                    </td>
                    <td style={{ padding: '0.85rem 0.5rem' }}>
                      {row.projects.length > 0 ? (
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {row.projects.map((p) => (
                            <span key={p} style={{ display: 'inline-flex', padding: '0.15rem 0.45rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 600, backgroundColor: '#f1f5f9', color: '#475569' }}>
                              📁 {p}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>General</span>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 0 0.85rem 0.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', padding: '0.15rem 0.55rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}>
                        ✓ Present
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
