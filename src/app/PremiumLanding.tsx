'use client';

import { PricingForm } from './PricingForm';
import { SiteHeader } from '@/components/landing/site-header';
import { Hero } from '@/components/landing/hero';
import { RibbonMarquee } from '@/components/landing/ribbon-marquee';
import { ActivityTrail } from '@/components/landing/activity-trail';
import { Features } from '@/components/landing/features';
import { Manifesto } from '@/components/landing/manifesto';
import { Comparison } from '@/components/landing/comparison';
import { HowItWorks } from '@/components/landing/how-it-works';
import { DesktopApp } from '@/components/landing/desktop-app';
import { ValueBand } from '@/components/landing/value-band';
import { Faq } from '@/components/landing/faq';
import { TestimonialDeck } from '@/components/landing/testimonial-deck';
import { ClosingCta } from '@/components/landing/closing-cta';
import { SiteFooter } from '@/components/landing/site-footer';
import { WhatsAppButton } from '@/components/landing/whatsapp-button';
import { SmoothScroll } from '@/components/landing/smooth-scroll';
import { Section } from '@/components/blocks/section';
import { BrandRoot } from '@/components/blocks/brand-root';
import { LandingContentProvider } from '@/components/landing/landing-content';
import type { BrandPrefs } from '@/i18n/messages';
import './brand.css';

type PremiumLandingProps = {
  seatPrice?: number;
  prefs?: BrandPrefs;
};

export default function PremiumLanding({ seatPrice = 1, prefs }: PremiumLandingProps) {
  return (
    <BrandRoot prefs={prefs} className="tmc-landing min-h-dvh overflow-x-clip bg-background text-foreground">
      <LandingContentProvider seatPrice={seatPrice}>
        <SmoothScroll />
        <SiteHeader />

        <main>
          <Hero />
          <RibbonMarquee />
          <Features />
          <ActivityTrail />
          <Comparison />
          <HowItWorks />
          {/* Sits in the gap above the download section; the neighbours'
              section padding frames it, so it adds none of its own. */}
          <Manifesto className="py-0" />
          <DesktopApp />
          <ValueBand />
          <TestimonialDeck />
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
