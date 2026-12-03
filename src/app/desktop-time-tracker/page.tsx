import type { Metadata } from 'next';
import { SeoLandingPage } from '@/components/seo/SeoLandingPage';
import { buildSeoClusterMetadata } from '@/lib/seo-pages';

export const metadata: Metadata = buildSeoClusterMetadata('desktop-time-tracker');

export default function DesktopTimeTrackerPage() {
  return <SeoLandingPage slug="desktop-time-tracker" />;
}
