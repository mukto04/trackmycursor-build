'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/** Time each line stays before the next slides in. */
const STEP_MS = 2600;

type HeroTickerProps = {
  /** First line (e.g. "Desktop time tracker"). Every line gets the mint square marker. */
  eyebrow: string;
  /** Following lines (assurances). */
  items: string[];
  className?: string;
};

/**
 * Hero eyebrow that auto-rotates through the eyebrow and the assurances in one
 * line: the current line slides up and out while the next slides up into place.
 * All lines share one grid cell, so the box is as wide as the longest line and
 * nothing around it shifts. Pauses on hover/focus; with reduced motion it does
 * not rotate. Screen readers get the full list once (the animation is aria-hidden).
 */
export function HeroTicker({ eyebrow, items, className }: HeroTickerProps) {
  const lines = [eyebrow, ...items];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    // Media query is only readable after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (paused || reduced || lines.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % lines.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [paused, reduced, lines.length]);

  const prev = (index - 1 + lines.length) % lines.length;

  return (
    <div
      className={cn('inline-flex', className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <ul className="sr-only">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <span aria-hidden className="grid overflow-hidden">
        {lines.map((line, i) => {
          const state = i === index ? 'current' : i === prev ? 'leaving' : 'waiting';
          return (
            <span
              key={line}
              className={cn(
                'col-start-1 row-start-1 inline-flex max-w-full items-center justify-center gap-2 justify-self-center whitespace-nowrap max-sm:text-[0.8125rem] max-sm:tracking-normal',
                'font-display text-small font-semibold tracking-wide text-ink uppercase',
                'transition-[translate,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                state === 'current' && 'translate-y-0 opacity-100',
                state === 'leaving' && '-translate-y-full opacity-0',
                // Waiting lines jump back below without animating through view.
                state === 'waiting' && 'translate-y-full opacity-0 transition-none',
              )}
            >
              <span className="size-1.5 shrink-0 bg-primary" />
              {line}
            </span>
          );
        })}
      </span>
    </div>
  );
}
