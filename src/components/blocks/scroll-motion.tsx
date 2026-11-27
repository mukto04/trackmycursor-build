'use client';

import { Fragment, useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const motionDisabled = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    window.matchMedia('(max-width: 1439px)').matches);

type ProgressRange = {
  /** Viewport fraction where the element's top starts the run (progress 0). */
  start?: number;
  /** Viewport fraction where the element's top ends the run (progress 1). */
  end?: number;
};

/**
 * Writes `--progress` (0..1) onto the element as it scrolls through the
 * viewport. rAF-throttled, no React re-renders. Reduced motion pins it to 1.
 */
function useScrollProgress<T extends HTMLElement>({ start = 0.9, end = 0.3 }: ProgressRange = {}) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;

    const sync = () => {
      cleanup?.();
      cleanup = undefined;
      if (motionDisabled()) {
        el.style.setProperty('--progress', '1');
        return;
      }

      let frame = 0;
      const update = () => {
        frame = 0;
        const vh = window.innerHeight;
        const top = el.getBoundingClientRect().top;
        const p = (vh * start - top) / (vh * (start - end));
        el.style.setProperty('--progress', Math.min(1, Math.max(0, p)).toFixed(4));
      };
      const onScroll = () => {
        if (!frame) frame = requestAnimationFrame(update);
      };

      update();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      cleanup = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
      };
    };

    sync();
    desktopMq.addEventListener('change', sync);
    reduceMq.addEventListener('change', sync);
    return () => {
      cleanup?.();
      desktopMq.removeEventListener('change', sync);
      reduceMq.removeEventListener('change', sync);
    };
  }, [start, end]);

  return ref;
}

type ScrollProgressProps = ProgressRange & {
  as?: ElementType;
  /** Opt into the corner fly-in effect (see `[data-fly]` in brand.css). */
  'data-fly'?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

/** Element whose `--progress` tracks its scroll position. Children read it in CSS. */
export function ScrollProgress({
  as: Tag = 'div',
  start,
  end,
  className,
  style,
  children,
  'data-fly': fly,
}: ScrollProgressProps) {
  const ref = useScrollProgress<HTMLElement>({ start, end });
  return (
    <Tag ref={ref} data-fly={fly || undefined} className={className} style={style}>
      {children}
    </Tag>
  );
}

type ScrollTitleProps = ProgressRange & {
  as?: ElementType;
  id?: string;
  text: string;
  className?: string;
};

/**
 * Heading whose words light up one by one as it scrolls into view.
 * The full text stays in the DOM as plain words, so it reads normally.
 */
export function ScrollTitle({ as: Tag = 'h2', id, text, className, start = 0.85, end = 0.25 }: ScrollTitleProps) {
  const ref = useScrollProgress<HTMLElement>({ start, end });
  const words = text.split(/\s+/).filter(Boolean);

  return (
    <Tag ref={ref} id={id} className={className} style={{ '--n': words.length } as CSSProperties}>
      {words.map((word, i) => (
        <Fragment key={i}>
          <span data-scroll-word style={{ '--i': i } as CSSProperties}>
            {word}
          </span>
          {i < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </Tag>
  );
}

type RevealProps = {
  as?: ElementType;
  /** Stagger delay in ms. */
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

/** Fades + lifts its content in once, the first time it enters the viewport. */
export function Reveal({ as: Tag = 'div', delay = 0, className, style, children }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  // 'idle' on the server so no-JS renders visible; client flips to 'pending' then 'shown'.
  const [state, setState] = useState<'idle' | 'pending' | 'shown'>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el || motionDisabled() || !('IntersectionObserver' in window)) return;

    // Already on screen at mount (e.g. reload mid-page): show without animating.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.9 && rect.bottom > 0) return;

    setState('pending');
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState('shown');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      data-reveal={state}
      className={cn(className)}
      style={{ ...style, '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
