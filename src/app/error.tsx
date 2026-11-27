'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowUpRight, RotateCw, WifiOff } from 'lucide-react';
import { BrandRoot, useMessages } from '@/components/blocks/brand-root';
import { BrandLogo } from '@/components/blocks/brand-logo';
import './brand.css';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled app error:', error);
  }, [error]);

  // BrandRoot picks up the visitor's saved language + theme on the client.
  return (
    <BrandRoot className="min-h-dvh bg-background text-foreground">
      <ErrorPanel
        digest={error.digest}
        onReload={() => {
          reset();
          window.location.reload();
        }}
      />
    </BrandRoot>
  );
}

/**
 * Boxy brand error card on a faint dot field: logo, mint-wash icon tile,
 * Fira heading, Inter body, solid mint reload block + outlined home link.
 */
function ErrorPanel({ digest, onReload }: { digest?: string; onReload: () => void }) {
  const t = useMessages().landing.errorPage;

  return (
    <main className="relative isolate grid min-h-dvh place-items-center px-gutter py-16">
      <div aria-hidden className="bg-dots mask-fade-center pointer-events-none absolute inset-0 -z-10" />

      <div className="w-full max-w-lg">
        <div className="mb-8 flex justify-center">
          <BrandLogo className="h-6" />
        </div>

        <div role="alert" className="rounded-box border border-line bg-card p-6 text-center sm:p-10">
          <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-box bg-mint-wash text-mint-deep">
            <WifiOff className="size-5" strokeWidth={2.25} />
          </span>
          <p className="mt-6 font-display text-caption font-semibold tracking-wide text-mint-deep uppercase">
            {t.eyebrow}
          </p>
          <h1 className="mt-2 font-display text-fluid-xl leading-tight font-bold tracking-[-0.01em] text-balance text-ink">
            {t.title}
          </h1>
          <p className="mx-auto mt-3 max-w-[38ch] text-body leading-relaxed text-pretty text-muted-foreground">
            {t.description}
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onReload}
              className="on-accent group flex h-12 cursor-pointer items-center justify-center gap-2 rounded-box bg-primary px-5 font-display text-body font-bold text-ink transition-colors duration-150 hover:bg-mint-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-deep active:translate-y-px"
            >
              <RotateCw
                aria-hidden
                className="size-4 transition-transform duration-300 group-hover:rotate-90 motion-reduce:transition-none"
                strokeWidth={2.5}
              />
              {t.reload}
            </button>
            <Link
              href="/"
              className="group flex h-12 items-center justify-center gap-2 rounded-box border border-line px-5 font-display text-body font-semibold text-ink transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-deep"
            >
              {t.home}
              <ArrowUpRight
                aria-hidden
                className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 motion-reduce:transition-none"
              />
            </Link>
          </div>
        </div>

        {digest ? (
          <p className="mt-4 text-center text-caption text-muted-foreground">
            {t.reference}: <span dir="ltr" className="font-mono">{digest}</span>
          </p>
        ) : null}
      </div>
    </main>
  );
}
