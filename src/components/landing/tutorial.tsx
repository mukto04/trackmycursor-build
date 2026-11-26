'use client';

import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { Section } from '@/components/blocks/section';
import { SectionHeader } from '@/components/blocks/section-header';
import { useLandingContent } from './landing-content';

/**
 * App tutorial: one video, edge to edge in the section frame.
 * Click-to-play: nothing downloads until the
 * visitor asks (`preload="none"`), no autoplay, native controls once playing.
 */
export function Tutorial() {
  const { tutorialContent: c } = useLandingContent();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    setStarted(true);
    // The play button unmounts; hand keyboard focus to the player and its controls.
    video.focus();
    void video.play().catch(() => {
      // Autoplay policy or decode error: controls stay visible so the visitor can retry.
    });
  };

  return (
    <Section id="tutorial" labelledBy="tutorial-title">
      <SectionHeader id="tutorial-title" title={c.title} description={c.description} />

      <div className="relative aspect-video w-full overflow-hidden bg-ink">
        <video
          ref={videoRef}
          src={c.video.src}
          poster={c.video.poster}
          width={c.video.width}
          height={c.video.height}
          preload="none"
          playsInline
          controls={started}
          tabIndex={started ? 0 : -1}
          aria-label={c.videoLabel}
          className="block size-full object-cover outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        />

        {!started && (
          <button
            type="button"
            onClick={play}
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
        )}
      </div>
    </Section>
  );
}
