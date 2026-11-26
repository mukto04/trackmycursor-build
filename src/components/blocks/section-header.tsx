import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type SectionHeaderProps = {
  id: string;
  title: string;
  description?: ReactNode;
  className?: string;
};

/** Centred section title (shared landing size) + optional one-line description. */
export function SectionHeader({ id, title, description, className }: SectionHeaderProps) {
  return (
    <header className={cn('mx-auto flex max-w-4xl flex-col items-center px-gutter pt-section pb-12 text-center md:pb-14', className)}>
      <h2
        id={id}
        className="max-w-[20ch] font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink"
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-5 max-w-[52ch] text-subtitle leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      ) : null}
    </header>
  );
}
