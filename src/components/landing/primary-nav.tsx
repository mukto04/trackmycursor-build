'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { NavItem } from './content';
import { useLandingContent } from './landing-content';

type PrimaryNavProps = {
  nav: NavItem[];
  className?: string;
};

/**
 * Desktop nav, Swiss-minimal: plain text links, no cell rules.
 * Hover slides in a 2px ink underline; the section currently in view
 * (scroll-spy) gets ink text, a small square mint marker and `aria-current`.
 */
export function PrimaryNav({ nav, className }: PrimaryNavProps) {
  const [active, setActive] = useState<string | null>(null);
  const { nav: labels } = useLandingContent();

  useEffect(() => {
    const sections = nav
      .map((item) => (item.href.startsWith('#') ? document.getElementById(item.href.slice(1)) : null))
      .filter((el): el is HTMLElement => el !== null);
    if (!sections.length) return;

    // A section counts as active while it crosses a thin band ~40% down the viewport.
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(`#${entry.target.id}`);
          else setActive((cur) => (cur === `#${entry.target.id}` ? null : cur));
        }
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [nav]);

  return (
    <nav aria-label={labels.primaryLabel} className={cn('items-center gap-1 xl:gap-2', className)}>
      {nav.map((item) => {
        const isActive = active === item.href;
        return (
          <a
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'true' : undefined}
            className={cn(
              'relative inline-flex min-h-11 items-center px-3 font-display text-body font-medium whitespace-nowrap transition-colors duration-200 hover:text-ink',
              // Hover underline: 2px ink rule under the label, grows from the left.
              'after:absolute after:inset-x-3 after:bottom-2 after:h-0.5 after:origin-left after:scale-x-0 rtl:after:origin-right after:bg-ink after:transition-transform after:duration-200 after:ease-out hover:after:scale-x-100 motion-reduce:after:transition-none',
              isActive ? 'text-ink' : 'text-ink/60',
            )}
          >
            <span
              aria-hidden
              className={cn(
                // Sits in the left padding, so activating never shifts the label.
                'absolute top-1/2 start-0.5 size-1.5 -translate-y-1/2 bg-primary transition-[opacity,scale] duration-200 motion-reduce:transition-none',
                isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0',
              )}
            />
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
