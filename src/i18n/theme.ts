/**
 * Colour theme for the landing + auth pages (dashboards are not affected).
 * Stored in the `tmc-theme` cookie; `system` follows the OS via CSS media query.
 */
export const themes = ['light', 'dark', 'system'] as const;
export type Theme = (typeof themes)[number];

export const defaultTheme: Theme = 'system';

export const THEME_COOKIE = 'tmc-theme';

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (themes as readonly string[]).includes(value);
}
