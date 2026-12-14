'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { AppBrandIcon } from '@/components/AppBrandIcon';
import type { DepartmentItem } from '@/lib/company-departments';

interface TimelineEmployee {
  id: string;
  name: string | null;
  email: string;
  role: string;
  departmentId?: string | null;
  departmentName?: string | null;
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
  departments?: DepartmentItem[];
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
    weekday: 'short',
    month: 'short',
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

function hourLabel(h: number, compact = false) {
  const hh = ((h % 24) + 24) % 24;
  const suffix = hh >= 12 ? (compact ? 'p' : ' PM') : compact ? 'a' : ' AM';
  const twelve = hh % 12 === 0 ? 12 : hh % 12;
  return `${twelve}${suffix}`;
}

function scoreColor(score: number, isManual?: boolean) {
  if (isManual) {
    return {
      bg: '#2563eb',
      gradTop: '#60a5fa',
      border: '#bfdbfe',
      soft: '#eff6ff',
      text: '#1d4ed8',
      label: 'Manual',
    };
  }
  if (score >= 70) {
    return {
      bg: '#059669',
      gradTop: '#34d399',
      border: '#a7f3d0',
      soft: '#ecfdf5',
      text: '#047857',
      label: 'High Focus',
    };
  }
  if (score >= 40) {
    return {
      bg: '#d97706',
      gradTop: '#fbbf24',
      border: '#fde68a',
      soft: '#fffbeb',
      text: '#b45309',
      label: 'Moderate',
    };
  }
  return {
    bg: '#dc2626',
    gradTop: '#f87171',
    border: '#fecaca',
    soft: '#fef2f2',
    text: '#dc2626',
    label: 'Low / Idle',
  };
}

function initials(name: string | null, email: string) {
  const base = (name || email.split('@')[0] || 'U').trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function MiniActivityRing({ value }: { value: number }) {
  const r = 19;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = c - (pct / 100) * c;
  const color = pct >= 70 ? '#10b981' : pct >= 40 ? '#f59e0b' : '#ef4444';
  return (
    <div style={{ position: 'relative', width: '46px', height: '46px', flexShrink: 0 }}>
      <svg width="46" height="46" viewBox="0 0 46 46" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="23" cy="23" r={r} fill="none" stroke="#f1f5f9" strokeWidth="4.5" />
        <circle
          cx="23"
          cy="23"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.45s ease' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.68rem',
          fontWeight: 800,
          color: '#0f172a',
        }}
      >
        {pct}%
      </div>
    </div>
  );
}

