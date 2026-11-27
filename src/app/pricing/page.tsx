import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { PricingPage } from './PricingPage';

export const metadata: Metadata = {
  title: 'Pricing · TrackMyCursor',
};

export default async function PricingRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <LandingShell seatPrice={seatPrice} prefs={prefs}>
      <PricingPage />
    </LandingShell>
  );
}
