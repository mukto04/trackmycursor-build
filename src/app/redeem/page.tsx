import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { RedeemClient } from './RedeemClient';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Redeem DealMirror or AppSumo Partner License',
  description:
    'Activate your DealMirror or AppSumo license code and launch your TrackMyCursor remote team time tracking workspace instantly.',
  path: '/redeem',
  keywords: ['AppSumo time tracker', 'DealMirror lifetime deal time tracker', 'redeem TrackMyCursor code'],
});

export default async function RedeemRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <LandingShell seatPrice={seatPrice} prefs={prefs}>
      <RedeemClient />
    </LandingShell>
  );
}
