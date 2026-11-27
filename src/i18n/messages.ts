import en from './messages/en.json';
import ar from './messages/ar.json';
import es from './messages/es.json';
import fr from './messages/fr.json';
import hi from './messages/hi.json';
import { defaultLocale, type Locale } from './config';
import { defaultTheme, type Theme } from './theme';

/** English is the source of truth: every other locale is a partial of it. */
export type Messages = typeof en;

export type BrandPrefs = {
  locale: Locale;
  theme: Theme;
  messages: Messages;
};

export const defaultBrandPrefs: BrandPrefs = {
  locale: defaultLocale,
  theme: defaultTheme,
  messages: en,
};

type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

/** Dotted key paths to string leaves, e.g. "preferences.themeDark". Arrays are read via `useMessages()`. */
export type MessageKey = Paths<Messages>;
type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends readonly unknown[]
      ? never
      : Paths<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Values substituted into `{name}` placeholders. */
export type MessageVars = Record<string, string | number>;

/** Plural forms keyed by `Intl.PluralRules` category; `other` is required. */
export type PluralForms = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

const bundledMessages: Record<Locale, DeepPartial<Messages>> = {
  en,
  ar,
  es,
  fr,
  hi,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Deep merge; arrays and strings are replaced whole, never merged index by index. */
function merge<T>(base: T, override: DeepPartial<T> | undefined): T {
  if (!isPlainObject(override) || !isPlainObject(base)) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    const current = out[key];
    out[key] = isPlainObject(value) && isPlainObject(current) ? merge(current, value) : value;
  }
  return out as T;
}

/** Synchronous message lookup (bundled for zero-flash client language switching). */
export function getMessagesSync(locale: Locale): Messages {
  if (locale === 'en') return en;
  return merge<Messages>(en, bundledMessages[locale]);
}

/** Messages for a locale; missing keys fall back to English. */
export async function getMessages(locale: Locale): Promise<Messages> {
  return getMessagesSync(locale);
}

/** Replace `{name}` placeholders. Unknown placeholders are left as is. */
export function format(template: string, vars?: MessageVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/** Pick the plural form for `count` in `locale`, then fill `{count}` and other vars. */
export function plural(locale: Locale, forms: PluralForms, count: number, vars?: MessageVars): string {
  const category = new Intl.PluralRules(locale).select(count);
  return format(forms[category] ?? forms.other, { count, ...vars });
}

/** Look up a dotted key; returns the key itself if missing (visible in dev). */
export function translate(messages: Messages, key: MessageKey, vars?: MessageVars): string {
  let node: unknown = messages;
  for (const part of key.split('.')) {
    node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined;
  }
  return typeof node === 'string' ? format(node, vars) : key;
}
