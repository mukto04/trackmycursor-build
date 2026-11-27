'use client';

import { ArrowLeft, ArrowRight, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { ringText } from '@/components/blocks/ring-text';
import { supportLinks } from './content';
import { useLandingContent } from './landing-content';

/** Frame colours by stack depth (front, second, third): each card is a thick-bordered frame. */
const frames = [
  { frame: 'border-primary', label: 'bg-primary text-ink' },
  { frame: 'border-mint-wash', label: 'bg-mint-wash text-ink' },
  { frame: 'border-white', label: 'bg-muted text-ink' },
] as const;

/**
 * FAQ as a deck on an ink stage: intro line, a two-weight headline, then a
 * stack of thick-framed question cards. The front card shows the question and
 * its answer; the next two peek above it, offset and slightly smaller. Prev /
 * next (or the arrow keys on the deck) cycle the stack. Below: a split
 * WhatsApp CTA; a rotating "ask us" badge sits in the corner on desktop.
 */
export function Faq() {
  const { faqContent, faqs, common } = useLandingContent();
  const count = faqs.length;
  const [active, setActive] = useState(0);
  const go = (delta: number) => setActive((i) => (i + delta + count) % count);

  // Headline: first word heavy, the rest light (two weights, one family).
  const [lead, ...rest] = faqContent.title.split(/\s+/);

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="surface-ink relative scroll-mt-24 overflow-x-clip bg-ink px-gutter py-section text-white"
    >
      <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
        <p className="max-w-[28ch] font-display text-subtitle leading-snug font-semibold text-white/85 text-balance">
          {faqContent.description}
        </p>
        <h2
          id="faq-title"
          className="mt-3 font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance"
        >
          {lead} <span className="text-primary">{rest.join(' ')}</span>
        </h2>

        {/* Deck. The front card is the live one; cards behind are decorative. */}
        <div
          role="group"
          aria-roledescription="carousel"
          aria-label={faqContent.title}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
              e.preventDefault();
              go(1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
              e.preventDefault();
              go(-1);
            }
          }}
          className="relative mt-10 grid w-full max-w-4xl pt-10 focus-visible:outline-2 focus-visible:outline-offset-8 sm:max-lg:mt-2 lg:mt-16"
        >
          {faqs.map((faq, i) => {
            const depth = (i - active + count) % count; // 0 front, 1–2 peeking, rest hidden
            // Colour follows stack position, not the card: front is always mint, then wash, then white.
            const tone = frames[Math.min(depth, frames.length - 1)];
            return (
              <article
                key={i}
                aria-hidden={depth !== 0 || undefined}
                inert={depth !== 0}
                className={cn(
                  'on-surface [grid-area:1/1] flex min-h-[20rem] flex-col border-[10px] bg-card p-7 text-start text-ink transition-[translate,scale,opacity,border-color] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] max-sm:min-h-[18rem] max-sm:border-[6px] max-sm:p-5 sm:min-h-[24rem] sm:border-[16px] sm:p-12 motion-reduce:transition-none',
                  tone.frame,
                )}
                style={{
                  zIndex: count - depth,
                  translate: `0 ${depth === 0 ? 0 : -depth * 1.25}rem`,
                  scale: depth === 0 ? '1' : `${1 - depth * 0.04}`,
                  opacity: depth <= 2 ? 1 : 0,
                }}
              >
                <span
                  className={cn(
                    'self-start px-2.5 py-1 font-display text-caption font-bold tabular-nums',
                    tone.label,
                  )}
                >
                  {String(i + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                </span>
                <h3 className="mt-6 font-display text-fluid-card leading-[1.05] font-extrabold tracking-[-0.01em] text-balance">
                  {faq.q}
                </h3>
                <p className="mt-5 max-w-[60ch] text-subtitle leading-relaxed text-pretty text-ink/75">{faq.a}</p>
              </article>
            );
          })}
        </div>

        {/* Deck controls + split CTA. */}
        <div className="mt-10 flex flex-wrap items-stretch justify-center gap-3">
          <div className="flex">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={faqContent.prev}
              className="grid size-12 place-items-center bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ArrowLeft aria-hidden className="size-5 rtl:-scale-x-100" />
            </button>
            <span
              aria-live="polite"
              className="grid min-w-16 place-items-center border-x border-ink bg-white/10 px-3 font-display text-small font-bold tabular-nums"
            >
              {active + 1}/{count}
            </span>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={faqContent.next}
              className="grid size-12 place-items-center bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ArrowRight aria-hidden className="size-5 rtl:-scale-x-100" />
            </button>
          </div>

          <a
            href={supportLinks.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="group/cta flex h-12 items-stretch font-display text-body font-bold text-ink uppercase"
          >
            <span className="grid w-12 place-items-center bg-primary transition-colors duration-150 group-hover/cta:bg-mint-hover">
              <MessageCircle aria-hidden className="size-5" strokeWidth={2.25} />
            </span>
            <span className="ms-0.5 flex items-center bg-primary px-5 transition-colors duration-150 group-hover/cta:bg-mint-hover">
              {faqContent.supportLabel}
            </span>
            <span className="sr-only">{common.opensNewTab}</span>
          </a>
        </div>
      </div>

      {/* Corner badge: rotating "ask us" ring, links to WhatsApp. Desktop only. */}
      <a
        href={supportLinks.whatsapp}
        target="_blank"
        rel="noreferrer"
        aria-label={faqContent.supportLabel}
        className="group/badge absolute end-[clamp(1rem,4vw,4rem)] bottom-[clamp(1.5rem,6vw,5rem)] hidden size-36 place-items-center rounded-full bg-primary text-ink focus-visible:outline-2 focus-visible:outline-offset-4 min-[1440px]:grid"
      >
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          className="absolute inset-0 size-full animate-spin [animation-duration:18s] motion-reduce:animate-none"
        >
          <defs>
            <path id="tmc-faq-ring" d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" />
          </defs>
          <text style={{ fontSize: ringText(faqContent.supportLabel, 9).fontSize }} className="fill-current font-display font-bold uppercase">
            <textPath href="#tmc-faq-ring" textLength="228" lengthAdjust="spacing">
              {ringText(faqContent.supportLabel, 9).text}
            </textPath>
          </text>
        </svg>
        <MessageCircle
          aria-hidden
          className="size-9 transition-transform duration-200 group-hover/badge:scale-110 motion-reduce:transition-none"
          strokeWidth={2}
        />
      </a>
    </section>
  );
}
