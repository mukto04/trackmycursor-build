import { MailCheck } from 'lucide-react';
import type { ReactNode } from 'react';

/** "Check your inbox" box shown above the six-digit code field. */
export function VerifyNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3.5 rounded-box border border-mint-deep/25 bg-mint-wash p-4">
      <span aria-hidden className="on-accent grid size-10 shrink-0 place-items-center rounded-box bg-primary text-ink">
        <MailCheck className="size-5" strokeWidth={2.25} />
      </span>
      <div>
        <p className="font-display text-body font-bold text-ink">{title}</p>
        <p className="mt-1 text-small leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-ink">{children}</p>
      </div>
    </div>
  );
}
