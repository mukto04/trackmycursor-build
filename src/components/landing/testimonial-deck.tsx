'use client';

import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { testimonialsArePlaceholders } from './content';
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
  const items = testimonialsContent.items;
  const count = items.length;

  const trackRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const touchStartX = useRef<number | null>(null);
  const [active, setActive] = useState(0);
  const [slide, setSlide] = useState(0);
  const goSlide = (delta: number) => setSlide((s) => (s + delta + count) % count);

  useEffect(() => {
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;

    const sync = () => {
      cleanup?.();
      cleanup = undefined;
      if (!desktopMq.matches) return;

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
            const p = Math.min(1, -d);
            y = -p * 130;
            rotate = -p * 10;
            opacity = 1 - clamp01((p - 0.6) / 0.4);
          } else {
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
      cleanup = () => {
        cancelAnimationFrame(frame);
        ro.disconnect();
        window.removeEventListener('scroll', kick);
        reduce.removeEventListener('change', onResize);
      };
    };

    sync();
    desktopMq.addEventListener('change', sync);
    return () => {
      cleanup?.();
      desktopMq.removeEventListener('change', sync);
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
      {/* Mobile to <1440px: horizontal scroll cards on phones & >1200px, 1-card slider on 640-1200px. */}
      <div className="on-accent rounded-box bg-primary py-10 text-ink sm:py-14 min-[1440px]:hidden">
        <div className="px-gutter sm:max-[1201px]:flex sm:max-[1201px]:items-center sm:max-[1201px]:justify-between sm:max-[1201px]:gap-4">
          <h2 className="font-display text-fluid-section leading-[1.08] font-extrabold tracking-[-0.025em] text-ink">
            {testimonialsContent.title}
          </h2>

          {/* Slider controls (640-1200px) */}
          <div className="hidden items-center sm:max-[1201px]:flex">
            <button
              type="button"
              onClick={() => goSlide(-1)}
              aria-label={`Previous testimonial (${slide + 1} / ${count})`}
              className="surface-ink grid size-11 place-items-center rounded-s-box border border-ink/15 bg-card text-ink transition-colors duration-150 hover:bg-ink hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" strokeWidth={2.25} />
            </button>
            <span
              aria-live="polite"
              className="grid h-11 min-w-16 place-items-center border-y border-ink/15 bg-card/85 px-3 font-display text-caption font-bold text-ink tabular-nums"
            >
              {String(slide + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => goSlide(1)}
              aria-label={`Next testimonial (${slide + 1} / ${count})`}
              className="surface-ink grid size-11 place-items-center rounded-e-box border border-ink/15 bg-card text-ink transition-colors duration-150 hover:bg-ink hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" strokeWidth={2.25} />
            </button>
          </div>
        </div>

        <div
          className="mt-8 sm:max-[1201px]:px-gutter"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const dx = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) > 40) goSlide(dx < 0 ? 1 : -1);
          }}
        >
          <div className="sm:max-[1201px]:overflow-hidden sm:max-[1201px]:rounded-box">
            <div
              className="flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-gutter pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:max-[1201px]:translate-x-[calc(var(--slide)*-100%)] sm:max-[1201px]:gap-0 sm:max-[1201px]:overflow-visible sm:max-[1201px]:px-0 sm:max-[1201px]:pb-0 sm:max-[1201px]:transition-transform sm:max-[1201px]:duration-400 sm:max-[1201px]:ease-[cubic-bezier(0.22,1,0.36,1)] rtl:sm:max-[1201px]:translate-x-[calc(var(--slide)*100%)] motion-reduce:transition-none"
              style={{ '--slide': slide } as CSSProperties}
            >
              {items.map((t, i) => (
                <figure
                  key={i}
                  className="m-0 flex shrink-0 snap-start flex-col justify-between rounded-box border border-ink/10 bg-card p-6 text-foreground max-sm:w-[85vw] max-sm:max-w-[24rem] sm:max-[1201px]:w-full sm:max-[1201px]:max-w-none sm:max-[1201px]:p-9 min-[1201px]:w-[23rem] min-[1201px]:p-7"
                >
                  <div>
                    <span aria-hidden className="mb-4 block h-1 w-8 rounded-box bg-primary" />
                    <p className="font-display text-fluid-card leading-[1.18] font-extrabold tracking-[-0.02em] text-balance text-foreground sm:max-[1201px]:text-fluid-xl">
                      {t.headline}
                    </p>
                    <blockquote className="m-0 mt-3.5">
                      <p className="text-body leading-relaxed text-pretty text-foreground/80 sm:max-[1201px]:max-w-[60ch] sm:max-[1201px]:text-subtitle">
                        {t.quote}
                      </p>
                    </blockquote>
                  </div>
                  <figcaption className="mt-6 flex items-center gap-3 border-t border-line pt-4">
                    {t.avatar ? (
                      <Image
                        src={t.avatar}
                        alt=""
                        width={96}
                        height={96}
                        unoptimized
                        className="size-11 shrink-0 rounded-box object-cover object-top sm:max-[1201px]:size-12"
                      />
                    ) : (
                      <span
                        aria-hidden
                        className="grid size-11 shrink-0 place-items-center rounded-box bg-mint-wash font-display text-small font-bold text-mint-deep sm:max-[1201px]:size-12"
                      >
                        {initials(t.name)}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate font-display text-small font-bold text-foreground">
                        {t.name}
                      </span>
                      <span className="block truncate text-caption text-muted-foreground">{t.role}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          {/* Slider dots (640-1200px) */}
          <div className="mt-4 hidden items-center justify-center gap-1.5 sm:max-[1201px]:flex">
            {items.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSlide(i)}
                aria-label={`${i + 1} / ${count}: ${t.name}`}
                aria-current={i === slide ? 'true' : undefined}
                className="grid h-8 place-items-center px-1 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span
                  className={
                    i === slide
                      ? 'block h-1.5 w-8 rounded-box bg-ink transition-[width,background-color] duration-200'
                      : 'block h-1.5 w-3 rounded-box bg-ink/30 transition-[width,background-color] duration-200 hover:bg-ink/55'
                  }
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* >=1440px: Track is transparent; the mint panel itself is the pinned, viewport-sized frame
          (below the floating header, inset at the bottom), so it reads as one block on screen. */}
      <div
        ref={trackRef}
        className="hidden min-[1440px]:block"
        style={{ height: `calc(${count - 1} * ${SEGMENT_SVH}svh + ${TAIL_SVH}svh + 100svh)` }}
      >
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
                    className="size-14 shrink-0 rounded-box object-cover object-top lg:size-[min(8rem,16vh)]"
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
