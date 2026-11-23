'use client';

import React, { useEffect, useMemo, useState } from 'react';

type ScreenshotItem = {
  id: string;
  imageUrl: string;
  activityScore?: number | null;
  createdAt: Date | string;
};

export function ScreenshotGrid({ screenshots }: { screenshots: ScreenshotItem[] }) {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [loadedImages, setLoadedImages] = useState<Record<string, string>>({});
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const dragStartRef = React.useRef<{ startX: number; startY: number; initialPanX: number; initialPanY: number } | null>(null);

  const resetZoom = React.useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const updateZoom = React.useCallback((step: number) => {
    setZoom((curr) => {
      const next = Math.max(1, Math.min(4, Math.round((curr + step) * 100) / 100));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const setZoomLevel = React.useCallback((level: number) => {
    const clamped = Math.max(1, Math.min(4, level));
    setZoom(clamped);
    if (clamped === 1) setPan({ x: 0, y: 0 });
  }, []);

  const imageSources = useMemo(() => {
    return screenshots.map((screenshot) => ({
      id: screenshot.id,
      url: screenshot.imageUrl,
    }));
  }, [screenshots]);

  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];

    async function loadImages() {
      const entries = await Promise.all(
        imageSources.map(async (item) => {
          if (!item.url || item.url.startsWith('data:') || item.url.startsWith('blob:')) {
            return [item.id, item.url] as const;
          }

          try {
            const res = await fetch(item.url, { credentials: 'include', cache: 'no-store' });
            if (!res.ok) return [item.id, item.url] as const;
            const blob = await res.blob();
            if (!blob.type.startsWith('image/')) return [item.id, item.url] as const;
            const objectUrl = URL.createObjectURL(blob);
            objectUrls.push(objectUrl);
            return [item.id, objectUrl] as const;
          } catch {
            return [item.id, item.url] as const;
          }
        })
      );

      if (!cancelled) {
        setLoadedImages(Object.fromEntries(entries));
      }
    }

    loadImages();

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [imageSources]);

  if (screenshots.length === 0) {
    return (
      <div style={{ padding: '3rem', backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'center', color: '#64748b' }}>
        No screenshots captured for the selected date.
      </div>
    );
  }

  const handleNext = React.useCallback((e?: React.MouseEvent | KeyboardEvent) => {
    e?.stopPropagation?.();
    if (currentIndex !== null && currentIndex < screenshots.length - 1) {
      setCurrentIndex(currentIndex + 1);
      resetZoom();
    }
  }, [currentIndex, screenshots.length, resetZoom]);

  const handlePrev = React.useCallback((e?: React.MouseEvent | KeyboardEvent) => {
    e?.stopPropagation?.();
    if (currentIndex !== null && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      resetZoom();
    }
  }, [currentIndex, resetZoom]);

  // Lock body scroll when modal is active
  React.useEffect(() => {
    if (currentIndex !== null) {
      const orig = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = orig;
      };
    }
  }, [currentIndex]);

  // Keyboard navigation & zoom
  React.useEffect(() => {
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

  // Mouse wheel zoom
  React.useEffect(() => {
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
    return () => container.removeEventListener('wheel', onWheel);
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

  React.useEffect(() => {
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

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (zoom > 1) {
      resetZoom();
    } else {
      setZoomLevel(2);
    }
  };

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '1.25rem' }}>
        {screenshots.map((s, idx) => (
          <div key={s.id} style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', position: 'relative' }}>
            <div style={{ position: 'relative' }}>
              <img
                loading="lazy"
                src={loadedImages[s.id] || s.imageUrl} 
                alt="Screenshot" 
                style={{ width: '100%', height: 'auto', display: 'block', cursor: 'pointer', transition: 'opacity 0.2s' }} 
                onClick={() => setCurrentIndex(idx)}
                onMouseOver={(e) => (e.currentTarget.style.opacity = '0.85')}
                onMouseOut={(e) => (e.currentTarget.style.opacity = '1')}
              />
              {typeof s.activityScore === 'number' && (
                <span
                  style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    color: s.activityScore >= 70 ? '#34d399' : s.activityScore >= 40 ? '#fbbf24' : '#f87171',
                    backdropFilter: 'blur(4px)',
                    padding: '2px 7px',
                    borderRadius: '4px',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                  }}
                >
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: s.activityScore >= 70 ? '#10b981' : s.activityScore >= 40 ? '#f59e0b' : '#ef4444',
                    }}
                  />
                  {s.activityScore}% Activity
                </span>
              )}
            </div>
            <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid #e2e8f0', fontSize: '0.8125rem', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Captured: {new Date(s.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              {typeof s.activityScore === 'number' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <div style={{ width: '36px', height: '5px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${s.activityScore}%`,
                        height: '100%',
                        backgroundColor: s.activityScore >= 70 ? '#10b981' : s.activityScore >= 40 ? '#f59e0b' : '#ef4444',
                        borderRadius: '999px',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: s.activityScore >= 70 ? '#059669' : s.activityScore >= 40 ? '#d97706' : '#dc2626' }}>
                    {s.activityScore}%
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {currentIndex !== null && (
        <div 
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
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
          {/* Top Bar */}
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
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9375rem', color: '#f8fafc' }}>
                  Captured Screenshot
                </span>
                {typeof screenshots[currentIndex].activityScore === 'number' && (
                  <span
                    style={{
                      padding: '1px 8px',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: (screenshots[currentIndex].activityScore ?? 0) >= 70 ? 'rgba(16, 185, 129, 0.2)' : (screenshots[currentIndex].activityScore ?? 0) >= 40 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                      color: (screenshots[currentIndex].activityScore ?? 0) >= 70 ? '#34d399' : (screenshots[currentIndex].activityScore ?? 0) >= 40 ? '#fbbf24' : '#f87171',
                      border: `1px solid ${(screenshots[currentIndex].activityScore ?? 0) >= 70 ? '#10b98150' : (screenshots[currentIndex].activityScore ?? 0) >= 40 ? '#f59e0b50' : '#ef444450'}`,
                    }}
                  >
                    ● {screenshots[currentIndex].activityScore}% Activity
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                {new Date(screenshots[currentIndex].createdAt).toLocaleString()}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8125rem', color: '#94a3b8', marginRight: '0.25rem' }}>
                {currentIndex + 1} of {screenshots.length}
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

              {/* Open in new tab */}
              <a
                href={loadedImages[screenshots[currentIndex].id] || screenshots[currentIndex].imageUrl}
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
          {currentIndex > 0 && (
            <button
              onClick={handlePrev}
              title="Previous Screenshot"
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

          {currentIndex < screenshots.length - 1 && (
            <button
              onClick={handleNext}
              title="Next Screenshot"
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
            onDoubleClick={handleDoubleClick}
            onClick={(e) => e.stopPropagation()}
          >
            <img 
              src={loadedImages[screenshots[currentIndex].id] || screenshots[currentIndex].imageUrl} 
              alt="Full screen screenshot" 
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
