import { Download, EyeOff, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FeatureId } from './content';
import { useLandingContent } from './landing-content';

/* Small coded illustrations for the feature bento cards. Decorative only:
   every one is rendered inside an aria-hidden panel. Square corners, brand
   tokens, no imagery. Sample values. */

function ScreenLines({ accent = 1 }: { accent?: number }) {
  return (
    <div className="flex flex-col gap-1.5 p-3">
      {[72, 48, 88, 34, 64, 56].map((w, i) => (
        <span
          key={i}
          className={cn('h-1.5', i === accent || i === accent + 3 ? 'bg-primary/60' : 'bg-ink/12')}
          style={{ width: `${w}%` }}
        />
      ))}
    </div>
  );
}

/** Two monitors stitched into one capture; the right one under privacy blur. */
function CaptureArt() {
  const { featureArt } = useLandingContent();

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-3">
      <div className="flex w-full gap-1.5 border border-ink/80 bg-ink/80 p-1.5">
        <div className="aspect-[16/10] flex-1 bg-card">
          <ScreenLines />
        </div>
        <div className="relative aspect-[16/10] flex-1 overflow-hidden bg-card">
          <div className="blur-[3px]">
            <ScreenLines accent={2} />
          </div>
          <span className="absolute inset-0 grid place-items-center">
            <span className="inline-flex items-center gap-1.5 bg-card px-2 py-1 font-display text-caption font-medium text-ink">
              <EyeOff className="size-4" />
              {featureArt.blurred}
            </span>
          </span>
        </div>
      </div>
      <span className="inline-flex items-center gap-2 font-display text-caption font-medium whitespace-nowrap text-ink/70">
        <span className="h-px w-8 bg-ink/30" />
        {featureArt.screensCapture}
        <span className="h-px w-8 bg-ink/30" />
      </span>
    </div>
  );
}

const rhythm = [40, 62, 78, 70, 85, 66, 90, 74, 8, 6, 8, 58, 72, 88, 80, 92, 68, 76, 84, 60, 72, 86];

/** Input rhythm over time with an idle dip; nothing typed is stored. */
function ActivityArt() {
  const { featureArt } = useLandingContent();

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex h-24 items-end gap-1">
        {rhythm.map((h, i) => (
          <span key={i} className={cn('flex-1', h < 20 ? 'bg-ink/15' : 'bg-primary')} style={{ height: `${h}%` }} />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="font-display text-caption font-medium whitespace-nowrap text-ink/70">{featureArt.idleDetected}</span>
        <span className="inline-flex items-center gap-1.5 bg-card px-2 py-1 font-display text-caption font-medium whitespace-nowrap text-ink ring-1 ring-line">
          <ShieldCheck className="size-4 text-mint-deep" />
          {featureArt.noKeystrokes}
        </span>
      </div>
    </div>
  );
}

/** Per-app totals as a short ranked list. */
function AppsArt() {
  const { appRows } = useLandingContent().featureArt;

  return (
    <ul className="flex w-full max-w-xs flex-col gap-3">
      {appRows.map((a) => (
        <li key={a.name} className="flex items-center gap-3 bg-card p-2.5 ring-1 ring-line">
          <span className="grid size-8 shrink-0 place-items-center bg-muted font-display text-caption font-semibold text-ink">
            {a.tile}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-caption font-semibold text-ink">{a.name}</p>
            <div className="mt-1.5 h-1.5 bg-muted">
              <div className={cn('h-full', a.fill)} style={{ width: `${a.width}%` }} />
            </div>
          </div>
          <span className="font-display text-caption font-semibold text-ink tabular-nums">{a.time}</span>
        </li>
      ))}
    </ul>
  );
}

/** A week that filled itself, ready to export. */
function TimesheetsArt() {
  const { sheetDays, reportFile } = useLandingContent().featureArt;

  return (
    <div className="@container flex w-full max-w-md flex-col items-end gap-3">
      <span className="inline-flex items-center gap-1.5 bg-ink px-2 py-1 font-display text-caption font-medium text-card">
        <Download className="size-4" />
        {reportFile}
      </span>
      <div className="grid w-full grid-cols-3 bg-card ring-1 ring-line @sm:grid-cols-5">
        {sheetDays.map((d, i) => (
          <div
            key={d.day}
            className={cn(
              'px-2 py-3 text-center whitespace-nowrap',
              // Mon and Fri only when there is room; rules sit between visible cells.
              (i === 0 || i === 4) && 'hidden @sm:block',
              i === 1 && '@sm:border-s @sm:border-line',
              (i === 2 || i === 3 || i === 4) && 'border-s border-line',
              i === 3 && 'bg-mint-wash',
            )}
          >
            <p className="font-display text-caption font-medium text-ink/70">{d.day}</p>
            <p
              className={cn(
                'mt-1 font-display text-caption font-semibold tabular-nums',
                d.time === '–' ? 'text-ink/35' : 'text-ink',
              )}
            >
              {d.time}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

const arts: Record<FeatureId, () => React.JSX.Element> = {
  capture: CaptureArt,
  activity: ActivityArt,
  apps: AppsArt,
  timesheets: TimesheetsArt,
};

export function FeatureArt({ id }: { id: FeatureId }) {
  const Art = arts[id];
  return <Art />;
}
