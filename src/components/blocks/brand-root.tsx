'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
import { brandFontVars } from '@/components/landing/fonts';
import { getDirection, isLocale, LOCALE_COOKIE, type Locale } from '@/i18n/config';
import {
  defaultBrandPrefs,
  getMessagesSync,
  translate,
  type BrandPrefs,
  type MessageKey,
  type Messages,
  type MessageVars,
} from '@/i18n/messages';
import { isTheme, THEME_COOKIE, type Theme } from '@/i18n/theme';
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

function readSavedPref(name: string): string | null {
  try {
    const stored = window.localStorage.getItem(name);
    if (stored) return stored;
  } catch {}
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeSavedPref(name: string, value: string) {
  try {
    window.localStorage.setItem(name, value);
  } catch {}
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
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
  prefs?: BrandPrefs;
  className?: string;
  children: ReactNode;
};

/**
 * `.tmc` root for landing + auth pages. Applies language (`lang`, `dir`),
 * theme (`.dark` / `data-theme="system"`) and brand fonts, and provides
 * `useT()`, `useBrandPrefs()` and `useBrandPortalProps()` to the tree.
 * Translates client-side with bundled JSON chunks so it works on static exports / Pages.
 */
/**
 * Keeps the reader's place on a language switch: longer copy (e.g. French)
 * makes the page taller, and without this the browser's scroll anchoring and
 * the smooth scroller each correct the position in turn (a visible jump).
 * Module-level: one BrandRoot per page, set in setLocale, consumed after commit.
 */
let pendingScrollAnchor: { el: Element; top: number } | null = null;

export function BrandRoot({ prefs = defaultBrandPrefs, className, children }: BrandRootProps) {
  const [locale, setLocaleState] = useState<Locale>(prefs.locale);
  const [messages, setMessagesState] = useState<Messages>(prefs.messages);
  const [theme, setThemeState] = useState<Theme>(prefs.theme);
  const dir = getDirection(locale);

  const applyLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    setMessagesState(getMessagesSync(next));
    document.documentElement.lang = next;
    document.documentElement.dir = getDirection(next);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const savedLocale = readSavedPref(LOCALE_COOKIE);
    const savedTheme = readSavedPref(THEME_COOKIE);
    const hasSavedLocale = isLocale(savedLocale) && savedLocale !== prefs.locale;
    const hasSavedTheme = isTheme(savedTheme) && savedTheme !== prefs.theme;

    if (hasSavedLocale) {
      // Saved locale lives in browser storage for static export; sync before paint.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      applyLocale(savedLocale);
    } else {
      delete document.documentElement.dataset.tmcLocaleLoading;
    }

    if (hasSavedTheme) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setThemeState(savedTheme);
      document.documentElement.dataset.tmcTheme = savedTheme;
    }
  }, [applyLocale, prefs.locale, prefs.theme]);

  useIsomorphicLayoutEffect(() => {
    const savedLocale = readSavedPref(LOCALE_COOKIE);
    if (!isLocale(savedLocale) || locale === savedLocale) {
      delete document.documentElement.dataset.tmcLocaleLoading;
    }
  }, [locale]);

  const setTheme = useCallback((next: Theme) => {
    writeSavedPref(THEME_COOKIE, next);
    document.documentElement.dataset.tmcTheme = next;
    setThemeState(next);
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      pendingScrollAnchor = el ? { el, top: el.getBoundingClientRect().top } : null;
      writeSavedPref(LOCALE_COOKIE, next);
      applyLocale(next);
    },
    [applyLocale],
  );

  // After the new copy is in the DOM, before paint: put the anchor back where it was.
  useIsomorphicLayoutEffect(() => {
    const anchor = pendingScrollAnchor;
    pendingScrollAnchor = null;
    if (!anchor || !anchor.el.isConnected) return;
    const delta = anchor.el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(delta) > 0.5) window.scrollTo(0, window.scrollY + delta);
    // Smooth scroller (landing) re-syncs its target to this position.
    window.dispatchEvent(new Event('tmc:locale-applied'));
  }, [locale]);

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
