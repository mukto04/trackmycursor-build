'use client';

import { DeferredImage, usePageSettled } from '@/components/blocks/deferred-image';
import { Activity, AppWindow, CalendarDays, Camera, LayoutDashboard, LineChart, Radio, type LucideIcon } from 'lucide-react';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode, type Ref } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
import { cn } from '@/lib/utils';
import { staticVariantLoader } from './static-variant-loader';
import type { PreviewTab, PreviewTabId } from './content';
import { useLandingContent } from './landing-content';
import { isSmoothScrolling, scrollToY } from './smooth-scroll';
import dynamic from 'next/dynamic';

const tabIcons: Record<PreviewTabId, LucideIcon> = {
  overview: LayoutDashboard,
  activity: Activity,
  timeline: LineChart,
  liveView: Radio,
  timesheets: CalendarDays,
  screenshots: Camera,
  apps: AppWindow,
};

/**
 * Coded mocks for tabs that have no screenshot in `previewTabs`. Lazy: every
 * tab ships an image today, so these chunks only load if an image is removed.
 */
const tabMocks: Partial<Record<PreviewTabId, ComponentType>> = {
  overview: dynamic(() => import('./overview-mock').then((m) => m.OverviewMock)),
  activity: dynamic(() => import('./activity-mock').then((m) => m.ActivityMock)),
  timesheets: dynamic(() => import('./timesheets-mock').then((m) => m.TimesheetsMock)),
  screenshots: dynamic(() => import('./screenshots-mock').then((m) => m.ScreenshotsMock)),
  apps: dynamic(() => import('./app-usage-mock').then((m) => m.AppUsageMock)),
};

/**
 * Scroll distance (in svh) for the hand-off from the hero copy to the statement:
 * the copy lifts and fades over the first half while the mint tide rises; the
 * statement settles in over the second half.
 */
const HERO_SVH = 50;

/** Scroll distance (in svh) the statement holds before the cards arrive. */
const HOLD_SVH = 20;

/** Scroll distance (in svh) for the intro: statement fades, tide drains, cards rise. */
const INTRO_SVH = 45;

/** Total lead-in before the card stack starts (in svh). */
const LEAD_SVH = HERO_SVH + HOLD_SVH + INTRO_SVH;

/** Scroll distance (in svh) spent on each module. */
const SEGMENT_SVH = 45;

/** Dealt cards visible behind the front one, and how far each steps up (% of card height). */
const STACK_VISIBLE = 2;
const STACK_STEP = 4.5;

/** Per-frame easing toward the real scroll position (lower = silkier, more lag). */
const SMOOTHING = 0.2;

/** Share of each segment spent moving (the rest is a rest stop on the module). */
const MOVE_SHARE = 0.65;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
/** Gentler ease: zero speed and acceleration at both ends. */
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Scroll-driven product preview under the hero.
 *
 * Everything is scrubbed by scroll (no timers), so it follows the wheel 1:1:
 * - Intro: the hero copy lifts and fades while a mint-wash tide rises and a
 *   big statement settles in mid-screen. Scrolling on, the statement fades,
 *   the tide drains and the module cards rise from below.
 *   Smoothness budget: per frame only `transform`/`opacity` on a few
 *   composited layers (tide, statement, hero copy, cards). No blur, no CSS
 *   custom properties, no SVG re-scaling; the crest roll is a CSS animation
 *   that is paused while the tide is hidden.
 * - Pinned: a big card stack built from the bottom. The current module is the
 *   large front card; modules already seen sit behind it, each stepped up (top
 *   edge peeking over), smaller and darker. Each segment of scroll rests on a
 *   module, then the next card slides up from below and lands on top while
 *   the stack beneath sinks back one step.
 * - Below the stack, the module name rolls in step with it and five
 *   progress rules fill in turn. Clicking a rule scrolls to that module.
 *
 * Per-frame values go straight to the DOM (CSS var + styles via refs);
 * React re-renders only when the nearest module changes.
 * Every module is shown whole: screenshots letterbox on their backdrop, coded
 * mocks render at desktop width and scale down to fit the card.
 * Assets and alt text live in `previewTabs` (content.ts).
 */
