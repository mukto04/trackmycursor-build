'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useBrandPrefs } from '@/components/blocks/brand-root';
import { buildLandingContent, type LandingContent } from './content';

const LandingContentContext = createContext<LandingContent | null>(null);

/**
 * Builds the landing copy once for the current locale and live seat price.
 * Must sit inside `<BrandRoot>`.
 */
export function LandingContentProvider({ seatPrice, children }: { seatPrice: number; children: ReactNode }) {
  const { locale, messages } = useBrandPrefs();
  const content = useMemo(
    () => buildLandingContent(messages.landing, locale, seatPrice),
    [messages, locale, seatPrice],
  );
  return <LandingContentContext.Provider value={content}>{children}</LandingContentContext.Provider>;
}

/** Localized landing content (see `content.ts`). */
export function useLandingContent() {
  const ctx = useContext(LandingContentContext);
  if (!ctx) throw new Error('useLandingContent must be used inside <LandingContentProvider>.');
  return ctx;
}
