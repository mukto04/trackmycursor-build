/**
 * Shared Tailwind classes for auth form controls (same look as the landing
 * pricing form): boxy 48px fields with 1px `line` borders, Fira labels, solid
 * mint submit block. Plain strings so raw <input>/<button> keep their props.
 */
export const authField = 'grid gap-2';

export const authLabel = 'font-display text-small font-semibold text-ink';

export const authInput =
  'h-12 w-full rounded-box border border-line bg-card px-4 text-body text-ink placeholder:text-muted-foreground/80 transition-colors duration-150 hover:border-ink/40 focus-visible:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive disabled:opacity-60';

/** Six-digit code field: big, spaced, centred digits. */
export const authOtpInput =
  'h-16 w-full rounded-box border border-ink/40 bg-card px-4 text-center font-mono text-[1.5rem] font-bold tracking-[0.4em] text-ink placeholder:text-muted-foreground/50 transition-colors duration-150 focus-visible:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40';

export const authSubmit =
  'on-accent group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-bold text-ink transition-colors duration-150 hover:bg-mint-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-deep active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60';

/** Inline text link in mint (sign up / log in / forgot). */
export const authLink =
  'font-semibold text-mint-deep underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-deep';

/** Quiet text action (back, edit details, resend). */
export const authTextButton =
  'inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-display text-small font-semibold text-muted-foreground transition-colors duration-150 hover:text-ink disabled:cursor-default disabled:text-muted-foreground/60';
