import { ArrowDown, Download } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { ringText } from '@/components/blocks/ring-text';
import { useLandingContent } from './landing-content';
import { HeroTicker } from './hero-ticker';
import { HeroVideoButton } from './hero-video-button';
import dynamic from 'next/dynamic';

// Server-rendered as usual; split out so the preview (desktop stage or phone
// strip, only one is ever visible) hydrates after the hero copy, not with it.
const ProductPreview = dynamic(() => import('./product-preview').then((m) => m.ProductPreview));
const ProductPreviewCompact = dynamic(() => import('./product-preview').then((m) => m.ProductPreviewCompact));
import { scrollToY } from './smooth-scroll';

/** Floating stickers, two per side, mirrored for balance (desktop): position, tilt, look, bob timing. */
const stickers = [
  { style: { left: '8%', top: '22%' }, tilt: -6, tone: 'bg-primary text-ink', delay: '0s', duration: '6s' },
  { style: { right: '8%', top: '22%' }, tilt: 6, tone: 'on-accent bg-white text-ink', delay: '-2s', duration: '7s' },
  { style: { left: '10%', bottom: '24%' }, tilt: 4, tone: 'border border-white/20 bg-white/10 text-white', delay: '-3s', duration: '6.8s' },
  { style: { right: '10%', bottom: '24%' }, tilt: -4, tone: 'border border-white/20 bg-white/10 text-white', delay: '-4s', duration: '6.5s' },
] as const;

/**
 * Hero on a dark green field with soft static mint glows: the
 * eyebrow ticker sits in a frosted tag, the headline ends in mint, and the
 * reassurances float around
 * the copy as tilted stickers. A scroll cue at the bottom teases what's next.
 * The whole layer rides in the preview's pinned stage (copy → statement →
 * cards wave in → card stack), so it leaves as one piece.
 */
