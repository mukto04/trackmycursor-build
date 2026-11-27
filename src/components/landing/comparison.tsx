'use client';

import { Check, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useLandingContent } from './landing-content';

/**
 * "Tracking without the spyware" as a versus board: intro line and a
 * two-weight headline, then one row per topic — the typical tracker's answer
 * as a pale struck pill on the start side, the topic in big type in the
 * middle, TrackMyCursor's answer as a solid mint pill on the end side, the
 * two pills tilted against each other. Rows slide together as they enter the
 * viewport (and apart again when they leave). Semantics stay an ARIA table.
 */
export function Comparison() {
  const { comparisonContent, comparisonRows } = useLandingContent();
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [lead, ...rest] = comparisonContent.title.split(/\s+/);

  useEffect(() => {
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    let io: IntersectionObserver | undefined;

    const sync = () => {
      io?.disconnect();
      io = undefined;
      if (!desktopMq.matches) {
        rowRefs.current.forEach((el) => {
          if (el) el.dataset.in = 'true';
        });
        return;
      }
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) (e.target as HTMLElement).dataset.in = e.isIntersecting ? 'true' : 'false';
        },
        { rootMargin: '0px 0px -12% 0px', threshold: 0.35 },
      );
      rowRefs.current.forEach((el) => el && io!.observe(el));
    };

    sync();
    desktopMq.addEventListener('change', sync);
    return () => {
      io?.disconnect();
      desktopMq.removeEventListener('change', sync);
    };
  }, []);

  return (
    <section id="comparison" aria-labelledby="comparison-title" className="scroll-mt-24 overflow-x-clip px-gutter py-section">
      <header className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <p className="max-w-[46ch] font-display text-subtitle leading-snug font-semibold text-pretty text-ink/75">
          {comparisonContent.description}
        </p>
        <h2
          id="comparison-title"
          className="mt-3 font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink"
        >
          {lead} <span className="text-mint-deep">{rest.join(' ')}</span>
        </h2>
      </header>

      <div role="table" aria-labelledby="comparison-title" className="mx-auto mt-14 max-w-6xl md:mt-20">
        {/* Column stickers. */}
        <div role="rowgroup">
          <div role="row" className="grid grid-cols-2 items-end gap-4 md:grid-cols-[1fr_auto_1fr]">
            <span role="columnheader" className="justify-self-center md:justify-self-end">
              <span className="inline-block -rotate-3 rounded-box border border-ink/20 px-4 py-1.5 font-display text-small font-semibold text-ink/60 max-[1439px]:rotate-0 max-sm:px-3 max-sm:text-caption">
                {comparisonContent.themLabel}
              </span>
            </span>
            <span role="columnheader" className="hidden md:block md:w-[clamp(10rem,22vw,20rem)]">
              <span className="sr-only">{comparisonContent.topicLabel}</span>
            </span>
            <span role="columnheader" translate="no" className="justify-self-center md:justify-self-start">
              <span className="inline-block rotate-3 rounded-box bg-ink px-4 py-1.5 font-display text-small font-bold text-primary max-[1439px]:rotate-0 max-sm:px-3 max-sm:text-caption">
                {comparisonContent.usLabel}
              </span>
            </span>
          </div>
        </div>

        <div role="rowgroup" className="mt-6">
          {comparisonRows.map((row, i) => (
            <div
              key={i}
              ref={(el) => {
                rowRefs.current[i] = el;
              }}
              role="row"
              className="group/row grid grid-cols-2 items-center gap-x-4 gap-y-3 border-t border-line py-6 last:border-b md:grid-cols-[1fr_auto_1fr] md:py-0"
            >
              {/* Topic: first on phones (full width), centre column on desktop. */}
              <span
                role="rowheader"
                className="col-span-2 text-center font-display md:flex md:items-center md:justify-center md:self-stretch md:border-x md:border-line md:py-8 text-fluid-card leading-none font-extrabold tracking-[-0.01em] text-ink uppercase opacity-30 transition-opacity duration-500 group-data-[in=true]/row:opacity-100 max-[1439px]:opacity-100 max-[1439px]:transition-none md:order-2 md:col-span-1 md:w-[clamp(10rem,22vw,20rem)] motion-reduce:transition-none"
              >
                {row.topic}
              </span>

              <span role="cell" className="flex justify-center md:order-1 md:justify-end md:py-8">
                <span className="inline-flex -translate-x-6 -rotate-2 items-center gap-2 rounded-box border border-ink/15 px-4 py-2 text-small leading-snug text-ink/55 opacity-0 transition-[translate,opacity] duration-500 ease-out group-data-[in=true]/row:translate-x-0 group-data-[in=true]/row:opacity-100 max-[1439px]:translate-x-0 max-[1439px]:rotate-0 max-[1439px]:opacity-100 max-[1439px]:transition-none max-sm:px-2.5 max-sm:py-1.5 max-sm:text-caption motion-reduce:translate-x-0 motion-reduce:opacity-100 motion-reduce:transition-none">
                  <X aria-hidden className="size-4 shrink-0" />
                  <span className="line-through decoration-ink/30">{row.them}</span>
                </span>
              </span>

              <span role="cell" className="flex justify-center md:order-3 md:justify-start md:py-8">
                <span className="inline-flex translate-x-6 rotate-2 items-center gap-2 rounded-box bg-primary px-4 py-2 text-small leading-snug font-semibold text-ink opacity-0 transition-[translate,opacity] delay-100 duration-500 ease-out group-data-[in=true]/row:translate-x-0 group-data-[in=true]/row:opacity-100 max-[1439px]:translate-x-0 max-[1439px]:rotate-0 max-[1439px]:opacity-100 max-[1439px]:transition-none max-sm:px-2.5 max-sm:py-1.5 max-sm:text-caption motion-reduce:translate-x-0 motion-reduce:opacity-100 motion-reduce:transition-none">
                  <Check aria-hidden className="size-4 shrink-0" strokeWidth={2.5} />
                  {row.us}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
