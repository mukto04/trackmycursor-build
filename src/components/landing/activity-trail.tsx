'use client';

import { Activity, AppWindow, ArrowLeft, ArrowRight, Camera, Coffee, FileSpreadsheet, Power, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLandingContent } from './landing-content';

/** Path canvas, in SVG units. Height scales with the number of stops. */
const VIEW_W = 1000;
const VIEW_H = 1200;

/**
 * One winding trail through six stops (alternating sides, two loops),
 * entering off the right edge and leaving off the left. Hand-drawn cubics.
 */
const TRAIL =
  'M1010 30 C900 40 820 60 780 92 ' +
  'C720 140 640 170 560 205 C480 240 420 232 430 190 C440 150 520 160 500 222 ' +
  'C470 300 330 282 262 302 ' +
  'C160 332 120 402 222 442 C380 502 600 422 722 502 ' +
  'C822 570 862 622 762 652 C622 692 422 642 302 702 ' +
  'C182 762 222 822 382 832 C562 842 700 822 762 902 ' +
  'C822 982 700 1002 600 982 C480 958 462 1032 522 1052 C582 1072 560 1112 282 1110 ' +
  'C150 1108 60 1150 -10 1182';

/** TRAIL with every coordinate scaled (x by sx, y by sy). Commands are absolute, numbers come in x y pairs. */
function scaleTrail(sx: number, sy: number) {
  let n = 0;
  return TRAIL.replace(/-?\d+(\.\d+)?/g, (v) => (Number(v) * (n++ % 2 === 0 ? sx : sy)).toFixed(1));
}

/** Stop anchors on the trail (SVG units) and an icon per stop. */
const stops: { x: number; y: number; icon: LucideIcon }[] = [
  { x: 780, y: 92, icon: Power },
  { x: 262, y: 302, icon: AppWindow },
  { x: 722, y: 502, icon: Camera },
  { x: 302, y: 702, icon: Coffee },
  { x: 762, y: 902, icon: Activity },
  { x: 282, y: 1110, icon: FileSpreadsheet },
];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * "Track all activity" as a trail: a mint line draws itself down the page as
 * you scroll, a pen dot riding its tip, threading a workday's stops (auto
 * start → app usage → screens → idle → activity → timesheets). Each stop's
 * big two-part title, icon badge and tilted note pop in as the line reaches
 * it. A faint copy of the line shows the road ahead. Not pinned; scrubbed in
 * both directions. Reduced motion: fully drawn, every stop shown.
 */
