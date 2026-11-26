import { ArrowRight } from 'lucide-react';
import { Section } from '@/components/blocks/section';
import { SectionHeader } from '@/components/blocks/section-header';
import { cn } from '@/lib/utils';
import { format } from '@/i18n/messages';
import { useLandingContent } from './landing-content';

/** Surface per step: ink, mint, mint-wash, white. */
const tones = [
  { surface: 'surface-ink bg-ink text-white', body: 'text-white/75', arc: 'text-primary' },
  { surface: 'on-accent bg-primary text-ink', body: 'text-ink/80', arc: 'text-ink/70' },
  { surface: 'bg-mint-wash text-ink ring-1 ring-inset ring-line', body: 'text-ink/75', arc: 'text-mint-deep' },
  { surface: 'bg-card text-ink ring-1 ring-inset ring-line', body: 'text-muted-foreground', arc: 'text-ink/60' },
];

/**
 * How it works as four overlapping capsules (deliberate exception to the
 * square-corner rule, requested for this section).
 * Desktop (xl+): tall ovals in a row, step label set on the top arc, an arrow badge
 * on each seam. Mobile: full-width rounded cards with the arrow badge in the gap.
 * The <ol> order carries the sequence; arc labels and badges are decorative.
 */
export function HowItWorks() {
  const { howItWorksContent, steps } = useLandingContent();

  return (
    <Section id="how-it-works" labelledBy="how-it-works-title">
      <SectionHeader
        id="how-it-works-title"
        title={howItWorksContent.title}
        description={howItWorksContent.description}
        ruled={false}
      />

      <ol className="flex flex-col px-gutter pb-section xl:flex-row xl:justify-center">
        {steps.map((step, i) => {
          const tone = tones[i % tones.length];
          const index = String(i + 1).padStart(2, '0');
          return (
            <li
              key={step.title}
              style={{ zIndex: i + 1 }}
              className={cn(
                'relative flex items-center gap-5 rounded-[2.5rem] px-7 py-8 xl:rounded-full',
                'xl:aspect-[5/7] xl:min-w-0 xl:flex-1 xl:flex-col xl:justify-center xl:gap-0 xl:px-12 xl:pt-14 xl:pb-6 xl:text-center 2xl:px-14',
                i > 0 && 'mt-6 xl:mt-0 xl:-ms-8',
                tone.surface,
              )}
            >
              {/* Step label on the top arc (desktop) */}
              <svg
                aria-hidden
                viewBox="0 0 280 392"
                className={cn('pointer-events-none absolute inset-0 hidden size-full xl:block', tone.arc)}
              >
                <path id={`step-arc-${i}`} d="M 32 196 A 108 166 0 0 1 248 196" fill="none" />
                <text className="fill-current font-display text-[13px] font-semibold tracking-[0.18em] uppercase">
                  <textPath href={`#step-arc-${i}`} startOffset="50%" textAnchor="middle">
                    {format(howItWorksContent.stepArc, { index, title: step.title })}
                  </textPath>
                </text>
              </svg>

              {/* Seam badge between capsules */}
              {i > 0 && (
                <span
                  aria-hidden
                  className="surface-ink absolute -top-8 left-1/2 z-10 grid size-10 -translate-x-1/2 place-items-center rounded-full bg-ink text-primary ring-4 ring-background xl:top-1/2 xl:left-0 xl:-translate-y-1/2 rtl:xl:right-0 rtl:xl:left-auto rtl:xl:translate-x-1/2"
                >
                  <ArrowRight className="size-4 rotate-90 xl:rotate-0 rtl:xl:rotate-180" strokeWidth={2.5} />
                </span>
              )}

              <span
                aria-hidden
                className="font-display text-fluid-xl leading-none font-extrabold tabular-nums xl:text-fluid-stat"
              >
                {index}
              </span>
              <div className="min-w-0 xl:mt-5">
                <h3 className="text-subtitle leading-tight font-bold">{step.title}</h3>
                <p className={cn('mt-2 text-body leading-relaxed text-pretty xl:mx-auto xl:max-w-[20ch]', tone.body)}>
                  {step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
