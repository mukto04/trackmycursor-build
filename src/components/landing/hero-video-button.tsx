'use client';

import { Play } from 'lucide-react';
import { useBrandPortalProps } from '@/components/blocks/brand-root';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';

/**
 * Hero's primary action: mint button that opens the app tutorial in a dialog.
 * The video only loads once the dialog opens (it mounts with the content) and
 * starts playing on open; closing unmounts it, which stops playback.
 */
export function HeroVideoButton({ label }: { label: string }) {
  const { tutorialContent: c } = useLandingContent();
  // Dialog renders in a portal outside the page root: carry theme, language and fonts over.
  const portal = useBrandPortalProps();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="group inline-flex h-12 cursor-pointer items-center justify-center gap-2.5 rounded-box bg-primary px-7 font-display text-body font-semibold text-primary-foreground transition-colors duration-200 hover:bg-mint-hover active:translate-y-px"
        >
          <Play aria-hidden className="size-4 fill-current" />
          {label}
          <span className="font-medium text-primary-foreground/70 tabular-nums">{c.durationLabel}</span>
        </button>
      </DialogTrigger>

      <DialogContent
        lang={portal.lang}
        dir={portal.dir}
        data-theme={portal['data-theme']}
        className={cn(
          portal.className,
          'max-w-[calc(100%-2rem)] gap-0 overflow-hidden rounded-box border-0 bg-ink p-0 sm:max-w-5xl',
          '[&>[data-slot=dialog-close]]:z-10 [&>[data-slot=dialog-close]]:grid [&>[data-slot=dialog-close]]:size-10 [&>[data-slot=dialog-close]]:place-items-center [&>[data-slot=dialog-close]]:top-2 [&>[data-slot=dialog-close]]:right-2 [&>[data-slot=dialog-close]]:bg-ink/70 [&>[data-slot=dialog-close]]:text-white [&>[data-slot=dialog-close]]:opacity-100',
        )}
      >
        <DialogTitle className="sr-only">{c.videoLabel}</DialogTitle>
        <DialogDescription className="sr-only">{c.description}</DialogDescription>
        <iframe
          src={`${c.video.src}?autoplay=1&rel=0&modestbranding=1`}
          title={c.videoLabel}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="block aspect-video h-auto w-full border-0 bg-ink"
        />
      </DialogContent>
    </Dialog>
  );
}
