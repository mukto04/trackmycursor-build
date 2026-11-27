'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { AuthI18n } from '@/i18n/server';

const AuthI18nContext = createContext<AuthI18n | null>(null);

/**
 * Language for the auth forms. Context only: renders no element and adds no
 * styles, so the auth pages keep their current look. Put `lang`/`dir` on the
 * page container yourself.
 */
export function AuthI18nProvider({ value, children }: { value: AuthI18n; children: ReactNode }) {
  return <AuthI18nContext.Provider value={value}>{children}</AuthI18nContext.Provider>;
}

/** `auth.*` messages for the current locale. */
export function useAuthMessages() {
  const ctx = useContext(AuthI18nContext);
  if (!ctx) throw new Error('useAuthMessages must be used inside <AuthI18nProvider>.');
  return ctx.messages;
}
