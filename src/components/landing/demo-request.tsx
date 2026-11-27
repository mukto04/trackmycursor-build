'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Copy, Eye, EyeOff, KeyRound } from 'lucide-react';
import { format } from '@/i18n/messages';
import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';

/**
 * Demo page body: one ink card with the shared demo sign-ins (copy buttons,
 * password reveal), the two accounts side by side from `sm`, and a mint CTA
 * to the regular login page.
 */
export function DemoRequest() {
  return (
    <section aria-labelledby="demo-credentials-title" className="px-2 pt-section sm:px-gutter">
      <div className="mx-auto max-w-4xl">
        <DemoCredentials />
      </div>
    </section>
  );
}

function DemoCredentials() {
  const { demoContent: c } = useLandingContent();
  const t = c.credentials;
  // Revealed passwords and the last copied value, keyed per account.
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<{ key: string; label: string } | null>(null);

  const copy = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied({ key, label });
      window.setTimeout(() => setCopied((cur) => (cur?.key === key ? null : cur)), 2000);
    } catch {
      // Clipboard blocked (insecure context / permissions): the value stays selectable.
    }
  };

  return (
    <div className="surface-ink flex flex-col rounded-box bg-ink p-6 text-white sm:p-10">
      <span aria-hidden className="on-accent grid size-11 place-items-center rounded-box bg-primary text-ink">
        <KeyRound className="size-5" strokeWidth={2.25} />
      </span>
      <h2 id="demo-credentials-title" className="mt-6 font-display text-fluid-xl leading-tight font-bold tracking-[-0.01em]">
        {t.title}
      </h2>
      <p className="mt-3 text-body leading-relaxed text-pretty text-white/70">{t.description}</p>

      {/* One framed box per account: role on top, email + password rows split by a hairline. */}
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {c.accounts.map((account) => {
          const showPassword = !!shown[account.role];
          const rows = [
            { field: 'email', label: t.emailLabel, value: account.email, secret: false },
            { field: 'password', label: t.passwordLabel, value: account.password, secret: true },
          ];
          return (
            <section
              key={account.role}
              aria-labelledby={`demo-${account.role}-title`}
              className="rounded-box border border-white/15 bg-white/[0.04]"
            >
              <h3
                id={`demo-${account.role}-title`}
                className="flex items-center gap-2 border-b border-white/10 px-4 py-3 font-display text-small font-semibold text-primary"
              >
                {account.label}
              </h3>
              <dl className="divide-y divide-white/10">
                {rows.map((row) => {
                  const id = `demo-${account.role}-${row.field}`;
                  const label = `${account.label} ${row.label.toLowerCase()}`;
                  const hidden = row.secret && !showPassword;
                  const isCopied = copied?.key === id;
                  return (
                    <div key={row.field} className="py-2 ps-4 pe-2">
                      <dt className="pt-1 font-display text-caption font-semibold tracking-wide text-white/55 uppercase">{row.label}</dt>
                      <dd className="flex items-center gap-2">
                        <span id={id} dir="ltr" translate="no" className="min-w-0 flex-1 truncate font-mono text-body text-white select-all">
                          {hidden ? '•'.repeat(row.value.length) : row.value}
                        </span>
                      {row.secret && (
                        <button
                          type="button"
                          onClick={() => setShown((s) => ({ ...s, [account.role]: !showPassword }))}
                          aria-label={`${showPassword ? t.hide : t.show}: ${account.label}`}
                          aria-pressed={showPassword}
                          className="grid size-11 shrink-0 place-items-center rounded-box text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {showPassword ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => copy(id, label, row.value)}
                        aria-label={format(t.copy, { label })}
                        aria-describedby={id}
                        className={cn(
                          'grid size-11 shrink-0 place-items-center rounded-box transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary',
                          isCopied ? 'text-primary' : 'text-white/70 hover:bg-white/10 hover:text-white',
                        )}
                      >
                        {isCopied ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : <Copy aria-hidden className="size-4" />}
                      </button>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {copied ? format(t.copied, { label: copied.label }) : ''}
      </p>

      <div className="mt-auto pt-8">
        <Link
          href={c.loginHref}
          className="on-accent group flex h-14 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-bold text-ink transition-colors duration-150 hover:bg-mint-hover active:translate-y-px"
        >
          {t.cta}
          <ArrowUpRight
            aria-hidden
            className="size-5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5 motion-reduce:transition-none"
          />
        </Link>
        <p className="mt-3 text-center text-small text-white/55">{t.note}</p>
      </div>
    </div>
  );
}
