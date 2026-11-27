import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type SectionProps = {
  id?: string;
  /** id of the section's heading, for `aria-labelledby`. */
  labelledBy: string;
  className?: string;
  /** Classes for the max-width container. */
  frameClassName?: string;
  children: ReactNode;
};

/**
 * Landing section: centered max-width container, no rules.
 * Plain base for the redesign; add separators per section if needed.
 */
export function Section({ id, labelledBy, className, frameClassName, children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn('scroll-mt-24', className)}
    >
      <div className={cn('mx-auto max-w-7xl', frameClassName)}>{children}</div>
    </section>
  );
}
