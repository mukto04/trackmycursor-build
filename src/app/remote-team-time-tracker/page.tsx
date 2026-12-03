import type { Metadata } from 'next';
import { SeoLandingPage } from '@/components/seo/SeoLandingPage';
import { buildSeoClusterMetadata } from '@/lib/seo-pages';

export const metadata: Metadata = buildSeoClusterMetadata('remote-team-time-tracker');

export default function RemoteTeamTimeTrackerPage() {
  return <SeoLandingPage slug="remote-team-time-tracker" />;
}
