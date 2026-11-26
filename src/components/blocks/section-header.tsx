import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type SectionHeaderProps = {
  id: string;
  title: string;
  description?: ReactNode;
  className?: string;
  /** Adds the bottom rule that separates the header from the section body. */
  ruled?: boolean;
};

/** Left-aligned section title + optional one-line description. No eyebrow. */
export function SectionHeader({ id, title, description, className, ruled = true }: SectionHeaderProps) {
  return (
    <header className={cn('px-gutter pt-section pb-12 md:pb-14', ruled && 'border-b border-line', className)}>
      <h2
        id={id}
        className="max-w-[20ch] text-fluid-xl leading-[1.1] font-extrabold text-balance text-ink"
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-4 max-w-[52ch] text-subtitle leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      ) : null}
    </header>
  );
}
