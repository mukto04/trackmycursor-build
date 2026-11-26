import { cookies, headers } from 'next/headers';
import { defaultLocale, getDirection, isLocale, LOCALE_COOKIE, matchAcceptLanguage, type Locale } from './config';
import { getMessages, type Messages } from './messages';
import { defaultTheme, isTheme, THEME_COOKIE, type Theme } from './theme';

/** Everything a landing/auth root needs to render in the visitor's language and theme. */
export type BrandPrefs = {
  locale: Locale;
  theme: Theme;
  messages: Messages;
};

/**
 * Read language + theme for the current request (server only).
 * Locale: cookie, then Accept-Language, then English. Theme: cookie, then system.
 */
export async function getBrandPrefs(): Promise<BrandPrefs> {
  const cookieStore = await cookies();

  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(cookieLocale)
    ? cookieLocale
    : (matchAcceptLanguage((await headers()).get('accept-language')) ?? defaultLocale);

  const cookieTheme = cookieStore.get(THEME_COOKIE)?.value;
  const theme: Theme = isTheme(cookieTheme) ? cookieTheme : defaultTheme;

  return { locale, theme, messages: await getMessages(locale) };
}

/** Language for the auth pages: locale, text direction and only the `auth` messages. */
export type AuthI18n = {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  messages: Messages['auth'];
};

/** Same locale rules as `getBrandPrefs()`; ships only `auth.*` to the client. */
export async function getAuthI18n(): Promise<AuthI18n> {
  const { locale, messages } = await getBrandPrefs();
  return { locale, dir: getDirection(locale), messages: messages.auth };
}
