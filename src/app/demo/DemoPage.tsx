'use client';

import { ClosingCta } from '@/components/landing/closing-cta';
import { DemoRequest } from '@/components/landing/demo-request';
import { useLandingContent } from '@/components/landing/landing-content';
import { PageHero } from '@/components/landing/page-hero';

/** /demo: shared demo sign-in + guided demo request, closing CTA underneath. */
export function DemoPage() {
  const { pageHeroes } = useLandingContent();
  return (
    <>
      <PageHero {...pageHeroes.demo} />
      <DemoRequest />
      <ClosingCta />
    </>
  );
}
