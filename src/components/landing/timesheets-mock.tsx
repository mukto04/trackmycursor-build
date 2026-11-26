import { Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';
import { MockChip, MockFrame } from './mock-frame';

/** Day column visibility by container width: weekdays from @xl, weekend from @3xl. */
const dayCell = (i: number) => (i < 5 ? 'hidden @xl:table-cell' : 'hidden @3xl:table-cell');

/**
 * Coded Timesheets tab: TimeEntry durations summed per member per day,
 * with row and team totals. Narrow containers collapse to member + total.
 */
export function TimesheetsMock() {
  const { timesheetsMock, formatMinutes } = useLandingContent();
  const { days, rows, todayIndex } = timesheetsMock;
  const dayTotals = days.map((_, d) => rows.reduce<number>((sum, r) => sum + r.minutes[d], 0));
  const grandTotal = dayTotals.reduce((a, b) => a + b, 0);

  return (
    <MockFrame
      title={timesheetsMock.title}
      summary={timesheetsMock.summary}
      actions={
        <>
          <MockChip active>{timesheetsMock.range}</MockChip>
          <span className="hidden items-center gap-1.5 font-display text-caption font-medium text-ink @md:inline-flex">
            <Download className="size-4" />
            {timesheetsMock.exportCsv}
          </span>
        </>
      }
    >
      <table className="w-full border-collapse text-start">
        <thead>
          <tr className="border-b border-line">
            <th className="px-5 py-3 font-display text-caption font-medium text-ink/70">{timesheetsMock.member}</th>
            {days.map((d, i) => (
              <th
                key={d}
                className={cn(
                  'px-3 py-3 text-end font-display text-caption font-medium',
                  dayCell(i),
                  i === todayIndex ? 'bg-mint-wash text-ink' : 'text-ink/70',
                )}
              >
                {d}
              </th>
            ))}
            <th className="px-5 py-3 text-end font-display text-caption font-medium text-ink/70">{timesheetsMock.total}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const total = r.minutes.reduce<number>((a, b) => a + b, 0);
            return (
              <tr key={r.name} className="border-b border-line">
                <td className="px-5 py-3">
                  <span className="flex items-center gap-3">
                    <span className="grid size-8 shrink-0 place-items-center bg-mint-wash font-display text-caption font-semibold text-ink">
                      {r.initials}
                    </span>
                    <span className="truncate text-body font-medium text-ink">{r.name}</span>
                  </span>
                </td>
                {r.minutes.map((m, i) => (
                  <td
                    key={i}
                    className={cn(
                      'px-3 py-3 text-end text-body tabular-nums',
                      dayCell(i),
                      i === todayIndex && 'bg-mint-wash',
                      m ? 'text-ink' : 'text-ink/35',
                    )}
                  >
                    {m ? formatMinutes(m) : '–'}
                  </td>
                ))}
                <td className="px-5 py-3 text-end font-display text-body font-semibold text-ink tabular-nums">
                  {formatMinutes(total)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="bg-muted">
            <td className="px-5 py-3 font-display text-body font-semibold text-ink">{timesheetsMock.teamTotal}</td>
            {dayTotals.map((m, i) => (
              <td key={i} className={cn('px-3 py-3 text-end text-body text-ink/70 tabular-nums', dayCell(i))}>
                {m ? formatMinutes(m) : '–'}
              </td>
            ))}
            <td className="px-5 py-3 text-end font-display text-body font-bold text-ink tabular-nums">
              {formatMinutes(grandTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </MockFrame>
  );
}
