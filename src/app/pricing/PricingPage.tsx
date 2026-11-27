'use client';

import { Section } from '@/components/blocks/section';
import { ClosingCta } from '@/components/landing/closing-cta';
import { Comparison } from '@/components/landing/comparison';
import { Faq } from '@/components/landing/faq';
import { useLandingContent } from '@/components/landing/landing-content';
import { PageHero } from '@/components/landing/page-hero';
import { ValueBand } from '@/components/landing/value-band';
import { PricingForm } from '../PricingForm';

/** /pricing: trial / checkout configurator, value examples, comparison, FAQ. */
export function PricingPage() {
  const { pageHeroes } = useLandingContent();
  return (
    <>
      <PageHero {...pageHeroes.pricing} />
      <Section id="pricing" labelledBy="pricing-title">
        <PricingForm />
      </Section>
      <ValueBand />
      <Comparison />
      <Faq />
      <ClosingCta />
    </>
  );
}