export function Hero() {
  const { heroContent, preview } = useLandingContent();
  // Four stickers, two per side: the three reassurances plus the eyebrow.
  const stickerLabels = [heroContent.assurances[0], heroContent.assurances[1], heroContent.eyebrow, heroContent.assurances[2]].filter(Boolean);

  // Headline: last three words in deep mint.
  const words = heroContent.title.split(/\s+/);
  const lead = words.slice(0, -3).join(' ');
  const tail = words.slice(-3).join(' ');

  return (
    <section data-hero aria-labelledby="hero-title" className="relative overflow-x-clip">
      {/* Plain hero + horizontal preview strip for mobile to <1440px (no scroll-based animation). */}
      <div className="min-[1440px]:hidden">
        <div
          data-hero-compact
          className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col items-center justify-center px-gutter py-10 text-center sm:min-h-[calc(100svh-4.75rem)] sm:py-14"
        >
          <div aria-hidden className="bg-hero-glow pointer-events-none absolute inset-x-0 -top-[6rem] bottom-0 -z-10" />
          <div className="mx-auto w-full max-w-4xl">
            <HeroTicker
              eyebrow={heroContent.eyebrow}
              items={heroContent.assurances}
              className="**:text-white"
            />
            <h1 className="mx-auto mt-5 max-w-[18ch] font-display text-fluid-h1 leading-[1.06] font-extrabold tracking-[-0.025em] text-balance text-white">
              {lead} <span className="text-primary">{tail}</span>
            </h1>
            <p className="mx-auto mt-5 max-w-[46ch] text-subtitle leading-relaxed text-pretty text-white/75">
              {heroContent.description}
            </p>
            <div className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
              <HeroVideoButton label={heroContent.videoCta} />
              <a
                href={heroContent.secondaryCta.href}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-box border border-white/20 bg-white/10 px-7 font-display text-body font-semibold text-white transition-colors duration-200 hover:bg-white/20 active:translate-y-px"
              >
                <Download aria-hidden className="size-4" />
                {heroContent.secondaryCta.label}
              </a>
            </div>
          </div>
        </div>
        <ProductPreviewCompact />
      </div>

      {/* >=1440px: pinned scroll-driven stage (untouched). */}
      <div className="hidden min-[1440px]:block">
        <ProductPreview
          intro={
            <div className="mx-auto w-full max-w-7xl px-gutter text-center">
              {/* Backdrop: static dark-green field with soft mint glows (pure CSS, no
                  animation, no blur, so scrolling stays smooth). Reaches up behind the
                  floating header so the whole first screen is dark. The pinned stage
                  stops 1rem short of the viewport bottom, so reach 1rem below it too. */}
              <div aria-hidden className="bg-hero-glow pointer-events-none absolute inset-x-0 -top-[6rem] -bottom-4 -z-10" />

              {/* Floating stickers (decorative; the ticker carries the same lines for AT). */}
              <ul aria-hidden className="pointer-events-none absolute inset-0 hidden lg:block">
                {stickerLabels.slice(0, stickers.length).map((label, i) => {
                  const s = stickers[i];
                  return (
                    <li key={label} className="absolute" style={s.style as CSSProperties}>
                      <span
                        className={cn(
                          'block animate-float rounded-full px-5 py-2 font-display text-small font-bold whitespace-nowrap motion-reduce:animate-none',
                          s.tone,
                        )}
                        style={{ rotate: `${s.tilt}deg`, animationDelay: s.delay, animationDuration: s.duration }}
                      >
                        {label}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="relative">
                {/* Eyebrow + reassurances in one auto-rotating line, in a pill. */}
                <HeroTicker
                  eyebrow={heroContent.eyebrow}
                  items={heroContent.assurances}
                  className="**:text-white"
                />

                <h1
                  id="hero-title"
                  className="mx-auto mt-6 max-w-[18ch] font-display text-fluid-h1 leading-[1.04] font-extrabold tracking-[-0.025em] text-balance text-white"
                >
                  {lead} <span className="text-primary">{tail}</span>
                </h1>
                <p className="mx-auto mt-6 max-w-[46ch] text-subtitle leading-relaxed text-pretty text-white/70">
                  {heroContent.description}
                </p>

                <div className="mx-auto mt-9 flex max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
                  <HeroVideoButton label={heroContent.videoCta} />
                  <a
                    href={heroContent.secondaryCta.href}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-box border border-white/20 bg-white/10 px-7 font-display text-body font-semibold text-white transition-colors duration-200 hover:bg-white/20 active:translate-y-px"
                  >
                    <Download aria-hidden className="size-4" />
                    {heroContent.secondaryCta.label}
                  </a>
                </div>
              </div>

              {/* Next-scroll hook: rotating circular badge (same as the FAQ / closing CTA
                  badges). In flow under the buttons, so copy + badge centre as one group
                  and the space above equals the space below. Click glides to the statement. */}
              <button
                type="button"
                onClick={() => scrollToY(window.scrollY + window.innerHeight * 0.55)}
                aria-label={preview.scrollCue}
                className="group/cue relative mx-auto mt-[clamp(2rem,6svh,4rem)] grid size-28 place-items-center rounded-full border border-white/15 bg-white/10 text-white focus-visible:outline-2 focus-visible:outline-offset-4 sm:size-32"
              >
                <svg
                  aria-hidden
                  viewBox="0 0 100 100"
                  className="absolute inset-0 size-full animate-spin [animation-duration:16s] motion-reduce:animate-none"
                >
                  <defs>
                    <path id="tmc-hero-cue-ring" d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" />
                  </defs>
                  <text style={{ fontSize: ringText(preview.scrollCue, 8.5).fontSize }} className="fill-current font-display font-bold uppercase">
                    <textPath href="#tmc-hero-cue-ring" textLength="228" lengthAdjust="spacing">
                      {ringText(preview.scrollCue, 8.5).text}
                    </textPath>
                  </text>
                </svg>
                <span
                  aria-hidden
                  className="grid size-12 place-items-center rounded-full bg-primary text-ink transition-transform duration-200 group-hover/cue:scale-110 motion-reduce:transition-none"
                >
                  <ArrowDown className="size-5" strokeWidth={2.5} />
                </span>
              </button>
            </div>
          }
        />
      </div>
    </section>
  );
}