export function ProductPreview({ intro }: { intro?: ReactNode }) {
  const { preview } = useLandingContent();
  const previewTabs = preview.tabs;
  const count = previewTabs.length;

  const trackRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const statementRef = useRef<HTMLHeadingElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const tideRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dimRefs = useRef<(HTMLDivElement | null)[]>([]);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const renderNowRef = useRef<(() => void) | null>(null);
  const [active, setActive] = useState(0);
  const settled = usePageSettled();

  /** Track geometry: where the pinned range starts (page Y) and how long it is. */
  const measure = useCallback(() => {
    const track = trackRef.current;
    const sticky = stickyRef.current;
    if (!track || !sticky) return null;
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const rect = track.getBoundingClientRect();
    const range = Math.max(1, rect.height - sticky.offsetHeight);
    return { top, rect, range, start: window.scrollY + rect.top - top };
  }, []);

  useEffect(() => {
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;

    const sync = () => {
      cleanup?.();
      cleanup = undefined;
      if (!desktopMq.matches) return;

      let frame = 0;
      let current = window.scrollY; // smoothed scroll position the scene is drawn at

      // Geometry is read once per resize, never inside the frame loop, so frames
      // only write transforms (no forced layout).
      const geo = { top: 0, trackY: 0, range: 1, vh: 1, stageH: 1 };
      const measureGeo = () => {
        const track = trackRef.current;
        const sticky = stickyRef.current;
        if (!track || !sticky) return;
        const cs = getComputedStyle(sticky);
        geo.top = parseFloat(cs.top) || 0;
        geo.trackY = track.getBoundingClientRect().top + window.scrollY;
        geo.range = Math.max(1, track.offsetHeight - sticky.offsetHeight);
        geo.vh = window.innerHeight;
        geo.stageH = cardRef.current?.offsetHeight ?? geo.vh;
      };

      const render = (y: number) => {
        const sticky = stickyRef.current;
        if (!sticky) return;
        const still = reduce.matches;
        const scrolled = y + geo.top - geo.trackY;
        const heroPx = (HERO_SVH / 100) * geo.vh;
        const holdPx = (HOLD_SVH / 100) * geo.vh;
        const introPx = (LEAD_SVH / 100) * geo.vh;
        const intro = clamp01((scrolled - heroPx - holdPx) / ((INTRO_SVH / 100) * geo.vh));
        const t = clamp01((scrolled - introPx) / Math.max(1, geo.range - introPx)) * (count - 1);
        const step = Math.min(count - 2, Math.floor(t));
        const hold = (1 - MOVE_SHARE) / 2;
        const move = clamp01((t - step - hold) / MOVE_SHARE);
        const pos = still ? Math.round(t) : step + smootherstep(move);

        const leave = still ? (scrolled > heroPx * 0.25 ? 1 : 0) : smoothstep(clamp01(scrolled / (heroPx * 0.5)));

        const appear = still ? (scrolled > heroPx * 0.5 ? 1 : 0) : smootherstep(clamp01((scrolled - heroPx * 0.4) / (heroPx * 0.6)));
        const vanish = still ? (intro > 0.4 ? 1 : 0) : smootherstep(clamp01(intro / 0.55));
        const statement = statementRef.current;
        if (statement) {
          const shown = appear * (1 - vanish);
          const scale = still ? 1 : 1 + (1 - appear) * 0.12 + vanish * 0.18;
          statement.style.opacity = shown.toFixed(3);
          statement.style.visibility = shown > 0.001 ? 'visible' : 'hidden';
          statement.style.transform = `translate3d(0, 0, 0) scale(${scale.toFixed(4)})`;
        }

        const backdrop = backdropRef.current;
        const tide = tideRef.current;
        if (backdrop && tide) {
          const rise = still ? 1 : smootherstep(clamp01((scrolled - heroPx * 0.15) / (heroPx * 0.85 + holdPx * 0.6)));
          const drain = still ? (intro > 0.4 ? 1 : 0) : smootherstep(clamp01(intro / 0.85));
          const level = rise * (1 - drain);
          tide.style.transform = `translate3d(0, calc(${(1 - level).toFixed(4)} * (100% + var(--crest))), 0)`;
          const on = level > 0.001;
          if ((backdrop.dataset.on === 'true') !== on) {
            backdrop.dataset.on = String(on);
            backdrop.style.visibility = on ? 'visible' : 'hidden';
          }
        }

        const introEl = introRef.current;
        if (introEl) {
          introEl.style.opacity = (1 - leave).toFixed(3);
          introEl.style.visibility = leave >= 1 ? 'hidden' : 'visible';
          introEl.style.pointerEvents = leave > 0.3 ? 'none' : '';
          introEl.style.transform = still ? '' : `translate3d(0, ${(-leave * 0.12 * geo.vh).toFixed(1)}px, 0)`;
        }

        const caption = captionRef.current;
        if (caption) {
          const shown = clamp01((intro - 0.75) / 0.25);
          caption.style.opacity = shown.toFixed(3);
          caption.style.visibility = shown > 0 ? 'visible' : 'hidden';
        }

        const centre = Math.min(Math.max(pos, 0), STACK_VISIBLE) * STACK_STEP * 0.5;
        panelRefs.current.forEach((el, i) => {
          if (!el) return;
          const d = i - pos;
          const offstage = d >= 1 || d <= -(STACK_VISIBLE + 0.5);
          if (offstage) {
            if (el.dataset.off !== '1') {
              el.dataset.off = '1';
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
            }
            return;
          }
          if (el.dataset.off === '1') {
            el.dataset.off = '';
            el.style.visibility = 'visible';
          }
          const lift = still ? (intro > 0.4 ? 1 : 0) : smoothstep(clamp01((intro - 0.3) / 0.5));
          const rise = (1 - lift) * geo.stageH * 0.9;
          let y = 0;
          let scale = 1;
          let tilt = (1 - lift) * 3;
          let opacity = clamp01(lift * 1.6);
          let dim = 0;
          if (d > 0) {
            const p = Math.min(1, d);
            y = p * 130;
            tilt += p * 4;
            opacity = d >= 1 ? 0 : opacity;
          } else {
            const whole = Math.floor(-d);
            const part = -d - whole;
            const depth = Math.min(whole + smoothstep(clamp01((part - 0.55) / 0.45)), STACK_VISIBLE + 1);
            y = -depth * STACK_STEP;
            scale = 1 - depth * 0.055;
            dim = Math.min(depth * 0.18, 0.54);
            // Cards behind sit straight and centred: a neat deck of devices, no alternating tilt.
            opacity *= clamp01(STACK_VISIBLE + 0.5 + d);
          }
          el.style.zIndex = String(100 + i);
          el.style.transform = `translate3d(-50%, calc(-50% + ${(y + centre).toFixed(3)}% + ${rise.toFixed(2)}px), 0) rotate(${tilt.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
          el.style.opacity = opacity.toFixed(3);
          const shade = dimRefs.current[i];
          if (shade) shade.style.opacity = dim.toFixed(3);
        });
        barRefs.current.forEach((el, i) => {
          if (el) el.style.transform = `scaleX(${clamp01(pos - i + 1).toFixed(4)})`;
        });

        const index = Math.round(pos);
        setActive((prev) => (prev === index ? prev : index));
      };

      const tick = () => {
        const target = window.scrollY;
        const diff = target - current;
        current = reduce.matches || isSmoothScrolling() || Math.abs(diff) < 0.3 ? target : current + diff * SMOOTHING;
        render(current);
        frame = current === target ? 0 : requestAnimationFrame(tick);
      };
      const kick = () => {
        if (!frame) frame = requestAnimationFrame(tick);
      };
      const onResize = () => {
        measureGeo();
        current = window.scrollY;
        render(current);
      };

      onResize();
      renderNowRef.current = onResize;
      const ro = new ResizeObserver(onResize);
      if (trackRef.current) ro.observe(trackRef.current);
      if (cardRef.current) ro.observe(cardRef.current);
      window.addEventListener('scroll', kick, { passive: true });
      window.addEventListener('resize', onResize);
      reduce.addEventListener('change', onResize);
      cleanup = () => {
        renderNowRef.current = null;
        cancelAnimationFrame(frame);
        ro.disconnect();
        window.removeEventListener('scroll', kick);
        window.removeEventListener('resize', onResize);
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

  useIsomorphicLayoutEffect(() => {
    renderNowRef.current?.();
  }, [preview]);

  const goTo = (index: number) => {
    const m = measure();
    if (!m) return;
    const introPx = (LEAD_SVH / 100) * window.innerHeight;
    scrollToY(m.start + introPx + (index / (count - 1)) * (m.range - introPx));
  };

  return (
    <div
      ref={trackRef}
      style={{ height: `calc(${count} * ${SEGMENT_SVH}svh + ${LEAD_SVH}svh + 100svh)` }}
    >
      <section
        ref={stickyRef}
        aria-label={preview.label}
        className="sticky top-[4.5rem] flex h-[calc(100svh-5.5rem)] min-h-[34rem] flex-col gap-3 sm:top-[4.75rem] sm:h-[calc(100svh-5.75rem)] sm:gap-4"
      >
        {/* Hero copy: first layer of the pinned stage, leaves as the statement arrives. */}
        {intro && (
          <div ref={introRef} className="absolute inset-0 z-[210] flex flex-col items-center justify-center will-change-[transform,opacity]">
            {intro}
          </div>
        )}

        {/* Backdrop behind the statement: soft mint-wash tide that rises with scroll. */}
        <WaterBackdrop ref={backdropRef} tideRef={tideRef} />

        {/* Statement: pinned over the stage; settles in, holds, fades as the cards arrive. */}
        <div className="pointer-events-none absolute inset-0 z-[200] grid place-items-center px-gutter">
          <h2
            ref={statementRef}
            style={{ opacity: 0, visibility: 'hidden' }}
            className="max-w-[14ch] text-center font-display text-fluid-h1 leading-[1.04] font-extrabold tracking-[-0.025em] text-balance text-ink will-change-[transform,opacity]"
          >
            {preview.statement}
          </h2>
        </div>

        {/* Stack stage: full-bleed; clips cards waiting below. */}
        <div ref={cardRef} className="relative min-h-0 flex-1 overflow-hidden">
          {previewTabs.map((tab, i) => (
            <div
              key={tab.id}
              ref={(el) => {
                panelRefs.current[i] = el;
              }}
              inert={i !== active}
              aria-hidden={i !== active || undefined}
              className="absolute top-1/2 left-1/2 aspect-[1800/1381] max-h-[calc(100%-8rem)] w-[min(96vw,76rem)] origin-top will-change-transform md:w-[min(74vw,76rem)]"
              style={{
                zIndex: count - i,
                transform: i === 0 ? 'translate(-50%, -50%)' : `translate(calc(-50% + ${i * 100}vw), -50%)`,
                opacity: 0, // revealed by the intro wave
              }}
            >
              <PreviewPanel tab={tab} bare />
              {/* Dims side cards; fades out as a card reaches the centre. Masked to the
                  device image so only the tablet dims, not an empty rectangle. */}
              <div
                ref={(el) => {
                  dimRefs.current[i] = el;
                }}
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-background"
                style={{
                  opacity: 0,
                  // Mask only needs the silhouette: smallest variant, once the page settles.
                  ...(tab.image && settled && {
                    maskImage: `url(${staticVariantLoader({ src: tab.image.src, width: 640 })})`,
                    maskSize: 'contain',
                    maskPosition: 'center',
                    maskRepeat: 'no-repeat',
                  }),
                }}
              />
            </div>
          ))}
        </div>

        {/* Caption: one rounded tab bar. Each module is a pill whose background fills
            with mint as you scroll through it; the current one is outlined in ink.
            Icons only on phones. Click a pill to jump to that module. */}
        <div
          ref={captionRef}
          className="mx-auto flex w-full max-w-7xl shrink-0 justify-center px-gutter"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <span className="sr-only" aria-live="polite">
            {previewTabs[active].label}
          </span>
          <ol className="flex max-w-full items-center gap-1 overflow-x-auto rounded-box border border-line bg-card p-1.5 [scrollbar-width:none]">
            {previewTabs.map((tab, i) => (
              <li key={tab.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={tab.label}
                  aria-current={i === active ? 'step' : undefined}
                  className={cn(
                    'relative flex h-10 items-center gap-2 overflow-hidden rounded-box px-3.5 font-display text-small font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-4',
                    i === active ? 'text-ink ring-2 ring-ink ring-inset' : 'text-ink/60 hover:text-ink',
                  )}
                >
                  {/* Progress fill: sweeps across the pill as its module plays. */}
                  <span
                    ref={(el) => {
                      barRefs.current[i] = el;
                    }}
                    aria-hidden
                    className="absolute inset-0 origin-left rounded-box bg-primary/35 rtl:origin-right"
                    style={{ transform: i === 0 ? 'scaleX(1)' : 'scaleX(0)' }}
                  />
                  <span className="relative">
                    <Icon id={tab.id} />
                  </span>
                  <span aria-hidden className="relative hidden whitespace-nowrap md:inline">
                    {tab.label}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

/**
 * Plain, horizontally scrollable product preview strip for mobile to <1440px.
 * No scroll-based animations; each card keeps a crisp 16:10 aspect ratio.
 */
export function ProductPreviewCompact() {
  const { preview } = useLandingContent();
  const tabs = preview.tabs;
  const [selected, setSelected] = useState(0);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const stripRef = useRef<HTMLDivElement>(null);

  const scrollToCard = (index: number) => {
    setSelected(index);
    const strip = stripRef.current;
    const card = cardRefs.current[index];
    if (!strip || !card) return;
    // Scroll the strip only (scrollIntoView would also scroll the page vertically).
    // Rect delta works in both LTR and RTL (scrollLeft is negative in RTL).
    const s = strip.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    strip.scrollBy({
      left: c.left + c.width / 2 - (s.left + s.width / 2),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  // Swipe → tab: whichever card is most visible inside the strip is the active tab.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const ratios = new Map<Element, number>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => ratios.set(e.target, e.intersectionRatio));
        let best = -1;
        let bestRatio = 0;
        cardRefs.current.forEach((card, i) => {
          const r = card ? (ratios.get(card) ?? 0) : 0;
          if (r > bestRatio) {
            bestRatio = r;
            best = i;
          }
        });
        if (best >= 0) setSelected((prev) => (prev === best ? prev : best));
      },
      { root: strip, threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    cardRefs.current.forEach((card) => card && io.observe(card));
    return () => io.disconnect();
  }, [tabs.length]);

  return (
    <div aria-label={preview.label} className="bg-background pt-12 pb-6 sm:pt-14 sm:pb-8">
      <div className="px-gutter text-center">
        <h2 className="mx-auto max-w-[18ch] font-display text-fluid-section leading-[1.08] font-extrabold tracking-[-0.02em] text-balance text-ink">
          {preview.statement}
        </h2>
        <ol className="mx-auto mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:max-[1201px]:flex-nowrap sm:max-[1201px]:gap-1.5">
          {tabs.map((tab, i) => (
            <li key={tab.id} className="sm:max-[1201px]:shrink-0">
              <button
                type="button"
                onClick={() => scrollToCard(i)}
                aria-pressed={selected === i}
                className={cn(
                  'inline-flex h-10 items-center gap-2 rounded-box border px-3.5 font-display text-small font-semibold whitespace-nowrap transition-colors duration-150 sm:h-11 sm:px-4 sm:max-md:h-10 sm:max-md:gap-1.5 sm:max-md:px-2.5 sm:max-md:text-caption md:max-[1201px]:h-10 md:max-[1201px]:px-3.5 md:max-[1201px]:text-small',
                  selected === i
                    ? 'on-accent border-primary bg-primary text-ink'
                    : 'border-line bg-card text-ink/75 hover:border-line-strong hover:text-ink',
                )}
              >
                <Icon id={tab.id} />
                <span>{tab.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* Swipe strip at every width below 1440px: one card per swipe on tablet,
          a peek of the next card on phones and small desktops. */}
      <div
        ref={stripRef}
        className="relative mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-gutter pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:max-[1201px]:mx-auto sm:max-[1201px]:max-w-4xl"
      >
        {tabs.map((tab, i) => (
          <div
            key={tab.id}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className="w-[94vw] shrink-0 snap-center snap-always sm:max-[1201px]:w-full min-[1201px]:w-[44rem]"
          >
            {/* Device image straight on the page: no frame, no backdrop, no padding. */}
            <div
              className={cn(
                'relative w-full',
                !tab.image && 'aspect-[16/10] overflow-hidden rounded-box border border-line bg-muted',
              )}
              style={tab.image ? { aspectRatio: `${tab.image.width} / ${tab.image.height}` } : undefined}
            >
              <PreviewPanel tab={tab} bare={Boolean(tab.image)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Sine-like crest over 0–2880; an even period count makes both halves identical, so a -50% slide loops seamlessly. */
const WAVE_PERIODS = 6;
const WAVE_PATH = (() => {
  const half = 2880 / (WAVE_PERIODS * 2);
  let d = 'M0 32';
  for (let k = 0; k < WAVE_PERIODS * 2; k++) {
    const x = k * half;
    d += ` Q${x + half / 2} ${k % 2 ? 62 : 2} ${x + half} 32`; // alternate crest / trough
  }
  return `${d} V64 H0 Z`;
})();

/** Crest roll: runs only while the tide is on screen (`data-on` on the backdrop). */
const CREST_ROLL =
  'absolute inset-y-0 left-0 h-full w-[200%] animate-wave [animation-play-state:paused] group-data-[on=true]/water:[animation-play-state:running] motion-reduce:animate-none';

/**
 * Scroll-driven backdrop: a soft mint-wash tide. The parent moves `tideRef`
 * (one translateY per frame); two crests roll on their own via CSS at
 * different speeds for a little depth, both the one brand mint.
 */
function WaterBackdrop({ ref, tideRef }: { ref: Ref<HTMLDivElement>; tideRef: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      aria-hidden
      className="group/water pointer-events-none absolute inset-x-0 -top-[5.75rem] bottom-0 z-[5] overflow-hidden text-mint-wash"
      style={{ visibility: 'hidden', ['--crest' as string]: 'clamp(2.5rem, 5.5vw, 5rem)' }}
    >
      <div
        ref={tideRef}
        className="absolute inset-x-0 top-0 h-full will-change-transform"
        style={{ transform: 'translate3d(0, calc(100% + var(--crest)), 0)' }}
      >
        {/* Back crest: faint brand mint, slower, opposite direction. */}
        <div className="absolute right-0 left-0 bottom-full h-(--crest) text-primary opacity-20">
          <svg viewBox="0 0 2880 64" preserveAspectRatio="none" className={cn(CREST_ROLL, '[animation-direction:reverse] [animation-duration:26s]')}>
            <path d={WAVE_PATH} fill="currentColor" />
          </svg>
        </div>
        {/* Front crest. */}
        <div className="absolute right-0 left-0 bottom-full h-[calc(var(--crest)*0.7)]">
          <svg viewBox="0 0 2880 64" preserveAspectRatio="none" className={cn(CREST_ROLL, '[animation-duration:18s]')}>
            <path d={WAVE_PATH} fill="currentColor" />
          </svg>
        </div>
        {/* Body: 1px overlap with the crest so no seam shows. */}
        <div className="absolute inset-0 -top-px bg-mint-wash" />
      </div>
    </div>
  );
}

function Icon({ id }: { id: PreviewTabId }) {
  const Glyph = tabIcons[id];
  return <Glyph aria-hidden strokeWidth={1.75} className="size-4" />;
}

/**
 * One module, shown whole: screenshot letterboxed on its backdrop, or a coded mock scaled to fit.
 * Memoized: the stage re-renders when the active module changes, the mocks don't need to.
 */
const PreviewPanel = memo(function PreviewPanel({ tab, bare = false }: { tab: PreviewTab; bare?: boolean }) {
  if (tab.image) {
    return (
      <div
        className="relative size-full"
        // Bare (desktop stage): just the device image, no panel behind it.
        style={bare ? undefined : { backgroundColor: tab.image.backdrop ?? 'var(--tmc-muted)' }}
      >
        <DeferredImage
          src={tab.image.src}
          alt={tab.image.alt}
          fill
          // Never the LCP: below the hero on phones, hidden (opacity 0) until scroll on
          // desktop. Deferred + low priority so it never competes with the hero.
          fetchPriority="low"
          loader={staticVariantLoader}
          sizes="(min-width: 1280px) 80rem, 100vw"
          className={cn('object-contain', !bare && 'p-3 sm:p-6')}
        />
      </div>
    );
  }

  const Mock = tabMocks[tab.id];
  if (!Mock) return null;
  return (
    <div className="size-full bg-muted p-3 sm:p-6">
      <FitBox>
        <div className="border border-line">
          <Mock />
        </div>
      </FitBox>
    </div>
  );
});

/**
 * Renders children at desktop width (44–72rem) and scales them down
 * uniformly until they fit the box — the whole mock is always visible.
 */
function FitBox({ children }: { children: ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    const fit = () => {
      const s = Math.min(1, outer.clientWidth / inner.offsetWidth, outer.clientHeight / inner.offsetHeight);
      setScale(Number.isFinite(s) && s > 0 ? s : 1);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outerRef} className="relative size-full overflow-hidden">
      <div
        ref={innerRef}
        className="absolute top-1/2 left-1/2 w-[clamp(44rem,100%,72rem)]"
        style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
