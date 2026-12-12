'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { AppBrandIcon } from '@/components/AppBrandIcon';

interface TimelineEmployee {
  id: string;
  name: string | null;
  email: string;
  role: string;
}

interface TimelineSession {
  id: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  description: string | null;
  projectName: string | null;
  isManual: boolean;
  activityScore: number;
  isLive: boolean;
}

interface TimelineHourly {
  hour: number;
  label: string;
  minutes: number;
  avgActivity: number;
}

interface TimelineEvent {
  id: string;
  timestamp: string;
  activityScore: number;
  appName: string;
  windowTitle: string;
  appsCount: number;
}

interface TimelineResponse {
  ok: boolean;
  date: string;
  employees: TimelineEmployee[];
  selectedUser: TimelineEmployee | null;
  summary: {
    totalSeconds: number;
    activeSeconds: number;
    idleSeconds: number;
    avgActivity: number;
    topApp: string;
    sessionsCount: number;
  };
  hourly: TimelineHourly[];
  sessions: TimelineSession[];
  events: TimelineEvent[];
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftDate(iso: string, deltaDays: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0h 00m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function scoreColor(score: number, isManual?: boolean) {
  if (isManual) return { bg: '#3b82f6', soft: '#eff6ff', text: '#1d4ed8', label: 'Manual Work' };
  if (score >= 70) return { bg: '#10b981', soft: '#ecfdf5', text: '#047857', label: 'High Focus' };
  if (score >= 40) return { bg: '#f59e0b', soft: '#fffbeb', text: '#b45309', label: 'Moderate' };
  return { bg: '#ef4444', soft: '#fef2f2', text: '#dc2626', label: 'Low / Idle' };
}

export default function TimelineClient({ companyName }: { companyName: string }) {
  const [date, setDate] = useState(todayIso());
  const [userId, setUserId] = useState('');
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredSession, setHoveredSession] = useState<TimelineSession | null>(null);

  const loadTimeline = useCallback(async (targetUserId: string, targetDate: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (targetUserId) qs.set('userId', targetUserId);
      qs.set('date', targetDate);
      const res = await fetch(`/api/company-admin/timeline?${qs.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as TimelineResponse;
      if (json.ok) {
        setData(json);
        if (!targetUserId && json.selectedUser?.id) {
          setUserId(json.selectedUser.id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTimeline(userId, date);
  }, [userId, date, loadTimeline]);

  const employeeOptions = useMemo(
    () =>
      (data?.employees || []).map((e) => ({
        value: e.id,
        label: e.name ? `${e.name} (${e.email})` : e.email,
      })),
    [data?.employees]
  );

  // Position each session on a 24-hour horizontal track (0..1440 minutes)
  const timelineBlocks = useMemo(() => {
    if (!data?.sessions?.length) return [];
    const dayStartMs = new Date(`${data.date}T00:00:00`).getTime();
    const totalDayMs = 24 * 60 * 60 * 1000;
    return data.sessions.map((s) => {
      const startMs = Math.max(dayStartMs, new Date(s.startTime).getTime());
      const endMs = Math.min(dayStartMs + totalDayMs, new Date(s.endTime).getTime());
      const leftPct = ((startMs - dayStartMs) / totalDayMs) * 100;
      const widthPct = Math.max(0.8, ((endMs - startMs) / totalDayMs) * 100);
      return { session: s, leftPct, widthPct };
    });
  }, [data]);

  const summary = data?.summary;
  const maxHourMinutes = Math.max(15, ...(data?.hourly || []).map((h) => h.minutes));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Header & Controls */}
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
            Employee Activity Timeline
          </h1>
          <p style={{ color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.875rem' }}>
            Hour-by-hour work sessions, activity intensity &amp; app usage for {companyName}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {employeeOptions.length > 0 && (
            <div style={{ minWidth: '230px' }}>
              <PremiumSelect
                value={userId || data?.selectedUser?.id || ''}
                onChange={(val) => setUserId(val)}
                options={employeeOptions}
              />
            </div>
          )}

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '10px',
              padding: '3px',
            }}
          >
            <button
              type="button"
              onClick={() => setDate((d) => shiftDate(d, -1))}
              style={navBtnStyle}
              title="Previous day"
            >
              ‹
            </button>
            <input
              type="date"
              value={date}
              max={todayIso()}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              style={{
                border: 'none',
                outline: 'none',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#0f172a',
                backgroundColor: 'transparent',
                padding: '0.25rem 0.35rem',
              }}
            />
            <button
              type="button"
              disabled={date >= todayIso()}
              onClick={() => setDate((d) => shiftDate(d, 1))}
              style={{ ...navBtnStyle, opacity: date >= todayIso() ? 0.4 : 1 }}
              title="Next day"
            >
              ›
            </button>
          </div>

          {date !== todayIso() && (
            <button
              type="button"
              onClick={() => setDate(todayIso())}
              style={{
                padding: '0.48rem 0.85rem',
                borderRadius: '10px',
                border: '1px solid #86efac',
                backgroundColor: '#ecfdf5',
                color: '#047857',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div style={kpiCard}>
          <div style={kpiLabel}>TOTAL TRACKED</div>
          <div style={kpiVal}>{formatDuration(summary?.totalSeconds || 0)}</div>
          <div style={kpiSub}>{summary?.sessionsCount || 0} work sessions</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLabel}>ACTIVE TIME &amp; FOCUS</div>
          <div style={{ ...kpiVal, color: '#059669' }}>
            {formatDuration(summary?.activeSeconds || 0)}{' '}
            <span style={{ fontSize: '0.95rem', fontWeight: 700 }}>({summary?.avgActivity || 0}%)</span>
          </div>
          <div style={kpiSub}>Average keyboard &amp; mouse intensity</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLabel}>IDLE / LOW INPUT</div>
          <div style={{ ...kpiVal, color: '#d97706' }}>{formatDuration(summary?.idleSeconds || 0)}</div>
          <div style={kpiSub}>Estimated non-active portion</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLabel}>TOP ACTIVE APP</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
            {summary?.topApp && summary.topApp !== '—' && (
              <AppBrandIcon
                appName={summary.topApp}
                fallbackText={summary.topApp.slice(0, 2).toUpperCase()}
                fallbackBg="#ecfdf5"
                fallbackColor="#059669"
                size={22}
              />
            )}
            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {summary?.topApp || '—'}
            </span>
          </div>
          <div style={kpiSub}>Most used application on {date}</div>
        </div>
      </div>

      {/* Visual 24-Hour Horizontal Timeline Strip */}
      <div style={panelCard}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>
              Visual Day Timeline (24-Hour View)
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
              Hover over any colored block to inspect exact start/end time and activity score
            </div>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.74rem', fontWeight: 600, color: '#475569' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: '#10b981' }} /> High (70%+)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: '#f59e0b' }} /> Moderate (40–69%)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: '#ef4444' }} /> Low (&lt;40%)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: '#3b82f6' }} /> Manual
            </span>
          </div>
        </div>

        {/* Track Bar */}
        <div style={{ overflowX: 'auto', paddingBottom: '0.25rem' }}>
          <div style={{ minWidth: '640px' }}>
            <div
              style={{
                position: 'relative',
                height: '44px',
                borderRadius: '10px',
                backgroundColor: '#f1f5f9',
                border: '1px solid #e2e8f0',
                overflow: 'hidden',
              }}
            >
              {/* Subtle 3-hour grid lines */}
              {[3, 6, 9, 12, 15, 18, 21].map((hr) => (
                <div
                  key={hr}
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${(hr / 24) * 100}%`,
                    width: '1px',
                    backgroundColor: 'rgba(148, 163, 184, 0.3)',
                  }}
                />
              ))}

              {timelineBlocks.map(({ session, leftPct, widthPct }) => {
                const c = scoreColor(session.activityScore, session.isManual);
                return (
                  <div
                    key={session.id}
                    onMouseEnter={() => setHoveredSession(session)}
                    onMouseLeave={() => setHoveredSession(null)}
                    style={{
                      position: 'absolute',
                      top: '5px',
                      bottom: '5px',
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      backgroundColor: c.bg,
                      borderRadius: '6px',
                      cursor: 'pointer',
                      boxShadow: '0 1px 4px rgba(15, 23, 42, 0.18)',
                      transition: 'opacity 0.15s',
                    }}
                  />
                );
              })}
            </div>

            {/* Hour Axis Labels */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '0.7rem', fontWeight: 600, color: '#64748b' }}>
              {['12 AM', '3 AM', '6 AM', '9 AM', '12 PM', '3 PM', '6 PM', '9 PM', '12 AM'].map((lbl, i) => (
                <span key={i}>{lbl}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Hover Inspector Strip */}
        <div
          style={{
            marginTop: '0.85rem',
            padding: '0.6rem 0.9rem',
            borderRadius: '10px',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: '0.8rem',
            color: '#334155',
            minHeight: '38px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          {hoveredSession ? (
            <>
              <div>
                <strong>{formatTime(hoveredSession.startTime)} – {formatTime(hoveredSession.endTime)}</strong>
                {' · '}
                <span>{formatDuration(hoveredSession.durationSeconds)}</span>
                {hoveredSession.description ? ` · ${hoveredSession.description}` : ''}
              </div>
              <span
                style={{
                  padding: '2px 9px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  backgroundColor: scoreColor(hoveredSession.activityScore, hoveredSession.isManual).soft,
                  color: scoreColor(hoveredSession.activityScore, hoveredSession.isManual).text,
                }}
              >
                {hoveredSession.isManual ? 'Manual Entry' : `${hoveredSession.activityScore}% Activity`}
              </span>
            </>
          ) : (
            <span style={{ color: '#64748b' }}>
              {loading
                ? 'Loading timeline...'
                : timelineBlocks.length > 0
                ? 'Hover over a block above to see session details.'
                : 'No tracked sessions recorded on this date.'}
            </span>
          )}
        </div>
      </div>

      {/* Hourly Activity Breakdown Chart */}
      <div style={panelCard}>
        <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.25rem' }}>
          Hourly Work &amp; Activity Breakdown
        </div>
        <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '1rem' }}>
          Minutes logged per hour colored by activity intensity
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div
            style={{
              minWidth: '600px',
              display: 'grid',
              gridTemplateColumns: 'repeat(24, 1fr)',
              alignItems: 'end',
              gap: '6px',
              height: '130px',
              paddingTop: '10px',
            }}
          >
            {(data?.hourly || []).map((h) => {
              const heightPct = h.minutes > 0 ? Math.max(8, Math.round((h.minutes / maxHourMinutes) * 100)) : 3;
              const barColor = h.minutes === 0 ? '#e2e8f0' : scoreColor(h.avgActivity).bg;
              return (
                <div
                  key={h.hour}
                  title={`${h.label} · ${h.minutes}m logged · ${h.avgActivity}% avg activity`}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '4px' }}
                >
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '18px',
                      height: `${heightPct}%`,
                      borderRadius: '4px 4px 2px 2px',
                      backgroundColor: barColor,
                      transition: 'height 0.2s ease',
                    }}
                  />
                  <span style={{ fontSize: '0.62rem', color: '#64748b', fontWeight: 600 }}>
                    {h.hour % 3 === 0 ? h.hour : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chronological Activity & Session Feed */}
      <div style={panelCard}>
        <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.85rem' }}>
          Chronological Sessions &amp; App Activity
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
            Loading activity feed...
          </div>
        ) : (data?.sessions?.length || 0) === 0 && (data?.events?.length || 0) === 0 ? (
          <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.86rem' }}>
            No activity recorded for this employee on {date}.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {(data?.sessions || []).map((s) => {
              const c = scoreColor(s.activityScore, s.isManual);
              return (
                <div
                  key={s.id}
                  style={{
                    padding: '0.8rem 1rem',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: c.bg, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
                        {formatTime(s.startTime)} – {s.isLive ? 'Live Now' : formatTime(s.endTime)}{' '}
                        <span style={{ color: '#059669' }}>({formatDuration(s.durationSeconds)})</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                        {s.description || (s.projectName ? `Project: ${s.projectName}` : 'Desktop tracking session')}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '3px 10px',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: c.soft,
                      color: c.text,
                    }}
                  >
                    {s.isManual ? 'Manual Approved' : `${s.activityScore}% · ${c.label}`}
                  </span>
                </div>
              );
            })}

            {(data?.events || []).slice(0, 25).map((ev) => {
              const c = scoreColor(ev.activityScore);
              return (
                <div
                  key={ev.id}
                  style={{
                    padding: '0.65rem 1rem',
                    borderRadius: '10px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #f1f5f9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: '1 1 260px' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', minWidth: '64px', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTime(ev.timestamp)}
                    </span>
                    <AppBrandIcon
                      appName={ev.appName}
                      fallbackText={ev.appName.slice(0, 2).toUpperCase()}
                      fallbackBg="#ecfdf5"
                      fallbackColor="#059669"
                      size={18}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {ev.appName}
                      </div>
                      {ev.windowTitle && (
                        <div style={{ fontSize: '0.74rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ev.windowTitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      backgroundColor: c.soft,
                      color: c.text,
                    }}
                  >
                    {ev.activityScore}%
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const navBtnStyle: React.CSSProperties = {
  width: '28px',
  height: '28px',
  borderRadius: '7px',
  border: 'none',
  backgroundColor: '#f1f5f9',
  color: '#0f172a',
  fontSize: '1rem',
  fontWeight: 700,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const kpiCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  padding: '1.1rem 1.25rem',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
};

const kpiLabel: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 800,
  color: '#64748b',
  letterSpacing: '0.05em',
};

const kpiVal: React.CSSProperties = {
  fontSize: '1.45rem',
  fontWeight: 800,
  color: '#0f172a',
  marginTop: '0.25rem',
};

const kpiSub: React.CSSProperties = {
  fontSize: '0.74rem',
  color: '#64748b',
  marginTop: '0.2rem',
};

const panelCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  border: '1px solid #e2e8f0',
  padding: '1.25rem 1.35rem',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
};
