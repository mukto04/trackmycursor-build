import type { Metadata } from 'next';
import PremiumLanding from './PremiumLanding';
import { prisma } from '@/lib/prisma';
import { getBrandPrefs } from '@/i18n/server';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildHomeJsonLd, buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'TrackMyCursor — Honest Laptop & Desktop Time Tracker for Remote Teams ($1/Seat)',
  description:
    'Lightweight laptop and desktop time tracking app for Windows, macOS, and Linux. Capture every monitor, measure activity without keylogging, and automate timesheets for $1 per seat per month.',
  path: '/',
  keywords: [
    'best laptop time tracker',
    'best time tracker app for remote teams',
    'cursor activity tracker',
    'lightweight Tauri time tracker',
    'employee screenshot monitoring software',
  ],
});

export default async function Home() {
  let seatPrice = 1;
  try {
    const seatSetting = await prisma.setting.findUnique({
      where: { key: 'seat_price_usd' },
    });
    if (seatSetting) {
      seatPrice = parseFloat(seatSetting.value) || 1;
    }
  } catch (err) {
    console.warn('[Landing Page] Dynamic seat price fetch bypassed:', err);
  }

  // Saved language/theme from cookies, so the HTML arrives in the visitor's language (no English flash).
  const prefs = await getBrandPrefs();

  return (
    <>
      <JsonLd data={buildHomeJsonLd(seatPrice)} />
      <PremiumLanding seatPrice={seatPrice} prefs={prefs} />
    </>
  );
}
