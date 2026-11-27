import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { DemoPage } from './DemoPage';

export const metadata: Metadata = {
  title: 'Book a demo · TrackMyCursor',
};

export default async function DemoRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <LandingShell seatPrice={seatPrice} prefs={prefs}>
      <DemoPage />
    </LandingShell>
  );
}
