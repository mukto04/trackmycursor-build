import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { useLandingContent } from './landing-content';

/** Dial blocks: full circle, 12 notches 30° apart. */
const ticks = Array.from({ length: 12 }, (_, i) => i * 30);

/**
 * Closing CTA: centered headline, reassurance facts and one large mint
 * action, drawn over thin blueprint rules: an inner box around the copy
 * with a center slot above it, a band through the CTA row and an outer
 * frame starting on that band. Rules are anchored to the content, not to
 * section percentages, so text never crosses a line. Mint blocks form a full
 * circle around the CTA like dial notches; hovering or focusing the CTA turns the
 * dial one notch clockwise with a small overshoot (pure CSS via `:has()`, no
 * client JS; instant under reduced motion).
 */
export function ClosingCta() {
  const { ctaContent } = useLandingContent();

  return (
    <section aria-labelledby="cta-title" className="border-t border-line">
      <div className="group/cta relative mx-auto max-w-7xl overflow-hidden border-x border-line">
        {/* --dial-r = dial radius. The lower part of the circle runs past the section edge and is clipped. */}
        <div
          className="relative px-gutter pt-[calc(var(--spacing-section)*1.4)] pb-section text-center"
          style={{ '--dial-r': 'clamp(15rem, 10vw + 10rem, 20rem)' } as CSSProperties}
        >
          {/* Text block: the inner box and center slot hang off it, so the copy always sits inside the box. */}
          <div className="relative mx-auto w-fit max-w-2xl">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-x-10 -top-10 hidden h-[100rem] border-x border-t border-line md:block"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute bottom-[calc(100%+2.5rem)] left-1/2 h-[100rem] w-10 -translate-x-1/2 border-x border-line"
            />
            {/* Soft dot fill either side of the inner box, from the CTA band's top rule down. */}
            <div
              aria-hidden
              className="pointer-events-none absolute top-[calc(100%+2.5rem)] right-[calc(100%+2.5rem)] hidden h-[100rem] w-screen bg-dots opacity-70 md:block"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute top-[calc(100%+2.5rem)] left-[calc(100%+2.5rem)] hidden h-[100rem] w-screen bg-dots opacity-70 md:block"
            />
            {/* min-h = 2 lines (2 × leading 1.1): keeps the CTA, and the dial centred on it, at the
                same height when a translation fits on one line (e.g. Arabic). Otherwise the dial
                moves up and its top notches get clipped by the section edge. */}
            <h2
              id="cta-title"
              className="mx-auto flex min-h-[2.2em] max-w-[18ch] items-center justify-center text-fluid-xl leading-[1.1] font-extrabold text-balance text-ink"
            >
              {ctaContent.title}
            </h2>

            <ul className="mx-auto mt-6 flex list-none max-w-xl flex-wrap justify-center gap-x-6 gap-y-2 text-small text-muted-foreground">
              {ctaContent.assurances.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>

          <div className="relative mt-10">
            <div aria-hidden className="pointer-events-none absolute -inset-x-gutter inset-y-0 border-y border-line" />
            {/* Outer frame starts on the band's top rule. */}
            <div aria-hidden className="pointer-events-none absolute -inset-x-gutter top-0 hidden h-[100rem] md:block">
              <div className="absolute inset-x-[6%] inset-y-0 border-x border-line" />
            </div>
            {/* Dial centred on the CTA: blocks on the upper arc. Hover/focus on the CTA
                turns the dial one notch clockwise (like a TV knob click); leaving turns it back. */}
            <div
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-1/2 hidden size-0 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-has-[[data-cta]:hover]/cta:rotate-30 group-has-[[data-cta]:focus-visible]/cta:rotate-30 md:block motion-reduce:transition-none"
            >
              {ticks.map((angle) => (
                <span
                  key={angle}
                  className="absolute top-0 left-0 h-7 w-3.5 bg-primary"
                  style={{
                    transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(calc(var(--dial-r, 18rem) * -1))`,
                  }}
                />
              ))}
            </div>
            <Link
              data-cta
              href={ctaContent.primaryCta.href}
              className="group relative inline-flex h-14 items-center justify-center gap-2 bg-primary px-10 font-display text-subtitle font-semibold text-primary-foreground transition-colors duration-150 hover:bg-mint-hover active:translate-y-px"
            >
              {ctaContent.primaryCta.label}
              <ArrowUpRight
                aria-hidden
                className="size-5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              />
            </Link>
          </div>

          <a
            href={ctaContent.secondaryCta.href}
            className="group/dl mt-5 inline-flex min-h-11 items-center gap-1.5 font-display text-small leading-none font-semibold text-ink underline-offset-4 hover:underline"
          >
            {ctaContent.secondaryCta.label}
            <ChevronRight
              aria-hidden
              strokeWidth={2.5}
              className="size-4 transition-transform duration-150 group-hover/dl:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover/dl:-translate-x-0.5"
            />
          </a>
        </div>
      </div>
    </section>
  );
}
