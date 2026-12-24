'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface ScreenshotItem {
  id: string;
  imageUrl: string;
  createdAt: string | Date;
  activityScore?: number | null;
  user: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl?: string | null;
  };
}

export function UnifiedScreenshotStream({
  screenshots: initialScreenshots,
  density = 'cozy',
}: {
  screenshots: ScreenshotItem[];
  density?: 'cozy' | 'compact';
}) {
  const router = useRouter();
  const [deletedIds, setDeletedIds] = useState<Record<string, boolean>>({});
  const screenshots = initialScreenshots.filter((s) => !deletedIds[s.id]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [deleting, setDeleting] = useState(false);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [unavailableImages, setUnavailableImages] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ startX: number; startY: number; initialPanX: number; initialPanY: number } | null>(null);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const updateZoom = useCallback((amount: number) => {
    setZoom((current) => {
      const next = Math.max(1, Math.min(4, Math.round((current + amount) * 100) / 100));
      if (next === 1) {
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  const setZoomLevel = useCallback((level: number) => {
    const clamped = Math.max(1, Math.min(4, level));
    setZoom(clamped);
    if (clamped === 1) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const handleNext = useCallback((e?: React.MouseEvent | KeyboardEvent) => {
    e?.stopPropagation?.();
    if (currentIndex !== null && currentIndex < screenshots.length - 1) {
      setCurrentIndex(currentIndex + 1);
      resetZoom();
    }
  }, [currentIndex, screenshots.length, resetZoom]);

  const handlePrev = useCallback((e?: React.MouseEvent | KeyboardEvent) => {
    e?.stopPropagation?.();
    if (currentIndex !== null && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      resetZoom();
    }
  }, [currentIndex, resetZoom]);

  // Lock body scroll when lightbox is active
  useEffect(() => {
    if (currentIndex !== null) {
      const orig = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = orig;
      };
    }
  }, [currentIndex]);

  // Keyboard navigation
  useEffect(() => {
    if (currentIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleNext(e);
      if (e.key === 'ArrowLeft') handlePrev(e);
      if (e.key === 'Escape') setCurrentIndex(null);
      if (e.key === '+' || e.key === '=') updateZoom(0.25);
      if (e.key === '-') updateZoom(-0.25);
      if (e.key === '0') resetZoom();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, handleNext, handlePrev, updateZoom, resetZoom]);

  // Smooth wheel zoom with non-passive listener
  useEffect(() => {
    if (currentIndex === null) return;
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      updateZoom(delta);
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', onWheel);
    };
  }, [currentIndex, updateZoom]);

  // Drag-to-pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || zoom <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialPanX: pan.x,
      initialPanY: pan.y,
    };
  };

  useEffect(() => {
    if (!isDragging) return;

    const onGlobalMouseMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.startX;
      const dy = e.clientY - dragStartRef.current.startY;
      const container = containerRef.current;
      const maxPanX = container ? (container.clientWidth * (zoom - 0.75)) / 2 : 1200;
      const maxPanY = container ? (container.clientHeight * (zoom - 0.75)) / 2 : 1200;

      setPan({
        x: Math.max(-maxPanX, Math.min(maxPanX, dragStartRef.current.initialPanX + dx)),
        y: Math.max(-maxPanY, Math.min(maxPanY, dragStartRef.current.initialPanY + dy)),
      });
    };

    const onGlobalMouseUp = () => {
      setIsDragging(false);
      dragStartRef.current = null;
    };

    window.addEventListener('mousemove', onGlobalMouseMove);
    window.addEventListener('mouseup', onGlobalMouseUp);
    return () => {
      window.removeEventListener('mousemove', onGlobalMouseMove);
      window.removeEventListener('mouseup', onGlobalMouseUp);
    };
  }, [isDragging, zoom]);

  // Touch handlers for touchscreen displays
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || zoom <= 1) return;
    const touch = e.touches[0];
    setIsDragging(true);
    dragStartRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      initialPanX: pan.x,
      initialPanY: pan.y,
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || !dragStartRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - dragStartRef.current.startX;
    const dy = touch.clientY - dragStartRef.current.startY;
    setPan({
      x: dragStartRef.current.initialPanX + dx,
      y: dragStartRef.current.initialPanY + dy,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (zoom > 1) {
      resetZoom();
    } else {
      setZoomLevel(2);
    }
  };

  const screenshotIdsKey = screenshots.map((s) => s.id).join(',');

  useEffect(() => {
    // Let the browser lazily request each thumbnail as it enters the viewport.
    // This prevents dozens of protected-image requests from firing at once.
    setUnavailableImages((prev) => (Object.keys(prev).length > 0 ? {} : prev));
  }, [screenshotIdsKey]);

  const selectedList = screenshots.filter((s) => selectedIds[s.id]).map((s) => s.id);
  const allSelected = screenshots.length > 0 && selectedList.length === screenshots.length;

  const toggleSelect = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const s of screenshots) next[s.id] = true;
      setSelectedIds(next);
    }
  };

  const handleDeleteIds = async (idsToDelete: string[]) => {
    if (idsToDelete.length === 0 || deleting) return;
    const msg =
      idsToDelete.length === 1
        ? 'Delete this screenshot permanently?'
        : `Delete ${idsToDelete.length} selected screenshots permanently?`;
    if (!window.confirm(msg)) return;

    setDeleting(true);
    try {
      const res = await fetch('/api/tracker/screenshot/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ screenshotIds: idsToDelete }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        alert(errData.error || 'Failed to delete screenshots.');
        return;
      }
      setDeletedIds((prev) => {
        const next = { ...prev };
        for (const id of idsToDelete) next[id] = true;
        return next;
      });
      setSelectedIds((prev) => {
        const next = { ...prev };
        for (const id of idsToDelete) delete next[id];
        return next;
      });
      setCurrentIndex(null);
      router.refresh();
    } catch {
      alert('Network error while deleting screenshots.');
    } finally {
      setDeleting(false);
    }
  };

  if (screenshots.length === 0) {
    return (
      <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '4rem 2rem', textAlign: 'center', color: '#64748b' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📷</div>
        <div style={{ fontSize: '1.125rem', fontWeight: 600, color: '#0f172a' }}>No screenshots captured</div>
        <div style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>No screenshots were taken for the selected employee or date range.</div>
      </div>
    );
  }

  const activeItem = currentIndex !== null ? screenshots[currentIndex] : null;

  return (
    <>
      {/* Selection & Bulk Delete Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '0.85rem',
          padding: '0.55rem 0.85rem',
          borderRadius: '10px',
          backgroundColor: selectedList.length > 0 ? '#fef2f2' : '#f8fafc',
          border: selectedList.length > 0 ? '1px solid #fecaca' : '1px solid #e2e8f0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <button
            type="button"
            onClick={toggleSelectAll}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.35rem 0.7rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => {}}
              style={{ pointerEvents: 'none', accentColor: '#059669' }}
            />
            <span>{allSelected ? 'Deselect All' : `Select All (${screenshots.length})`}</span>
          </button>

          {selectedList.length > 0 && (
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#991b1b' }}>
              {selectedList.length} selected
            </span>
          )}
        </div>

        {selectedList.length > 0 && (
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleDeleteIds(selectedList)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.42rem 0.9rem',
              borderRadius: '8px',
              border: '1px solid #dc2626',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: deleting ? 'wait' : 'pointer',
              opacity: deleting ? 0.7 : 1,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
            <span>{deleting ? 'Deleting...' : `Delete Selected (${selectedList.length})`}</span>
          </button>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            density === 'compact'
              ? 'repeat(auto-fill, minmax(min(100%, 215px), 1fr))'
              : 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
          gap: density === 'compact' ? '0.9rem' : '1.25rem',
        }}
      >
        {screenshots.map((item, idx) => {
          const isSelected = Boolean(selectedIds[item.id]);
          return (
          <div
            key={item.id}
            style={{
              backgroundColor: 'white',
              borderRadius: '10px',
              border: isSelected ? '2px solid #dc2626' : '1px solid #e2e8f0',
              overflow: 'hidden',
              boxShadow: isSelected ? '0 0 0 2px rgba(220,38,38,0.12)' : '0 1px 3px rgba(0, 0, 0, 0.04)',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
              cursor: unavailableImages[item.id] ? 'not-allowed' : 'pointer',
            }}
            onClick={() => {
              if (selectedList.length > 0) {
                toggleSelect(item.id);
                return;
              }
              if (!unavailableImages[item.id]) {
                setZoom(1);
                setCurrentIndex(idx);
              }
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.04)';
            }}
          >
            {/* Image Preview */}
            <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%', backgroundColor: '#0f172a', overflow: 'hidden' }}>
              {!unavailableImages[item.id] && <img
                loading="lazy"
                src={item.imageUrl}
                alt="Screenshot"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
                onError={() => setUnavailableImages((current) => ({ ...current, [item.id]: true }))}
              />}
              {unavailableImages[item.id] && <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '0.8125rem' }}>
                Preview unavailable
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Unable to load this capture. Refresh to try again.</span>
              </div>}
              {/* Activity Badge Top-Left */}
              {typeof item.activityScore === 'number' && (
                <span
                  style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    color: item.activityScore >= 70 ? '#34d399' : item.activityScore >= 40 ? '#fbbf24' : '#f87171',
                    backdropFilter: 'blur(4px)',
                    padding: '2px 7px',
                    borderRadius: '4px',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                    zIndex: 2,
                  }}
                >
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: item.activityScore >= 70 ? '#10b981' : item.activityScore >= 40 ? '#f59e0b' : '#ef4444',
                    }}
                  />
                  {item.activityScore}% Activity
                </span>
              )}

              <span
                style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  backgroundColor: 'rgba(0, 0, 0, 0.65)',
                  color: 'white',
                  backdropFilter: 'blur(4px)',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  fontSize: '0.6875rem',
                  fontWeight: 600,
                  zIndex: 2,
                }}
              >
                {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>

              {/* Select Checkbox Bottom-Left */}
              <button
                type="button"
                aria-label={isSelected ? 'Deselect screenshot' : 'Select screenshot'}
                onClick={(e) => toggleSelect(item.id, e)}
                style={{
                  position: 'absolute',
                  bottom: '8px',
                  left: '8px',
                  width: '24px',
                  height: '24px',
                  borderRadius: '6px',
                  border: isSelected ? '2px solid #dc2626' : '1.5px solid rgba(255,255,255,0.85)',
                  backgroundColor: isSelected ? '#dc2626' : 'rgba(15, 23, 42, 0.65)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  zIndex: 3,
                  backdropFilter: 'blur(4px)',
                }}
              >
                {isSelected && (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            </div>

            {/* Employee Footer */}
            <div style={{ padding: '0.75rem 0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', gap: '0.45rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', overflow: 'hidden', flex: '1 1 auto', minWidth: 0 }}>
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: '#eff6ff',
                    color: '#14b268',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    flexShrink: 0,
                    overflow: 'hidden',
                  }}
                >
                  {item.user?.avatarUrl ? (
                    <img
                      src={item.user.avatarUrl}
                      alt={item.user?.name || item.user?.email || 'User'}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    (item.user?.name || item.user?.email || 'User').substring(0, 2).toUpperCase()
                  )}
                </div>
                <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                  {item.user?.name || (item.user?.email ? item.user.email.split('@')[0] : 'User')}
                </div>
              </div>

              {/* Activity indicator bar & percentage */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                <div style={{ width: '38px', height: '5px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${item.activityScore ?? 0}%`,
                      height: '100%',
                      backgroundColor: (item.activityScore ?? 0) >= 70 ? '#10b981' : (item.activityScore ?? 0) >= 40 ? '#f59e0b' : '#ef4444',
                      borderRadius: '999px',
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: (item.activityScore ?? 0) >= 70 ? '#059669' : (item.activityScore ?? 0) >= 40 ? '#d97706' : '#dc2626',
                    minWidth: '28px',
                  }}
                >
                  {item.activityScore ?? 0}%
                </span>
              </div>

              <div style={{ fontSize: '0.75rem', color: '#64748b', flexShrink: 0 }}>
                {new Date(item.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
              </div>

              <button
                type="button"
                title="Delete screenshot"
                aria-label="Delete screenshot"
                disabled={deleting}
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDeleteIds([item.id]);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '26px',
                  height: '26px',
                  borderRadius: '6px',
                  border: '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  color: '#dc2626',
                  cursor: deleting ? 'wait' : 'pointer',
                  flexShrink: 0,
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
              </button>
            </div>
          </div>
          );
        })}
      </div>

      {/* Lightbox Modal */}
      {activeItem && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(5, 10, 20, 0.94)',
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '1rem 1.5rem',
            userSelect: 'none',
          }}
          onClick={() => {
            if (!isDragging) {
              setCurrentIndex(null);
            }
          }}
        >
          {/* Top Bar inside Lightbox */}
          <div
            style={{
              width: '100%',
              maxWidth: '1400px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: 'white',
              zIndex: 100000,
              gap: '1rem',
              flexWrap: 'wrap',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  backgroundColor: '#14b268',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.8125rem',
                  boxShadow: '0 2px 6px rgba(37, 99, 235, 0.4)',
                  overflow: 'hidden',
                }}
              >
                {activeItem.user?.avatarUrl ? (
                  <img
                    src={activeItem.user.avatarUrl}
                    alt={activeItem.user?.name || activeItem.user?.email || 'User'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  (activeItem.user?.name || activeItem.user?.email || 'User').substring(0, 2).toUpperCase()
                )}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9375rem', color: '#f8fafc' }}>
                    {activeItem.user?.name || activeItem.user?.email || 'User'}
                  </span>
                  {typeof activeItem.activityScore === 'number' && (
                    <span
                      style={{
                        padding: '1px 8px',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        backgroundColor: (activeItem.activityScore ?? 0) >= 70 ? 'rgba(16, 185, 129, 0.2)' : (activeItem.activityScore ?? 0) >= 40 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                        color: (activeItem.activityScore ?? 0) >= 70 ? '#34d399' : (activeItem.activityScore ?? 0) >= 40 ? '#fbbf24' : '#f87171',
                        border: `1px solid ${(activeItem.activityScore ?? 0) >= 70 ? '#10b98150' : (activeItem.activityScore ?? 0) >= 40 ? '#f59e0b50' : '#ef444450'}`,
                      }}
                    >
                      ● {activeItem.activityScore}% Activity
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  Captured at: {new Date(activeItem.createdAt).toLocaleString()}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8125rem', color: '#94a3b8', marginRight: '0.25rem' }}>
                {currentIndex! + 1} of {screenshots.length}
              </span>

              {/* Zoom Controls Pill */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  backgroundColor: 'rgba(255, 255, 255, 0.12)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  padding: '2px',
                  gap: '2px',
                }}
              >
                <button
                  onClick={() => updateZoom(-0.25)}
                  disabled={zoom <= 1}
                  title="Zoom out (-)"
                  aria-label="Zoom out"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'white',
                    width: '30px',
                    height: '30px',
                    borderRadius: '6px',
                    cursor: zoom <= 1 ? 'not-allowed' : 'pointer',
                    opacity: zoom <= 1 ? 0.35 : 1,
                    fontSize: '1.1rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  −
                </button>
                <button
                  onClick={() => (zoom > 1 ? resetZoom() : setZoomLevel(2))}
                  title={zoom > 1 ? 'Click to reset to Fit (0)' : 'Click to zoom 200%'}
                  aria-label="Toggle zoom"
                  style={{
                    background: zoom > 1 ? 'rgba(37, 99, 235, 0.6)' : 'transparent',
                    border: 'none',
                    color: 'white',
                    borderRadius: '6px',
                    padding: '0 0.55rem',
                    height: '30px',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    minWidth: '52px',
                    textAlign: 'center',
                  }}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  onClick={() => updateZoom(0.25)}
                  disabled={zoom >= 4}
                  title="Zoom in (+)"
                  aria-label="Zoom in"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'white',
                    width: '30px',
                    height: '30px',
                    borderRadius: '6px',
                    cursor: zoom >= 4 ? 'not-allowed' : 'pointer',
                    opacity: zoom >= 4 ? 0.35 : 1,
                    fontSize: '1.1rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  +
                </button>
              </div>

              {/* Quick Presets */}
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  onClick={resetZoom}
                  title="Fit to screen (0)"
                  style={{
                    background: zoom === 1 ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: 'white',
                    borderRadius: '6px',
                    padding: '0.35rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Fit
                </button>
                <button
                  onClick={() => setZoomLevel(2)}
                  title="Zoom 200%"
                  style={{
                    background: zoom === 2 ? 'rgba(37, 99, 235, 0.7)' : 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: 'white',
                    borderRadius: '6px',
                    padding: '0.35rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  200%
                </button>
                <button
                  onClick={() => setZoomLevel(4)}
                  title="Zoom 400%"
                  style={{
                    background: zoom === 4 ? 'rgba(37, 99, 235, 0.7)' : 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: 'white',
                    borderRadius: '6px',
                    padding: '0.35rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  400%
                </button>
              </div>

              {/* Open in new tab / Full size */}
              <a
                href={activeItem.imageUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open full size image in new tab"
                style={{
                  background: 'rgba(255, 255, 255, 0.12)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: 'white',
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textDecoration: 'none',
                  fontSize: '0.9rem',
                }}
              >
                ↗
              </a>

              {/* Close Button */}
              <button
                onClick={() => setCurrentIndex(null)}
                title="Close (Esc)"
                style={{
                  background: 'rgba(255, 255, 255, 0.15)',
                  border: 'none',
                  color: 'white',
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  fontSize: '18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Navigation Arrows */}
          {currentIndex! > 0 && (
            <button
              onClick={handlePrev}
              title="Previous Screenshot (Arrow Left)"
              style={{
                position: 'absolute',
                left: '1.5rem',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'rgba(20, 25, 35, 0.65)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                backdropFilter: 'blur(4px)',
                color: 'white',
                fontSize: '22px',
                cursor: 'pointer',
                width: '46px',
                height: '46px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 100000,
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(37, 99, 235, 0.8)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(20, 25, 35, 0.65)')}
            >
              ❮
            </button>
          )}

          {currentIndex! < screenshots.length - 1 && (
            <button
              onClick={handleNext}
              title="Next Screenshot (Arrow Right)"
              style={{
                position: 'absolute',
                right: '1.5rem',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'rgba(20, 25, 35, 0.65)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                backdropFilter: 'blur(4px)',
                color: 'white',
                fontSize: '22px',
                cursor: 'pointer',
                width: '46px',
                height: '46px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 100000,
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(37, 99, 235, 0.8)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(20, 25, 35, 0.65)')}
            >
              ❯
            </button>
          )}

          {/* Full Screen Image Viewport */}
          <div
            ref={containerRef}
            style={{
              position: 'relative',
              width: '100%',
              height: 'calc(100vh - 150px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              cursor: zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in',
              userSelect: 'none',
              touchAction: 'none',
            }}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onDoubleClick={handleDoubleClick}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeItem.imageUrl}
              alt="Screenshot Full"
              draggable={false}
              style={{
                maxWidth: '92vw',
                maxHeight: '76vh',
                width: 'auto',
                height: 'auto',
                objectFit: 'contain',
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoom})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.15s cubic-bezier(0.2, 0, 0, 1)',
                borderRadius: '8px',
                boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.75)',
                pointerEvents: 'auto',
                userSelect: 'none',
                willChange: 'transform',
              }}
              onError={() => setUnavailableImages((current) => ({ ...current, [activeItem.id]: true }))}
            />
          </div>

          {/* Bottom Bar: Quick Hint */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.85rem',
              backgroundColor: 'rgba(15, 23, 42, 0.75)',
              backdropFilter: 'blur(6px)',
              padding: '0.4rem 1.1rem',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#cbd5e1',
              fontSize: '0.75rem',
              zIndex: 100000,
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {zoom > 1 ? (
              <span>
                🔍 <strong>{Math.round(zoom * 100)}%</strong> • Drag with mouse to pan • Mouse wheel to zoom • Double-click to reset
              </span>
            ) : (
              <span>
                💡 Double-click or mouse wheel to zoom • Arrow keys (❮ ❯) to switch • Esc to close
              </span>
            )}
            {zoom > 1 && (
              <button
                onClick={resetZoom}
                style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  border: 'none',
                  color: 'white',
                  borderRadius: '4px',
                  padding: '2px 8px',
                  fontSize: '0.7rem',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Reset to Fit
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
