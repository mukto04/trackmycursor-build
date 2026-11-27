import { getDirection, type Locale } from '@/i18n/config';

/**
 * Locale tag for number formatting. Latin digits everywhere (`-u-nu-latn`):
 * keeps server and browser output identical (no hydration mismatch) and
 * matches the sample numbers in the product mocks.
 */
export function numberLocale(locale: Locale) {
  return `${locale}-u-nu-latn`;
}

/** Bidi marks Intl adds for RTL locales (RLM, LRM, ALM). */
const BIDI_MARKS = /[‎‏؜]/g;
/** Left-to-right isolate: LRI … PDI. */
const ltrIsolate = (text: string) => `⁦${text}⁩`;

/**
 * Per-seat price formatter in the visitor's locale, e.g. en "$1", fr "1 $US".
 * In RTL locales the amount is wrapped in an LTR isolate: otherwise the bidi
 * algorithm reorders "1 US$" inside Arabic text and it renders as "$US 1".
 */
export function createPriceFormatter(locale: Locale) {
  const priceFormat = new Intl.NumberFormat(numberLocale(locale), {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  if (getDirection(locale) === 'ltr') return (price: number) => priceFormat.format(price);
  return (price: number) => ltrIsolate(priceFormat.format(price).replace(BIDI_MARKS, ''));
}
