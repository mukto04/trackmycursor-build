import Link from 'next/link';
import { ArrowUpRight, Check, Download } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Reveal } from '@/components/blocks/scroll-motion';
import { ringText } from '@/components/blocks/ring-text';
import { useLandingContent } from './landing-content';

/** Resting tilt per reassurance chip. */
const chipTilts = [-2.5, 2, -1.5, 2.5];

/**
 * Closing CTA as a full-bleed mint block, centred: a big headline whose last
 * two words sit on an ink sticker, reassurances as tilted white chips, then a
 * rounded ink CTA and an outlined download button. A rotating "start free"
 * badge sits in the corner on desktop (links to the same CTA; hidden from
 * assistive tech to avoid a duplicate link). Text on mint is ink.
 */
export function ClosingCta() {
  const { ctaContent } = useLandingContent();

  const words = ctaContent.title.split(/\s+/);
  const lead = words.slice(0, -2).join(' ');
  const tail = words.slice(-2).join(' ');

  return (
    <section aria-labelledby="cta-title" className="px-2 pt-section">
      <Reveal>
        <div className="on-accent relative overflow-hidden rounded-box bg-primary px-gutter py-[clamp(4rem,3rem+6vw,9rem)] text-center text-ink sm:rounded-box">
          <h2
            id="cta-title"
            className="mx-auto max-w-[18ch] font-display text-fluid-h1 leading-[1.04] font-extrabold tracking-[-0.025em] text-balance"
          >
            {lead}{' '}
            <span className="surface-ink mt-2 inline-block rounded-box bg-ink px-[0.25em] pb-[0.08em] text-primary min-[1440px]:-rotate-2">
              {tail}
            </span>
          </h2>

          <ul className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-3">
            {ctaContent.assurances.map((a, i) => (
              <li
                key={a}
                className="inline-flex items-center gap-2 rounded-box bg-white px-4 py-2 text-small font-semibold text-ink min-[1440px]:[rotate:var(--tilt)]"
                style={{ '--tilt': `${chipTilts[i % chipTilts.length]}deg` } as CSSProperties}
              >
                <Check aria-hidden className="size-4 shrink-0 text-mint-deep" strokeWidth={2.5} />
                {a}
              </li>
            ))}
          </ul>

          <div className="mx-auto mt-12 flex max-w-md flex-col justify-center gap-3 sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href={ctaContent.primaryCta.href}
              className="surface-ink group inline-flex h-14 items-center justify-center gap-2 rounded-box bg-ink px-8 font-display text-subtitle font-bold text-white transition-colors duration-150 hover:bg-ink/90 active:translate-y-px"
            >
              {ctaContent.primaryCta.label}
              <ArrowUpRight
                aria-hidden
                className="size-5 text-primary transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              />
            </Link>
            <a
              href={ctaContent.secondaryCta.href}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-box border-2 border-ink px-7 font-display text-subtitle font-bold text-ink transition-colors duration-150 hover:bg-ink/10"
            >
              <Download aria-hidden className="size-5" />
              {ctaContent.secondaryCta.label}
            </a>
          </div>

          {/* Rotating corner badge (decorative duplicate of the CTA). */}
          <Link
            href={ctaContent.primaryCta.href}
            aria-hidden
            tabIndex={-1}
            className="group/badge absolute end-[clamp(1.5rem,5vw,6rem)] top-[clamp(1.5rem,5vw,5rem)] hidden size-36 place-items-center rounded-full bg-ink text-primary min-[1440px]:grid"
          >
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 size-full animate-spin text-white [animation-duration:18s] motion-reduce:animate-none"
            >
              <defs>
                <path id="tmc-cta-ring" d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" />
              </defs>
              <text style={{ fontSize: ringText(ctaContent.primaryCta.label, 9).fontSize }} className="fill-current font-display font-bold uppercase">
                <textPath href="#tmc-cta-ring" textLength="228" lengthAdjust="spacing">
                  {ringText(ctaContent.primaryCta.label, 9).text}
                </textPath>
              </text>
            </svg>
            <ArrowUpRight
              className="size-10 transition-transform duration-200 group-hover/badge:translate-x-0.5 group-hover/badge:-translate-y-0.5 rtl:-scale-x-100"
              strokeWidth={2.5}
            />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
