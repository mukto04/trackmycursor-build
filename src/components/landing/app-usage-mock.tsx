import { cn } from '@/lib/utils';
import { format } from '@/i18n/messages';
import { useLandingContent } from './landing-content';
import { MockChip, MockFrame } from './mock-frame';

/** "VS Code" -> "VS", "Google Meet" -> "GM", "Figma" -> "F". */
function appInitials(name: string) {
  const [first, second] = name.split(' ');
  if (first.length <= 3 && first === first.toUpperCase()) return first;
  return second ? (first[0] + second[0]).toUpperCase() : first[0].toUpperCase();
}

/**
 * Coded App usage tab: ActivityLog.activeApps aggregated for the day.
 * A stacked category bar on top, then apps ranked by time.
 */
export function AppUsageMock() {
  const { appUsageMock, formatMinutes } = useLandingContent();
  const { categories, apps } = appUsageMock;
  const fillFor: Record<string, string> = Object.fromEntries(categories.map((c) => [c.id, c.fill]));
  const total = apps.reduce((sum, a) => sum + a.minutes, 0);
  const max = Math.max(...apps.map((a) => a.minutes));
  const byCategory = categories
    .map((c) => ({
      ...c,
      minutes: apps.filter((a) => a.category === c.id).reduce((s, a) => s + a.minutes, 0),
    }))
    .filter((c) => c.minutes > 0);

  return (
    <MockFrame
      title={appUsageMock.title}
      summary={appUsageMock.summary}
      actions={
        <>
          <MockChip active>{appUsageMock.range}</MockChip>
          <span className="hidden @md:inline">
            <MockChip>{appUsageMock.otherRange}</MockChip>
          </span>
        </>
      }
    >
      {/* Category split */}
      <div className="border-b border-line p-5">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-display text-subtitle font-semibold text-ink">{appUsageMock.byCategory}</p>
          <p className="text-body text-muted-foreground tabular-nums">{format(appUsageMock.total, { value: formatMinutes(total) })}</p>
        </div>
        <div className="mt-4 flex h-3 gap-px">
          {byCategory.map((c) => (
            <span key={c.id} className={c.fill} style={{ width: `${(c.minutes / total) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
          {byCategory.map((c) => (
            <li key={c.id} className="inline-flex items-center gap-2 text-caption text-ink/70">
              <span className={cn('size-2.5', c.fill)} />
              {c.name}
              <span className="font-display font-semibold text-ink tabular-nums">{formatMinutes(c.minutes)}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Ranked apps */}
      <ul>
        {apps.map((a, i) => (
          <li key={a.name} className={cn('flex items-center gap-4 px-5 py-3', i > 0 && 'border-t border-line')}>
            <span className="grid size-9 shrink-0 place-items-center bg-muted font-display text-caption font-semibold text-ink">
              {appInitials(a.name)}
            </span>
            <div className="w-28 min-w-0 shrink-0 @xl:w-40">
              <p className="truncate text-body font-medium text-ink">{a.name}</p>
              <p className="truncate text-caption text-muted-foreground">{a.categoryLabel}</p>
            </div>
            <div className="h-2 flex-1 bg-muted">
              <div className={cn('h-full', fillFor[a.category])} style={{ width: `${(a.minutes / max) * 100}%` }} />
            </div>
            <span className="w-16 text-end font-display text-body font-semibold text-ink tabular-nums">
              {formatMinutes(a.minutes)}
            </span>
          </li>
        ))}
      </ul>
    </MockFrame>
  );
}
