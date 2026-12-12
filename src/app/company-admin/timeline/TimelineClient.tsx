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

function prettyDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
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

function hourLabel(h: number) {
  const hh = ((h % 24) + 24) % 24;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const twelve = hh % 12 === 0 ? 12 : hh % 12;
  return `${twelve} ${suffix}`;
}

function scoreColor(score: number, isManual?: boolean) {
  if (isManual) return { bg: '#3b82f6', glow: 'rgba(59,130,246,0.55)', soft: '#eff6ff', text: '#1d4ed8', label: 'Manual Work' };
  if (score >= 70) return { bg: '#10b981', glow: 'rgba(16,185,129,0.55)', soft: '#ecfdf5', text: '#047857', label: 'High Focus' };
  if (score >= 40) return { bg: '#f59e0b', glow: 'rgba(245,158,11,0.5)', soft: '#fffbeb', text: '#b45309', label: 'Moderate' };
  return { bg: '#ef4444', glow: 'rgba(239,68,68,0.5)', soft: '#fef2f2', text: '#dc2626', label: 'Low / Idle' };
}

function initials(name: string | null, email: string) {
  const base = (name || email.split('@')[0] || 'U').trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function ActivityRing({ value }: { value: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = c - (pct / 100) * c;
  const color = pct >= 70 ? '#34d399' : pct >= 40 ? '#fbbf24' : '#f87171';
  return (
    <div style={{ position: 'relative', width: '88px', height: '88px', flexShrink: 0 }}>
      <svg width="88" height="88" viewBox="0 0 88 88" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.6s ease', filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#ffffff',
        }}
      >
        <span style={{ fontSize: '1.3rem', fontWeight: 800, lineHeight: 1 }}>{pct}%</span>
        <span style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.08em', color: 'rgba(255,255,255,0.6)', marginTop: '3px' }}>
          ACTIVITY
        </span>
      </div>
    </div>
  );
}

