import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { RedeemClient } from './RedeemClient';

export const metadata: Metadata = {
  title: 'Redeem Partner License · TrackMyCursor',
  description: 'Activate your DealMirror or AppSumo license code and launch your TrackMyCursor workspace instantly.',
};

export default async function RedeemRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <LandingShell seatPrice={seatPrice} prefs={prefs}>
      <RedeemClient />
    </LandingShell>
  );
}
