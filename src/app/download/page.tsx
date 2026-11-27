import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { DownloadPage } from './DownloadPage';

export const metadata: Metadata = {
  title: 'Download the desktop app · TrackMyCursor',
};

export default async function DownloadRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <LandingShell seatPrice={seatPrice} prefs={prefs}>
      <DownloadPage />
    </LandingShell>
  );
}
