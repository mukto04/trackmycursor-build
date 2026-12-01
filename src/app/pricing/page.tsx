import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { PricingPage } from './PricingPage';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildPageMetadata, buildPricingJsonLd } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Pricing — $1 Per Seat Monthly Time Tracker & 14-Day Free Trial',
  description:
    'Simple per-seat pricing for TrackMyCursor: $1 per seat per month with multi-monitor screenshots, activity tracking without keylogging, and automated timesheets. Start a 14-day free trial anytime.',
  path: '/pricing',
  keywords: [
    'cheap employee time tracker',
    '$1 per seat time tracker',
    'free trial time tracking software',
    'remote team time tracker pricing',
  ],
});

export default async function PricingRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <>
      <JsonLd data={buildPricingJsonLd(seatPrice)} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <PricingPage />
      </LandingShell>
    </>
  );
}
