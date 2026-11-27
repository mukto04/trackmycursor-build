import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type PageHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  /** Optional actions under the description. */
  children?: ReactNode;
  className?: string;
};

/**
 * Opening band for inner marketing pages: same dark-green field as the home
 * hero (reaching up behind the floating header), mint eyebrow chip, one `h1`
 * whose last two words are mint, and a short description. Static, no motion.
 * Marked `data-hero` / `data-hero-compact` so the header switches to its
 * on-hero fill while it overlaps.
 */
export function PageHero({ eyebrow, title, description, children, className }: PageHeroProps) {
  const words = title.split(/\s+/);
  const lead = words.slice(0, -2).join(' ');
  const tail = words.slice(-2).join(' ');

  return (
    <section
      data-hero
      data-hero-compact
      aria-labelledby="page-title"
      className={cn('relative isolate px-gutter pt-[clamp(3.5rem,2rem+6vw,7rem)] pb-[clamp(4rem,2.5rem+6vw,8rem)] text-center', className)}
    >
      <div aria-hidden className="bg-hero-glow pointer-events-none absolute inset-x-0 -top-[6rem] bottom-0 -z-10" />
      <div className="mx-auto max-w-4xl">
        <p className="inline-flex h-8 items-center rounded-box border border-white/20 bg-white/10 px-3 font-display text-small font-semibold tracking-wide text-white uppercase">
          {eyebrow}
        </p>
        <h1
          id="page-title"
          className="mx-auto mt-6 max-w-[18ch] font-display text-fluid-h1 leading-[1.04] font-extrabold tracking-[-0.025em] text-balance text-white"
        >
          {lead} <span className="text-primary">{tail}</span>
        </h1>
        <p className="mx-auto mt-6 max-w-[52ch] text-subtitle leading-relaxed text-pretty text-white/75">{description}</p>
        {children ? <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">{children}</div> : null}
      </div>
    </section>
  );
}
