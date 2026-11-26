'use client';

import { Fragment, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';

/** Words in the "ink front": the band that is mid-fill, shown in deep mint. */
const FRONT = 4;

/** Tilt (deg) of each sticker in the row under the paragraph. */
const stickerTilts = [-4, 3, -3] as const;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Manifesto: one big paragraph that fills word by word as you scroll —
 * unread words are pale mint, a short band of deep-mint words leads the way,
 * read words turn ink. When the last word lands, three tilted mint stickers
 * pop in as a row under the text. Scrubbed to scroll (both directions); reduced motion
 * shows the finished state. Per-frame work only flips data attributes.
 */
export function Manifesto({ className }: { className?: string }) {
  const { manifesto } = useLandingContent();
  const words = manifesto.text.split(/\s+/).filter(Boolean);
  const count = words.length;

  const boxRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const geo = { top: 0, height: 1, vh: 1 };
    let frame = 0;
    let lastLit = -1;

    const measure = () => {
      geo.top = box.getBoundingClientRect().top + window.scrollY;
      geo.height = box.offsetHeight;
      geo.vh = window.innerHeight;
    };

    const render = () => {
      frame = 0;
      // Fill runs from the paragraph's top at 80% of the viewport to its bottom at 60%.
      const start = geo.top - geo.vh * 0.8;
      const end = geo.top + geo.height - geo.vh * 0.6;
      const p = reduce.matches ? 1 : clamp01((window.scrollY - start) / Math.max(1, end - start));
      const lit = Math.round(p * (count + FRONT));
      if (lit === lastLit) return;
      lastLit = lit;
      wordRefs.current.forEach((el, i) => {
        if (el) el.dataset.state = i < lit - FRONT ? 'read' : i < lit ? 'front' : 'unread';
      });
      box.dataset.done = lit >= count + FRONT ? 'true' : 'false';
    };

    const kick = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const onResize = () => {
      measure();
      lastLit = -1;
      render();
    };

    onResize();
    const ro = new ResizeObserver(onResize);
    ro.observe(document.body);
    window.addEventListener('scroll', kick, { passive: true });
    reduce.addEventListener('change', onResize);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('scroll', kick);
      reduce.removeEventListener('change', onResize);
    };
  }, [count]);

  return (
    <section aria-labelledby="manifesto-title" className={cn('px-gutter py-section', className)}>
      <div className="mx-auto max-w-6xl text-center">
        <h2
          id="manifesto-title"
          className="font-display text-small font-semibold tracking-[0.12em] text-ink uppercase"
        >
          {manifesto.eyebrow}
        </h2>

        <div ref={boxRef} data-done="false" className="group/manifesto relative mt-8 md:mt-12">
          <p className="font-display text-fluid-section leading-[1.15] font-semibold tracking-[-0.015em] text-balance">
            {words.map((word, i) => (
              <Fragment key={i}>
                <span
                  ref={(el) => {
                    wordRefs.current[i] = el;
                  }}
                  data-state="unread"
                  className="text-primary/45 transition-colors duration-200 data-[state=front]:text-mint-deep data-[state=read]:text-ink motion-reduce:transition-none"
                >
                  {word}
                </span>
                {i < count - 1 ? ' ' : null}
              </Fragment>
            ))}
          </p>

          {/* Stickers: a row under the paragraph (never over the words); pop on
              once the paragraph is fully read; decorative. */}
          <ul aria-hidden className="pointer-events-none mt-8 flex flex-wrap justify-center gap-3 md:mt-10 md:gap-5">
            {manifesto.stickers.map((label, i) => {
              const tilt = stickerTilts[i % stickerTilts.length];
              return (
                <li
                  key={label}
                  className="scale-0 opacity-0 transition-[scale,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-data-[done=true]/manifesto:scale-100 group-data-[done=true]/manifesto:opacity-100 motion-reduce:transition-none"
                  style={{
                    rotate: `${tilt}deg`,
                    transitionDelay: `${i * 110}ms`,
                  }}
                >
                  <span className="inline-block rounded-box bg-primary px-4 py-2 font-display text-small font-semibold whitespace-nowrap text-ink md:px-5 md:text-body">
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
