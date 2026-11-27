import type { ReactNode } from 'react';

type MockFrameProps = {
  title: string;
  /** Read by screen readers instead of the (aria-hidden) visual. */
  summary: string;
  /** Right side of the app bar (filters, member, actions). */
  actions?: ReactNode;
  children: ReactNode;
};

/**
 * Shared shell for the coded product-preview mocks: a figure with an
 * sr-only summary, a 56px app bar (mint square + title + actions) and the
 * mock body. Body is aria-hidden; it is illustration, not interactive UI.
 * Children can use container queries (`@md:`, `@3xl:`).
 */
export function MockFrame({ title, summary, actions, children }: MockFrameProps) {
  return (
    <figure className="@container m-0 bg-card">
      <figcaption className="sr-only">{summary}</figcaption>
      <div aria-hidden className="select-none">
        <div className="flex h-14 items-center gap-4 border-b border-line px-5">
          <span className="size-2 shrink-0 bg-primary" />
          <span className="font-display text-subtitle font-semibold text-ink">{title}</span>
          {actions && <div className="ms-auto flex items-center gap-3">{actions}</div>}
        </div>
        {children}
      </div>
    </figure>
  );
}

/** Small square chip used in mock app bars (e.g. "Today", "This week"). */
export function MockChip({ children, active = false }: { children: ReactNode; active?: boolean }) {
  return (
    <span
      className={
        active
          ? 'bg-ink px-3 py-1.5 font-display text-caption font-medium text-card'
          : 'px-3 py-1.5 font-display text-caption font-medium text-ink/70'
      }
    >
      {children}
    </span>
  );
}
