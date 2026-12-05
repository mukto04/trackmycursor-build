import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { RedeemClient } from './RedeemClient';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Redeem Partner License',
  description:
    'Activate your partner license code and launch your TrackMyCursor remote team time tracking workspace instantly.',
  path: '/redeem',
  keywords: ['redeem TrackMyCursor code', 'partner lifetime license', 'activate TrackMyCursor workspace'],
});

export default async function RedeemRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <LandingShell seatPrice={seatPrice} prefs={prefs}>
      <RedeemClient />
    </LandingShell>
  );
}
