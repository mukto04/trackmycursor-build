'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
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
    const io = new IntersectionObserver(
      ([e]) => {
        grid.dataset.in = e.isIntersecting ? 'true' : 'false';
      },
      { rootMargin: '0px 0px -15% 0px', threshold: 0.15 },
    );
    io.observe(grid);
    return () => io.disconnect();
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
        data-in="false"
        className="group/bento mx-auto mt-14 grid max-w-[110rem] gap-4 md:mt-20 lg:grid-cols-[1.4fr_1fr] lg:grid-rows-2"
      >
        <PriceCard stat={high} examples={valueExamples} className="lg:row-span-2" delay={0} />
        <StatCard stat={low} tone="ink" delay={120} />
        <StatCard stat={mid} tone="wash" delay={220} />
      </div>
    </section>
  );
}

const popIn =
  'opacity-0 translate-y-10 scale-95 transition-[translate,scale,opacity] duration-600 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-data-[in=true]/bento:opacity-100 group-data-[in=true]/bento:translate-y-0 group-data-[in=true]/bento:scale-100 motion-reduce:opacity-100 motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:transition-none';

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
      className={cn('on-accent relative flex flex-col overflow-hidden rounded-box bg-primary p-7 text-ink sm:p-12', popIn, className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <p className="font-display text-fluid-number leading-[0.85] font-extrabold tracking-[-0.04em] tabular-nums">
        {stat.value}
      </p>
      <p className="mt-4 font-display text-subtitle font-bold">{stat.label}</p>
      <p className="mt-1 max-w-[34ch] text-body text-ink/75">{stat.detail}</p>

      <dl className="mt-8 flex flex-wrap gap-2.5">
        {examples.map((e, i) => (
          <div
            key={e.seats}
            className="inline-flex items-baseline gap-2 rounded-box bg-card px-4 py-2"
            style={{ rotate: `${[-2, 1.5, -1, 2.5][i % 4]}deg` }}
          >
            <dt className="text-small font-medium text-ink/70">{e.label}</dt>
            <dd className="font-display text-small font-bold text-ink tabular-nums">{e.total}</dd>
          </div>
        ))}
      </dl>

      {/* Activity bars: grow up from the baseline in a left-to-right wave as the
          card enters view, then keep a soft equalizer sway (each bar its own
          rhythm). Outer span = grow-in (scale transition), inner = sway
          (transform animation), so the two never fight. Transform only;
          the sway pauses while the section is off screen. */}
      <div aria-hidden className="mt-auto flex h-28 items-end justify-between gap-1.5 pt-10 lg:h-40">
        {valueActivityBars.map((h, i) => (
          <span
            key={i}
            className="w-full max-w-3 origin-bottom scale-y-0 transition-[scale] duration-700 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-data-[in=true]/bento:scale-y-100 motion-reduce:scale-y-100 motion-reduce:transition-none"
            style={{ height: `${h}%`, transitionDelay: `${250 + i * 35}ms` }}
          >
            <span
              className="block size-full origin-bottom rounded-t-box bg-ink animate-bar-sway [animation-play-state:paused] group-data-[in=true]/bento:[animation-play-state:running] motion-reduce:animate-none"
              style={{ animationDuration: `${1.6 + (i % 5) * 0.35}s`, animationDelay: `${-(i * 0.27)}s` }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

type StatCardProps = {
  stat: ValueStat;
  tone: 'ink' | 'wash';
  delay: number;
};

function StatCard({ stat, tone, delay }: StatCardProps) {
  const ink = tone === 'ink';
  return (
    <div
      className={cn(
        'relative flex min-h-64 flex-col justify-end rounded-box p-7 sm:p-10',
        ink ? 'surface-ink bg-ink text-white' : 'bg-mint-wash text-ink',
        popIn,
      )}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <p
        className={cn(
          'font-display text-fluid-number leading-[0.85] font-extrabold tracking-[-0.04em] tabular-nums',
          ink ? 'text-primary' : 'text-mint-deep',
        )}
      >
        {stat.value}
      </p>
      <p className="mt-4 font-display text-subtitle font-bold">{stat.label}</p>
      <p className={cn('mt-1 max-w-[34ch] text-body', ink ? 'text-white/65' : 'text-ink/70')}>{stat.detail}</p>
    </div>
  );
}
