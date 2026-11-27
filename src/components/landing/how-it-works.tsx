'use client';

import { ArrowRight, BarChart3, Clock, Mail, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type CSSProperties } from 'react';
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
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    let io: IntersectionObserver | undefined;

    const sync = () => {
      io?.disconnect();
      io = undefined;
      if (!desktopMq.matches) {
        list.dataset.in = 'true';
        return;
      }
      io = new IntersectionObserver(
        ([e]) => {
          list.dataset.in = e.isIntersecting ? 'true' : 'false';
        },
        { rootMargin: '0px 0px -15% 0px', threshold: 0.2 },
      );
      io.observe(list);
    };

    sync();
    desktopMq.addEventListener('change', sync);
    return () => {
      io?.disconnect();
      desktopMq.removeEventListener('change', sync);
    };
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
          className="group/steps mx-auto mt-14 max-w-[110rem] md:mt-20 max-[1439px]:-mx-gutter max-[1439px]:flex max-[1439px]:snap-x max-[1439px]:snap-mandatory max-[1439px]:items-stretch max-[1439px]:gap-4 max-[1439px]:overflow-x-auto max-[1439px]:px-gutter max-[1439px]:pb-2 max-[1439px]:[scrollbar-width:none] max-[1439px]:[&::-webkit-scrollbar]:hidden sm:max-[1201px]:mx-auto sm:max-[1201px]:grid sm:max-[1201px]:max-w-5xl sm:max-[1201px]:grid-cols-2 sm:max-[1201px]:gap-4 sm:max-[1201px]:overflow-visible sm:max-[1201px]:px-0 sm:max-[1201px]:pb-0 min-[1440px]:grid min-[1440px]:grid-cols-4 min-[1440px]:gap-8"
        >
          {steps.map((step, i) => {
            const look = looks[i % looks.length];
            const Icon = look.icon;
            const index = String(i + 1).padStart(2, '0');
            return (
              <li
                key={i}
                className={cn(
                  'relative max-[1439px]:w-[78vw] max-[1439px]:max-w-[20rem] max-[1439px]:shrink-0 max-[1439px]:snap-start sm:max-[1201px]:w-auto sm:max-[1201px]:max-w-none min-[1440px]:[rotate:var(--tilt)]',
                  i % 2 === 1 && 'min-[1440px]:mt-14',
                )}
                style={{ '--tilt': `${look.tilt}deg` } as CSSProperties}
              >
                <article
                  className="relative isolate flex h-full flex-col overflow-hidden rounded-box border border-ink/5 bg-card p-6 max-[1439px]:aspect-[4/5] sm:max-[1201px]:aspect-auto sm:max-[1201px]:min-h-[16rem] min-[1440px]:min-h-[28rem] min-[1440px]:p-10 min-[1440px]:opacity-0 min-[1440px]:translate-y-10 min-[1440px]:scale-95 min-[1440px]:transition-[translate,opacity,scale] min-[1440px]:duration-600 min-[1440px]:ease-[cubic-bezier(0.34,1.4,0.64,1)] min-[1440px]:group-data-[in=true]/steps:translate-y-0 min-[1440px]:group-data-[in=true]/steps:scale-100 min-[1440px]:group-data-[in=true]/steps:opacity-100 min-[1440px]:hover:-translate-y-1 min-[1440px]:[transition-delay:var(--delay)] motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:opacity-100 motion-reduce:transition-none"
                  style={{ '--delay': `${i * 120}ms` } as CSSProperties}
                >
                  {/* <1440px: very soft dot grid in the card's empty middle, fading out toward number and copy. */}
                  <div
                    aria-hidden
                    className="bg-dots-ink pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(55%_32%_at_50%_45%,#000_0%,transparent_100%)] min-[1440px]:hidden"
                  />
                  <div className="flex items-start justify-between">
                    <span
                      aria-hidden
                      className="font-display text-fluid-number leading-none font-extrabold tracking-[-0.03em] text-ink tabular-nums"
                    >
                      {index}
                    </span>
                    <span
                      aria-hidden
                      className={cn('grid size-14 place-items-center rounded-box max-[1439px]:rotate-0 min-[1440px]:rotate-6 sm:size-16', look.sticker)}
                    >
                      <Icon className="size-7" strokeWidth={2} />
                    </span>
                  </div>
                  <h3 className="mt-auto pt-8 font-display text-fluid-card leading-tight font-bold text-ink min-[1440px]:pt-10">{step.title}</h3>
                  <p className="mt-3 text-body leading-relaxed text-pretty text-muted-foreground min-[1440px]:text-subtitle">{step.description}</p>
                </article>

                {/* Arrow chip to the next card (desktop row only). */}
                {i < steps.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute top-1/2 -end-[1.4rem] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-box border-4 border-mint-wash bg-ink text-primary min-[1440px]:grid"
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