export default function TimelineClient({ companyName }: { companyName: string }) {
  const [date, setDate] = useState(todayIso());
  const [selectedDeptId, setSelectedDeptId] = useState('all');
  const [userId, setUserId] = useState('');
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredHour, setHoveredHour] = useState<{
    hour: number;
    minutes: number;
    activeMinutes: number;
    idleMinutes: number;
    avgActivity: number;
  } | null>(null);
  const [fullDay, setFullDay] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');

  const loadTimeline = useCallback(async (targetUserId: string, targetDate: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (targetUserId) qs.set('userId', targetUserId);
      qs.set('date', targetDate);
      qs.set('tzOffset', String(new Date().getTimezoneOffset()));
      const res = await fetch(`/api/company-admin/timeline?${qs.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as TimelineResponse;
      if (json.ok) {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setHoveredHour(null);
    void loadTimeline(userId, date);
  }, [userId, date, loadTimeline]);

  const departments = data?.departments || [];

  const deptScopedEmployees = useMemo(() => {
    const list = data?.employees || [];
    if (selectedDeptId === 'all') return list;
    if (selectedDeptId === 'unassigned') return list.filter((e) => !e.departmentId);
    return list.filter((e) => e.departmentId === selectedDeptId);
  }, [data?.employees, selectedDeptId]);

  const employeeOptions = useMemo(
    () =>
      deptScopedEmployees.map((e) => ({
        value: e.id,
        label: e.name ? e.name : e.email.split('@')[0],
        description: e.email,
        badge: e.departmentName || (e.role === 'ADMIN' ? 'Admin' : undefined),
      })),
    [deptScopedEmployees]
  );

  const filteredDirectory = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return deptScopedEmployees;
    return deptScopedEmployees.filter(
      (e) =>
        (e.name && e.name.toLowerCase().includes(q)) ||
        e.email.toLowerCase().includes(q) ||
        (e.departmentName && e.departmentName.toLowerCase().includes(q))
    );
  }, [deptScopedEmployees, memberQuery]);

  // Auto-fit visible window tightly to the employee's actual working hours (or full 24h)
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
    let start = Math.max(0, Math.floor(minH));
    let end = Math.min(24, Math.max(start + 1, Math.ceil(maxH)));
    if (end - start < 6) {
      const pad = Math.ceil((6 - (end - start)) / 2);
      start = Math.max(0, start - pad);
      end = Math.min(24, Math.max(end, start + 6));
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
      const leftPct = Math.max(0, Math.min(99.5, ((startMs - windowStartMs) / windowMs) * 100));
      const rawWidth = ((endMs - startMs) / windowMs) * 100;
      const widthPct = Math.min(100 - leftPct, Math.max(0.45, rawWidth));
      return { session: s, leftPct, widthPct };
    });
  }, [data, range]);

  const axisTicks = useMemo(() => {
    const span = range.end - range.start;
    const step = span <= 12 ? 1 : span <= 16 ? 2 : 3;
    const ticks: number[] = [];
    for (let h = range.start; h <= range.end; h += step) ticks.push(h);
    if (ticks[ticks.length - 1] !== range.end) ticks.push(range.end);
    return ticks;
  }, [range]);

  // Compute hourly buckets in the viewer's local timezone so both charts match 1:1
  const localHourly = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      seconds: 0,
      weightedScore: 0,
      manualSeconds: 0,
      eventScores: [] as number[],
    }));
    if (!data) return [];
    const dayStartMs = new Date(`${data.date}T00:00:00`).getTime();
    const dayEndMs = dayStartMs + 86_400_000;

    for (const s of data.sessions || []) {
      const start = Math.max(dayStartMs, new Date(s.startTime).getTime());
      const end = Math.min(dayEndMs, new Date(s.endTime).getTime());
      let cursor = start;
      while (cursor < end) {
        const rel = cursor - dayStartMs;
        const h = Math.min(23, Math.max(0, Math.floor(rel / 3_600_000)));
        const hourEnd = dayStartMs + (h + 1) * 3_600_000;
        const sliceEnd = Math.min(end, hourEnd);
        const sliceSec = Math.max(0, (sliceEnd - cursor) / 1000);
        buckets[h].seconds += sliceSec;
        buckets[h].weightedScore += sliceSec * s.activityScore;
        if (s.isManual) buckets[h].manualSeconds += sliceSec;
        cursor = sliceEnd;
      }
    }

    for (const ev of data.events || []) {
      const t = new Date(ev.timestamp).getTime();
      if (t >= dayStartMs && t < dayEndMs) {
        const h = Math.min(23, Math.max(0, Math.floor((t - dayStartMs) / 3_600_000)));
        buckets[h].eventScores.push(ev.activityScore);
      }
    }

    return buckets.map((b) => {
      const minutes = Math.round(b.seconds / 60);
      const avgActivity =
        b.seconds > 0
          ? Math.round(b.weightedScore / b.seconds)
          : b.eventScores.length > 0
          ? Math.round(b.eventScores.reduce((a, c) => a + c, 0) / b.eventScores.length)
          : 0;
      const activeMinutes = Math.round((minutes * avgActivity) / 100);
      const idleMinutes = Math.max(0, minutes - activeMinutes);
      const isManual = b.seconds > 0 && b.manualSeconds >= b.seconds * 0.5;
      return {
        hour: b.hour,
        label: `${String(b.hour).padStart(2, '0')}:00`,
        minutes,
        activeMinutes,
        idleMinutes,
        avgActivity,
        isManual,
      };
    });
  }, [data]);

  const visibleHourly = useMemo(
    () => localHourly.filter((h) => h.hour >= range.start && h.hour < range.end),
    [localHourly, range]
  );
  const maxHourMinutes = Math.max(60, ...visibleHourly.map((h) => h.minutes));

  const summary = data?.summary;
  const emp = userId ? data?.selectedUser || null : null;
  const workWindow =
    data?.sessions?.length
      ? `${formatTime(data.sessions[0].startTime)} – ${
          data.sessions[data.sessions.length - 1].isLive
            ? 'Live Now'
            : formatTime(data.sessions[data.sessions.length - 1].endTime)
        }`
      : 'No sessions logged';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .tl-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.8rem; }
            @media (max-width: 1080px) { .tl-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
            @media (max-width: 580px) { .tl-kpi-grid { grid-template-columns: minmax(0, 1fr); } }
            .tl-feed-grid { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr); gap: 0.85rem; }
            @media (max-width: 1080px) { .tl-feed-grid { grid-template-columns: minmax(0, 1fr); } }
            .tl-member-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(235px, 1fr)); gap: 0.75rem; }
            .tl-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: #cbd5e1 transparent; }
            .tl-scroll::-webkit-scrollbar { width: 6px; }
            .tl-scroll::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 999px; }
            .tl-scroll::-webkit-scrollbar-track { background: transparent; }
            .tl-row { transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease; }
            .tl-row:hover { border-color: #cbd5e1 !important; background-color: #f8fafc !important; }
            .tl-member-card { transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease; }
            .tl-member-card:hover { transform: translateY(-1px); border-color: #10b981 !important; box-shadow: 0 8px 20px -6px rgba(16, 185, 129, 0.18) !important; }
            .tl-seg { transition: filter 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease; }
            .tl-seg:hover { filter: brightness(1.06); transform: translateY(-1px); box-shadow: 0 6px 14px rgba(15, 23, 42, 0.16) !important; z-index: 4; }
            .tl-hour-col { transition: background-color 0.15s ease, border-color 0.15s ease; }
            .tl-hour-col:hover { background-color: #eef2f7 !important; border-color: #cbd5e1 !important; }
            @keyframes tl-pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
          `,
        }}
      />

      {/* TOP HEADER & CONTROLS BAR (overflow: visible + zIndex so Employee dropdown never clips) */}
      <div
        style={{
          position: 'relative',
          zIndex: 40,
          overflow: 'visible',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.05rem 1.25rem',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: emp ? 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)' : '#f8fafc',
              border: emp ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: emp ? '#047857' : '#475569',
              fontSize: '0.9rem',
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {emp ? (
              initials(emp.name, emp.email)
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            )}
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h1
                style={{
                  margin: 0,
                  fontSize: '1.12rem',
                  fontWeight: 800,
                  color: '#0f172a',
                  letterSpacing: '-0.015em',
                }}
              >
                {emp ? emp.name || emp.email.split('@')[0] : 'Employee Activity Timeline'}
              </h1>
              {emp && (
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: '#ecfdf5',
                    color: '#047857',
                    border: '1px solid #a7f3d0',
                  }}
                >
                  {workWindow}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
              {emp
                ? `${emp.email} · ${prettyDate(date)}`
                : `Select an employee to inspect hour-by-hour sessions & app activity · ${companyName}`}
            </div>
          </div>
        </div>

        {/* FILTER CONTROLS */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            flexWrap: 'wrap',
            position: 'relative',
            zIndex: 50,
          }}
        >
          <div style={{ width: '185px', maxWidth: '100%' }}>
            <PremiumSelect
              theme="light"
              size="sm"
              searchable={departments.length >= 6}
              searchPlaceholder="Search department..."
              value={selectedDeptId}
              onChange={(val) => {
                setSelectedDeptId(val);
                setUserId('');
              }}
              options={[
                { value: 'all', label: 'All Departments' },
                ...departments.map((d) => ({ value: d.id, label: d.name })),
                ...(departments.length > 0 ? [{ value: 'unassigned', label: 'Unassigned' }] : []),
              ]}
            />
          </div>

          <div style={{ width: '255px', maxWidth: '100%' }}>
            <PremiumSelect
              theme="light"
              size="sm"
              searchable={true}
              searchPlaceholder="Search employee by name or email..."
              placeholder="Select an employee..."
              value={userId}
              onChange={(val) => setUserId(val)}
              options={employeeOptions}
            />
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              backgroundColor: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '9px',
              padding: '2px',
              height: '34px',
            }}
          >
            <button
              type="button"
              onClick={() => setDate((d) => shiftDate(d, -1))}
              style={lightNavBtn}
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
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#0f172a',
                backgroundColor: 'transparent',
                padding: '0 0.3rem',
                colorScheme: 'light',
                cursor: 'pointer',
              }}
            />
            <button
              type="button"
              disabled={date >= todayIso()}
              onClick={() => setDate((d) => shiftDate(d, 1))}
              style={{ ...lightNavBtn, opacity: date >= todayIso() ? 0.35 : 1, cursor: date >= todayIso() ? 'not-allowed' : 'pointer' }}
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
                height: '34px',
                padding: '0 0.75rem',
                borderRadius: '9px',
                border: '1px solid #a7f3d0',
                backgroundColor: '#ecfdf5',
                color: '#047857',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Today
            </button>
          )}

          {userId && (
            <button
              type="button"
              onClick={() => setUserId('')}
              title="Back to employee list"
              style={{
                height: '34px',
                padding: '0 0.7rem',
                borderRadius: '9px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              All Members
            </button>
          )}
        </div>
      </div>

      {/* STATE 1: NO EMPLOYEE SELECTED YET */}
      {!userId ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.35rem 1.4rem',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.025)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              flexWrap: 'wrap',
              paddingBottom: '1rem',
              borderBottom: '1px solid #f1f5f9',
              marginBottom: '1rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                Select an Employee to View Timeline
              </div>
              <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
                Pick any team member below or use the dropdown above to view their activity for {prettyDate(date)}.
              </div>
            </div>

            {(data?.employees?.length || 0) > 4 && (
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Quick filter team members..."
                style={{
                  width: '230px',
                  maxWidth: '100%',
                  padding: '0.42rem 0.75rem',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  fontSize: '0.78rem',
                  color: '#0f172a',
                  outline: 'none',
                }}
              />
            )}
          </div>

          {loading && !data ? (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
              Loading team members...
            </div>
          ) : filteredDirectory.length === 0 ? (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
              No matching employees found.
            </div>
          ) : (
            <div className="tl-member-grid">
              {filteredDirectory.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setUserId(member.id)}
                  className="tl-member-card"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                    width: '100%',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        backgroundColor: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        color: '#047857',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {initials(member.name, member.email)}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          color: '#0f172a',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {member.name || member.email.split('@')[0]}
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: '#64748b',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {member.email}
                      </div>
                    </div>
                  </div>
                  <span style={{ color: '#94a3b8', fontSize: '0.9rem', fontWeight: 700, flexShrink: 0 }}>→</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* KPI SUMMARY CARDS (Light/White Premium) */}
          <div className="tl-kpi-grid">
            <div style={kpiCard}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={kpiLabel}>TOTAL TRACKED</span>
                <span style={{ ...kpiIconPill, backgroundColor: '#eff6ff', color: '#2563eb' }}>⏱</span>
              </div>
              <div style={kpiValue}>{formatDuration(summary?.totalSeconds || 0)}</div>
              <div style={kpiSub}>{summary?.sessionsCount || 0} tracked sessions</div>
            </div>

            <div style={{ ...kpiCard, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
              <div style={{ minWidth: 0 }}>
                <span style={kpiLabel}>ACTIVE FOCUS</span>
                <div style={{ ...kpiValue, color: '#059669' }}>{formatDuration(summary?.activeSeconds || 0)}</div>
                <div style={kpiSub}>Keyboard &amp; mouse intensity</div>
              </div>
              <MiniActivityRing value={summary?.avgActivity || 0} />
            </div>

            <div style={kpiCard}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={kpiLabel}>IDLE / LOW INPUT</span>
                <span style={{ ...kpiIconPill, backgroundColor: '#fffbeb', color: '#d97706' }}>☕</span>
              </div>
              <div style={{ ...kpiValue, color: '#b45309' }}>{formatDuration(summary?.idleSeconds || 0)}</div>
              <div style={kpiSub}>Estimated non-active portion</div>
            </div>

            <div style={kpiCard}>
              <span style={kpiLabel}>TOP ACTIVE APP</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginTop: '0.45rem' }}>
                {summary?.topApp && summary.topApp !== '—' && (
                  <AppBrandIcon
                    appName={summary.topApp}
                    fallbackText={summary.topApp.slice(0, 2).toUpperCase()}
                    fallbackBg="#f1f5f9"
                    fallbackColor="#334155"
                    size={24}
                  />
                )}
                <span
                  style={{
                    fontSize: '1.12rem',
                    fontWeight: 800,
                    color: '#0f172a',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {summary?.topApp || '—'}
                </span>
              </div>
              <div style={{ ...kpiSub, marginTop: '0.3rem' }}>Most used on {date}</div>
            </div>
          </div>

          {/* DESKTOP-APP STYLE UNIFIED PREMIUM CHARTS CARD (WHITE THEME) */}
          <div style={{ ...panelCard, padding: '1.15rem 1.35rem' }}>
            {/* Top Bar: Header + Interactive Hover Summary + Work Hours / 24h Toggle */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.65rem',
                marginBottom: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.94rem', fontWeight: 800, color: '#0f172a' }}>
                  Activity Analytics
                </span>
                {hoveredHour ? (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '2px 10px',
                      borderRadius: '999px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: '#334155',
                    }}
                  >
                    <strong style={{ color: '#0f172a' }}>
                      {String(hoveredHour.hour).padStart(2, '0')}:00 – {String((hoveredHour.hour + 1) % 24).padStart(2, '0')}:00
                    </strong>
                    <span>·</span>
                    <span>{hoveredHour.minutes}m logged</span>
                    <span>·</span>
                    <span style={{ color: '#059669' }}>{hoveredHour.activeMinutes}m active ({hoveredHour.avgActivity}%)</span>
                    <span>·</span>
                    <span style={{ color: '#d97706' }}>{hoveredHour.idleMinutes}m idle</span>
                  </span>
                ) : (
                  <span style={{ fontSize: '0.73rem', color: '#64748b' }}>
                    Hover any hour bar to inspect exact logged, active &amp; idle minutes
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.7rem',
                    fontSize: '0.71rem',
                    fontWeight: 700,
                    color: '#475569',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '2px', backgroundColor: '#64748b' }} />
                    Logged
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '2px', backgroundColor: '#10b981' }} />
                    Active
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '2px', backgroundColor: '#f59e0b' }} />
                    Idle
                  </span>
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    backgroundColor: '#f1f5f9',
                    borderRadius: '8px',
                    padding: '2px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setFullDay(false)}
                    style={{
                      padding: '3px 9px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '0.69rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      backgroundColor: !fullDay ? '#ffffff' : 'transparent',
                      color: !fullDay ? '#0f172a' : '#64748b',
                      boxShadow: !fullDay ? '0 1px 2px rgba(15,23,42,0.06)' : 'none',
                    }}
                  >
                    Work Hours
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullDay(true)}
                    style={{
                      padding: '3px 9px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '0.69rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      backgroundColor: fullDay ? '#ffffff' : 'transparent',
                      color: fullDay ? '#0f172a' : '#64748b',
                      boxShadow: fullDay ? '0 1px 2px rgba(15,23,42,0.06)' : 'none',
                    }}
                  >
                    24h
                  </button>
                </div>
              </div>
            </div>

            {/* CHART 1: TIME LOGGED BY HOUR (Desktop App Style) */}
            <div style={{ marginBottom: '1.35rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.45rem' }}>
                Time logged by hour
              </div>

              {/* Top Hour Axis Ruler */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.max(1, visibleHourly.length)}, minmax(0, 1fr))`,
                  gap: '5px',
                  borderBottom: '1px solid #e2e8f0',
                  paddingBottom: '4px',
                  marginBottom: '6px',
                }}
              >
                {visibleHourly.map((h, idx) => {
                  const showTick = visibleHourly.length <= 14 || idx % 2 === 0;
                  return (
                    <div
                      key={h.hour}
                      style={{
                        borderLeft: '1px solid #e2e8f0',
                        paddingLeft: '4px',
                        fontSize: '0.65rem',
                        fontWeight: 600,
                        color: '#64748b',
                        lineHeight: 1.1,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                      }}
                    >
                      {showTick ? `${String(h.hour).padStart(2, '0')}:00` : '\u00A0'}
                    </div>
                  );
                })}
              </div>

              {/* Crisp Neutral Slate Bars */}
              <div
                style={{
                  height: '92px',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.max(1, visibleHourly.length)}, minmax(0, 1fr))`,
                  gap: '5px',
                  alignItems: 'end',
                  borderBottom: '1px solid #cbd5e1',
                  paddingTop: '4px',
                }}
              >
                {visibleHourly.map((h) => {
                  const heightPct = h.minutes > 0 ? Math.min(100, Math.max(8, Math.round((h.minutes / maxHourMinutes) * 100))) : 0;
                  const isHovered = hoveredHour?.hour === h.hour;
                  return (
                    <div
                      key={h.hour}
                      onMouseEnter={() => setHoveredHour(h)}
                      onMouseLeave={() => setHoveredHour(null)}
                      title={`${String(h.hour).padStart(2, '0')}:00 · ${h.minutes}m logged`}
                      style={{
                        height: '100%',
                        display: 'flex',
                        alignItems: 'flex-end',
                        justifyContent: 'center',
                        cursor: h.minutes > 0 ? 'pointer' : 'default',
                      }}
                    >
                      {h.minutes > 0 ? (
                        <div
                          style={{
                            width: '100%',
                            maxWidth: '54px',
                            height: `${heightPct}%`,
                            borderRadius: '4px 4px 0 0',
                            backgroundColor: isHovered ? '#475569' : '#64748b',
                            transition: 'background-color 0.14s ease, height 0.25s ease',
                          }}
                        />
                      ) : (
                        <div style={{ width: '100%', maxWidth: '54px', height: '2px', backgroundColor: '#f1f5f9' }} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* CHART 2: ACTIVE VS. IDLE INPUT BY HOUR (Desktop App Style Stacked Bars) */}
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.45rem' }}>
                Active vs. idle input by hour
              </div>

              {/* Top Hour Axis Ruler */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.max(1, visibleHourly.length)}, minmax(0, 1fr))`,
                  gap: '5px',
                  borderBottom: '1px solid #e2e8f0',
                  paddingBottom: '4px',
                  marginBottom: '6px',
                }}
              >
                {visibleHourly.map((h, idx) => {
                  const showTick = visibleHourly.length <= 14 || idx % 2 === 0;
                  return (
                    <div
                      key={h.hour}
                      style={{
                        borderLeft: '1px solid #e2e8f0',
                        paddingLeft: '4px',
                        fontSize: '0.65rem',
                        fontWeight: 600,
                        color: '#64748b',
                        lineHeight: 1.1,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                      }}
                    >
                      {showTick ? `${String(h.hour).padStart(2, '0')}:00` : '\u00A0'}
                    </div>
                  );
                })}
              </div>

              {/* Crisp Stacked Green (Active) + Amber (Idle) Bars */}
              <div
                style={{
                  height: '92px',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.max(1, visibleHourly.length)}, minmax(0, 1fr))`,
                  gap: '5px',
                  alignItems: 'end',
                  borderBottom: '1px solid #cbd5e1',
                  paddingTop: '4px',
                }}
              >
                {visibleHourly.map((h) => {
                  const totalPct = h.minutes > 0 ? Math.min(100, Math.max(8, Math.round((h.minutes / maxHourMinutes) * 100))) : 0;
                  const activeRatio = h.minutes > 0 ? Math.max(0, Math.min(100, Math.round((h.activeMinutes / h.minutes) * 100))) : 0;
                  const idleRatio = Math.max(0, 100 - activeRatio);
                  const isHovered = hoveredHour?.hour === h.hour;
                  return (
                    <div
                      key={h.hour}
                      onMouseEnter={() => setHoveredHour(h)}
                      onMouseLeave={() => setHoveredHour(null)}
                      title={`${String(h.hour).padStart(2, '0')}:00 · ${h.activeMinutes}m active (${h.avgActivity}%) · ${h.idleMinutes}m idle`}
                      style={{
                        height: '100%',
                        display: 'flex',
                        alignItems: 'flex-end',
                        justifyContent: 'center',
                        cursor: h.minutes > 0 ? 'pointer' : 'default',
                      }}
                    >
                      {h.minutes > 0 ? (
                        <div
                          style={{
                            width: '100%',
                            maxWidth: '54px',
                            height: `${totalPct}%`,
                            borderRadius: '4px 4px 0 0',
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            filter: isHovered ? 'brightness(1.06)' : 'none',
                            transition: 'filter 0.14s ease, height 0.25s ease',
                          }}
                        >
                          {idleRatio > 0 && (
                            <div
                              style={{
                                width: '100%',
                                height: `${idleRatio}%`,
                                backgroundColor: '#f59e0b',
                              }}
                            />
                          )}
                          {activeRatio > 0 && (
                            <div
                              style={{
                                width: '100%',
                                height: `${activeRatio}%`,
                                backgroundColor: '#10b981',
                              }}
                            />
                          )}
                        </div>
                      ) : (
                        <div style={{ width: '100%', maxWidth: '54px', height: '2px', backgroundColor: '#f1f5f9' }} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* FIXED-HEIGHT INTERNALLY SCROLLABLE FEEDS */}
          <div className="tl-feed-grid">
            {/* Work Sessions */}
            <div style={{ ...panelCard, padding: 0, overflow: 'hidden' }}>
              <div style={feedHeader}>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>Work Sessions</div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '1px' }}>Chronological tracked intervals</div>
                </div>
                <span style={countBadge}>{data?.sessions?.length || 0}</span>
              </div>

              <div
                className="tl-scroll"
                style={{
                  height: '360px',
                  padding: '0.75rem 0.95rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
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
                          gap: '0.65rem',
                          padding: '0.62rem 0.8rem',
                          borderRadius: '10px',
                          border: '1px solid #eef2f6',
                          backgroundColor: '#ffffff',
                          flexShrink: 0,
                        }}
                      >
                        <span style={{ width: '3px', borderRadius: '999px', backgroundColor: c.bg, flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.5rem',
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ fontSize: '0.81rem', fontWeight: 700, color: '#0f172a' }}>
                              {formatTime(s.startTime)} –{' '}
                              {s.isLive ? (
                                <span style={{ color: '#059669' }}>
                                  Live <span style={{ animation: 'tl-pulse 1.4s infinite' }}>●</span>
                                </span>
                              ) : (
                                formatTime(s.endTime)
                              )}
                            </div>
                            <span
                              style={{
                                padding: '1px 8px',
                                borderRadius: '999px',
                                fontSize: '0.67rem',
                                fontWeight: 700,
                                backgroundColor: c.soft,
                                color: c.text,
                                border: `1px solid ${c.border}`,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {s.isManual ? 'Manual' : `${s.activityScore}% · ${c.label}`}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '2px' }}>
                            <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#059669', flexShrink: 0 }}>
                              {formatDuration(s.durationSeconds)}
                            </span>
                            <span style={{ color: '#cbd5e1' }}>·</span>
                            <span
                              style={{
                                fontSize: '0.73rem',
                                color: '#64748b',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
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

            {/* App Activity */}
            <div style={{ ...panelCard, padding: 0, overflow: 'hidden' }}>
              <div style={feedHeader}>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>App Activity</div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '1px' }}>Foreground applications &amp; titles</div>
                </div>
                <span style={countBadge}>{data?.events?.length || 0}</span>
              </div>

              <div
                className="tl-scroll"
                style={{
                  height: '360px',
                  padding: '0.75rem 0.95rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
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
                          gap: '0.65rem',
                          padding: '0.52rem 0.75rem',
                          borderRadius: '10px',
                          border: '1px solid #eef2f6',
                          backgroundColor: '#ffffff',
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: '#64748b',
                            minWidth: '56px',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {formatTime(ev.timestamp)}
                        </span>
                        <AppBrandIcon
                          appName={ev.appName}
                          fallbackText={ev.appName.slice(0, 2).toUpperCase()}
                          fallbackBg="#f1f5f9"
                          fallbackColor="#334155"
                          size={20}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '0.79rem',
                              fontWeight: 700,
                              color: '#0f172a',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {ev.appName}
                          </div>
                          {ev.windowTitle && (
                            <div
                              style={{
                                fontSize: '0.7rem',
                                color: '#64748b',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {ev.windowTitle}
                            </div>
                          )}
                        </div>
                        <span
                          style={{
                            padding: '1px 7px',
                            borderRadius: '999px',
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            backgroundColor: c.soft,
                            color: c.text,
                            border: `1px solid ${c.border}`,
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
        </>
      )}
    </div>
  );
}

function renderLiveMarker(blocks: Array<{ session: TimelineSession; leftPct: number; widthPct: number }>) {
  const live = blocks.find((b) => b.session.isLive);
  if (!live) return null;
  return (
    <span
      style={{
        position: 'absolute',
        top: '2px',
        bottom: '2px',
        left: `calc(${Math.min(99.5, live.leftPct + live.widthPct)}% - 2px)`,
        width: '2.5px',
        borderRadius: '2px',
        backgroundColor: '#059669',
        animation: 'tl-pulse 1.4s infinite',
      }}
    />
  );
}

const lightNavBtn: React.CSSProperties = {
  width: '26px',
  height: '26px',
  borderRadius: '7px',
  border: 'none',
  backgroundColor: '#ffffff',
  color: '#334155',
  fontSize: '0.98rem',
  fontWeight: 700,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.05)',
};

const kpiCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  padding: '0.9rem 1.05rem',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.025)',
};

const kpiLabel: React.CSSProperties = {
  fontSize: '0.65rem',
  fontWeight: 800,
  color: '#64748b',
  letterSpacing: '0.07em',
};

const kpiValue: React.CSSProperties = {
  fontSize: '1.38rem',
  fontWeight: 800,
  color: '#0f172a',
  marginTop: '0.3rem',
  letterSpacing: '-0.02em',
  lineHeight: 1.15,
};

const kpiSub: React.CSSProperties = {
  fontSize: '0.71rem',
  color: '#64748b',
  marginTop: '0.2rem',
};

const kpiIconPill: React.CSSProperties = {
  width: '26px',
  height: '26px',
  borderRadius: '8px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '0.82rem',
};

const panelCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '15px',
  border: '1px solid #e2e8f0',
  padding: '1rem 1.15rem',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.025)',
};

const feedHeader: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.75rem',
  padding: '0.85rem 1.05rem',
  borderBottom: '1px solid #f1f5f9',
  backgroundColor: '#ffffff',
};

const countBadge: React.CSSProperties = {
  minWidth: '26px',
  height: '22px',
  padding: '0 8px',
  borderRadius: '999px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '0.71rem',
  fontWeight: 800,
  backgroundColor: '#ecfdf5',
  color: '#047857',
  border: '1px solid #a7f3d0',
};

const emptyState: React.CSSProperties = {
  padding: '2.5rem 1rem',
  textAlign: 'center',
  color: '#94a3b8',
  fontSize: '0.82rem',
};
