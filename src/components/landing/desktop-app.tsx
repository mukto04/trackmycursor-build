'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, CircleHelp, CloudOff, Download, Globe, Laptop, Monitor, RefreshCw, ShieldAlert, SquareTerminal, Timer, type LucideIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { useBrandPortalProps } from '@/components/blocks/brand-root';
import { cn } from '@/lib/utils';
import { supportLinks, type DesktopPlatformId, type DesktopWarningId } from './content';
import { useLandingContent } from './landing-content';

/** One icon per app point, in `desktopAppContent.points` order:
 *  every monitor · offline + sync · background updates · idle detection. */
const pointIcons: LucideIcon[] = [Monitor, CloudOff, RefreshCw, Timer];

const stepIcons: Record<DesktopWarningId, LucideIcon> = {
  browser: Globe,
  smartscreen: ShieldAlert,
  macos: Laptop,
  linux: SquareTerminal,
};

/** Visitor's desktop OS from the browser, or null (phones, tablets, unknown). */
function detectPlatform(): DesktopPlatformId | null {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const ua = `${nav.userAgentData?.platform ?? ''} ${navigator.platform} ${navigator.userAgent}`;
  if (/android|iphone|ipad|ipod/i.test(ua)) return null;
  if (/win/i.test(ua)) return 'windows';
  if (/mac/i.test(ua)) return 'macos';
  if (/linux|x11|cros/i.test(ua)) return 'linux';
  return null;
}

/**
 * Desktop app, minimal: what the app does on the left, how to get it on the
 * right (one row per platform, download-warning help). The visitor's OS gets
 * the mint primary button and a "Your system" tag; platforms without a public
 * installer link to WhatsApp instead (see `desktopDownloads` in content.ts).
 * Stacks copy-first on mobile.
 */
