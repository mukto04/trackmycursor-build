import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/blocks/brand-logo';
import { BrandRoot } from '@/components/blocks/brand-root';
import type { BrandPrefs } from '@/i18n/messages';
import type { AuthI18n } from '@/i18n/server';
import { AuthI18nProvider } from './auth-i18n';
import { AuthLocaleSync, AuthMobileBar, AuthPrefs } from './auth-prefs';
import '@/app/brand.css';

type AuthShellProps = {
  prefs: BrandPrefs;
  i18n: AuthI18n;
  children: ReactNode;
};

/**
 * Shared layout for every auth page (login, signup, forgot, reset), in the
 * landing look: brand fonts (Fira Sans + Inter) and theme via BrandRoot.
 * - lg+: split. Start side = dark-green hero field with logo, headline and
 *   three points; end side = the form.
 * - Below lg: the form alone, logo on top.
 */
export function AuthShell({ prefs, i18n, children }: AuthShellProps) {
  const s = i18n.messages.shell;

  return (
    <BrandRoot prefs={prefs} className="min-h-dvh bg-background text-foreground">
      <AuthI18nProvider value={i18n}>
        <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          {/* Pinned on lg+: stays in view while the form side scrolls with the page. */}
          <aside className="surface-ink relative isolate hidden flex-col justify-between overflow-hidden p-[clamp(2.5rem,4vw,4.5rem)] text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:self-start">
            <div aria-hidden className="bg-hero-glow pointer-events-none absolute inset-0 -z-10" />
            <div className="flex h-11 items-center">
              <BrandLogo variant="light" className="h-8" priority />
            </div>

            <div className="max-w-[30rem]">
              <p className="font-display text-fluid-section leading-[1.08] font-extrabold tracking-[-0.02em] text-balance">
                {s.title}
              </p>
              <ul className="mt-10 grid gap-3">
                {s.points.map((point, i) => (
                  <li
                    key={point}
                    style={{ animationDelay: `${0.4 + i * 0.6}s` }}
                    className="flex origin-[0%_50%] items-center gap-3 rounded-box border border-white/15 bg-white/[0.04] p-3 will-change-transform motion-safe:animate-auth-nudge rtl:origin-[100%_50%] rtl:[--tmc-nudge-x:-10px]"
                  >
                    <span aria-hidden className="on-accent grid size-8 shrink-0 place-items-center rounded-box bg-primary text-ink">
                      <Check className="size-4" strokeWidth={2.75} />
                    </span>
                    <span className="text-body leading-snug text-white/85">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-small text-white/65">
              © {new Date().getFullYear()} <span translate="no">TrackMyCursor</span>
            </p>
          </aside>

          <main className="flex flex-col pb-8 lg:p-[clamp(2.5rem,4vw,4.5rem)]">
            <AuthLocaleSync />
            {/* Below lg: sticky dark bar + menu. lg+: controls inline, level with the aside logo row. */}
            <AuthMobileBar />
            <div className="hidden justify-end lg:flex">
              <AuthPrefs />
            </div>
            <div className="mx-auto my-auto w-full max-w-[28rem] px-gutter py-10 lg:px-0">{children}</div>
          </main>
        </div>
      </AuthI18nProvider>
    </BrandRoot>
  );
}
