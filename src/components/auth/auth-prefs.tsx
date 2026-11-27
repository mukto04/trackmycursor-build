'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BrandLogo } from '@/components/blocks/brand-logo';
import { LanguageSwitcher } from '@/components/blocks/language-switcher';
import { ThemeToggle } from '@/components/blocks/theme-toggle';
import { useBrandPrefs, useT } from '@/components/blocks/brand-root';
import { cn } from '@/lib/utils';

/**
 * Auth copy is rendered on the server from the locale cookie, so a language
 * change refreshes the route to pull the new strings (client form state is
 * kept by `router.refresh`). Render once per page.
 */
export function AuthLocaleSync() {
  const router = useRouter();
  const { locale } = useBrandPrefs();
  const previous = useRef(locale);

  useEffect(() => {
    if (previous.current === locale) return;
    previous.current = locale;
    router.refresh();
  }, [locale, router]);

  return null;
}

/** lg+: language + theme controls inline, top end of the form side. */
export function AuthPrefs() {
  return (
    <div className="flex items-center gap-2">
      <LanguageSwitcher side="bottom" />
      <ThemeToggle />
    </div>
  );
}

/**
 * Below lg: sticky dark bar (same `bg-nav` as the landing header) with the
 * logo and a menu button. The menu drops a panel under the bar holding the
 * language and theme controls.
 */
export function AuthMobileBar() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element;
      // The language menu portals outside the bar; clicks in it stay "inside".
      if (root.current?.contains(target) || target.closest('[data-radix-popper-content-wrapper]')) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <div ref={root} className="sticky top-0 z-40 lg:hidden">
      <header className="surface-ink flex h-16 items-center justify-between gap-3 bg-nav px-gutter text-white">
        <BrandLogo variant="light" className="h-6" priority />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="auth-prefs-panel"
          aria-label={t(open ? 'landing.nav.closeMenu' : 'landing.nav.openMenu')}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'group grid size-11 cursor-pointer place-items-center rounded-box border border-white/20 transition-colors duration-150 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary',
            open && 'border-primary bg-primary text-[var(--tmc-on-accent)] hover:bg-primary',
          )}
        >
          {/* Three 2px bars that fold into an X while open. */}
          <span aria-hidden className="relative block h-[14px] w-4">
            <span className={cn('absolute top-0 left-0 h-0.5 w-4 bg-current transition-transform duration-200 ease-out motion-reduce:transition-none', open && 'translate-y-[6px] rotate-45')} />
            <span className={cn('absolute top-[6px] left-0 h-0.5 w-4 bg-current transition-opacity duration-150', open && 'opacity-0')} />
            <span className={cn('absolute top-[12px] left-0 h-0.5 w-4 bg-current transition-transform duration-200 ease-out motion-reduce:transition-none', open && '-translate-y-[6px] -rotate-45')} />
          </span>
        </button>
      </header>

      <div
        id="auth-prefs-panel"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-line bg-card shadow-lg shadow-ink/10"
      >
        <div className="grid gap-4 px-gutter py-5">
          <div className="grid gap-2">
            <p className="font-display text-caption font-semibold tracking-wide text-muted-foreground uppercase">
              {t('preferences.language')}
            </p>
            <LanguageSwitcher side="bottom" className="w-full justify-between [&>span]:me-auto" />
          </div>
          <div className="grid gap-2">
            <p className="font-display text-caption font-semibold tracking-wide text-muted-foreground uppercase">
              {t('preferences.theme')}
            </p>
            <ThemeToggle className="grid w-full grid-cols-3 [&>button]:w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
