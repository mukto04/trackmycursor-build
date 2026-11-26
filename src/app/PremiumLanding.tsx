'use client';

import { PricingForm } from './PricingForm';
import { SiteHeader } from '@/components/landing/site-header';
import { Hero } from '@/components/landing/hero';
import { RibbonMarquee } from '@/components/landing/ribbon-marquee';
import { Features } from '@/components/landing/features';
import { Comparison } from '@/components/landing/comparison';
import { HowItWorks } from '@/components/landing/how-it-works';
import { Tutorial } from '@/components/landing/tutorial';
import { DesktopApp } from '@/components/landing/desktop-app';
import { ValueBand } from '@/components/landing/value-band';
import { Faq } from '@/components/landing/faq';
import { ClosingCta } from '@/components/landing/closing-cta';
import { SiteFooter } from '@/components/landing/site-footer';
import { WhatsAppButton } from '@/components/landing/whatsapp-button';
import { Section } from '@/components/blocks/section';
import { BrandRoot } from '@/components/blocks/brand-root';
import { LandingContentProvider } from '@/components/landing/landing-content';
import type { BrandPrefs } from '@/i18n/server';
import './brand.css';

type PremiumLandingProps = {
  seatPrice?: number;
  prefs: BrandPrefs;
};

export default function PremiumLanding({ seatPrice = 1, prefs }: PremiumLandingProps) {
  return (
    <BrandRoot prefs={prefs} className="min-h-dvh overflow-x-clip bg-background text-foreground">
      <LandingContentProvider seatPrice={seatPrice}>
        <SiteHeader />

        <main>
          <Hero />
          <RibbonMarquee />
          <Features />
          <Comparison />
          <HowItWorks />
          <Tutorial />
          <DesktopApp />
          <ValueBand />
          <Section id="pricing" labelledBy="pricing-title">
            <PricingForm />
          </Section>
          <Faq />
          <ClosingCta />
        </main>

        <SiteFooter />
        <WhatsAppButton />
      </LandingContentProvider>
    </BrandRoot>
  );
}
