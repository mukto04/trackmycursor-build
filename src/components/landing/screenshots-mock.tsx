import { EyeOff, Monitor } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ScreenshotMockItem } from './content';
import { useLandingContent } from './landing-content';
import { MockChip, MockFrame } from './mock-frame';

/** Abstract window content: square blocks only, no real imagery. */
function FakeScreen({ layout }: { layout: ScreenshotMockItem['layout'] }) {
  if (layout === 'code') {
    return (
      <div className="flex h-full">
        <div className="w-1/5 bg-ink/10" />
        <div className="flex flex-1 flex-col gap-1.5 p-2.5">
          {[70, 45, 85, 30, 60, 50, 75].map((w, i) => (
            <span
              key={i}
              className={cn('h-1.5', i % 3 === 1 ? 'bg-primary/60' : 'bg-ink/15')}
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
      </div>
    );
  }
  if (layout === 'doc') {
    return (
      <div className="mx-auto flex h-full w-3/5 flex-col gap-1.5 py-3">
        <span className="h-2.5 w-1/2 bg-ink/25" />
        {[100, 92, 96, 70, 100, 85].map((w, i) => (
          <span key={i} className="h-1.5 bg-ink/12" style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  }
  if (layout === 'grid') {
    return (
      <div className="grid h-full grid-cols-3 gap-1.5 p-2.5">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={i === 1 ? 'bg-primary/40' : 'bg-ink/12'} />
        ))}
      </div>
    );
  }
  return (
    <div className="grid h-full grid-cols-2 gap-1 bg-muted p-1">
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} className={i === 0 ? 'bg-primary/35' : 'bg-ink/15'} />
      ))}
    </div>
  );
}

/**
 * Coded Screenshots tab: one member's captures for the day with time and
 * activity score. Shows a stitched dual-monitor capture and the optional
 * privacy blur, both product features.
 */
export function ScreenshotsMock() {
  const { screenshotsMock, percent } = useLandingContent();
  const { member, items } = screenshotsMock;

  return (
    <MockFrame
      title={screenshotsMock.title}
      summary={screenshotsMock.summary}
      actions={
        <>
          <span className="inline-flex items-center gap-2">
            <span className="grid size-7 place-items-center bg-mint-wash font-display text-caption font-semibold text-ink">
              {member.initials}
            </span>
            <span className="hidden text-body font-medium text-ink @md:inline">{member.name}</span>
          </span>
          <MockChip active>{screenshotsMock.today}</MockChip>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4 p-5 @xl:grid-cols-3 @4xl:grid-cols-4">
        {items.map((s) => (
          <div key={s.time}>
            <div className="relative aspect-video overflow-hidden border border-line bg-muted">
              <div className={cn('flex h-full gap-px bg-line', s.blurred && 'blur-[3px]')}>
                {Array.from({ length: s.screens }, (_, i) => (
                  <div key={i} className="flex-1 bg-card">
                    <FakeScreen layout={s.layout} />
                  </div>
                ))}
              </div>
              {s.blurred && (
                <span className="absolute inset-0 grid place-items-center">
                  <span className="inline-flex items-center gap-1.5 bg-card px-2 py-1 font-display text-caption font-medium text-ink">
                    <EyeOff className="size-4" />
                    {screenshotsMock.blurred}
                  </span>
                </span>
              )}
              {s.screens === 2 && (
                <span className="absolute top-1.5 start-1.5 inline-flex items-center gap-1 bg-ink px-1.5 py-0.5 font-display text-caption font-medium text-card">
                  <Monitor className="size-3.5" />
                  {screenshotsMock.twoScreens}
                </span>
              )}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="font-display text-caption font-medium text-ink/70 tabular-nums">{s.time}</span>
              <span className="inline-flex items-center gap-1.5 font-display text-caption font-semibold text-ink tabular-nums">
                <span className={cn('size-1.5', s.score >= 80 ? 'bg-primary' : 'bg-ink/30')} />
                {percent(s.score)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </MockFrame>
  );
}
