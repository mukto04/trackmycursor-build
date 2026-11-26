'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/blocks/brand-logo';
import { cn } from '@/lib/utils';
import type { NavItem } from './content';
import { useLandingContent } from './landing-content';
import { NavMenu, PrimaryNav, useActiveSection } from './primary-nav';

type SiteHeaderProps = {
  nav?: NavItem[];
};

/** Scroll distance (px) after which the header condenses. */
const CONDENSE_AT = 80;

/**
 * Landing header, boxy and clean: solid brand-ink bar (`bg-nav`, #17281f), content width
 * (max-w-7xl, same as the sections), centered over a transparent sticky wrapper.
 * Logo left; nav as a framed segmented strip in the middle; Log in + an
 * mint "Start free ↗" block right.
 * Once the page scrolls, the strip collapses into a framed "Menu" button (same links in a boxy
 * dropdown). Below `lg` the menu button is always used.
 */
export function SiteHeader({ nav: navProp }: SiteHeaderProps) {
  const { landingNav, authLinks } = useLandingContent();
  const nav = navProp ?? landingNav;
  const active = useActiveSection(nav);
  const [condensed, setCondensed] = useState(false);
  const [onHero, setOnHero] = useState(false);

  useEffect(() => {
    // Darker bar fill while it overlaps the dark hero (marked `data-hero`).
    const hero = document.querySelector('[data-hero]');
    let frame = 0;
    const update = () => {
      frame = 0;
      setCondensed(window.scrollY > CONDENSE_AT);
      setOnHero(!!hero && hero.getBoundingClientRect().bottom > 72);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // Sync with the restored scroll position (reload mid-page).
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    // Transparent sticky wrapper; the bar floats 12px from the top (8px on phones),
    // at content width, so it reads as a deliberate card, not a cut-off strip.
    <header
      data-condensed={condensed || undefined}
      data-on-hero={onHero || undefined}
      // Fixed outer height (= 8/12px top gap + 64px bar, matches the preview stage's
      // sticky top). The bar shrinks inside it, so condensing never changes the
      // header's height and never re-lays out the page below (that made the
      // first scroll from the hero stutter).
      className="group/header sticky top-0 z-40 h-18 px-2 pt-2 transition-[padding] sm:h-19 duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] sm:px-gutter sm:pt-3 sm:data-condensed:pt-2 motion-reduce:transition-none"
    >
      {/* Spacing rule: every control is 40px tall in a 64px bar, so 12px clear on
          top, bottom and the CTA's end edge; the logo gets a little more (20px).
          3 columns: the middle one stays centered whatever the side widths.
          Phones: logo | CTA | menu, so everything fits at 320px. */}
      {/* Condensed (scrolled): bar shrinks from content width to a compact 56px
          strip — max-width + height animate together. */}
      <div className="surface-ink mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_auto] items-center gap-2 rounded-box bg-nav ps-4 pe-3 text-white transition-[max-width,height,background-color] group-data-on-hero/header:bg-nav-hero duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-data-condensed/header:h-14 group-data-condensed/header:pe-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-4 sm:ps-5 lg:group-data-condensed/header:max-w-3xl motion-reduce:transition-none">
        <BrandLogo priority variant="light" className="h-5 justify-self-start transition-[height] duration-500 min-[400px]:h-6 min-[400px]:group-data-condensed/header:h-5" />

        <div className="flex items-center justify-center max-sm:order-last">
          {/* Wide + at top: inline list. Condensed or narrow: menu button. */}
          <PrimaryNav
            nav={nav}
            active={active}
            className={cn('hidden', !condensed && 'lg:block', 'animate-in fade-in-0 duration-300')}
          />
          <NavMenu
            nav={nav}
            active={active}
            className={cn(!condensed && 'lg:hidden', 'animate-in fade-in-0 zoom-in-95 duration-300')}
          />
        </div>

        {/* 8px between the two actions; both are 40px boxes with the same type. */}
        <div className="flex items-center justify-self-end gap-2">
          <Link
            href={authLinks.login.href}
            className="hidden h-10 items-center rounded-box px-4 font-display text-small font-semibold whitespace-nowrap text-white/75 transition-colors duration-150 hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            {authLinks.login.label}
          </Link>

          {/* CTA: solid mint block on the ink bar. */}
          <Link
            href={authLinks.signup.href}
            className="on-accent group inline-flex h-10 items-center gap-1.5 rounded-box bg-primary px-3.5 font-display text-small font-semibold whitespace-nowrap text-ink transition-colors duration-150 hover:bg-mint-hover sm:px-5"
          >
            {authLinks.signup.label}
            <ArrowUpRight
              aria-hidden
              className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5 motion-reduce:transition-none"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
