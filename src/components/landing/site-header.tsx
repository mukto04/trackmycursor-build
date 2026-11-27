'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/blocks/brand-logo';
import type { NavItem } from './content';
import { useLandingContent } from './landing-content';
import { NavMenu, PrimaryNav, useNavLinks } from './primary-nav';

type SiteHeaderProps = {
  nav?: NavItem[];
};

/** Scroll distance (px) after which the header condenses. */
const CONDENSE_AT = 80;

/** sessionStorage key prefix (+ pathname) holding "<condensed><onHero>" as two 0/1 digits. */
const HEADER_STATE_KEY = 'tmc-header:';

/**
 * Runs while the HTML is parsed, before first paint. On reload / back-forward
 * (the browser restores the scroll position) it re-applies the saved header
 * state, so the bar doesn't render expanded and then animate the shrink.
 * Fresh visits start at the top and keep the server-rendered state.
 */
const restoreHeaderScript = `(function(){try{var h=document.currentScript.parentElement;var n=performance.getEntriesByType('navigation')[0];if(!n||(n.type!=='reload'&&n.type!=='back_forward'))return;var v=sessionStorage.getItem('${HEADER_STATE_KEY}'+location.pathname);if(!v)return;if(v[0]==='1'&&matchMedia('(min-width: 1440px)').matches)h.setAttribute('data-condensed','');if(v[1]!=='1')h.removeAttribute('data-on-hero');}catch(e){}})();`;

/**
 * The restore script only matters in server HTML. `useSyncExternalStore`
 * returns the server snapshot (true) on the server and while hydrating that
 * HTML, and the client snapshot (false) for any client-only mount, e.g. a
 * client navigation from /login, where no header has hydrated yet. So React
 * never creates a <script> in the browser.
 */
const noopSubscribe = () => () => {};
const useIsServerHtml = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => false,
    () => true,
  );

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
  const { links, active } = useNavLinks(nav);
  const headerRef = useRef<HTMLElement>(null);
  const [condensed, setCondensed] = useState(false);
  // Pages open at the top, over the dark hero; the inline script below corrects it on reload.
  const [onHero, setOnHero] = useState(true);
  // True on the server and during hydration (markup matches); false on client-only mounts.
  const withRestoreScript = useIsServerHtml();

  useEffect(() => {
    // Darker bar fill while it overlaps the dark hero (marked `data-hero`).
    // Below 1440px, keep the header static (no scroll-based condensing animation).
    const desktopMq = window.matchMedia('(min-width: 1440px)');
    const storageKey = `${HEADER_STATE_KEY}${window.location.pathname}`;
    let frame = 0;
    let saved = '';
    const update = () => {
      frame = 0;
      const hero = desktopMq.matches
        ? document.querySelector('[data-hero]')
        : document.querySelector('[data-hero-compact]');
      const nextCondensed = desktopMq.matches && window.scrollY > CONDENSE_AT;
      const nextOnHero = !!hero && hero.getBoundingClientRect().bottom > 72;
      setCondensed(nextCondensed);
      setOnHero(nextOnHero);
      // The restore script may have set attributes React doesn't know about: keep the DOM in sync.
      headerRef.current?.toggleAttribute('data-condensed', nextCondensed);
      headerRef.current?.toggleAttribute('data-on-hero', nextOnHero);
      // Remember per page, so a reload restores this state before first paint (no shrink replay).
      const state = `${nextCondensed ? 1 : 0}${nextOnHero ? 1 : 0}`;
      if (state !== saved) {
        saved = state;
        try {
          window.sessionStorage.setItem(storageKey, state);
        } catch {}
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // Sync with the restored scroll position (reload mid-page).
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    desktopMq.addEventListener('change', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      desktopMq.removeEventListener('change', update);
    };
  }, []);

  return (
    // Transparent sticky wrapper; the bar floats 12px from the top (8px on phones),
    // at content width, so it reads as a deliberate card, not a cut-off strip.
    <header
      ref={headerRef}
      // The restore script may change these attributes before hydration.
      suppressHydrationWarning
      data-condensed={condensed || undefined}
      data-on-hero={onHero || undefined}
      // Fixed outer height (= 8/12px top gap + 64px bar, matches the preview stage's
      // sticky top). The bar shrinks inside it, so condensing never changes the
      // header's height and never re-lays out the page below (that made the
      // first scroll from the hero stutter).
      className="group/header sticky top-0 z-40 h-16 px-2 pt-2 transition-[padding] sm:h-19 duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] sm:px-gutter sm:pt-3 sm:data-condensed:pt-2 motion-reduce:transition-none"
    >
      {withRestoreScript && <script dangerouslySetInnerHTML={{ __html: restoreHeaderScript }} />}
      {/* Spacing rule: every control is 40px tall in a 64px bar (36px in 56px on phones),
          so 12px clear on top, bottom and the CTA's end edge; the logo gets a little more (20px).
          <1440px uses flex justify-between so logo/CTA/menu never collide on 320px–1024px;
          >=1440px uses a 3-column grid so the center nav stays dead-center. */}
      <div className="surface-ink mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 rounded-box bg-nav ps-3 pe-2.5 text-white transition-[max-width,height,background-color] group-data-on-hero/header:bg-nav-hero duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-data-condensed/header:h-14 group-data-condensed/header:pe-2 sm:h-16 sm:gap-3 sm:ps-5 sm:pe-3 min-[1440px]:grid min-[1440px]:grid-cols-[1fr_auto_1fr] min-[1440px]:gap-4 min-[1440px]:group-data-condensed/header:max-w-3xl motion-reduce:transition-none">
        <BrandLogo
          priority
          variant="light"
          className="h-[1.375rem] justify-self-start transition-[height] duration-500 min-[375px]:h-6 sm:h-[1.625rem] min-[1440px]:group-data-condensed/header:h-6"
        />

        <div className="flex items-center justify-center max-lg:order-last max-lg:ms-0">
          {/* Wide + at top: inline list. Condensed or narrow: menu button. */}
          <PrimaryNav
            nav={links}
            active={active}
            // Visibility keys off the header's data-condensed (not state), so the pre-paint restore applies too.
            className="hidden animate-in fade-in-0 duration-300 lg:block lg:group-data-condensed/header:hidden"
          />
          <NavMenu
            nav={links}
            active={active}
            className="animate-in fade-in-0 zoom-in-95 duration-300 lg:hidden lg:group-data-condensed/header:flex"
          />
        </div>

        {/* 8px between the two actions; 36px boxes on phones, 40px on sm+. */}
        <div className="flex shrink-0 items-center justify-self-end gap-2 max-lg:ms-auto">
          <Link
            href={authLinks.login.href}
            className="hidden h-10 items-center rounded-box px-3 font-display text-small font-semibold whitespace-nowrap text-white/75 transition-colors duration-150 hover:bg-white/10 hover:text-white sm:inline-flex min-[1440px]:px-4"
          >
            {authLinks.login.label}
          </Link>

          {/* CTA: solid mint block on the ink bar. */}
          <Link
            href={authLinks.signup.href}
            className="on-accent group inline-flex h-9 items-center gap-1.5 rounded-box bg-primary px-3 font-display text-caption font-semibold whitespace-nowrap text-ink transition-colors duration-150 hover:bg-mint-hover sm:h-10 sm:px-5 sm:text-small"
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
