import type { Metadata } from 'next';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { DemoPage } from './DemoPage';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildDemoJsonLd, buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Live Interactive Demo — Try TrackMyCursor Without Signing Up',
  description:
    'Explore the TrackMyCursor Company Admin console, Employee Portal, and live desktop tracker app right now with pre-configured demo credentials and no credit card required.',
  path: '/demo',
  keywords: [
    'time tracker live demo',
    'employee monitoring demo workspace',
    'test desktop time tracker online',
  ],
});

export default async function DemoRoute() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  return (
    <>
      <JsonLd data={buildDemoJsonLd()} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <DemoPage />
      </LandingShell>
    </>
  );
}
