import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';

/** Fill for a 15-minute block by ActivityLog.productivityScore. */
function blockFill(score: number | null) {
  if (score === null) return 'bg-muted';
  if (score === 0) return 'bg-ink/15';
  if (score < 60) return 'bg-primary/35';
  if (score < 80) return 'bg-primary/65';
  return 'bg-primary';
}

const legendFills = {
  high: 'bg-primary',
  medium: 'bg-primary/65',
  low: 'bg-primary/35',
  idle: 'bg-ink/15',
  none: 'bg-muted ring-1 ring-inset ring-line',
} as const;

/**
 * Coded Activity tab: one member's day, mirroring what the app records:
 * productivity score per interval (timeline), active apps and the task memo
 * (log). Visual is aria-hidden; screen readers get the summary.
 */
export function ActivityMock() {
  const { activityMock, percent } = useLandingContent();
  const { member, stats, blocks, startHour, log } = activityMock;
  const legend = (Object.keys(legendFills) as (keyof typeof legendFills)[]).map((id) => ({
    label: activityMock.legend[id],
    className: legendFills[id],
  }));
  const hours = blocks.length / 4;
  const ticks = [0, hours / 3, (hours * 2) / 3, hours].map(
    (h) => `${String(startHour + h).padStart(2, '0')}:00`,
  );

  return (
    <figure className="@container m-0 bg-card">
      <figcaption className="sr-only">{activityMock.summary}</figcaption>

      <div aria-hidden className="select-none">
        {/* App bar */}
        <div className="flex h-14 items-center gap-4 border-b border-line px-5">
          <span className="size-2 bg-primary" />
          <span className="font-display text-subtitle font-semibold text-ink">{activityMock.title}</span>
          <span className="ms-auto inline-flex items-center gap-2">
            <span className="grid size-7 place-items-center bg-mint-wash font-display text-caption font-semibold text-ink">
              {member.initials}
            </span>
            <span className="hidden text-body font-medium text-ink @md:inline">{member.name}</span>
          </span>
          <span className="bg-ink px-3 py-1.5 font-display text-caption font-medium text-card">{activityMock.day}</span>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 border-b border-line @3xl:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className={cn(
                'border-line px-5 py-4',
                i % 2 === 0 && 'border-e',
                i < 2 && 'border-b @3xl:border-b-0',
                i === 1 && '@3xl:border-e',
              )}
            >
              <p className="text-body text-muted-foreground">{s.label}</p>
              <p className="mt-1.5 font-display text-fluid-xl leading-none font-bold text-ink tabular-nums">
                {s.value}
              </p>
            </div>
          ))}
        </div>

        {/* Timeline */}
        <div className="border-b border-line p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <p className="font-display text-subtitle font-semibold text-ink">{activityMock.timeline}</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {legend.map((l) => (
                <li key={l.label} className="inline-flex items-center gap-1.5 text-caption text-ink/70">
                  <span className={cn('size-2.5', l.className)} />
                  {l.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-5 flex h-12 gap-px">
            {blocks.map((score, i) => (
              <span key={i} className={cn('flex-1', blockFill(score))} />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-caption text-ink/70 tabular-nums">
            {ticks.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>

        {/* Log */}
        <div>
          <p className="px-5 pt-5 pb-3 font-display text-subtitle font-semibold text-ink">{activityMock.logTitle}</p>
          <ul>
            {log.map((e) => (
              <li key={e.time} className="flex items-center gap-4 border-t border-line px-5 py-3">
                <span className="w-12 shrink-0 font-display text-caption font-medium text-ink/70 tabular-nums">{e.time}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-medium text-ink">{e.memo}</p>
                  <p className="truncate text-caption text-muted-foreground">{e.apps.join(' · ')}</p>
                </div>
                <div className="hidden w-24 @sm:block">
                  <div className="h-1.5 bg-muted">
                    <div className="h-full bg-ink" style={{ width: `${e.score}%` }} />
                  </div>
                </div>
                <span className="w-11 text-end font-display text-body font-semibold text-ink tabular-nums">
                  {percent(e.score)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}
