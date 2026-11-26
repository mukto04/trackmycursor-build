'use client';

import { useEffect, useRef, useState } from 'react';
import { MousePointer2 } from 'lucide-react';

/** Grid pitch between cursors, px. */
const SPACING = 64;
/** Cursors inside this radius of the target light up mint. */
const HOT_RADIUS = 170;
/** lucide MousePointer2 tip points up-left (-135deg); offset so rotation aims the tip. */
const ICON_OFFSET_DEG = 135;
/** Idle drift runs at most this long, then holds still (WCAG 2.2.2: auto-motion > 5s needs a stop). */
const IDLE_DRIFT_MS = 5000;

type Grid = { cols: number; rows: number; w: number; h: number };

/**
 * Decorative side-margin background (hero, footer): a grid of cursors that all turn to face the
 * visitor's pointer, with the nearest ones lit mint.
 * With no pointer over the hero (touch, idle) the target drifts for the
 * first 5s after load, then holds still. Honors prefers-reduced-motion:
 * no idle drift, cursors still face a real pointer.
 * DOM is updated through refs in rAF; React only re-renders on resize.
 */
export function CursorField() {
  const rootRef = useRef<HTMLDivElement>(null);
  const cursorRefs = useRef<(HTMLSpanElement | null)[]>([]);
  /** Last mouse position in client coords; survives grid re-measures. */
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  /** When idle drift began; kept across grid re-measures so they don't restart it. */
  const driftStartRef = useRef<number | null>(null);
  /**
   * Height used for the idle target, fixed at the first measure. The field's
   * height changes with its content (e.g. product-preview tabs); a target that
   * scaled with it would re-aim every cursor on each change.
   */
  const anchorHeightRef = useRef<number | null>(null);
  const [grid, setGrid] = useState<Grid | null>(null);

  // Size the grid to the container.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      const cols = Math.max(4, Math.round(w / SPACING));
      // Fixed pixel pitch from the top: a height change only adds/removes rows at the
      // bottom instead of stretching every row (which made the cursors jump).
      const rows = Math.max(3, Math.ceil(h / SPACING));
      anchorHeightRef.current ??= h;
      setGrid((g) => (g && g.cols === cols && g.rows === rows && g.w === w && g.h === h ? g : { cols, rows, w, h }));
    });
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  // Pointer tracking + render loop.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !grid) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { cols, rows, w, h } = grid;
    const cellW = w / cols;
    const cellH = SPACING;
    const anchorH = Math.min(h, anchorHeightRef.current ?? h);

    let visible = true;
    let frame = 0;
    driftStartRef.current ??= performance.now();
    const start = driftStartRef.current;

    /** Mouse position relative to the field, or null when it is outside. */
    const mouseInField = () => {
      const p = pointerRef.current;
      if (!p) return null;
      const rect = root.getBoundingClientRect();
      const x = p.x - rect.left;
      const y = p.y - rect.top;
      return x >= 0 && y >= 0 && x <= rect.width && y <= rect.height ? { x, y } : null;
    };

    const paint = (target: { x: number; y: number }) => {
      for (let i = 0; i < cols * rows; i++) {
        const el = cursorRefs.current[i];
        if (!el) continue;
        const cx = ((i % cols) + 0.5) * cellW;
        const cy = (Math.floor(i / cols) + 0.5) * cellH;
        const dx = target.x - cx;
        const dy = target.y - cy;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI + ICON_OFFSET_DEG;
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / HOT_RADIUS);
        el.style.transform = `translate(-50%, -50%) rotate(${angle}deg) scale(${1 + near * 0.35})`;
        if (near > 0) el.dataset.hot = '';
        else delete el.dataset.hot;
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      frame = 0;
      const mouse = mouseInField();
      if (mouse) {
        paint(mouse);
        return;
      }
      if (reduceMotion) {
        paint({ x: w / 2, y: anchorH / 2 });
        return;
      }
      const elapsed = Math.min(now - start, IDLE_DRIFT_MS);
      const t = elapsed / 4000;
      paint({ x: w / 2 + Math.cos(t) * w * 0.32, y: anchorH / 2 + Math.sin(t * 2) * anchorH * 0.28 });
      if (visible && elapsed < IDLE_DRIFT_MS) schedule();
    };

    const onMove = (e: PointerEvent) => {
      pointerRef.current = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
      schedule();
    };
    const onLeave = () => {
      pointerRef.current = null;
      schedule();
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    });
    io.observe(root);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    // The page may scroll inside a container: capture scroll from any element.
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    schedule();

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', schedule, { capture: true });
      io.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [grid]);

  const count = grid ? grid.cols * grid.rows : 0;

  return (
    <div ref={rootRef} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {grid &&
        Array.from({ length: count }, (_, i) => (
          <span
            key={`${grid.cols}-${i}`}
            ref={(el) => {
              cursorRefs.current[i] = el;
            }}
            className="absolute text-ink/12 transition-colors duration-150 data-hot:text-primary motion-reduce:transition-none"
            style={{
              left: `${((i % grid.cols) + 0.5) * (100 / grid.cols)}%`,
              top: `${(Math.floor(i / grid.cols) + 0.5) * SPACING}px`,
            }}
          >
            <MousePointer2 className="size-4" strokeWidth={1.75} fill="currentColor" />
          </span>
        ))}
    </div>
  );
}
