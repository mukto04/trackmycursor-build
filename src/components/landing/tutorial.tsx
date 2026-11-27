'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import { Section } from '@/components/blocks/section';
import { SectionHeader } from '@/components/blocks/section-header';
import { useLandingContent } from './landing-content';

/**
 * App tutorial: click-to-play YouTube embed with instant local poster image.
 * Nothing loads from YouTube until the visitor clicks Play.
 */
export function Tutorial() {
  const { tutorialContent: c } = useLandingContent();
  const [started, setStarted] = useState(false);

  return (
    <Section id="tutorial" labelledBy="tutorial-title">
      <SectionHeader id="tutorial-title" title={c.title} description={c.description} />

      <div className="relative aspect-video w-full overflow-hidden bg-ink">
        {started ? (
          <iframe
            src={`${c.video.src}?autoplay=1&rel=0&modestbranding=1`}
            title={c.videoLabel}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="block size-full border-0 bg-ink"
          />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={c.video.poster}
              alt={c.videoLabel}
              width={c.video.width}
              height={c.video.height}
              className="block size-full object-cover"
            />
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="group absolute inset-0 grid cursor-pointer place-items-center bg-ink/35 transition-colors duration-200 hover:bg-ink/25 focus-visible:outline-none"
            >
              <span className="flex flex-col items-center gap-4">
                <span className="on-accent grid size-16 place-items-center bg-primary text-ink transition-colors duration-200 group-hover:bg-mint-hover group-focus-visible:ring-4 group-focus-visible:ring-white sm:size-20">
                  <Play aria-hidden className="size-7 translate-x-0.5 fill-current sm:size-8" />
                </span>
                <span className="surface-ink bg-ink px-3 py-1.5 font-display text-small font-semibold text-white">
                  {c.play}
                  <span className="ms-2 font-medium text-white/70 tabular-nums">{c.durationLabel}</span>
                </span>
              </span>
            </button>
          </>
        )}
      </div>
    </Section>
  );
}
