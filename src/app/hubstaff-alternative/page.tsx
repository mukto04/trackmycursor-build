import type { Metadata } from 'next';
import { SeoLandingPage } from '@/components/seo/SeoLandingPage';
import { buildSeoClusterMetadata } from '@/lib/seo-pages';

export const metadata: Metadata = buildSeoClusterMetadata('hubstaff-alternative');

export default function HubstaffAlternativePage() {
  return <SeoLandingPage slug="hubstaff-alternative" />;
}
