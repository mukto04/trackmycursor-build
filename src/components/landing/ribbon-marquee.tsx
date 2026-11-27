import { Asterisk } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';

type RibbonProps = {
  items: string[];
  tone: 'ink' | 'mint';
  reverse?: boolean;
  className?: string;
};

/**
 * One looping band. The item list is rendered four times; the track slides
 * by exactly half its width, so the loop seam is invisible at any viewport.
 */
function Ribbon({ items, tone, reverse, className }: RibbonProps) {
  const loop = [...items, ...items, ...items, ...items];

  return (
    // Decorative track: keep LTR so the marquee slides the same way in RTL locales.
    <div
      aria-hidden
      dir="ltr"
      className={cn(
        'w-[110%] -ml-[5%] overflow-hidden border-y py-3 sm:py-4',
        tone === 'ink' ? 'surface-ink border-ink bg-ink text-white' : 'on-accent border-mint-deep/30 bg-primary text-ink',
        className,
      )}
    >
      <div
        className={cn(
          'flex w-max animate-marquee items-center hover:[animation-play-state:paused] motion-reduce:animate-none',
          reverse && '[animation-direction:reverse]',
        )}
      >
        {loop.map((item, i) => (
          <span key={i} className="flex shrink-0 items-center">
            <span className="px-5 font-display text-fluid-ribbon leading-none font-extrabold tracking-[-0.01em] whitespace-nowrap uppercase sm:px-7">
              {item}
            </span>
            <Asterisk
              strokeWidth={3}
              className={cn('size-5 shrink-0 sm:size-6', tone === 'ink' ? 'text-mint' : 'text-ink')}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Two crossed ribbons moving in opposite directions. */
export function RibbonMarquee() {
  const { ribbon } = useLandingContent();
  const ribbonItems = ribbon.items;

  return (
    <section aria-label={ribbon.label} className="overflow-x-clip py-14 sm:py-16">
      <ul className="sr-only">
        {ribbonItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <div className="grid">
        <Ribbon items={ribbonItems} tone="ink" reverse className="[grid-area:1/1] -translate-y-4 rotate-[4deg] sm:translate-y-0 sm:rotate-[2deg]" />
        <Ribbon items={ribbonItems} tone="mint" className="[grid-area:1/1] translate-y-4 -rotate-[4deg] sm:translate-y-0 sm:-rotate-[2deg]" />
      </div>
    </section>
  );
}
