import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type SectionProps = {
  id?: string;
  /** id of the section's heading, for `aria-labelledby`. */
  labelledBy: string;
  className?: string;
  /** Classes for the framed max-width container. */
  frameClassName?: string;
  children: ReactNode;
};

/**
 * Landing section: 1px top rule, centered frame with `border-x`.
 * Children own their inner rules; the last row should not add a bottom border.
 */
export function Section({ id, labelledBy, className, frameClassName, children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn('scroll-mt-16 border-t border-line', className)}
    >
      <div className={cn('mx-auto max-w-7xl border-x border-line', frameClassName)}>{children}</div>
    </section>
  );
}
