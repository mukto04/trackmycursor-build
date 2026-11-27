'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { valueActivityBars, type ValueStat } from './content';
import { useLandingContent } from './landing-content';

/**
 * Value band above pricing, as a bento of rounded cards: centred headline
 * (first sentence ink, the rest deep mint) with pill CTAs, then a big mint
 * price card (huge $1, seat examples as tilted receipt chips, activity bars)
 * beside an ink stat card and a mint-wash stat card. Cards pop in as the grid
 * enters the viewport (reversible); reduced motion shows them in place.
 */
export function ValueBand() {
  const { valueContent, valueStats, valueExamples } = useLandingContent();
  const [low, mid, high] = valueStats;
  const gridRef = useRef<HTMLDivElement>(null);

  // Title: first sentence ink, the rest deep mint.
  const cut = valueContent.title.search(/[.!?。]\s/);
  const lead = cut >= 0 ? valueContent.title.slice(0, cut + 1) : valueContent.title;
  const tail = cut >= 0 ? valueContent.title.slice(cut + 2) : '';

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    let io: IntersectionObserver | undefined;

    const sync = () => {
      io?.disconnect();
      io = undefined;
      if (!desktopMq.matches) {
        grid.dataset.in = 'true';
        return;
      }
      io = new IntersectionObserver(
        ([e]) => {
          grid.dataset.in = e.isIntersecting ? 'true' : 'false';
        },
        { rootMargin: '0px 0px -15% 0px', threshold: 0.15 },
      );
      io.observe(grid);
    };

    sync();
    desktopMq.addEventListener('change', sync);
    return () => {
      io?.disconnect();
      desktopMq.removeEventListener('change', sync);
    };
  }, []);

  return (
    <section aria-labelledby="value-title" className="px-2 py-section sm:px-gutter">
      <header className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <h2
          id="value-title"
          className="font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink"
        >
          {lead} {tail && <span className="text-mint-deep">{tail}</span>}
        </h2>
        <p className="mt-6 max-w-[48ch] text-subtitle leading-relaxed text-pretty text-muted-foreground">
          {valueContent.description}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={valueContent.primaryCta.href}
            className="group inline-flex h-12 items-center gap-2 rounded-box bg-primary px-6 font-display text-body font-bold text-ink transition-colors duration-200 hover:bg-mint-hover active:translate-y-px"
          >
            {valueContent.primaryCta.label}
            <ArrowUpRight
              aria-hidden
              className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
            />
          </Link>
          <a
            href={valueContent.secondaryCta.href}
            className="inline-flex h-12 items-center rounded-box border border-ink/15 px-6 font-display text-body font-bold text-ink transition-colors duration-200 hover:bg-ink/5"
          >
            {valueContent.secondaryCta.label}
          </a>
        </div>
      </header>

      <div
        ref={gridRef}
        className="group/bento mx-auto mt-14 max-w-[110rem] md:mt-20 max-sm:-mx-2 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:items-stretch max-sm:gap-4 max-sm:overflow-x-auto max-sm:px-gutter max-sm:pb-2 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden sm:max-lg:mx-auto sm:max-lg:grid sm:max-lg:max-w-5xl sm:max-lg:grid-cols-2 sm:max-lg:gap-4 md:max-lg:grid-cols-[1.3fr_1fr] md:max-lg:grid-rows-2 lg:grid lg:grid-cols-[1.4fr_1fr] lg:grid-rows-2 lg:gap-4"
      >
        <PriceCard stat={high} examples={valueExamples} className="sm:max-md:col-span-2 md:row-span-2" delay={0} />
        <StatCard stat={low} tone="ink" illustration="keystrokes" delay={120} />
        <StatCard stat={mid} tone="wash" illustration="modules" delay={220} />
      </div>
    </section>
  );
}

const popIn =
  'min-[1440px]:opacity-0 min-[1440px]:translate-y-10 min-[1440px]:scale-95 min-[1440px]:transition-[translate,scale,opacity] min-[1440px]:duration-600 min-[1440px]:ease-[cubic-bezier(0.34,1.4,0.64,1)] min-[1440px]:group-data-[in=true]/bento:opacity-100 min-[1440px]:group-data-[in=true]/bento:translate-y-0 min-[1440px]:group-data-[in=true]/bento:scale-100 min-[1440px]:[transition-delay:var(--delay)] motion-reduce:opacity-100 motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:transition-none';

