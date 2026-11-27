'use client';

import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect } from 'react';

/** The landing page's active smooth scroller (null on dashboards and with reduced motion). */
let active: Lenis | null = null;

/** True while Lenis is gliding the page, so scroll-driven scenes can skip their own easing. */
export const isSmoothScrolling = () => active !== null;

/**
 * Inertial smooth scrolling for the landing page (Lenis), tuned like a
 * studio site: long expo-out glide, slightly damped wheel. Touch keeps native
 * scrolling; reduced-motion users get native scrolling too. Mounted only by
 * the landing tree, so dashboards are untouched.
 */
export function SmoothScroll() {
  useEffect(() => {
    // Runs at every width: it only smooths the wheel (no scroll-driven animation),
    // and without it wheel notches jump the page in raw steps (choppy below 1440px).
    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;

    const sync = () => {
      cleanup?.();
      cleanup = undefined;
      if (reduceMq.matches) return;

      const isTouch = window.matchMedia('(pointer: coarse)').matches;
      const lenis = new Lenis({
        // Short glide + full wheel distance: smooth but responsive (1.5s / 0.85 felt laggy).
        duration: isTouch ? 0.8 : 0.9,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // expo-out
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.2,
        syncTouch: false,
        anchors: { offset: -96 }, // in-page #links glide too, clear of the sticky header
      });
      active = lenis;

      let frame = requestAnimationFrame(function raf(time) {
        lenis.raf(time);
        frame = requestAnimationFrame(raf);
      });

      // Pinned sections change page height once images/fonts settle.
      const onLoad = () => lenis.resize();
      window.addEventListener('load', onLoad);

      // Language switch: BrandRoot already restored the reader's place natively;
      // adopt that position at once so Lenis doesn't glide to its old target.
      const onLocale = () => {
        lenis.resize();
        lenis.scrollTo(window.scrollY, { immediate: true, force: true });
      };
      window.addEventListener('tmc:locale-applied', onLocale);

      cleanup = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener('load', onLoad);
        window.removeEventListener('tmc:locale-applied', onLocale);
        lenis.destroy();
        if (active === lenis) active = null;
      };
    };

    sync();
    reduceMq.addEventListener('change', sync);
    return () => {
      cleanup?.();
      reduceMq.removeEventListener('change', sync);
    };
  }, []);

  return null;
}

/** Scroll to a page Y: glides through Lenis when active, else native (smooth unless reduced motion). */
export function scrollToY(y: number) {
  if (active) {
    active.scrollTo(y);
    return;
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
}
