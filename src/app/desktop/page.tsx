import type { Metadata } from 'next';
import DesktopClientLoader from './DesktopClientLoader';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Desktop Tracker Client',
  description: 'TrackMyCursor desktop tracker interface.',
  path: '/desktop',
  noIndex: true,
});

export default function DesktopPage() {
  return <DesktopClientLoader />;
}
