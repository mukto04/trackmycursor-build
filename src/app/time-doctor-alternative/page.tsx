import type { Metadata } from 'next';
import { SeoLandingPage } from '@/components/seo/SeoLandingPage';
import { buildSeoClusterMetadata } from '@/lib/seo-pages';

export const metadata: Metadata = buildSeoClusterMetadata('time-doctor-alternative');

export default function TimeDoctorAlternativePage() {
  return <SeoLandingPage slug="time-doctor-alternative" />;
}
