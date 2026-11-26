'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Download, Globe, ShieldAlert } from 'lucide-react';
import { Section } from '@/components/blocks/section';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/shadcn/collapsible';
import { cn } from '@/lib/utils';
import { supportLinks, type DesktopPlatformId } from './content';
import { useLandingContent } from './landing-content';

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
  // Windows until the browser tells us otherwise (matches the server render).
  const [detected, setDetected] = useState<DesktopPlatformId | null>('windows');

  useEffect(() => {
    // Reading the browser's OS is only possible after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDetected(detectPlatform());
  }, []);

  return (
    <Section id="desktop-app" labelledBy="desktop-app-title">
      <div className="grid gap-10 px-gutter py-section lg:grid-cols-2 lg:gap-16">
        <div>
          <h2
            id="desktop-app-title"
            className="max-w-[18ch] text-fluid-xl leading-[1.1] font-extrabold text-balance text-ink"
          >
            {c.title}
          </h2>
          <p className="mt-4 max-w-[48ch] text-subtitle leading-relaxed text-pretty text-muted-foreground">
            {c.description}
          </p>

          <ul className="mt-8 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {c.points.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-small font-medium text-ink">
                <span aria-hidden className="flex h-[1lh] shrink-0 translate-y-px items-center">
                  <Check className="size-4 text-mint-deep" strokeWidth={2.5} />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:pt-2">
          <ul className="border border-line bg-card">
            {c.platforms.map((platform, i) => {
              const primary = platform.id === detected;
              const tone = primary
                ? 'bg-primary text-primary-foreground hover:bg-mint-hover'
                : 'bg-ink/[0.06] text-ink hover:bg-ink/[0.11]';
              const buttonClass = cn(
                'inline-flex h-11 shrink-0 items-center justify-center gap-2 px-5 font-display text-body font-semibold whitespace-nowrap transition-colors duration-200 active:translate-y-px',
                tone,
              );
              return (
                <li
                  key={platform.id}
                  className={cn(
                    'flex items-center justify-between gap-4 p-5 transition-shadow duration-200 motion-reduce:transition-none',
                    i > 0 && 'border-t border-line',
                    // Visitor's OS: framed with an inset rule instead of a text tag.
                    primary && 'ring-2 ring-mint-deep ring-inset',
                  )}
                >
                  <div>
                    <p className="font-display text-subtitle font-semibold text-ink">
                      {platform.title}
                      {primary && <span className="sr-only"> ({c.detected})</span>}
                    </p>
                    <p className="text-caption text-muted-foreground">{platform.note}</p>
                  </div>
                  {platform.href ? (
                    // Icon-only square button; the label stays for screen readers and as a hover tooltip.
                    <a
                      href={platform.href}
                      download
                      aria-label={platform.cta}
                      title={platform.cta}
                      className={cn(
                        'grid size-11 shrink-0 place-items-center transition-colors duration-200 active:translate-y-px',
                        tone,
                      )}
                    >
                      <Download aria-hidden className="size-5" />
                    </a>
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

          <Collapsible className="group/warn mt-4">
            <CollapsibleTrigger className="group flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 text-start font-display text-small font-semibold text-ink">
              {c.warningTitle}
              <ChevronDown
                aria-hidden
                className="size-4 shrink-0 transition-transform duration-200 ease-out group-data-[state=open]:rotate-180"
              />
            </CollapsibleTrigger>
            {/* Height animates via Radix's --radix-collapsible-content-height (tw-animate-css). */}
            <CollapsibleContent className="overflow-hidden duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-[state=closed]:animate-collapsible-up data-[state=closed]:duration-200 data-[state=open]:animate-collapsible-down">
              <dl className="mt-2 bg-muted transition-opacity duration-300 group-data-[state=closed]/warn:opacity-0">
                {c.warningSteps.map((step, i) => {
                  const Icon = step.id === 'smartscreen' ? ShieldAlert : Globe;
                  return (
                    <div key={step.id} className={cn('flex gap-3 p-4', i > 0 && 'border-t border-line')}>
                      <span
                        aria-hidden
                        className="grid size-8 shrink-0 place-items-center bg-card text-ink ring-1 ring-line"
                      >
                        <Icon className="size-4" strokeWidth={2} />
                      </span>
                      <div>
                        <dt className="font-display text-small font-semibold text-ink">{step.where}</dt>
                        <dd className="mt-0.5 text-small leading-relaxed text-muted-foreground">{step.what}</dd>
                      </div>
                    </div>
                  );
                })}
              </dl>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </div>
    </Section>
  );
}