export default function TimelineClient({ companyName }: { companyName: string }) {
  const [date, setDate] = useState(todayIso());
  const [userId, setUserId] = useState('');
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredSession, setHoveredSession] = useState<TimelineSession | null>(null);
  const [fullDay, setFullDay] = useState(false);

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

  // Auto-fit visible window to the employee's actual working hours (or full 24h)
  const range = useMemo(() => {
    if (fullDay || !data?.sessions?.length) return { start: 0, end: 24 };
    const dayStartMs = new Date(`${data.date}T00:00:00`).getTime();
    let minH = 24;
    let maxH = 0;
    for (const s of data.sessions) {
      const sh = (new Date(s.startTime).getTime() - dayStartMs) / 3_600_000;
      const eh = (new Date(s.endTime).getTime() - dayStartMs) / 3_600_000;
      minH = Math.min(minH, sh);
      maxH = Math.max(maxH, eh);
    }
    let start = Math.max(0, Math.floor(minH) - 1);
    let end = Math.min(24, Math.ceil(maxH) + 1);
    if (end - start < 6) {
      const mid = (start + end) / 2;
      start = Math.max(0, Math.floor(mid - 3));
      end = Math.min(24, start + 6);
    }
    return { start, end };
  }, [data, fullDay]);

  const timelineBlocks = useMemo(() => {
    if (!data?.sessions?.length) return [];
    const dayStartMs = new Date(`${data.date}T00:00:00`).getTime();
    const windowStartMs = dayStartMs + range.start * 3_600_000;
    const windowMs = (range.end - range.start) * 3_600_000;
    return data.sessions.map((s) => {
      const startMs = Math.max(windowStartMs, new Date(s.startTime).getTime());
      const endMs = Math.min(windowStartMs + windowMs, new Date(s.endTime).getTime());
      const leftPct = ((startMs - windowStartMs) / windowMs) * 100;
      const widthPct = Math.max(0.6, ((endMs - startMs) / windowMs) * 100);
      return { session: s, leftPct, widthPct };
    });
  }, [data, range]);

  const axisTicks = useMemo(() => {
    const span = range.end - range.start;
    const step = span <= 8 ? 1 : span <= 14 ? 2 : 3;
    const ticks: number[] = [];
    for (let h = range.start; h <= range.end; h += step) ticks.push(h);
    return ticks;
  }, [range]);

  const visibleHourly = useMemo(
    () => (data?.hourly || []).filter((h) => h.hour >= range.start && h.hour < range.end),
    [data?.hourly, range]
  );
  const maxHourMinutes = Math.max(15, ...visibleHourly.map((h) => h.minutes));

  const summary = data?.summary;
  const emp = data?.selectedUser || null;
  const workWindow =
    data?.sessions?.length
      ? `${formatTime(data.sessions[0].startTime)} → ${
          data.sessions[data.sessions.length - 1].isLive ? 'Live Now' : formatTime(data.sessions[data.sessions.length - 1].endTime)
        }`
      : 'No sessions';

  const kpis = [
    {
      label: 'TOTAL TRACKED',
      value: formatDuration(summary?.totalSeconds || 0),
      sub: `${summary?.sessionsCount || 0} work sessions`,
      accent: '#3b82f6',
      icon: '⏱',
    },
    {
      label: 'ACTIVE TIME',
      value: formatDuration(summary?.activeSeconds || 0),
      sub: `${summary?.avgActivity || 0}% avg keyboard & mouse intensity`,
      accent: '#10b981',
      icon: '⚡',
    },
    {
      label: 'IDLE / LOW INPUT',
      value: formatDuration(summary?.idleSeconds || 0),
      sub: 'Estimated non-active portion',
      accent: '#f59e0b',
      icon: '☕',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .tl-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 1rem; }
            .tl-feed-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1.25rem; }
            @media (max-width: 1100px) { .tl-feed-grid { grid-template-columns: minmax(0, 1fr); } }
            .tl-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: #cbd5e1 transparent; }
            .tl-scroll::-webkit-scrollbar { width: 7px; }
            .tl-scroll::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 999px; }
            .tl-scroll::-webkit-scrollbar-track { background: transparent; }
            .tl-row { transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease; }
            .tl-row:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(15,23,42,0.08); border-color: #a7f3d0 !important; }
            .tl-block { transition: filter 0.15s ease, transform 0.15s ease; }
            .tl-block:hover { filter: brightness(1.2); transform: scaleY(1.12); }
            .tl-hero-controls { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
            @keyframes tl-pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
          `,
        }}
      />

      {/* HERO */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: '20px',
          padding: '1.5rem 1.6rem',
          background: 'linear-gradient(135deg, #062016 0%, #0b3324 55%, #0f4a33 100%)',
          boxShadow: '0 10px 30px rgba(6, 32, 22, 0.25)',
          border: '1px solid rgba(52, 211, 153, 0.18)',
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: '-80px',
            right: '-60px',
            width: '260px',
            height: '260px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(52,211,153,0.28), transparent 65%)',
            pointerEvents: 'none',
          }}
        />
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: 0 }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, #34d399, #059669)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#052e16',
                fontSize: '1.2rem',
                fontWeight: 800,
                flexShrink: 0,
                boxShadow: '0 6px 18px rgba(16,185,129,0.45)',
              }}
            >
              {emp ? initials(emp.name, emp.email) : '··'}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.14em', color: '#6ee7b7' }}>
                EMPLOYEE ACTIVITY TIMELINE
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {emp ? emp.name || emp.email.split('@')[0] : 'Select an employee'}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.65)', marginTop: '2px' }}>
                {prettyDate(date)} · {companyName}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <ActivityRing value={summary?.avgActivity || 0} />
            <div>
              <div style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.55)' }}>WORK WINDOW</div>
              <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#ffffff', marginTop: '3px' }}>{workWindow}</div>
              <div style={{ fontSize: '0.78rem', color: '#6ee7b7', fontWeight: 700, marginTop: '2px' }}>
                {formatDuration(summary?.totalSeconds || 0)} tracked
              </div>
            </div>
          </div>
        </div>

        <div className="tl-hero-controls" style={{ position: 'relative', marginTop: '1.15rem' }}>
          {employeeOptions.length > 0 && (
            <div style={{ minWidth: '240px', flex: '1 1 240px', maxWidth: '360px' }}>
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
              backgroundColor: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: '12px',
              padding: '3px',
            }}
          >
            <button type="button" onClick={() => setDate((d) => shiftDate(d, -1))} style={heroNavBtn} title="Previous day">‹</button>
            <input
              type="date"
              value={date}
              max={todayIso()}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              style={{
                border: 'none',
                outline: 'none',
                fontSize: '0.82rem',
                fontWeight: 700,
                color: '#ffffff',
                backgroundColor: 'transparent',
                padding: '0.25rem 0.35rem',
                colorScheme: 'dark',
              }}
            />
            <button
              type="button"
              disabled={date >= todayIso()}
              onClick={() => setDate((d) => shiftDate(d, 1))}
              style={{ ...heroNavBtn, opacity: date >= todayIso() ? 0.35 : 1 }}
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
                padding: '0.5rem 0.95rem',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#34d399',
                color: '#052e16',
                fontSize: '0.8rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="tl-kpi-grid">
        {kpis.map((k) => (
          <div
            key={k.label}
            style={{
              position: 'relative',
              overflow: 'hidden',
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem 1.25rem',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
            }}
          >
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: k.accent }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.08em' }}>{k.label}</span>
              <span
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '9px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: `${k.accent}1f`,
                  fontSize: '0.95rem',
                }}
              >
                {k.icon}
              </span>
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: '0.4rem', letterSpacing: '-0.02em' }}>
              {k.value}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.2rem' }}>{k.sub}</div>
          </div>
        ))}

        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.1rem 1.25rem',
            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: '#8b5cf6' }} />
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', letterSpacing: '0.08em' }}>TOP ACTIVE APP</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: '0.55rem' }}>
            {summary?.topApp && summary.topApp !== '—' && (
              <AppBrandIcon
                appName={summary.topApp}
                fallbackText={summary.topApp.slice(0, 2).toUpperCase()}
                fallbackBg="#f5f3ff"
                fallbackColor="#7c3aed"
                size={28}
              />
            )}
            <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {summary?.topApp || '—'}
            </span>
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.35rem' }}>Most used application today</div>
        </div>
      </div>

      {/* VISUAL TIMELINE (dark premium panel) */}
      <div
        style={{
          borderRadius: '20px',
          padding: '1.3rem 1.4rem',
          background: 'linear-gradient(145deg, #07150f 0%, #0c2218 100%)',
          border: '1px solid rgba(52, 211, 153, 0.16)',
          boxShadow: '0 10px 28px rgba(6, 21, 15, 0.22)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.1rem' }}>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#ffffff' }}>Visual Day Timeline</div>
            <div style={{ fontSize: '0.76rem', color: 'rgba(255,255,255,0.55)', marginTop: '2px' }}>
              {fullDay ? 'Full 24-hour view' : `Auto-fitted to working hours (${hourLabel(range.start)} – ${hourLabel(range.end)})`} · hover any block for details
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap', fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.75)' }}>
              {[
                ['#10b981', 'High'],
                ['#f59e0b', 'Moderate'],
                ['#ef4444', 'Low'],
                ['#3b82f6', 'Manual'],
              ].map(([c, l]) => (
                <span key={l} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '3px', backgroundColor: c, boxShadow: `0 0 8px ${c}` }} />
                  {l}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFullDay((v) => !v)}
              style={{
                padding: '0.36rem 0.8rem',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.22)',
                backgroundColor: fullDay ? '#34d399' : 'rgba(255,255,255,0.08)',
                color: fullDay ? '#052e16' : '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {fullDay ? '24h View' : 'Work Hours'}
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto', paddingBottom: '0.25rem' }}>
          <div style={{ minWidth: '620px' }}>
            <div
              style={{
                position: 'relative',
                height: '58px',
                borderRadius: '12px',
                backgroundColor: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                overflow: 'hidden',
              }}
            >
              {axisTicks.map((h) => (
                <div
                  key={h}
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${((h - range.start) / (range.end - range.start)) * 100}%`,
                    width: '1px',
                    backgroundColor: 'rgba(255,255,255,0.08)',
                  }}
                />
              ))}

              {timelineBlocks.map(({ session, leftPct, widthPct }) => {
                const c = scoreColor(session.activityScore, session.isManual);
                return (
                  <div
                    key={session.id}
                    className="tl-block"
                    onMouseEnter={() => setHoveredSession(session)}
                    onMouseLeave={() => setHoveredSession(null)}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      bottom: '8px',
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      background: `linear-gradient(180deg, ${c.bg}, ${c.bg}cc)`,
                      borderRadius: '7px',
                      cursor: 'pointer',
                      boxShadow: `0 0 14px ${c.glow}`,
                    }}
                  />
                );
              })}

              {session_isLiveMarker(timelineBlocks)}
            </div>

            <div style={{ position: 'relative', height: '20px', marginTop: '8px' }}>
              {axisTicks.map((h) => (
                <span
                  key={h}
                  style={{
                    position: 'absolute',
                    left: `${((h - range.start) / (range.end - range.start)) * 100}%`,
                    transform: 'translateX(-50%)',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: 'rgba(255,255,255,0.55)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {hourLabel(h)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: '0.9rem',
            padding: '0.65rem 0.95rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            fontSize: '0.8rem',
            color: 'rgba(255,255,255,0.85)',
            minHeight: '42px',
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
                <strong style={{ color: '#ffffff' }}>
                  {formatTime(hoveredSession.startTime)} – {formatTime(hoveredSession.endTime)}
                </strong>
                {' · '}
                {formatDuration(hoveredSession.durationSeconds)}
                {hoveredSession.description ? ` · ${hoveredSession.description}` : ''}
              </div>
              <span
                style={{
                  padding: '2px 10px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  backgroundColor: scoreColor(hoveredSession.activityScore, hoveredSession.isManual).soft,
                  color: scoreColor(hoveredSession.activityScore, hoveredSession.isManual).text,
                }}
              >
                {hoveredSession.isManual ? 'Manual Entry' : `${hoveredSession.activityScore}% Activity`}
              </span>
            </>
          ) : (
            <span style={{ color: 'rgba(255,255,255,0.55)' }}>
              {loading
                ? 'Loading timeline...'
                : timelineBlocks.length > 0
                ? 'Hover over a glowing block above to see session details.'
                : 'No tracked sessions recorded on this date.'}
            </span>
          )}
        </div>
      </div>

      {/* HOURLY CHART */}
      <div style={panelCard}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Hourly Work &amp; Activity</div>
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
              Minutes logged each hour, colored by activity intensity
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div
            style={{
              minWidth: `${Math.max(420, visibleHourly.length * 34)}px`,
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.max(1, visibleHourly.length)}, minmax(0, 1fr))`,
              alignItems: 'end',
              gap: '10px',
              height: '170px',
              paddingTop: '14px',
            }}
          >
            {visibleHourly.map((h) => {
              const heightPct = h.minutes > 0 ? Math.max(8, Math.round((h.minutes / maxHourMinutes) * 100)) : 3;
              const c = scoreColor(h.avgActivity);
              return (
                <div
                  key={h.hour}
                  title={`${h.label} · ${h.minutes}m logged · ${h.avgActivity}% avg activity`}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '6px' }}
                >
                  {h.minutes > 0 && (
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#475569' }}>{h.minutes}m</span>
                  )}
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '26px',
                      height: `${heightPct}%`,
                      borderRadius: '8px 8px 3px 3px',
                      background: h.minutes === 0 ? '#e2e8f0' : `linear-gradient(180deg, ${c.bg}, ${c.bg}99)`,
                      boxShadow: h.minutes === 0 ? 'none' : `0 4px 10px ${c.glow}`,
                      transition: 'height 0.25s ease',
                    }}
                  />
                  <span style={{ fontSize: '0.64rem', color: '#64748b', fontWeight: 700 }}>{hourLabel(h.hour)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* FEEDS: fixed-height internal scroll */}
      <div className="tl-feed-grid">
        {/* Sessions */}
        <div style={{ ...panelCard, padding: 0, overflow: 'hidden' }}>
          <div style={feedHeader}>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Work Sessions</div>
              <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '2px' }}>Chronological tracked sessions</div>
            </div>
            <span style={countBadge}>{data?.sessions?.length || 0}</span>
          </div>

          <div className="tl-scroll" style={{ height: '460px', padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {loading ? (
              <div style={emptyState}>Loading sessions...</div>
            ) : (data?.sessions?.length || 0) === 0 ? (
              <div style={emptyState}>No sessions recorded on {date}.</div>
            ) : (
              (data?.sessions || []).map((s) => {
                const c = scoreColor(s.activityScore, s.isManual);
                return (
                  <div
                    key={s.id}
                    className="tl-row"
                    style={{
                      display: 'flex',
                      alignItems: 'stretch',
                      gap: '0.8rem',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#ffffff',
                      flexShrink: 0,
                    }}
                  >
                    <span style={{ width: '4px', borderRadius: '999px', backgroundColor: c.bg, flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a' }}>
                          {formatTime(s.startTime)} – {s.isLive ? (
                            <span style={{ color: '#059669' }}>
                              Live <span style={{ animation: 'tl-pulse 1.4s infinite' }}>●</span>
                            </span>
                          ) : (
                            formatTime(s.endTime)
                          )}
                        </div>
                        <span
                          style={{
                            padding: '2px 9px',
                            borderRadius: '999px',
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            backgroundColor: c.soft,
                            color: c.text,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {s.isManual ? 'Manual' : `${s.activityScore}%`}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '3px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#059669' }}>{formatDuration(s.durationSeconds)}</span>
                        <span style={{ fontSize: '0.76rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                          {s.description || (s.projectName ? `Project: ${s.projectName}` : 'Desktop tracking session')}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* App activity */}
        <div style={{ ...panelCard, padding: 0, overflow: 'hidden' }}>
          <div style={feedHeader}>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>App Activity</div>
              <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '2px' }}>Foreground apps &amp; window titles</div>
            </div>
            <span style={countBadge}>{data?.events?.length || 0}</span>
          </div>

          <div className="tl-scroll" style={{ height: '460px', padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {loading ? (
              <div style={emptyState}>Loading app activity...</div>
            ) : (data?.events?.length || 0) === 0 ? (
              <div style={emptyState}>No app activity recorded on {date}.</div>
            ) : (
              (data?.events || []).map((ev) => {
                const c = scoreColor(ev.activityScore);
                return (
                  <div
                    key={ev.id}
                    className="tl-row"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.7rem',
                      padding: '0.6rem 0.8rem',
                      borderRadius: '11px',
                      border: '1px solid #f1f5f9',
                      backgroundColor: '#f8fafc',
                      flexShrink: 0,
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', minWidth: '58px', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTime(ev.timestamp)}
                    </span>
                    <AppBrandIcon
                      appName={ev.appName}
                      fallbackText={ev.appName.slice(0, 2).toUpperCase()}
                      fallbackBg="#ecfdf5"
                      fallbackColor="#059669"
                      size={20}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {ev.appName}
                      </div>
                      {ev.windowTitle && (
                        <div style={{ fontSize: '0.72rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ev.windowTitle}
                        </div>
                      )}
                    </div>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        backgroundColor: c.soft,
                        color: c.text,
                        flexShrink: 0,
                      }}
                    >
                      {ev.activityScore}%
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Small pulsing marker for the live (still-running) session end
function session_isLiveMarker(blocks: Array<{ session: TimelineSession; leftPct: number; widthPct: number }>) {
  const live = blocks.find((b) => b.session.isLive);
  if (!live) return null;
  return (
    <span
      style={{
        position: 'absolute',
        top: '4px',
        bottom: '4px',
        left: `calc(${live.leftPct + live.widthPct}% - 2px)`,
        width: '3px',
        borderRadius: '2px',
        backgroundColor: '#ffffff',
        boxShadow: '0 0 10px #ffffff',
        animation: 'tl-pulse 1.4s infinite',
      }}
    />
  );
}

const heroNavBtn: React.CSSProperties = {
  width: '30px',
  height: '30px',
  borderRadius: '9px',
  border: 'none',
  backgroundColor: 'rgba(255,255,255,0.12)',
  color: '#ffffff',
  fontSize: '1.05rem',
  fontWeight: 800,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const panelCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '18px',
  border: '1px solid #e2e8f0',
  padding: '1.25rem 1.4rem',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
};

const feedHeader: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.75rem',
  padding: '1rem 1.2rem',
  borderBottom: '1px solid #f1f5f9',
  backgroundColor: '#ffffff',
};

const countBadge: React.CSSProperties = {
  minWidth: '28px',
  height: '24px',
  padding: '0 9px',
  borderRadius: '999px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '0.74rem',
  fontWeight: 800,
  backgroundColor: '#ecfdf5',
  color: '#047857',
  border: '1px solid #a7f3d0',
};

const emptyState: React.CSSProperties = {
  padding: '3rem 1rem',
  textAlign: 'center',
  color: '#64748b',
  fontSize: '0.85rem',
};
