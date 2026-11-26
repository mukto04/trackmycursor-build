'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { testimonials, testimonialsArePlaceholders } from './content';
import { useLandingContent } from './landing-content';
import { scrollToY } from './smooth-scroll';

/** Scroll (svh) per testimonial hand-off, share spent moving, and rest after the last. */
const SEGMENT_SVH = 70;
const MOVE_SHARE = 0.5;
const TAIL_SVH = 35;

/** Resting tilt per card in the pile, so the deck looks hand-stacked. */
const TILTS = [-5, 4, -2.5, 6, -3.5];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/**
 * Testimonial deck: a full-bleed mint block with a pinned pile of cards. The
 * front card is straight; the ones under it sit at hand-stacked angles, each
 * with an inner rule so the edges read as separate cards. Each stretch of
 * scroll rests on a quote, then flings the front card up and away and the
 * next one straightens into place. A dash rail on the end side marks the
 * position (click to jump). Card: big mint headline, then avatar + name +
 * role on the start side and the quote on the end side.
 * Placeholder data renders in development only: never ship invented quotes.
 */
export function TestimonialDeck() {
  const { testimonialsContent } = useLandingContent();
  const items = testimonials;
  const count = items.length;

  const trackRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const geo = { top: 0, trackY: 0, range: 1 };
    let frame = 0;

    const measure = () => {
      const track = trackRef.current;
      const sticky = stickyRef.current;
      if (!track || !sticky) return;
      geo.top = parseFloat(getComputedStyle(sticky).top) || 0;
      geo.trackY = track.getBoundingClientRect().top + window.scrollY;
      geo.range = Math.max(1, track.offsetHeight - sticky.offsetHeight - (TAIL_SVH / 100) * window.innerHeight);
    };

    const render = () => {
      frame = 0;
      const t = clamp01((window.scrollY + geo.top - geo.trackY) / geo.range) * (count - 1);
      const step = Math.min(count - 2, Math.floor(t));
      const hold = (1 - MOVE_SHARE) / 2;
      const move = clamp01((t - step - hold) / MOVE_SHARE);
      const pos = reduce.matches ? Math.round(t) : step + smoothstep(move);

      cardRefs.current.forEach((el, i) => {
        if (!el) return;
        const d = i - pos;
        let y = 0;
        let rotate = 0;
        let scale = 1;
        let opacity = 1;
        if (d < 0) {
          // Flung: up and away with a twist, fading at the end.
          const p = Math.min(1, -d);
          y = -p * 130;
          rotate = -p * 10;
          opacity = 1 - clamp01((p - 0.6) / 0.4);
        } else {
          // In the pile: straightens as it reaches the front.
          const depth = Math.min(d, 3);
          rotate = TILTS[i % TILTS.length] * Math.min(depth, 1);
          scale = 1 - depth * 0.025;
          y = depth * 1.5;
          opacity = clamp01(3.5 - d);
        }
        el.style.zIndex = String(d < 0 ? 200 : 100 - Math.round(d * 10));
        el.style.transform = `translate3d(-50%, calc(-50% + ${y.toFixed(3)}%), 0) rotate(${rotate.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
      });
      const index = Math.round(pos);
      setActive((prev) => (prev === index ? prev : index));
    };

    const kick = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const onResize = () => {
      measure();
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

  const goTo = (i: number) => {
    const track = trackRef.current;
    const sticky = stickyRef.current;
    if (!track || !sticky) return;
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const start = track.getBoundingClientRect().top + window.scrollY - top;
    const range = track.offsetHeight - sticky.offsetHeight - (TAIL_SVH / 100) * window.innerHeight;
    scrollToY(start + (i / Math.max(1, count - 1)) * range);
  };

  if (count === 0 || (testimonialsArePlaceholders && process.env.NODE_ENV === 'production')) return null;

  return (
    <section aria-labelledby="testimonial-deck-title" className="px-2 py-section sm:px-gutter">
      {/* Track is transparent; the mint panel itself is the pinned, viewport-sized frame
          (below the floating header, inset at the bottom), so it reads as one block on screen. */}
      <div ref={trackRef} style={{ height: `calc(${count - 1} * ${SEGMENT_SVH}svh + ${TAIL_SVH}svh + 100svh)` }}>
        <div
          ref={stickyRef}
          className="on-accent sticky top-[5rem] h-[calc(100svh-6rem)] min-h-[30rem] overflow-hidden rounded-box bg-primary text-ink sm:top-[5.25rem] sm:h-[calc(100svh-6.5rem)]"
        >
          {/* Section title, pinned in the panel's top-start corner. */}
          <h2
            id="testimonial-deck-title"
            className="absolute start-6 top-8 z-[300] font-display text-[clamp(1.75rem,1rem+2.4vw,3.25rem)] leading-none font-extrabold tracking-[-0.025em] text-ink sm:start-12 sm:top-12 lg:start-16 lg:top-14"
          >
            {testimonialsContent.title}
          </h2>

          {items.map((t, i) => (
            <figure
              key={i}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              aria-hidden={i !== active || undefined}
              className="absolute top-[calc(50%+2.75rem)] left-1/2 m-0 flex max-h-[calc(100%-11rem)] w-[min(calc(100%-4.5rem),64rem)] flex-col justify-center overflow-hidden rounded-box bg-card p-6 will-change-transform sm:w-[min(calc(100%-7rem),64rem)] sm:p-10 lg:p-14"
              style={{
                transform: `translate3d(-50%, -50%, 0) rotate(${i === 0 ? 0 : TILTS[i % TILTS.length]}deg)`,
                zIndex: 100 - i * 10,
              }}
            >
              {/* Inner rule: makes the stacked edges read as separate cards. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-2 rounded-box border border-primary/50"
              />
              {/* Layout: headline full width; below it (lg) a 2-col grid, person on
                  the start side, quote on the end side, both top-aligned, so every
                  card lines up the same whatever the quote length. Phones stack:
                  headline, quote, person. */}
              <div className="relative grid gap-6 lg:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] lg:items-start lg:gap-x-12 lg:gap-y-10">
                <p className="font-display text-[clamp(1.5rem,0.6rem+min(2.8vw,4.5vh),3.5rem)] leading-[1.04] font-extrabold tracking-[-0.02em] text-balance text-mint-deep lg:col-span-2">
                  {t.headline}
                </p>
                <blockquote className="m-0 lg:col-start-2 lg:row-start-2">
                  <p className="max-w-[48ch] text-subtitle leading-relaxed text-pretty text-mint-deep/90 lg:text-[clamp(1.125rem,0.9rem+0.6vw,1.5rem)]">
                    {t.quote}
                  </p>
                </blockquote>
              <figcaption className="flex items-center gap-4 lg:col-start-1 lg:row-start-2 lg:flex-col lg:items-center lg:text-center">
                {t.avatar ? (
                  <Image
                    src={t.avatar}
                    alt=""
                    width={128}
                    height={128}
                    unoptimized
                    className="size-14 shrink-0 rounded-box object-cover lg:size-[min(8rem,16vh)]"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="grid size-14 shrink-0 place-items-center rounded-box bg-mint-wash font-display text-subtitle font-bold text-mint-deep lg:size-[min(8rem,16vh)] lg:text-fluid-xl"
                  >
                    {initials(t.name)}
                  </span>
                )}
                <span>
                  <span className="block font-display text-body font-bold text-mint-deep lg:text-subtitle">
                    {t.name}
                  </span>
                  <span className="block text-small text-mint-deep/80">{t.role}</span>
                </span>
              </figcaption>
              </div>
            </figure>
          ))}

          {/* Position rail: one dash per quote, the active one long. */}
          <ol className="absolute end-3 top-1/2 z-[250] flex -translate-y-1/2 flex-col items-end sm:end-6">
            {items.map((t, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`${i + 1} / ${count}: ${t.name}`}
                  aria-current={i === active ? 'true' : undefined}
                  className="group/dash grid h-6 w-11 place-items-center justify-items-end focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <span
                    className={
                      i === active
                        ? 'block h-0.5 w-9 bg-ink transition-[width] duration-200'
                        : 'block h-0.5 w-4 bg-ink/40 transition-[width] duration-200 group-hover/dash:w-6'
                    }
                  />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