export function ActivityTrail() {
  const { appCloud, activityTrail } = useLandingContent();

  const areaRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const penRef = useRef<HTMLSpanElement>(null);
  const stopRefs = useRef<(HTMLLIElement | null)[]>([]);
  const sliderRef = useRef<HTMLOListElement>(null);
  const [page, setPage] = useState(0);

  const svgRef = useRef<SVGSVGElement>(null);
  const roadRef = useRef<SVGPathElement>(null);

  const totalStops = activityTrail.stops.length;
  const pageCount = Math.max(1, Math.ceil(totalStops / 2));

  const goToPage = (nextPage: number) => {
    const el = sliderRef.current;
    const clamped = ((nextPage % pageCount) + pageCount) % pageCount;
    setPage(clamped);
    if (!el) return;
    const step = el.clientWidth + 16; // 2 cards + 1rem gap
    el.scrollTo({ left: clamped * step, behavior: 'smooth' });
  };

  const handleSliderScroll = () => {
    const el = sliderRef.current;
    if (!el || el.clientWidth <= 0) return;
    const step = el.clientWidth + 16;
    const idx = Math.min(pageCount - 1, Math.max(0, Math.round(el.scrollLeft / step)));
    setPage((prev) => (prev === idx ? prev : idx));
  };

  useEffect(() => {
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;

    const sync = () => {
      cleanup?.();
      cleanup = undefined;
      if (!desktopMq.matches) return;

      const area = areaRef.current;
      const path = pathRef.current;
      const svg = svgRef.current;
      if (!area || !path || !svg) return;

      // The trail is re-drawn in real pixels on every resize (uniform scale), so the
      // drawn dash, the pen position and the stop thresholds all use the same length.
      let length = 1;
      let stopAt: number[] = stops.map(() => 0);
      const geo = { top: 0, height: 1, vh: 1, w: 1 };
      let frame = 0;

      const measure = () => {
        geo.top = area.getBoundingClientRect().top + window.scrollY;
        geo.w = area.offsetWidth;
        geo.height = area.offsetHeight;
        geo.vh = window.innerHeight;
        const sx = geo.w / VIEW_W;
        const sy = geo.height / VIEW_H;
        const d = scaleTrail(sx, sy);
        svg.setAttribute('viewBox', `0 0 ${geo.w} ${geo.height}`);
        path.setAttribute('d', d);
        roadRef.current?.setAttribute('d', d);
        length = path.getTotalLength();
        path.style.strokeDasharray = `${length} ${length}`;

        // Where along the trail each stop sits (nearest sampled point), as a share of its length.
        const samples = Array.from({ length: 600 }, (_, i) => {
          const at = (i / 599) * length;
          const pt = path.getPointAtLength(at);
          return { at, x: pt.x, y: pt.y };
        });
        stopAt = stops.map((st) => {
          const tx = st.x * sx;
          const ty = st.y * sy;
          let best = samples[0];
          for (const q of samples) if (Math.hypot(q.x - tx, q.y - ty) < Math.hypot(best.x - tx, best.y - ty)) best = q;
          return best.at / length;
        });
      };

      const render = () => {
        frame = 0;
        // The tip tracks a line 65% down the viewport: what you're looking at is what's drawn.
        const p = reduce.matches ? 1 : clamp01((window.scrollY + geo.vh * 0.65 - geo.top) / geo.height);
        path.style.strokeDashoffset = `${(length * (1 - p)).toFixed(1)}`;
        const tip = path.getPointAtLength(length * p);
        const pen = penRef.current;
        if (pen) {
          pen.style.left = `${tip.x.toFixed(1)}px`;
          pen.style.top = `${tip.y.toFixed(1)}px`;
          pen.style.opacity = p > 0.002 && p < 0.998 ? '1' : '0';
        }
        stopRefs.current.forEach((el, i) => {
          if (el) el.dataset.on = p >= stopAt[i] - 0.01 ? 'true' : 'false';
        });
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
  }, []);

  return (
    <section
      id="activity"
      aria-labelledby="activity-title"
      className="surface-ink scroll-mt-24 overflow-x-clip bg-ink pt-section text-white max-[1439px]:pb-section"
    >
      <h2
        id="activity-title"
        className="px-gutter text-center text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance"
      >
        {appCloud.title}
      </h2>

      {/* Mobile & >1200px (<1440px): horizontal scroll cards; Tablet (640-1023px): 2-col grid; 1024-1200px: 2-card horizontal slider. */}
      <div className="lg:max-[1201px]:mx-auto lg:max-[1201px]:max-w-6xl lg:max-[1201px]:px-gutter min-[1440px]:hidden">
        <ol
          ref={sliderRef}
          onScroll={handleSliderScroll}
          className="mt-10 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-gutter pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:max-lg:mx-auto sm:max-lg:grid sm:max-lg:max-w-5xl sm:max-lg:grid-cols-2 sm:max-lg:gap-4 sm:max-lg:overflow-visible sm:max-lg:pb-0 lg:max-[1201px]:scroll-smooth lg:max-[1201px]:px-0 lg:max-[1201px]:pb-0"
        >
          {activityTrail.stops.map((stop, i) => {
            const spot = stops[i % stops.length];
            const Icon = spot.icon;
            return (
              <li
                key={i}
                className="relative isolate flex aspect-[4/5] w-[78vw] overflow-hidden max-w-[20rem] shrink-0 snap-start flex-col rounded-box border border-primary/25 bg-white/[0.04] p-6 sm:max-lg:aspect-auto sm:max-lg:min-h-[15rem] sm:max-lg:w-auto sm:max-lg:max-w-none lg:max-[1201px]:aspect-auto lg:max-[1201px]:min-h-[17rem] lg:max-[1201px]:w-[calc((100%-1rem)/2)] lg:max-[1201px]:max-w-none"
              >
                {/* Very soft mint dot grid filling the empty middle of the card, fading out toward the number and the copy. */}
                <div
                  aria-hidden
                  className="bg-dots-mint pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(55%_32%_at_50%_45%,#000_0%,transparent_100%)]"
                />
                <div className="flex items-start justify-between gap-3">
                  <span className="font-display text-fluid-number leading-none font-extrabold tracking-[-0.03em] text-primary tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="grid size-14 shrink-0 place-items-center rounded-box bg-primary text-ink sm:size-16">
                    <Icon aria-hidden className="size-7" strokeWidth={2} />
                  </span>
                </div>
                <div className="mt-auto pt-8">
                  <h3 className="font-display text-fluid-card leading-tight font-extrabold tracking-[-0.01em] text-white uppercase">
                    {stop.lead} {stop.tail}
                  </h3>
                  <p className="mt-3 text-body leading-relaxed text-pretty text-white/75">
                    {stop.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* 1024-1200px slider controls (2 cards per view) */}
        <div className="mt-5 hidden items-center justify-between gap-4 lg:max-[1201px]:flex">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: pageCount }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goToPage(i)}
                aria-label={`Slide ${i + 1} of ${pageCount}`}
                aria-current={i === page ? 'true' : undefined}
                className="grid h-8 place-items-center px-1 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span
                  className={
                    i === page
                      ? 'block h-1.5 w-8 rounded-box bg-primary transition-[width,background-color] duration-200'
                      : 'block h-1.5 w-3 rounded-box bg-white/25 transition-[width,background-color] duration-200 hover:bg-white/50'
                  }
                />
              </button>
            ))}
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => goToPage(page - 1)}
              aria-label={`Previous activity cards (${page + 1} / ${pageCount})`}
              className="grid size-11 place-items-center rounded-s-box border border-primary/25 bg-white/[0.04] text-white transition-colors duration-150 hover:bg-primary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" strokeWidth={2.25} />
            </button>
            <span
              aria-live="polite"
              className="grid h-11 min-w-16 place-items-center border-y border-primary/25 bg-white/[0.04] px-3 font-display text-caption font-bold text-white/85 tabular-nums"
            >
              {String(page + 1).padStart(2, '0')} / {String(pageCount).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => goToPage(page + 1)}
              aria-label={`Next activity cards (${page + 1} / ${pageCount})`}
              className="grid size-11 place-items-center rounded-e-box border border-primary/25 bg-white/[0.04] text-white transition-colors duration-150 hover:bg-primary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" strokeWidth={2.25} />
            </button>
          </div>
        </div>
      </div>

      <div ref={areaRef} className="relative mt-10 hidden h-[260svh] min-h-[90rem] md:mt-16 min-[1440px]:block">
        {/* Trail: faint road ahead, then the drawn line on top. Stretched to the area. */}
        <svg
          ref={svgRef}
          aria-hidden
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <path
            ref={roadRef}
            d={TRAIL}
            fill="none"
            stroke="currentColor"
            strokeWidth={18}
            strokeLinecap="round"
            className="text-primary/12"
          />
          <path
            ref={pathRef}
            d={TRAIL}
            strokeDasharray="1 99999"
            fill="none"
            stroke="currentColor"
            strokeWidth={18}
            strokeLinecap="round"
            className="text-primary"
          />
        </svg>

        {/* Pen: rides the tip of the line. */}
        <span
          ref={penRef}
          aria-hidden
          className="absolute z-10 size-6 -translate-1/2 rounded-box border-4 border-ink bg-primary opacity-0 transition-opacity duration-150"
        />

        <ol className="absolute inset-0">
          {activityTrail.stops.map((stop, i) => {
            const spot = stops[i % stops.length];
            const Icon = spot.icon;
            return (
              <li
                key={i}
                ref={(el) => {
                  stopRefs.current[i] = el;
                }}
                className="group/stop absolute z-20 w-max max-w-[92vw] -translate-1/2 max-md:!left-1/2"
                style={{ left: `${(spot.x / VIEW_W) * 100}%`, top: `${(spot.y / VIEW_H) * 100}%` }}
              >
                <h3 className="flex items-center gap-[0.2em] font-display text-fluid-card leading-none font-extrabold tracking-[-0.01em] text-white uppercase opacity-0 transition-[opacity,translate] duration-500 ease-out group-data-[on=true]/stop:translate-y-0 group-data-[on=true]/stop:opacity-100 translate-y-4 motion-reduce:transition-none">
                  <span>{stop.lead}</span>
                  {/* Icon badge between the two words: pops big with a little overshoot,
                      then keeps a gentle bob while the stop is lit. Pop uses
                      scale/rotate; the bob uses transform on the inner span, so
                      they never fight. */}
                  <span className="mx-[0.12em] grid size-[1.15em] shrink-0 scale-50 -rotate-12 place-items-center transition-[scale,rotate] delay-150 duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-data-[on=true]/stop:scale-[1.35] group-data-[on=true]/stop:-rotate-6 motion-reduce:transition-none">
                    <span className="grid size-full place-items-center rounded-box border-[0.06em] border-ink bg-primary text-ink group-data-[on=true]/stop:animate-badge-bob motion-reduce:animate-none">
                      <Icon aria-hidden className="size-[0.55em]" strokeWidth={2.25} />
                    </span>
                  </span>
                  <span>{stop.tail}</span>
                </h3>
                {/* Note: tilted pill under the title, offset to the end side. */}
                <p className="ms-[18%] mt-3 max-w-[22rem] -rotate-3 rounded-box border border-primary/50 bg-ink px-5 py-3 text-small leading-snug text-white/85 opacity-0 transition-opacity delay-300 duration-500 group-data-[on=true]/stop:opacity-100 motion-reduce:transition-none">
                  {stop.description}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
