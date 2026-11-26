'use client';

import { ArrowRight, BarChart3, Clock, Mail, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';

/** Icon, resting tilt and sticker colour per step. */
const looks: { icon: LucideIcon; tilt: number; sticker: string }[] = [
  { icon: Users, tilt: -2, sticker: 'bg-ink text-primary' },
  { icon: Mail, tilt: 1.5, sticker: 'bg-primary text-ink' },
  { icon: Clock, tilt: -1, sticker: 'bg-ink text-primary' },
  { icon: BarChart3, tilt: 2, sticker: 'bg-primary text-ink' },
];

/**
 * How it works on a soft mint-wash panel: intro line, two-weight headline,
 * then four white cards laid out like notes pinned in a row — each slightly
 * tilted, alternate ones dropped lower, with a big step number, a tilted
 * sticker icon, title and description. Arrow chips link the cards. Cards
 * pop in one after another as the row enters the viewport (reversible);
 * reduced motion shows them in place.
 */
export function HowItWorks() {
  const { howItWorksContent, steps } = useLandingContent();
  const listRef = useRef<HTMLOListElement>(null);
  const [lead, ...rest] = howItWorksContent.title.split(/\s+/);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const io = new IntersectionObserver(
      ([e]) => {
        list.dataset.in = e.isIntersecting ? 'true' : 'false';
      },
      { rootMargin: '0px 0px -15% 0px', threshold: 0.2 },
    );
    io.observe(list);
    return () => io.disconnect();
  }, []);

  return (
    <section id="how-it-works" aria-labelledby="how-it-works-title" className="scroll-mt-24 px-2 py-section">
      <div className="rounded-box bg-mint-wash px-gutter py-section sm:rounded-box">
        <header className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <p className="max-w-[40ch] font-display text-subtitle leading-snug font-semibold text-pretty text-ink/70">
            {howItWorksContent.description}
          </p>
          <h2
            id="how-it-works-title"
            className="mt-3 font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink"
          >
            {/* One family (Fira Sans display), one weight; the tail switches to deep mint. */}
            {lead} <span className="text-mint-deep">{rest.join(' ')}</span>
          </h2>
        </header>

        <ol
          ref={listRef}
          data-in="false"
          className="group/steps mx-auto mt-14 grid max-w-[110rem] gap-6 sm:grid-cols-2 md:mt-20 xl:grid-cols-4 xl:gap-8"
        >
          {steps.map((step, i) => {
            const look = looks[i % looks.length];
            const Icon = look.icon;
            const index = String(i + 1).padStart(2, '0');
            return (
              <li
                key={step.title}
                className={cn('relative', i % 2 === 1 && 'xl:mt-14')}
                style={{ rotate: `${look.tilt}deg` }}
              >
                <article
                  className="relative flex h-full min-h-[22rem] flex-col rounded-box border border-ink/5 bg-card p-7 opacity-0 transition-[translate,opacity,scale] duration-600 ease-[cubic-bezier(0.34,1.4,0.64,1)] translate-y-10 scale-95 group-data-[in=true]/steps:translate-y-0 group-data-[in=true]/steps:scale-100 group-data-[in=true]/steps:opacity-100 hover:-translate-y-1 sm:p-10 xl:min-h-[28rem] motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:opacity-100 motion-reduce:transition-none"
                  style={{ transitionDelay: `${i * 120}ms` }}
                >
                  <div className="flex items-start justify-between">
                    <span
                      aria-hidden
                      className="font-display text-fluid-number leading-none font-extrabold tracking-[-0.03em] text-ink tabular-nums"
                    >
                      {index}
                    </span>
                    <span
                      aria-hidden
                      className={cn('grid size-14 place-items-center rounded-box rotate-6 sm:size-16', look.sticker)}
                    >
                      <Icon className="size-7" strokeWidth={2} />
                    </span>
                  </div>
                  <h3 className="mt-auto pt-10 font-display text-fluid-card leading-tight font-bold text-ink">{step.title}</h3>
                  <p className="mt-3 text-subtitle leading-relaxed text-pretty text-muted-foreground">{step.description}</p>
                </article>

                {/* Arrow chip to the next card (desktop row only). */}
                {i < steps.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute top-1/2 -end-[1.4rem] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-box border-4 border-mint-wash bg-ink text-primary xl:grid"
                  >
                    <ArrowRight className="size-4 rtl:-scale-x-100" strokeWidth={2.5} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
