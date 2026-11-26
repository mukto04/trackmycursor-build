'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { brandFontVars } from '@/components/landing/fonts';
import { getDirection, LOCALE_COOKIE, type Locale } from '@/i18n/config';
import { translate, type MessageKey, type Messages, type MessageVars } from '@/i18n/messages';
import { THEME_COOKIE, type Theme } from '@/i18n/theme';
import type { BrandPrefs } from '@/i18n/server';
import { cn } from '@/lib/utils';

type BrandContextValue = {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  theme: Theme;
  messages: Messages;
  setTheme: (theme: Theme) => void;
  setLocale: (locale: Locale) => void;
};

const BrandContext = createContext<BrandContextValue | null>(null);

const ONE_YEAR = 60 * 60 * 24 * 365;

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

function useBrandContext() {
  const ctx = useContext(BrandContext);
  if (!ctx) throw new Error('Brand hooks must be used inside <BrandRoot>.');
  return ctx;
}

/** Root attributes shared by the page wrapper and portaled UI (Sheet, Dialog, Popover). */
function rootAttributes({ locale, dir, theme }: Pick<BrandContextValue, 'locale' | 'dir' | 'theme'>) {
  return {
    lang: locale,
    dir,
    'data-theme': theme,
    className: cn('tmc', brandFontVars, theme === 'dark' && 'dark'),
  };
}

type BrandRootProps = {
  prefs: BrandPrefs;
  className?: string;
  children: ReactNode;
};

/**
 * `.tmc` root for landing + auth pages. Applies language (`lang`, `dir`),
 * theme (`.dark` / `data-theme="system"`) and brand fonts, and provides
 * `useT()`, `useBrandPrefs()` and `useBrandPortalProps()` to the tree.
 */
export function BrandRoot({ prefs, className, children }: BrandRootProps) {
  const router = useRouter();
  const [theme, setThemeState] = useState<Theme>(prefs.theme);
  const { locale, messages } = prefs;
  const dir = getDirection(locale);

  const setTheme = useCallback((next: Theme) => {
    writeCookie(THEME_COOKIE, next);
    setThemeState(next);
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      writeCookie(LOCALE_COOKIE, next);
      // Messages are loaded on the server; re-render with the new locale.
      router.refresh();
    },
    [router],
  );

  const value = useMemo(
    () => ({ locale, dir, theme, messages, setTheme, setLocale }),
    [locale, dir, theme, messages, setTheme, setLocale],
  );
  const attrs = rootAttributes(value);

  return (
    <BrandContext.Provider value={value}>
      <div {...attrs} className={cn(attrs.className, className)}>
        {children}
      </div>
    </BrandContext.Provider>
  );
}

/** Translator for the current locale: `t('preferences.theme')`, `t('x.y', { price })`. */
export function useT() {
  const { messages } = useBrandContext();
  return useCallback((key: MessageKey, vars?: MessageVars) => translate(messages, key, vars), [messages]);
}

/** Whole message tree for the current locale, for lists and nested copy. */
export function useMessages() {
  return useBrandContext().messages;
}

/** Current language/theme and setters, for switchers. */
export function useBrandPrefs() {
  return useBrandContext();
}

/** Spread onto portaled content so it gets the same theme, language and fonts. */
export function useBrandPortalProps() {
  return rootAttributes(useBrandContext());
}