type PriceCardProps = {
  stat: ValueStat;
  examples: { seats: number; label: string; total: string }[];
  className?: string;
  delay: number;
};

/** The hero card: price, seat examples as tilted chips, activity bars along the bottom. */
function PriceCard({ stat, examples, className, delay }: PriceCardProps) {
  return (
    <div
      className={cn(
        'on-accent relative flex flex-col overflow-hidden rounded-box bg-primary p-7 text-ink sm:p-12 max-sm:w-[82vw] max-sm:max-w-[23rem] max-sm:shrink-0 max-sm:snap-start max-sm:p-6 sm:max-lg:p-8',
        popIn,
        className,
      )}
      style={{ '--delay': `${delay}ms` } as CSSProperties}
    >
      <p className="relative font-display text-fluid-number leading-[0.85] font-extrabold tracking-[-0.04em] tabular-nums">
        {stat.value}
      </p>
      <p className="relative mt-4 font-display text-fluid-card leading-tight font-bold">{stat.label}</p>
      <p className="relative mt-1 max-w-[34ch] text-body text-ink/75">{stat.detail}</p>

      {/* Seat totals as white badges; on phones they sit at the card bottom (chart hidden there).
          >=1440px: a 2x2 grid of bigger receipt chips that fills the gap above the chart. */}
      <dl className="mt-8 flex flex-wrap gap-2.5 max-sm:mt-auto max-sm:gap-2 max-sm:pt-6 min-[1440px]:grid min-[1440px]:max-w-xl min-[1440px]:flex-1 min-[1440px]:grid-cols-2 min-[1440px]:content-center min-[1440px]:gap-3">
        {examples.map((e, i) => (
          <div
            key={e.seats}
            className="on-surface inline-flex items-baseline gap-2 rounded-box bg-card px-4 py-2 min-[1440px]:flex min-[1440px]:flex-col min-[1440px]:items-start min-[1440px]:justify-center min-[1440px]:gap-0.5 min-[1440px]:px-5 min-[1440px]:py-3.5 min-[1440px]:[rotate:var(--tilt)] max-sm:px-3 max-sm:py-1.5"
            style={{ '--tilt': `${[-2, 1.5, -1, 2.5][i % 4]}deg` } as CSSProperties}
          >
            <dt className="text-small font-medium text-ink/70">{e.label}</dt>
            <dd className="font-display text-small font-bold text-ink tabular-nums min-[1440px]:text-fluid-card min-[1440px]:leading-tight">{e.total}</dd>
          </div>
        ))}
      </dl>

      {/* Static work-activity SVG chart along the bottom (no animation). */}
      <div aria-hidden className="mt-auto pt-8 max-sm:hidden sm:max-lg:pt-6">
        <WorkActivityChart />
      </div>
    </div>
  );
}

/** Static SVG work-activity bars (no animation). */
function WorkActivityChart() {
  const baseline = 110;
  const maxH = 104;

  return (
    <svg
      viewBox="0 0 560 112"
      fill="none"
      preserveAspectRatio="none"
      className="block h-32 w-full text-ink max-sm:h-24 sm:max-lg:h-32 lg:h-48"
    >
      {valueActivityBars.map((h, i) => {
        const barH = Math.round((h / 100) * maxH);
        const x = i * 28 + 5;
        const y = baseline - barH;
        return <rect key={i} x={x} y={y} width="18" height={barH} rx="3" fill="currentColor" />;
      })}
    </svg>
  );
}

type StatCardProps = {
  stat: ValueStat;
  tone: 'ink' | 'wash';
  illustration: 'keystrokes' | 'modules';
  delay: number;
};

