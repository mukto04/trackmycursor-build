import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { valueActivityBars, type ValueStat } from './content';
import { useLandingContent } from './landing-content';

/**
 * Value band above pricing, on the page's ruled grid. Row 1: headline + CTAs
 * (cols 1-2) beside the full-height mint price column. Below, the other two
 * stats rise as a staircase of ruled cells sitting on the bottom rule; the
 * empty step under the copy carries the soft dot pattern.
 * Mobile: copy, then each stat as a full-width ruled row.
 */
export function ValueBand() {
  const { valueContent, valueStats, valueExamples } = useLandingContent();
  const [low, mid, high] = valueStats;

  return (
    <section aria-labelledby="value-title" className="border-t border-line">
      <div className="mx-auto grid max-w-7xl border-x border-line lg:grid-cols-3 lg:grid-rows-[auto_6rem_minmax(18rem,auto)]">
        <div className="px-gutter pt-section pb-12 lg:col-span-2 lg:row-start-1">
          <h2
            id="value-title"
            className="max-w-[18ch] text-fluid-xl leading-[1.1] font-extrabold text-balance text-ink"
          >
            {valueContent.title}
          </h2>
          <p className="mt-4 max-w-[46ch] text-subtitle leading-relaxed text-pretty text-muted-foreground">
            {valueContent.description}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href={valueContent.primaryCta.href}
              className="group inline-flex h-12 items-center gap-2 bg-primary px-6 font-display text-body font-semibold text-primary-foreground transition-colors duration-200 hover:bg-mint-hover active:translate-y-px"
            >
              {valueContent.primaryCta.label}
              <ArrowUpRight
                aria-hidden
                className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              />
            </Link>
            <a
              href={valueContent.secondaryCta.href}
              className="inline-flex h-12 items-center font-display text-body font-semibold text-ink underline-offset-4 hover:underline"
            >
              {valueContent.secondaryCta.label}
            </a>
          </div>
        </div>

        {/* Empty step under the copy: soft pattern, not a blank hole */}
        <div aria-hidden className="hidden border-t border-line bg-dots lg:col-start-1 lg:row-start-2 lg:block" />

        <StatColumn stat={low} className="lg:col-start-1 lg:row-start-3" />
        <StatColumn stat={mid} pattern className="lg:col-start-2 lg:row-span-2 lg:row-start-2 lg:border-s" />
        <StatColumn stat={high} highlight examples={valueExamples} className="min-h-72 lg:col-start-3 lg:row-span-3 lg:row-start-1 lg:border-s" />
      </div>
    </section>
  );
}

type StatColumnProps = {
  stat: ValueStat;
  highlight?: boolean;
  /** Seat-count examples shown in the highlighted column. */
  examples?: { seats: number; label: string; total: string }[];
  /** Fill the free space at the bottom with the dot pattern (desktop only). */
  pattern?: boolean;
  className?: string;
};

function StatColumn({ stat, highlight = false, examples, pattern = false, className }: StatColumnProps) {
  return (
    <div
      className={cn(
        'relative flex flex-col border-t border-line p-6 sm:p-8',
        highlight ? 'on-accent bg-primary text-ink lg:border-t-0 lg:pt-section' : 'bg-card text-ink',
        className,
      )}
    >
      {highlight && <div aria-hidden className="pointer-events-none absolute inset-0 bg-dots-ink" />}

      <p className="relative font-display text-fluid-stat leading-none font-bold tracking-[-0.02em] tabular-nums">
        {stat.value}
      </p>
      <p className="relative mt-4 font-display text-subtitle font-semibold">{stat.label}</p>
      <p className={cn('relative mt-1 max-w-[30ch] text-small', highlight ? 'text-ink/85' : 'text-muted-foreground')}>
        {stat.detail}
      </p>

      {examples && (
        <dl className="relative mt-8 ring-1 ring-ink">
          {examples.map((e, i) => (
            <div
              key={e.seats}
              className={cn('flex items-baseline justify-between gap-4 px-4 py-3', i > 0 && 'border-t border-ink/60')}
            >
              <dt className="text-small font-medium text-ink">{e.label}</dt>
              <dd className="font-display text-body font-semibold text-ink tabular-nums">{e.total}</dd>
            </div>
          ))}
        </dl>
      )}

      {highlight && (
        <div aria-hidden className="relative mt-auto flex h-24 items-end justify-between gap-1 pt-8 lg:h-32">
          {valueActivityBars.map((h, i) => (
            <span key={i} className="w-1.5 bg-ink" style={{ height: `${h}%` }} />
          ))}
        </div>
      )}

      {pattern && (
        <div
          aria-hidden
          className="-mx-6 mt-auto -mb-6 hidden h-24 border-t border-line bg-dots sm:-mx-8 sm:-mb-8 lg:block"
        />
      )}
    </div>
  );
}
