'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { EmployeeAvatar } from '@/components/ui/EmployeeAvatar';
import type { DepartmentItem } from '@/lib/company-departments';
import type { ScreenRecordingResolvedConfig } from '@/lib/screen-recording';

type EmployeeItem = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl?: string | null;
  departmentId: string | null;
  departmentName: string | null;
};

type PlaybackFrame = {
  id: string;
  timestamp: string;
  imageUrl: string;
};

function getLast3Days() {
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < 3; i++) {
    const d = new Date(Date.now() - i * 86_400_000);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label =
      i === 0
        ? `Today (${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`
        : i === 1
        ? `Yesterday (${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`
        : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    out.push({ value: val, label });
  }
  return out;
}

export default function RecordingsClient({ companyName }: { companyName: string }) {
  const dateOptions = useMemo(() => getLast3Days(), []);
  const [config, setConfig] = useState<ScreenRecordingResolvedConfig | null>(null);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState('all');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedDate, setSelectedDate] = useState(dateOptions[0].value);
  const [frames, setFrames] = useState<PlaybackFrame[]>([]);
  const [loading, setLoading] = useState(true);

  // Player controls
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4 | 8>(2);
  const playerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setIsPlaying(false);
    setCurrentIndex(0);
    const tzOffset = new Date().getTimezoneOffset();
    const qs = new URLSearchParams({
      userId: selectedUserId,
      date: selectedDate,
      tzOffset: String(tzOffset),
    });
    fetch(`/api/company-admin/recordings?${qs.toString()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!active || !j?.ok) return;
        setConfig(j.config);
        setDepartments(j.departments || []);
        setEmployees(j.employees || []);
        setFrames(j.frames || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedUserId, selectedDate]);

  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;
    const ms = Math.max(100, Math.round(1000 / speed));
    const timer = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev + 1 >= frames.length) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => clearInterval(timer);
  }, [isPlaying, speed, frames.length]);

  // Preload next 15 frames into browser cache for smooth, zero-flicker video-like playback
  useEffect(() => {
    if (frames.length === 0) return;
    const end = Math.min(frames.length, currentIndex + 16);
    for (let i = currentIndex + 1; i < end; i++) {
      const preload = new window.Image();
      preload.src = frames[i].imageUrl;
    }
  }, [currentIndex, frames]);

  // Double-buffered display URL so the player never flashes blank while decoding the next frame
  const [displayedUrl, setDisplayedUrl] = useState<string>('');
  const currentFrame = frames[currentIndex] || null;

  useEffect(() => {
    if (!currentFrame?.imageUrl) {
      setDisplayedUrl('');
      return;
    }
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled) setDisplayedUrl(currentFrame.imageUrl);
    };
    img.onerror = () => {
      if (!cancelled) setDisplayedUrl(currentFrame.imageUrl);
    };
    img.src = currentFrame.imageUrl;
    if (img.complete) {
      setDisplayedUrl(currentFrame.imageUrl);
    }
    return () => {
      cancelled = true;
    };
  }, [currentFrame?.imageUrl]);

  // Live DVR auto-sync: when viewing today, silently append newly recorded frames every 5 seconds
  useEffect(() => {
    if (!selectedUserId) return;
    const todayStr = new Date().toISOString().slice(0, 10);
    if (selectedDate !== todayStr) return;
    let active = true;
    const poll = setInterval(() => {
      fetch(`/api/company-admin/recordings?userId=${encodeURIComponent(selectedUserId)}&date=${encodeURIComponent(selectedDate)}`, {
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data?.frames) return;
          setFrames((prev) => (data.frames.length > prev.length ? data.frames : prev));
        })
        .catch(() => {});
    }, 5000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [selectedUserId, selectedDate]);

  const filteredEmployees = useMemo(() => {
    if (selectedDeptId === 'all') return employees;
    if (selectedDeptId === 'unassigned') return employees.filter((e) => !e.departmentId);
    return employees.filter((e) => e.departmentId === selectedDeptId);
  }, [employees, selectedDeptId]);

  const toggleFullscreen = () => {
    if (!playerRef.current) return;
    if (!document.fullscreenElement) {
      playerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Header */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.15rem 1.35rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          position: 'relative',
          zIndex: 30,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Screen Recording &amp; Playback
            </h1>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                padding: '2px 9px',
                borderRadius: '999px',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                border: '1px solid #bfdbfe',
              }}
            >
              3-Day Rolling Backup
            </span>
          </div>
          <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' }}>
            Replay employee workday sessions in HD for {companyName}.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <div style={{ minWidth: '155px' }}>
            <PremiumSelect
              value={selectedDeptId}
              onChange={(v) => {
                setSelectedDeptId(v);
                setSelectedUserId('');
              }}
              options={[
                { value: 'all', label: 'All Departments' },
                ...departments.map((d) => ({ value: d.id, label: d.name })),
              ]}
            />
          </div>
          <div style={{ minWidth: '190px' }}>
            <PremiumSelect
              value={selectedUserId}
              onChange={setSelectedUserId}
              placeholder="Select employee..."
              options={filteredEmployees.map((e) => ({
                value: e.id,
                label: e.name || e.email.split('@')[0],
              }))}
            />
          </div>
          <div style={{ minWidth: '165px' }}>
            <PremiumSelect value={selectedDate} onChange={setSelectedDate} options={dateOptions} />
          </div>
        </div>
      </div>

      {/* Locked Premium State */}
      {!loading && config && !config.enabled ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '2.5rem 1.75rem',
            textAlign: 'center',
            maxWidth: '640px',
            margin: '1rem auto',
            boxShadow: '0 4px 20px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ fontSize: '2.2rem', marginBottom: '0.65rem' }}>🎬</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.45rem' }}>
            Screen Recording &amp; 3-Day Playback (Premium)
          </h2>
          <p style={{ fontSize: '0.84rem', color: '#64748b', lineHeight: 1.6, margin: '0 0 1.25rem' }}>
            Enable HD visual screen playback with automatic 3-day rolling backup. Connect your own Cloud Storage (BYOS) to unlock it for free, or activate TrackMyCursor Cloud at <strong>$3 / employee / month</strong>.
          </p>
          <Link
            href="/company-admin/settings"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '10px',
              backgroundColor: '#10b981',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.84rem',
              textDecoration: 'none',
            }}
          >
            Go to Settings to Enable →
          </Link>
        </div>
      ) : !selectedUserId ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '3rem 1.5rem',
            textAlign: 'center',
            color: '#64748b',
            fontSize: '0.88rem',
          }}
        >
          Select an employee above to watch their 3-day HD screen playback.
        </div>
      ) : (
        /* Playback Player Stage */
        <div
          ref={playerRef}
          style={{
            backgroundColor: '#0b1120',
            borderRadius: '16px',
            border: '1px solid #1e293b',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Viewport */}
          <div
            style={{
              minHeight: '460px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem',
              position: 'relative',
            }}
          >
            {loading ? (
              <div style={{ color: '#94a3b8', fontSize: '0.88rem', fontWeight: 600 }}>Loading playback frames...</div>
            ) : currentFrame ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={displayedUrl || currentFrame.imageUrl}
                alt="Screen playback frame"
                style={{
                  width: '100%',
                  maxHeight: '580px',
                  objectFit: 'contain',
                  borderRadius: '8px',
                  backgroundColor: '#020617',
                }}
              />
            ) : (
              <div style={{ color: '#94a3b8', fontSize: '0.88rem' }}>
                No recorded frames found for this employee on {selectedDate}.
              </div>
            )}
          </div>

          {/* Player Control Bar */}
          <div
            style={{
              backgroundColor: '#0f172a',
              borderTop: '1px solid #1e293b',
              padding: '0.85rem 1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            {/* Scrubber */}
            <input
              type="range"
              min={0}
              max={Math.max(0, frames.length - 1)}
              value={currentIndex}
              disabled={frames.length === 0}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentIndex(Number(e.target.value));
              }}
              style={{ width: '100%', accentColor: '#10b981', cursor: frames.length ? 'pointer' : 'not-allowed' }}
            />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                {(() => {
                  const selEmp = employees.find((e) => e.id === selectedUserId);
                  return selEmp ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', paddingRight: '0.4rem' }}>
                      <EmployeeAvatar name={selEmp.name} email={selEmp.email} avatarUrl={selEmp.avatarUrl} size={28} />
                      <span style={{ color: '#e2e8f0', fontSize: '0.78rem', fontWeight: 700 }}>
                        {selEmp.name || selEmp.email.split('@')[0]}
                      </span>
                    </div>
                  ) : null;
                })()}
                <button
                  type="button"
                  disabled={frames.length === 0}
                  onClick={() => {
                    if (currentIndex >= frames.length - 1) setCurrentIndex(0);
                    setIsPlaying((p) => !p);
                  }}
                  style={{
                    padding: '0.45rem 1rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#10b981',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: frames.length ? 'pointer' : 'not-allowed',
                  }}
                >
                  {isPlaying ? '⏸ Pause' : '▶ Play'}
                </button>

                {([1, 2, 4, 8] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    style={{
                      padding: '0.38rem 0.65rem',
                      borderRadius: '7px',
                      border: `1px solid ${speed === s ? '#10b981' : '#334155'}`,
                      backgroundColor: speed === s ? 'rgba(16, 185, 129, 0.18)' : 'transparent',
                      color: speed === s ? '#34d399' : '#94a3b8',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', color: '#cbd5e1', fontSize: '0.78rem', fontWeight: 600 }}>
                <span>
                  {currentFrame
                    ? `${new Date(currentFrame.timestamp).toLocaleTimeString()} · Frame ${currentIndex + 1} / ${frames.length}`
                    : '0 / 0 frames'}
                </span>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  style={{
                    padding: '0.38rem 0.75rem',
                    borderRadius: '7px',
                    border: '1px solid #334155',
                    backgroundColor: '#1e293b',
                    color: '#e2e8f0',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Fullscreen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
