import type { Metadata } from 'next';
import { SeoLandingPage } from '@/components/seo/SeoLandingPage';
import { buildSeoClusterMetadata } from '@/lib/seo-pages';

export const metadata: Metadata = buildSeoClusterMetadata('employee-time-tracking-software');

export default function EmployeeTimeTrackingSoftwarePage() {
  return <SeoLandingPage slug="employee-time-tracking-software" />;
}
