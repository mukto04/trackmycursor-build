'use client';

import dynamic from 'next/dynamic';
import { SiteHeader } from '@/components/landing/site-header';
import { YearEndOfferBar } from '@/components/landing/year-end-offer-bar';
import { Hero } from '@/components/landing/hero';
import { SmoothScroll } from '@/components/landing/smooth-scroll';
import { Section } from '@/components/blocks/section';
import { BrandRoot } from '@/components/blocks/brand-root';
import { LandingContentProvider } from '@/components/landing/landing-content';
import type { BrandPrefs } from '@/i18n/messages';
import './brand.css';

/*
 * Below-the-fold sections: still server-rendered (same HTML, no layout shift),
 * but each ships as its own chunk and hydrates in its own task instead of one
 * long hydration task for the whole page.
 */
const PricingForm = dynamic(() => import('./PricingForm').then((m) => m.PricingForm));
const RibbonMarquee = dynamic(() => import('@/components/landing/ribbon-marquee').then((m) => m.RibbonMarquee));
const ActivityTrail = dynamic(() => import('@/components/landing/activity-trail').then((m) => m.ActivityTrail));
const Features = dynamic(() => import('@/components/landing/features').then((m) => m.Features));
const Manifesto = dynamic(() => import('@/components/landing/manifesto').then((m) => m.Manifesto));
const Comparison = dynamic(() => import('@/components/landing/comparison').then((m) => m.Comparison));
const HowItWorks = dynamic(() => import('@/components/landing/how-it-works').then((m) => m.HowItWorks));
const DesktopApp = dynamic(() => import('@/components/landing/desktop-app').then((m) => m.DesktopApp));
const ValueBand = dynamic(() => import('@/components/landing/value-band').then((m) => m.ValueBand));
const Faq = dynamic(() => import('@/components/landing/faq').then((m) => m.Faq));
const TestimonialDeck = dynamic(() => import('@/components/landing/testimonial-deck').then((m) => m.TestimonialDeck));
const ClosingCta = dynamic(() => import('@/components/landing/closing-cta').then((m) => m.ClosingCta));
const SiteFooter = dynamic(() => import('@/components/landing/site-footer').then((m) => m.SiteFooter));
const WhatsAppButton = dynamic(() => import('@/components/landing/whatsapp-button').then((m) => m.WhatsAppButton));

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
        <YearEndOfferBar />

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
