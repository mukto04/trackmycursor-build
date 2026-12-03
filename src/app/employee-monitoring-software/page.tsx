import type { Metadata } from 'next';
import { SeoLandingPage } from '@/components/seo/SeoLandingPage';
import { buildSeoClusterMetadata } from '@/lib/seo-pages';

export const metadata: Metadata = buildSeoClusterMetadata('employee-monitoring-software');

export default function EmployeeMonitoringSoftwarePage() {
  return <SeoLandingPage slug="employee-monitoring-software" />;
}
