'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Copy, Eye, EyeOff, KeyRound, MessageCircle } from 'lucide-react';
import { format } from '@/i18n/messages';
import { cn } from '@/lib/utils';
import { useLandingContent } from './landing-content';

const fieldClass =
  'h-12 w-full rounded-box border border-line bg-card px-4 text-body text-ink placeholder:text-muted-foreground/80 transition-colors duration-150 hover:border-ink/40 focus-visible:border-ink';
const labelClass = 'font-display text-small font-semibold text-ink';

/**
 * Demo page body, two boxes side by side (stacked on phones):
 * 1. Ink card with the shared demo sign-in (copy buttons, password reveal) and
 *    a mint CTA to the regular login page.
 * 2. Request form for a guided demo. Submitting opens WhatsApp with the details
 *    prefilled (no backend); the visitor presses send there.
 */
export function DemoRequest() {
  const { demoContent: c } = useLandingContent();

  return (
    <section aria-label={c.request.title} className="px-2 pt-section sm:px-gutter">
      <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <DemoCredentials />
        <DemoForm />
      </div>
    </section>
  );
}

function DemoCredentials() {
  const { demoContent: c } = useLandingContent();
  const t = c.credentials;
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied((cur) => (cur === label ? null : cur)), 2000);
    } catch {
      // Clipboard blocked (insecure context / permissions): the value stays selectable.
    }
  };

  const rows = [
    { id: 'demo-email', label: t.emailLabel, value: c.account.email, secret: false },
    { id: 'demo-password', label: t.passwordLabel, value: c.account.password, secret: true },
  ];

  return (
    <div className="surface-ink flex flex-col rounded-box bg-ink p-6 text-white sm:p-10 lg:p-8">
      <span aria-hidden className="on-accent grid size-11 place-items-center rounded-box bg-primary text-ink">
        <KeyRound className="size-5" strokeWidth={2.25} />
      </span>
      <h2 id="demo-credentials-title" className="mt-6 font-display text-fluid-xl leading-tight font-bold tracking-[-0.01em]">
        {t.title}
      </h2>
      <p className="mt-3 text-body leading-relaxed text-pretty text-white/70">{t.description}</p>

      <dl className="mt-8 grid gap-3">
        {rows.map((row) => {
          const hidden = row.secret && !showPassword;
          const isCopied = copied === row.label;
          return (
            <div key={row.id} className="rounded-box border border-white/15 bg-white/[0.04] p-4">
              <dt className="font-display text-caption font-semibold tracking-wide text-white/55 uppercase">{row.label}</dt>
              <dd className="mt-1.5 flex items-center gap-2">
                <span id={row.id} dir="ltr" translate="no" className="min-w-0 flex-1 truncate font-mono text-body text-white select-all">
                  {hidden ? '•'.repeat(row.value.length) : row.value}
                </span>
                {row.secret && (
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t.hide : t.show}
                    aria-pressed={showPassword}
                    className="grid size-11 shrink-0 place-items-center rounded-box text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {showPassword ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => copy(row.label, row.value)}
                  aria-label={format(t.copy, { label: row.label })}
                  aria-describedby={row.id}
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
      <p className="sr-only" aria-live="polite">
        {copied ? format(t.copied, { label: copied }) : ''}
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

function DemoForm() {
  const { demoContent: c } = useLandingContent();
  const t = c.request;
  const [sent, setSent] = useState(false);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const field = (name: string) => String(data.get(name) ?? '').trim();
    const lines = [
      t.intro,
      '',
      `${t.nameLabel}: ${field('name')}`,
      `${t.emailLabel}: ${field('email')}`,
      `${t.companyLabel}: ${field('company')}`,
      `${t.seatsLabel}: ${field('seats')}`,
      `${t.whatsappLabel}: ${field('whatsapp')}`,
      field('time') ? `${t.timeLabel}: ${field('time')}` : null,
      field('message') ? `${t.messageLabel}: ${field('message')}` : null,
    ].filter((line) => line !== null);
    const url = `${c.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setSent(true);
  };

  return (
    <div className="rounded-box border border-line bg-card p-6 sm:p-10 lg:p-8 xl:p-10">
      <h2 id="demo-request-title" className="font-display text-fluid-xl leading-tight font-bold tracking-[-0.01em] text-ink">
        {t.title}
      </h2>
      <p className="mt-3 text-body leading-relaxed text-pretty text-muted-foreground">{t.description}</p>

      <form onSubmit={onSubmit} aria-labelledby="demo-request-title" className="mt-8 grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <label htmlFor="demo-name" className={labelClass}>{t.nameLabel}</label>
          <input id="demo-name" name="name" type="text" autoComplete="name" placeholder={t.namePlaceholder} required className={fieldClass} />
        </div>
        <div className="grid gap-2">
          <label htmlFor="demo-email" className={labelClass}>{t.emailLabel}</label>
          <input
            id="demo-email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            placeholder="you@company.com"
            dir="ltr"
            required
            className={fieldClass}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="demo-company" className={labelClass}>{t.companyLabel}</label>
          <input
            id="demo-company"
            name="company"
            type="text"
            autoComplete="organization"
            placeholder={t.companyPlaceholder}
            required
            className={fieldClass}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="demo-seats" className={labelClass}>{t.seatsLabel}</label>
          <input
            id="demo-seats"
            name="seats"
            type="number"
            inputMode="numeric"
            min={1}
            max={10000}
            defaultValue={10}
            required
            className={cn(fieldClass, 'tabular-nums')}
          />
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <label htmlFor="demo-whatsapp" className={labelClass}>{t.whatsappLabel}</label>
          <input
            id="demo-whatsapp"
            name="whatsapp"
            type="tel"
            autoComplete="tel"
            aria-describedby="demo-whatsapp-hint"
            placeholder="+44 7700 900123"
            dir="ltr"
            required
            className={fieldClass}
          />
          <p id="demo-whatsapp-hint" className="text-small text-muted-foreground">{t.whatsappHint}</p>
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <label htmlFor="demo-time" className={labelClass}>{t.timeLabel}</label>
          <input id="demo-time" name="time" type="text" placeholder={t.timePlaceholder} className={fieldClass} />
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <label htmlFor="demo-message" className={labelClass}>{t.messageLabel}</label>
          <textarea
            id="demo-message"
            name="message"
            rows={4}
            className={cn(fieldClass, 'h-auto min-h-28 resize-y py-3 leading-relaxed')}
          />
        </div>

        <button
          type="submit"
          className="on-accent group flex h-14 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-bold text-ink transition-colors duration-150 hover:bg-mint-hover active:translate-y-px sm:col-span-2"
        >
          <MessageCircle aria-hidden className="size-5" strokeWidth={2.25} />
          {t.submit}
        </button>
        <p aria-live="polite" className={cn('text-small text-mint-deep sm:col-span-2', !sent && 'sr-only')}>
          {sent ? t.sent : ''}
        </p>
      </form>
    </div>
  );
}
