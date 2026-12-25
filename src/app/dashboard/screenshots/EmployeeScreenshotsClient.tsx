'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { UnifiedScreenshotStream } from '@/app/company-admin/screenshots/UnifiedScreenshotStream';

export interface EmployeeScreenshotItem {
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

interface EmployeeScreenshotsClientProps {
  fromStr: string;
  toStr: string;
  rangePreset: string;
  screenshots: EmployeeScreenshotItem[];
  employeeName: string;
  totalCount?: number;
  currentPage?: number;
  pageSize?: number;
}

type Preset = 'today' | 'yesterday' | 'thisWeek' | 'last7' | 'thisMonth' | 'last30' | 'all' | 'custom';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

export default function EmployeeScreenshotsClient({
  fromStr,
  toStr,
  rangePreset,
  screenshots,
  employeeName,
  totalCount,
  currentPage = 1,
  pageSize = 60,
}: EmployeeScreenshotsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [density, setDensity] = useState<'cozy' | 'compact'>('cozy');

  const [preset, setPreset] = useState<Preset>(() => {
    if (['today', 'yesterday', 'thisWeek', 'last7', 'thisMonth', 'last30', 'all'].includes(rangePreset)) {
      return rangePreset as Preset;
    }
    return 'custom';
  });

  const [customFrom, setCustomFrom] = useState(fromStr);
  const [customTo, setCustomTo] = useState(toStr);

  const applyRange = (from: string, to: string, pr: string, nextPage: number = 1) => {
    const pageParam = nextPage > 1 ? `&page=${nextPage}` : '';
    startTransition(() => {
      router.push(`/dashboard/screenshots?from=${from}&to=${to}&preset=${pr}${pageParam}`);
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

  const stats = useMemo(() => {
    const latest = screenshots[0]?.createdAt ? new Date(screenshots[0].createdAt) : null;
    return {
      total: screenshots.length,
      latestLabel: latest
        ? latest.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'No captures in range',
    };
  }, [screenshots]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem', width: '100%', paddingBottom: '3rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .sc-pill {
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
        .sc-pill:hover {
          background-color: #f1f5f9;
          color: #0f172a;
        }
        .sc-pill.active {
          background-color: #14b268;
          color: #ffffff;
          border-color: #14b268;
          box-shadow: 0 2px 4px rgba(37, 99, 235, 0.25);
        }
        .sc-density-btn {
          padding: 0.4rem 0.75rem;
          border-radius: 6px;
          font-size: 0.75rem;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid transparent;
          background: transparent;
          color: #64748b;
          transition: all 0.15s ease;
        }
        .sc-density-btn.active {
          background: #ffffff;
          color: #0f172a;
          border-color: #cbd5e1;
          box-shadow: 0 1px 2px rgba(0,0,0,0.06);
        }
        @media (max-width: 900px) {
          .sc-kpi-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `,
        }}
      />

      {/* HEADER & RANGE PRESETS */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
              My Screenshots
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.86rem', margin: '0.25rem 0 0' }}>
              Showing captures from{' '}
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
            {/* Density Switcher */}
            <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <button
                onClick={() => setDensity('cozy')}
                className={`sc-density-btn ${density === 'cozy' ? 'active' : ''}`}
              >
                Large Grid
              </button>
              <button
                onClick={() => setDensity('compact')}
                className={`sc-density-btn ${density === 'compact' ? 'active' : ''}`}
              >
                Compact
              </button>
            </div>

            <Link
              href="/dashboard"
              prefetch={false}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.95rem',
                backgroundColor: '#f8fafc',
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
              className={`sc-pill ${preset === 'today' ? 'active' : ''}`}
            >
              Today
            </button>
            <button
              onClick={() => handlePreset('yesterday')}
              className={`sc-pill ${preset === 'yesterday' ? 'active' : ''}`}
            >
              Yesterday
            </button>
            <button
              onClick={() => handlePreset('thisWeek')}
              className={`sc-pill ${preset === 'thisWeek' ? 'active' : ''}`}
            >
              This Week
            </button>
            <button
              onClick={() => handlePreset('last7')}
              className={`sc-pill ${preset === 'last7' ? 'active' : ''}`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => handlePreset('thisMonth')}
              className={`sc-pill ${preset === 'thisMonth' ? 'active' : ''}`}
            >
              This Month
            </button>
            <button
              onClick={() => handlePreset('last30')}
              className={`sc-pill ${preset === 'last30' ? 'active' : ''}`}
            >
              Last 30 Days
            </button>
            <button
              onClick={() => handlePreset('all')}
              className={`sc-pill ${preset === 'all' ? 'active' : ''}`}
            >
              All Captures
            </button>
          </div>

          {/* Custom Date Range */}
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

      {/* 3 KPI SUMMARY CARDS */}
      <div className="sc-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
        {/* Total Captures */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Screenshots In Range
            </span>
            <span style={{ width: '34px', height: '34px', borderRadius: '8px', backgroundColor: '#eff6ff', color: '#14b268', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              📸
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              {(typeof totalCount === 'number' ? totalCount : stats.total).toLocaleString()}{' '}
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#94a3b8' }}>captures</span>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Recorded during active work hours
            </div>
          </div>
        </div>

        {/* Latest Capture Time */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Latest Capture Recorded
            </span>
            <span style={{ width: '34px', height: '34px', borderRadius: '8px', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              ⏱️
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {stats.latestLabel}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Synced automatically from desktop
            </div>
          </div>
        </div>

        {/* Capture Policy */}
        <div style={kpiCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.04em' }}>
              Tracking Protection
            </span>
            <span style={{ width: '34px', height: '34px', borderRadius: '8px', backgroundColor: '#f0fdf4', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              🛡️
            </span>
          </div>
          <div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#16a34a' }}>
              Active While Tracking
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              Screenshots stop automatically when paused or idle
            </div>
          </div>
        </div>
      </div>

      {/* SCREENSHOT STREAM & LIGHTBOX */}
      {screenshots.length === 0 ? (
        <div style={{ ...cardStyle, padding: '4rem 1.5rem', textAlign: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: '#f1f5f9', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', margin: '0 auto 1rem' }}>
            📸
          </div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.35rem' }}>
            No Screenshots Found In This Range
          </h3>
          <p style={{ color: '#64748b', fontSize: '0.85rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            No screenshots were captured for the selected date range. Click below to view all your captures or launch the tracker.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button onClick={() => handlePreset('all')} className="sc-pill active" style={{ padding: '0.55rem 1.15rem' }}>
              <span>📅</span> View All My Captures ({stats.total || 'All'})
            </button>
            <a
              href="/TrackMyCursor-setup.exe"
              download="TrackMyCursor-setup.exe"
              style={{
                padding: '0.55rem 1.15rem',
                backgroundColor: '#f8fafc',
                color: '#334155',
                borderRadius: '8px',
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
        <>
          <div style={cardStyle}>
            <UnifiedScreenshotStream
              key={`${fromStr}-${toStr}-${currentPage}`}
              screenshots={screenshots}
              density={density}
            />
          </div>
          {typeof totalCount === 'number' && totalCount > pageSize && (
            <div
              style={{
                ...cardStyle,
                padding: '0.85rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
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
                  onClick={() => applyRange(fromStr, toStr, preset, currentPage - 1)}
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
                  onClick={() => applyRange(fromStr, toStr, preset, currentPage + 1)}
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
