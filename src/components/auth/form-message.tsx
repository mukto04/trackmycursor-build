import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type FormMessageProps = {
  tone: 'error' | 'info' | 'success';
  id?: string;
  className?: string;
  children: ReactNode;
};

const tones = {
  error: { icon: CircleAlert, box: 'border-destructive/30 bg-destructive/5 text-destructive', role: 'alert' as const },
  info: { icon: Info, box: 'border-mint-deep/25 bg-mint-wash text-ink', role: 'status' as const },
  success: { icon: CircleCheck, box: 'border-mint-deep/25 bg-mint-wash text-ink', role: 'status' as const },
};

/** Boxy inline status line for auth forms (error = alert, info/success = polite status). */
export function FormMessage({ tone, id, className, children }: FormMessageProps) {
  const { icon: Icon, box, role } = tones[tone];
  return (
    <p id={id} role={role} className={cn('flex items-start gap-2.5 rounded-box border px-3.5 py-3 text-small leading-snug', box, className)}>
      <Icon aria-hidden className={cn('mt-px size-4 shrink-0', tone !== 'error' && 'text-mint-deep')} strokeWidth={2.25} />
      <span>{children}</span>
    </p>
  );
}
