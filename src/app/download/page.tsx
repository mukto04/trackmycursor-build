import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { DownloadPage } from './DownloadPage';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildDownloadJsonLd, buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Download Desktop & Laptop Time Tracker App (Windows, macOS, Linux)',
  description:
    'Download the lightweight native TrackMyCursor app built with Rust and Tauri for Windows (.exe), macOS Apple Silicon & Intel (.dmg), and Linux (.deb & AppImage). Works offline with auto-sync.',
  path: '/download',
  keywords: [
    'download laptop time tracker',
    'Windows time tracker app download',
    'macOS time tracker dmg',
    'Linux time tracker deb',
    'offline desktop time tracker',
  ],
});

export default async function DownloadRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <>
      <JsonLd data={buildDownloadJsonLd(seatPrice)} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <DownloadPage />
      </LandingShell>
    </>
  );
}
