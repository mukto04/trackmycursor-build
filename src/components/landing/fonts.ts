import { Fira_Sans, Inter, Noto_Sans_Arabic, Noto_Sans_Devanagari } from 'next/font/google';

/** Display: headings, nav labels, CTAs, numeric indices. */
export const fontDisplay = Fira_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-fira',
  display: 'swap',
});

/** Body: paragraphs, form fields, UI copy. */
export const fontBody = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

/**
 * Script fonts for Arabic and Hindi (Fira Sans / Inter have no such glyphs).
 * Not preloaded: the browser only downloads them when those letters render.
 * Wired in brand.css as `--font-script`, set per `:lang()`.
 */
export const fontArabic = Noto_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-noto-arabic',
  display: 'swap',
  preload: false,
});

export const fontDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-noto-devanagari',
  display: 'swap',
  preload: false,
});

/** Apply on the `.tmc` root of landing/auth pages (and portaled content). */
export const brandFontVars = [fontDisplay, fontBody, fontArabic, fontDevanagari]
  .map((font) => font.variable)
  .join(' ');
