import { TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OverviewMember } from './content';
import { useLandingContent } from './landing-content';

const statusDot: Record<OverviewMember['status'], string> = {
  active: 'bg-primary',
  idle: 'bg-ink/35',
  offline: 'bg-ink/15',
};

/**
 * Coded stand-in for the Overview screenshot: crisp at any width, built from
 * brand tokens (square corners, 1px rules). Sample data from `overviewMock`.
 * The visual is aria-hidden; screen readers get one summary via figcaption.
 * Layout adapts with container queries, since it lives inside the preview.
 */
export function OverviewMock() {
  const { overviewMock } = useLandingContent();
  const { stats, week, rows: members, todayIndex, statusLabel } = overviewMock;
  const maxHours = Math.max(...week.map((d) => d.hours));

  return (
    <figure className="@container m-0 bg-card">
      <figcaption className="sr-only">{overviewMock.summary}</figcaption>

      <div aria-hidden className="select-none">
        {/* App bar */}
        <div className="flex h-14 items-center gap-4 border-b border-line px-5">
          <span className="size-2 bg-primary" />
          <span className="font-display text-subtitle font-semibold text-ink">{overviewMock.title}</span>
          <div className="ms-auto hidden items-center @md:flex">
            {overviewMock.ranges.map((r, i) => (
              <span
                key={r}
                className={cn(
                  'px-3 py-1.5 font-display text-caption font-medium',
                  i === 0 ? 'bg-ink text-card' : 'text-ink/70',
                )}
              >
                {r}
              </span>
            ))}
          </div>
          <span className="ms-auto inline-flex items-center gap-2 text-caption text-ink/70 @md:ms-4">
            <span className="size-2 bg-primary motion-safe:animate-pulse" />
            {overviewMock.live}
          </span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 border-b border-line @3xl:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className={cn(
                'border-line p-5',
                i % 2 === 0 && 'border-e',
                i < 2 && 'border-b @3xl:border-b-0',
                i === 1 && '@3xl:border-e',
              )}
            >
              <p className="text-body text-muted-foreground">{s.label}</p>
              <p className="mt-2 font-display text-fluid-xl leading-none font-bold text-ink tabular-nums">{s.value}</p>
              {'delta' in s && s.delta && (
                <p className="mt-2 inline-flex items-center gap-1 text-caption text-ink/70">
                  <TrendingUp className="size-4 text-mint-deep" strokeWidth={2.25} />
                  {s.delta}
                  <span className="hidden @2xl:inline">{overviewMock.vsYesterday}</span>
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="grid @3xl:grid-cols-[1.15fr_1fr]">
          {/* Weekly hours chart */}
          <div className="border-b border-line p-5 @3xl:border-e @3xl:border-b-0">
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-display text-subtitle font-semibold text-ink">{overviewMock.hoursThisWeek}</p>
              <p className="text-body text-muted-foreground tabular-nums">{overviewMock.weekTotal}</p>
            </div>
            <div className="mt-6 flex h-44 items-end gap-2 @md:gap-3">
              {week.map((d, i) => (
                <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-caption text-ink/70 tabular-nums">{d.hours}</span>
                  <span
                    className={cn('w-full', i === todayIndex ? 'bg-ink' : d.hours > 20 ? 'bg-primary' : 'bg-ink/15')}
                    style={{ height: `${(d.hours / maxHours) * 100}%` }}
                  />
                  <span className={cn('text-caption', i === todayIndex ? 'font-semibold text-ink' : 'text-ink/70')}>
                    {d.day}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Team list */}
          <div>
            <div className="flex items-baseline justify-between gap-4 px-5 pt-5 pb-3">
              <p className="font-display text-subtitle font-semibold text-ink">{overviewMock.team}</p>
              <p className="text-body text-muted-foreground">{overviewMock.members}</p>
            </div>
            <ul>
              {members.map((m) => (
                <li key={m.name} className="flex items-center gap-3 border-t border-line px-5 py-3">
                  <span className="grid size-9 shrink-0 place-items-center bg-mint-wash font-display text-caption font-semibold text-ink">
                    {m.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium text-ink">{m.name}</p>
                    <p className="flex items-center gap-1.5 truncate text-caption text-muted-foreground">
                      <span className={cn('size-1.5 shrink-0', statusDot[m.status])} />
                      {statusLabel[m.status]} · {m.app}
                    </p>
                  </div>
                  <div className="hidden w-20 @sm:block">
                    <div className="h-1.5 bg-muted">
                      <div className="h-full bg-ink" style={{ width: `${m.activity}%` }} />
                    </div>
                  </div>
                  <span className="w-16 text-end font-display text-body font-semibold text-ink tabular-nums">
                    {m.tracked}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </figure>
  );
}
