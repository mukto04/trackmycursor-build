'use client';

import type { ReactNode } from 'react';
import { BrandRoot } from '@/components/blocks/brand-root';
import type { BrandPrefs } from '@/i18n/messages';
import { LandingContentProvider } from './landing-content';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { SmoothScroll } from './smooth-scroll';
import { WhatsAppButton } from './whatsapp-button';
import { YearEndOfferBar } from './year-end-offer-bar';
import '@/app/brand.css';

type LandingShellProps = {
  seatPrice?: number;
  prefs?: BrandPrefs;
  children: ReactNode;
};

/**
 * Frame shared by every marketing page (home, download, pricing, demo):
 * brand root + localized content, smooth scroll, header, footer and the
 * WhatsApp shortcut. Pages pass only their `<main>` sections.
 */
export function LandingShell({ seatPrice = 1, prefs, children }: LandingShellProps) {
  return (
    <BrandRoot prefs={prefs} className="tmc-landing min-h-dvh overflow-x-clip bg-background text-foreground">
      <LandingContentProvider seatPrice={seatPrice}>
        <SmoothScroll />
        <SiteHeader />
        <YearEndOfferBar />
        <main>{children}</main>
        <SiteFooter />
        <WhatsAppButton />
      </LandingContentProvider>
    </BrandRoot>
  );
}