export function DesktopApp() {
  const { desktopAppContent: c, common } = useLandingContent();
  // Dialog renders in a portal outside the page root: carry theme, language and fonts over.
  const portal = useBrandPortalProps();
  // Windows until the browser tells us otherwise (matches the server render).
  const [titleLead, ...titleRest] = c.title.split(/\s+/);
  const titleTail = titleRest.join(' ');
  const [detected, setDetected] = useState<DesktopPlatformId | null>('windows');
  // Help dialog tab: follows the visitor's OS until they pick one.
  const [helpTab, setHelpTab] = useState<DesktopWarningId>('smartscreen');

  useEffect(() => {
    // Reading the browser's OS is only possible after mount.
    const os = detectPlatform();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDetected(os);
    setHelpTab(os === 'macos' ? 'macos' : os === 'linux' ? 'linux' : 'smartscreen');
  }, []);

  return (
    <section id="desktop-app" aria-labelledby="desktop-app-title" className="scroll-mt-24 px-2 py-section">
      <div className="surface-ink grid gap-12 rounded-box bg-ink px-gutter py-section text-white sm:rounded-box dark:bg-[color-mix(in_oklab,var(--tmc-mint)_5%,var(--tmc-bg))] lg:grid-cols-[1fr_minmax(0,29rem)] lg:gap-10 xl:grid-cols-[1fr_minmax(0,34rem)] xl:gap-16 xl:px-[clamp(2rem,6vw,7rem)]">
        <div className="lg:self-center">
          <h2
            id="desktop-app-title"
            className="max-w-[24ch] font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance"
          >
            {/* Same title treatment as How it works: one weight, tail in mint. */}
            {titleLead} <span className="text-primary">{titleTail}</span>
          </h2>
          <p className="mt-6 max-w-[48ch] text-subtitle leading-relaxed text-pretty text-white/70">
            {c.description}
          </p>

          {/* Points: separate glass cards in a 2x2 grid (1 column on phones).
              Each card = mint icon tile + one line. */}
          <ul className="mt-10 grid max-w-xl gap-3 sm:grid-cols-2">
            {c.points.map((point, i) => {
              const Icon = pointIcons[i % pointIcons.length];
              return (
                <li
                  key={point}
                  className="flex min-h-16 items-center gap-3 rounded-box border border-white/10 bg-white/[0.04] px-4 py-3.5 transition-colors duration-150 hover:border-white/20 hover:bg-white/[0.07] lg:max-xl:gap-2.5 lg:max-xl:px-3.5"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-box bg-primary/15 text-primary">
                    <Icon aria-hidden className="size-4.5" strokeWidth={2} />
                  </span>
                  <span className="text-small leading-snug font-medium text-white/90 lg:max-xl:text-caption">{point}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <ul className="grid gap-3">
            {c.platforms.map((platform) => {
              const primary = platform.id === detected;
              const tone = primary
                ? 'bg-ink text-primary hover:bg-ink/85'
                : 'bg-white/10 text-white hover:bg-white/20';
              const buttonClass = cn(
                'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-box px-5 font-display text-body font-semibold whitespace-nowrap transition-colors duration-200 active:translate-y-px',
                tone,
              );
              return (
                <li
                  key={platform.id}
                  className={cn(
                    'relative flex flex-wrap items-center justify-between gap-x-4 gap-y-4 rounded-box p-6 lg:max-xl:p-5 lg:max-[1201px]:flex-nowrap',
                    // The visitor's OS is the solid mint card; the rest are glass on ink.
                    primary ? 'bg-primary text-ink' : 'border border-white/10 bg-white/[0.04] text-white',
                  )}
                >
                  {primary && (
                    <span
                      aria-hidden
                      className="absolute -top-3 end-6 rotate-3 rounded-box bg-white px-3 py-1 font-display text-caption font-bold text-ink"
                    >
                      {c.detected}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-fluid-lg leading-tight font-extrabold">
                      {platform.title}
                      {primary && <span className="sr-only"> ({c.detected})</span>}
                    </p>
                    <p className={cn('mt-1 text-caption', primary ? 'text-ink/80' : 'text-white/60')}>{platform.note}</p>
                  </div>
                  {platform.variants.length > 0 ? (
                    <div className="flex flex-wrap gap-2 lg:max-[1201px]:shrink-0 min-[1440px]:shrink-0">
                      {platform.variants.map((variant, v) => {
                        // Same-origin files download in place; release assets are served by their host.
                        const local = variant.href.startsWith('/');
                        const name = variant.label ? `${platform.cta} (${variant.label})` : platform.cta;
                        // The visitor's OS gets mint on its first (default) build only.
                        const variantTone =
                          primary && v === 0
                            ? tone
                            : primary
                              ? 'bg-ink/10 text-ink hover:bg-ink/20'
                              : 'bg-white/10 text-white hover:bg-white/20';
                        return (
                          <a
                            key={variant.id}
                            href={variant.href}
                            download={local || undefined}
                            rel={local ? undefined : 'noreferrer'}
                            aria-label={variant.label ? undefined : name}
                            title={name}
                            className={cn(
                              'inline-flex h-12 items-center justify-center gap-2 rounded-box font-display text-small font-semibold whitespace-nowrap transition-colors duration-200 active:translate-y-px',
                              // Single-build platforms keep the icon-only circle.
                              variant.label ? 'px-4' : 'w-12',
                              variantTone,
                            )}
                          >
                            <Download aria-hidden className="size-5" />
                            {variant.label && (
                              <>
                                <span className="sr-only">{platform.cta} </span>
                                <span>{variant.label}</span>
                              </>
                            )}
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <a href={supportLinks.whatsapp} target="_blank" rel="noreferrer" className={buttonClass}>
                      {platform.cta}
                      <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
                      <span className="sr-only">{common.opensNewTab}</span>
                    </a>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Install help opens in a dialog: nothing in the page expands, so the
              layout (and the pinned sections below) never jump. */}
          <Dialog>
            {/* Same frame as the platform cards above: glass fill, p-6 inset, icon in a tile. */}
            <DialogTrigger className="group mt-4 flex w-full cursor-pointer items-center gap-4 rounded-box border border-white/10 bg-white/[0.04] p-6 text-start text-white transition-colors duration-150 hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 lg:max-xl:p-5">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-box bg-primary/15 text-primary">
                <CircleHelp className="size-5" />
              </span>
              <span className="min-w-0 flex-1 font-display text-small leading-snug font-semibold text-balance">{c.warningTitle}</span>
              <ArrowUpRight
                aria-hidden
                className="size-4 shrink-0 text-white/60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 motion-reduce:transition-none"
              />
            </DialogTrigger>
            <DialogContent
              lang={portal.lang}
              dir={portal.dir}
              data-theme={portal['data-theme']}
              className={cn(
                portal.className,
                'surface-ink max-h-[85svh] max-w-[calc(100%-2rem)] gap-0 overflow-y-auto rounded-box border border-white/10 bg-ink p-0 text-white sm:max-w-xl',
                // Close: round, quiet, top corner.
                '[&>[data-slot=dialog-close]]:top-5 [&>[data-slot=dialog-close]]:right-5 [&>[data-slot=dialog-close]]:grid [&>[data-slot=dialog-close]]:size-10 [&>[data-slot=dialog-close]]:place-items-center [&>[data-slot=dialog-close]]:rounded-box [&>[data-slot=dialog-close]]:bg-white/10 [&>[data-slot=dialog-close]]:text-white [&>[data-slot=dialog-close]]:opacity-100 [&>[data-slot=dialog-close]]:ring-0 [&>[data-slot=dialog-close]]:hover:bg-white/20',
              )}
            >
              {/* Header */}
              <div className="flex items-center gap-4 p-6 pe-16 sm:p-8 sm:pe-20">
                <span aria-hidden className="grid size-12 shrink-0 -rotate-6 place-items-center rounded-box bg-primary text-ink">
                  <CircleHelp className="size-6" strokeWidth={2} />
                </span>
                <DialogTitle className="font-display text-subtitle leading-tight font-extrabold text-white sm:text-fluid-lg">
                  {c.warningTitle}
                </DialogTitle>
              </div>
              <DialogDescription className="sr-only">{c.warningTitle}</DialogDescription>

              {/* Where the warning shows up: one tab per case, the visitor's OS first selected. */}
              <div role="tablist" aria-label={c.warningTitle} className="flex flex-wrap gap-2 px-6 sm:px-8">
                {c.warningSteps.map((step) => {
                  const Icon = stepIcons[step.id];
                  const selected = step.id === helpTab;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      id={`dl-help-tab-${step.id}`}
                      aria-selected={selected}
                      aria-controls="dl-help-panel"
                      onClick={() => setHelpTab(step.id)}
                      className={cn(
                        'inline-flex h-10 items-center gap-2 rounded-box px-4 font-display text-small font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2',
                        selected ? 'bg-primary text-ink' : 'bg-white/[0.06] text-white/75 hover:bg-white/10 hover:text-white',
                      )}
                    >
                      <Icon aria-hidden className="size-4" strokeWidth={2} />
                      {step.where}
                    </button>
                  );
                })}
              </div>

              {/* Selected case */}
              {(() => {
                const step = c.warningSteps.find((x) => x.id === helpTab) ?? c.warningSteps[0];
                const Icon = stepIcons[step.id];
                return (
                  <div
                    id="dl-help-panel"
                    role="tabpanel"
                    aria-labelledby={`dl-help-tab-${step.id}`}
                    className="m-6 mt-5 rounded-box bg-white/[0.05] p-6 sm:m-8 sm:mt-6"
                  >
                    <p className="flex items-center gap-2 font-display text-body font-bold text-primary">
                      <Icon aria-hidden className="size-5" strokeWidth={2} />
                      {step.where}
                    </p>
                    <p className="mt-3 text-body leading-relaxed text-pretty text-white/85">{step.what}</p>
                  </div>
                );
              })()}

              {/* Still stuck: straight to support. */}
              <div className="flex justify-end border-t border-white/10 px-6 py-5 sm:px-8">
                <a
                  href={supportLinks.whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-box bg-white/10 px-5 font-display text-small font-semibold text-white transition-colors duration-150 hover:bg-white/20"
                >
                  {common.askWhatsApp}
                  <ArrowUpRight aria-hidden className="size-4 text-primary rtl:-scale-x-100" />
                  <span className="sr-only">{common.opensNewTab}</span>
                </a>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </section>
  );
}
