'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import type { DepartmentItem } from '@/lib/company-departments';

interface LiveEmployee {
  id: string;
  name: string | null;
  email: string;
  role: string;
  departmentId?: string | null;
  departmentName?: string | null;
  isOnline: boolean;
  sessionStartedAt: string | null;
}

interface LivePayload {
  isFreshLiveFrame: boolean;
  frameUpdatedAt: number | null;
  frameUrl: string | null;
  fallbackScreenshotUrl: string | null;
  fallbackScreenshotAt: string | null;
  activeApp: string;
  activityScore: number;
}

interface LiveViewResponse {
  ok: boolean;
  departments?: DepartmentItem[];
  employees: LiveEmployee[];
  selected: LiveEmployee | null;
  live: LivePayload | null;
}

function initials(name: string | null, email: string) {
  const base = (name || email.split('@')[0] || 'U').trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function timeAgo(ts: number | string | null) {
  if (!ts) return '';
  const ms = typeof ts === 'number' ? ts : new Date(ts).getTime();
  const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (sec < 5) return 'Just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ago`;
}

export default function LiveViewClient({ companyName }: { companyName: string }) {
  const [selectedDeptId, setSelectedDeptId] = useState('all');
  const [selectedId, setSelectedId] = useState('');
  const [data, setData] = useState<LiveViewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [displayUrl, setDisplayUrl] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');
  const [waitingSeconds, setWaitingSeconds] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const prevSelectedRef = useRef<string>('');

  const stopWatching = useCallback((uid: string) => {
    if (!uid) return;
    fetch(`/api/company-admin/live-view?userId=${encodeURIComponent(uid)}`, {
      method: 'DELETE',
      keepalive: true,
    }).catch(() => {});
  }, []);

  const fetchLive = useCallback(async (uid: string) => {
    try {
      const qs = uid ? `?userId=${encodeURIComponent(uid)}` : '';
      const res = await fetch(`/api/company-admin/live-view${qs}`, { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as LiveViewResponse;
      if (!json.ok) return;
      // Ignore stale responses from a previously selected employee
      if (uid !== prevSelectedRef.current) return;
      if (uid && json.selected && json.selected.id !== uid) return;

      setData(json);

      if (uid && json.live?.frameUrl) {
        const nextUrl = json.live.frameUrl;
        const img = new Image();
        img.onload = () => {
          if (uid === prevSelectedRef.current) {
            setDisplayUrl(nextUrl);
          }
        };
        img.src = nextUrl;
      }
    } finally {
      if (uid === prevSelectedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // Stop previous employee stream when switching or unmounting
  useEffect(() => {
    const prev = prevSelectedRef.current;
    if (prev && prev !== selectedId) {
      stopWatching(prev);
    }
    prevSelectedRef.current = selectedId;
    setDisplayUrl(null);
    setWaitingSeconds(0);
    setLoading(true);
    void fetchLive(selectedId);

    const intervalMs = selectedId ? 1000 : 10_000;
    let pollInFlight = false;
    const poll = setInterval(async () => {
      if (pollInFlight) return;
      pollInFlight = true;
      try {
        await fetchLive(selectedId);
      } finally {
        pollInFlight = false;
      }
    }, intervalMs);

    return () => {
      clearInterval(poll);
    };
  }, [selectedId, fetchLive, stopWatching]);

  // Cleanup on page leave
  useEffect(() => {
    return () => {
      if (prevSelectedRef.current) {
        stopWatching(prevSelectedRef.current);
      }
    };
  }, [stopWatching]);

  // Track how long we've been waiting for the first live frame
  useEffect(() => {
    if (!selectedId || displayUrl) return;
    const t = setInterval(() => setWaitingSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [selectedId, displayUrl]);

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      stageRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const departments = data?.departments || [];
  const allEmployees = data?.employees || [];
  const employees = useMemo(() => {
    if (selectedDeptId === 'all') return allEmployees;
    if (selectedDeptId === 'unassigned') return allEmployees.filter((e) => !e.departmentId);
    return allEmployees.filter((e) => e.departmentId === selectedDeptId);
  }, [allEmployees, selectedDeptId]);
  const onlineCount = employees.filter((e) => e.isOnline).length;
  const selectedEmp = selectedId ? data?.selected || null : null;
  const live = selectedId ? data?.live || null : null;

  const employeeOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: e.name || e.email.split('@')[0],
        description: e.departmentName ? `${e.departmentName} · ${e.email}` : e.email,
        badge: e.isOnline ? 'Online' : 'Offline',
      })),
    [employees]
  );

  const filteredDirectory = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        (e.name && e.name.toLowerCase().includes(q)) ||
        e.email.toLowerCase().includes(q) ||
        (e.departmentName && e.departmentName.toLowerCase().includes(q))
    );
  }, [employees, memberQuery]);

  const activeImageSrc = displayUrl || (waitingSeconds >= 12 ? live?.fallbackScreenshotUrl || null : null);
  const showingFallback = !displayUrl && Boolean(activeImageSrc);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .lv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 0.75rem; }
            .lv-card { transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease; }
            .lv-card:hover { transform: translateY(-1px); border-color: #10b981 !important; box-shadow: 0 8px 20px -6px rgba(16, 185, 129, 0.18) !important; }
            @keyframes lv-pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
          `,
        }}
      />

      {/* TOP HEADER BAR */}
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
              background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
              border: '1px solid #a7f3d0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="2" />
              <path d="M16.24 7.76a6 6 0 0 1 0 8.49" />
              <path d="M7.76 16.24a6 6 0 0 1 0-8.49" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
            </svg>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.015em' }}>
                Live Screen View
              </h1>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '2px 9px',
                  borderRadius: '999px',
                  backgroundColor: onlineCount > 0 ? '#ecfdf5' : '#f1f5f9',
                  color: onlineCount > 0 ? '#047857' : '#64748b',
                  border: `1px solid ${onlineCount > 0 ? '#a7f3d0' : '#e2e8f0'}`,
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    backgroundColor: onlineCount > 0 ? '#10b981' : '#94a3b8',
                    animation: onlineCount > 0 ? 'lv-pulse 1.5s infinite' : 'none',
                  }}
                />
                {onlineCount} Online Now
              </span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
              Select an active employee to watch their live screen in real time · {companyName}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', position: 'relative', zIndex: 50 }}>
          <div style={{ width: '185px', maxWidth: '100%' }}>
            <PremiumSelect
              theme="light"
              size="sm"
              searchable={departments.length >= 6}
              searchPlaceholder="Search department..."
              value={selectedDeptId}
              onChange={(val) => {
                setSelectedDeptId(val);
                setSelectedId('');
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
              searchPlaceholder="Search employee..."
              placeholder="Select an employee..."
              value={selectedId}
              onChange={(val) => setSelectedId(val)}
              options={employeeOptions}
            />
          </div>

          {selectedId && (
            <button
              type="button"
              onClick={() => setSelectedId('')}
              style={{
                height: '34px',
                padding: '0 0.8rem',
                borderRadius: '9px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              All Members
            </button>
          )}
        </div>
      </div>

      {/* DIRECTORY STATE (NO EMPLOYEE SELECTED) */}
      {!selectedId ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.25rem 1.35rem',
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
              paddingBottom: '0.9rem',
              borderBottom: '1px solid #f1f5f9',
              marginBottom: '1rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#0f172a' }}>
                Select an Employee to Start Live View
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                Employees currently tracking on desktop appear first with an Online badge.
              </div>
            </div>

            {employees.length > 4 && (
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Filter team members..."
                style={{
                  width: '220px',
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
              Checking active employees...
            </div>
          ) : filteredDirectory.length === 0 ? (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
              No matching employees found.
            </div>
          ) : (
            <div className="lv-grid">
              {filteredDirectory.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedId(member.id)}
                  className="lv-card"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.8rem 0.95rem',
                    borderRadius: '12px',
                    border: `1px solid ${member.isOnline ? '#a7f3d0' : '#e2e8f0'}`,
                    backgroundColor: member.isOnline ? '#f0fdf4' : '#ffffff',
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
                        backgroundColor: member.isOnline ? '#dcfce7' : '#f1f5f9',
                        color: member.isOnline ? '#047857' : '#475569',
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
                          fontSize: '0.71rem',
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

                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      flexShrink: 0,
                      backgroundColor: member.isOnline ? '#10b981' : '#f1f5f9',
                      color: member.isOnline ? '#ffffff' : '#64748b',
                    }}
                  >
                    {member.isOnline && (
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: '#ffffff',
                          animation: 'lv-pulse 1.4s infinite',
                        }}
                      />
                    )}
                    {member.isOnline ? 'Live' : 'Offline'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* LIVE SCREEN VIEWER STAGE */
        <div
          ref={stageRef}
          style={{
            backgroundColor: '#ffffff',
            borderRadius: isFullscreen ? 0 : '16px',
            border: isFullscreen ? 'none' : '1px solid #e2e8f0',
            overflow: 'hidden',
            boxShadow: '0 4px 20px rgba(15, 23, 42, 0.04)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Stage Top Bar */}
          <div
            style={{
              padding: '0.85rem 1.15rem',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
              backgroundColor: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: selectedEmp?.isOnline ? '#ecfdf5' : '#f1f5f9',
                  border: `1px solid ${selectedEmp?.isOnline ? '#a7f3d0' : '#e2e8f0'}`,
                  color: selectedEmp?.isOnline ? '#047857' : '#64748b',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {selectedEmp ? initials(selectedEmp.name, selectedEmp.email) : '··'}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                    {selectedEmp?.name || selectedEmp?.email.split('@')[0] || 'Employee'}
                  </span>
                  {selectedEmp?.isOnline ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '2px 9px',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        backgroundColor: displayUrl ? '#fef2f2' : '#fffbeb',
                        color: displayUrl ? '#dc2626' : '#b45309',
                        border: `1px solid ${displayUrl ? '#fecaca' : '#fde68a'}`,
                      }}
                    >
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: displayUrl ? '#ef4444' : '#f59e0b',
                          animation: 'lv-pulse 1.2s infinite',
                        }}
                      />
                      {displayUrl ? 'LIVE' : 'CONNECTING'}
                    </span>
                  ) : (
                    <span
                      style={{
                        padding: '2px 9px',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        backgroundColor: '#f1f5f9',
                        color: '#64748b',
                      }}
                    >
                      Offline
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '1px' }}>
                  {live?.activeApp ? `Active app: ${live.activeApp}` : selectedEmp?.email}
                  {live?.frameUpdatedAt && displayUrl ? ` · Updated ${timeAgo(live.frameUpdatedAt)}` : ''}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {selectedEmp?.isOnline && typeof live?.activityScore === 'number' && (
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: '8px',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    backgroundColor: '#ecfdf5',
                    color: '#047857',
                    border: '1px solid #a7f3d0',
                  }}
                >
                  Activity: {live.activityScore}%
                </span>
              )}
              <button
                type="button"
                onClick={toggleFullscreen}
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  color: '#334155',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedId('')}
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  color: '#dc2626',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Stop
              </button>
            </div>
          </div>

          {/* Screen Viewport */}
          <div
            style={{
              position: 'relative',
              backgroundColor: '#0f172a',
              minHeight: isFullscreen ? 'calc(100vh - 64px)' : '460px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.75rem',
            }}
          >
            {!selectedEmp?.isOnline ? (
              <div style={{ textAlign: 'center', padding: '3rem 1.5rem', maxWidth: '420px' }}>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ffffff' }}>
                  Employee is currently offline
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.45rem', lineHeight: 1.5 }}>
                  Live Screen View is only available while the employee has an active tracking session running on the TrackMyCursor Desktop App.
                </div>
              </div>
            ) : activeImageSrc ? (
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={`${selectedId}-${showingFallback ? 'fb' : 'live'}`}
                  src={activeImageSrc}
                  alt="Employee live screen"
                  style={{
                    width: '100%',
                    maxHeight: isFullscreen ? 'calc(100vh - 110px)' : '620px',
                    objectFit: 'contain',
                    borderRadius: '8px',
                    backgroundColor: '#020617',
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                {showingFallback && (
                  <div
                    style={{
                      padding: '0.45rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(255,255,255,0.08)',
                      color: '#cbd5e1',
                      fontSize: '0.74rem',
                      textAlign: 'center',
                    }}
                  >
                    Waiting for live stream — showing latest screenshot ({timeAgo(live?.fallbackScreenshotAt || null)}). Make sure the employee is running TrackMyCursor Desktop App v1.0.2.
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    border: '3px solid rgba(52, 211, 153, 0.25)',
                    borderTopColor: '#34d399',
                    margin: '0 auto 0.9rem',
                    animation: 'lv-pulse 1s infinite',
                  }}
                />
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#ffffff' }}>
                  Connecting to {selectedEmp.name || 'employee'}&apos;s live screen...
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.35rem' }}>
                  Requesting live frame from TrackMyCursor Desktop App (usually takes 2–4 seconds)
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
