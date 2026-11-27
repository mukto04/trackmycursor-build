'use client';

import { ClosingCta } from '@/components/landing/closing-cta';
import { DesktopApp } from '@/components/landing/desktop-app';
import { HowItWorks } from '@/components/landing/how-it-works';
import { useLandingContent } from '@/components/landing/landing-content';
import { PageHero } from '@/components/landing/page-hero';
import { Tutorial } from '@/components/landing/tutorial';

/** /download: installers per platform, setup walkthrough video, how it works. */
export function DownloadPage() {
  const { pageHeroes } = useLandingContent();
  return (
    <>
      <PageHero {...pageHeroes.download} />
      <DesktopApp />
      <Tutorial />
      <HowItWorks />
      <ClosingCta />
    </>
  );
}