function StatCard({ stat, tone, illustration, delay }: StatCardProps) {
  const ink = tone === 'ink';
  return (
    <div
      className={cn(
        'relative isolate flex min-h-64 flex-col justify-between overflow-hidden rounded-box p-7 sm:p-10 max-sm:aspect-[4/5] max-sm:min-h-0 max-sm:w-[82vw] max-sm:max-w-[23rem] max-sm:shrink-0 max-sm:snap-start max-sm:p-6 sm:max-lg:min-h-48 sm:max-lg:p-7',
        ink ? 'surface-ink bg-ink text-white' : 'bg-mint-wash text-ink',
        popIn,
      )}
      style={{ '--delay': `${delay}ms` } as CSSProperties}
    >
      {/* <1440px: very soft dot grid in the card's empty middle, fading out toward illustration and copy. */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(55%_30%_at_50%_50%,#000_0%,transparent_100%)] min-[1440px]:hidden',
          ink ? 'bg-dots-mint' : 'bg-dots-ink',
        )}
      />
      <div aria-hidden className="flex justify-end pb-4">
        <StatIllustration kind={illustration} />
      </div>

      <div>
        <p
          className={cn(
            'font-display text-fluid-number leading-[0.85] font-extrabold tracking-[-0.04em] tabular-nums',
            ink ? 'text-primary' : 'text-mint-deep',
          )}
        >
          {stat.value}
        </p>
        <p className="mt-4 font-display text-fluid-card leading-tight font-bold">{stat.label}</p>
        <p className={cn('mt-1 max-w-[34ch] text-body', ink ? 'text-white/65' : 'text-ink/70')}>{stat.detail}</p>
      </div>
    </div>
  );
}

/** Simple geometric SVG illustration matched to each stat card's subject. */
function StatIllustration({ kind }: { kind: 'keystrokes' | 'modules' }) {
  if (kind === 'keystrokes') {
    return (
      <svg
        viewBox="0 0 140 104"
        fill="none"
        className="h-24 w-32 text-white sm:h-28 sm:w-36"
      >
        {/* Outer keyframe */}
        <rect
          x="8"
          y="10"
          width="124"
          height="84"
          rx="6"
          className="fill-white/[0.03] stroke-white/15"
          strokeWidth="1.5"
        />
        {/* Subtle keycap silhouettes (dimmed, crossed out below) */}
        <rect x="20" y="22" width="24" height="18" rx="3" className="stroke-white/15" strokeWidth="1.5" />
        <rect x="50" y="22" width="24" height="18" rx="3" className="stroke-white/15" strokeWidth="1.5" />
        {/* Privacy slash badge on top-right */}
        <g className="text-primary">
          <circle cx="106" cy="31" r="11" className="fill-primary/15 stroke-current" strokeWidth="1.75" />
          <path d="M99 38L113 24" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </g>
        {/* Input rhythm waveform */}
        <path
          d="M20 68H38L46 54L56 78L66 48L76 74L84 62L92 68H120"
          className="text-primary"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 140 104"
      fill="none"
      className="h-24 w-32 text-ink sm:h-28 sm:w-36"
    >
      {/* 4 module tiles: Screenshots, Activity, Timesheets, App usage */}
      {/* Tile 1: Screenshots */}
      <rect x="10" y="8" width="56" height="40" rx="5" className="fill-card/80 stroke-ink/20" strokeWidth="1.5" />
      <circle cx="24" cy="22" r="3.5" className="fill-mint-deep" />
      <path d="M18 38L30 28L39 35L47 26L58 38" className="stroke-mint-deep" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />

      {/* Tile 2: Activity */}
      <rect x="74" y="8" width="56" height="40" rx="5" className="fill-primary/20 stroke-mint-deep/50" strokeWidth="1.5" />
      <path d="M84 30H93L98 20L105 38L111 25L116 30H122" className="stroke-mint-deep" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Tile 3: Timesheets */}
      <rect x="10" y="56" width="56" height="40" rx="5" className="fill-card/80 stroke-ink/20" strokeWidth="1.5" />
      <circle cx="21" cy="70" r="2.5" className="fill-mint-deep" />
      <path d="M28 70H54" className="stroke-ink/45" strokeWidth="2" strokeLinecap="round" />
      <circle cx="21" cy="82" r="2.5" className="fill-ink/30" />
      <path d="M28 82H48" className="stroke-ink/30" strokeWidth="2" strokeLinecap="round" />

      {/* Tile 4: App usage */}
      <rect x="74" y="56" width="56" height="40" rx="5" className="fill-card/80 stroke-ink/20" strokeWidth="1.5" />
      <rect x="86" y="76" width="6" height="10" rx="1.5" className="fill-ink/25" />
      <rect x="96" y="69" width="6" height="17" rx="1.5" className="fill-mint-deep" />
      <rect x="106" y="64" width="6" height="22" rx="1.5" className="fill-ink/35" />
      <rect x="116" y="73" width="6" height="13" rx="1.5" className="fill-mint-deep/70" />
    </svg>
  );
}
