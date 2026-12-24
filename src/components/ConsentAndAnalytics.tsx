'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import {
  CONSENT_STORAGE_KEY_V2,
  LEGACY_CONSENT_KEY,
  captureUrlAttributionIfConsented,
  clearAdvertisingAttribution,
  flushMetaConsentRevocations,
  readStoredConsent,
  trackMetaBrowserEvent,
  type CookieConsentState,
} from '@/lib/meta-client';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const PRIVATE_PREFIXES = ['/desktop', '/company-admin', '/dashboard', '/superadmin'];
const VIEW_CONTENT_PATHS = new Set(['/', '/pricing', '/demo', '/download']);

export function ConsentAndAnalytics({
  gaId,
  clarityId,
  metaPixelId,
}: {
  gaId?: string;
  clarityId?: string;
  metaPixelId?: string;
}) {
  const pathname = usePathname() || '/';
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [mounted, setMounted] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(true);
  const [advertisingEnabled, setAdvertisingEnabled] = useState(true);
  const [gaReady, setGaReady] = useState(false);
  const initializedPixel = useRef<string | null>(null);
  const lastTrackedGaPath = useRef<string | null>(null);
  const lastTrackedMetaPath = useRef<string | null>(null);

  const isPrivateArea = PRIVATE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const validGaId = gaId && /^G-[A-Z0-9]+$/i.test(gaId.trim()) ? gaId.trim() : '';
  const validClarityId = clarityId && /^[a-z0-9]+$/i.test(clarityId.trim()) ? clarityId.trim() : '';
  const validMetaPixelId = metaPixelId && /^\d{5,25}$/.test(metaPixelId.trim()) ? metaPixelId.trim() : '';

  useEffect(() => {
    const stored = readStoredConsent();
    if (stored) {
      setConsent(stored);
      setAnalyticsEnabled(stored.analytics);
      setAdvertisingEnabled(stored.advertising);
      setShowBanner(false);
      if (stored.advertising) {
        captureUrlAttributionIfConsented();
      }
    } else {
      setShowBanner(true);
    }
    setMounted(true);

    const openHandler = () => {
      setShowPrefs(true);
      setShowBanner(true);
    };
    const preferenceChanged = (event: StorageEvent) => {
      if (event.key !== CONSENT_STORAGE_KEY_V2) return;
      const latest = readStoredConsent();
      setConsent(latest);
      setAnalyticsEnabled(Boolean(latest?.analytics));
      setAdvertisingEnabled(Boolean(latest?.advertising));
      if (!latest?.advertising) window.fbq?.('consent', 'revoke');
    };
    flushMetaConsentRevocations();
    window.addEventListener('online', flushMetaConsentRevocations);
    window.addEventListener('storage', preferenceChanged);
    window.addEventListener('tmc:open-cookie-prefs', openHandler);
    return () => {
      window.removeEventListener('online', flushMetaConsentRevocations);
      window.removeEventListener('storage', preferenceChanged);
      window.removeEventListener('tmc:open-cookie-prefs', openHandler);
    };
  }, []);

  // Capture attribution on navigation whenever advertising consent is granted
  useEffect(() => {
    if (consent?.advertising) {
      captureUrlAttributionIfConsented();
    }
  }, [pathname, consent?.advertising]);

  // GA4 PageView
  useEffect(() => {
    if (!validGaId || !consent?.analytics || !gaReady || typeof window.gtag !== 'function') return;
    if (lastTrackedGaPath.current === pathname) return;
    lastTrackedGaPath.current = pathname;
    window.gtag('event', 'page_view', {
      page_path: pathname,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [pathname, consent?.analytics, gaReady, validGaId]);

  // Meta Pixel PageView & ViewContent (strictly gated on explicit advertising consent)
  useEffect(() => {
    if (!consent?.advertising) {
      lastTrackedMetaPath.current = null;
      return;
    }
    if (!validMetaPixelId || isPrivateArea || !readStoredConsent()?.advertising) return;
    if (!window.fbq) {
      const pixel = Object.assign(function (...args: unknown[]) {
        if (pixel.callMethod) pixel.callMethod.apply(pixel, args);
        else pixel.queue.push(args);
      }, {
        callMethod: undefined as ((...args: unknown[]) => void) | undefined,
        queue: [] as unknown[][],
        loaded: true,
        version: '2.0',
        push: undefined as ((...args: unknown[]) => void) | undefined,
      });
      pixel.push = pixel;
      window.fbq = pixel;
      window._fbq = pixel;
      const script = document.createElement('script');
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      script.async = true;
      document.head.appendChild(script);
    }
    window.fbq('consent', 'grant');
    if (initializedPixel.current !== validMetaPixelId) {
      window.fbq('set', 'autoConfig', false, validMetaPixelId);
      window.fbq('init', validMetaPixelId);
      initializedPixel.current = validMetaPixelId;
    }
    if (lastTrackedMetaPath.current === pathname) return;
    lastTrackedMetaPath.current = pathname;
    trackMetaBrowserEvent('PageView');
    if (VIEW_CONTENT_PATHS.has(pathname)) {
      trackMetaBrowserEvent('ViewContent', {
        content_name: pathname === '/' ? 'TrackMyCursor Home' : `TrackMyCursor ${pathname.slice(1)}`,
        content_category: 'SaaS',
      });
    }
  }, [pathname, consent?.advertising, validMetaPixelId, isPrivateArea]);

  const saveConsent = (nextAnalytics: boolean, nextAdvertising: boolean) => {
    const previous = readStoredConsent();
    const nextState: CookieConsentState = {
      essential: true,
      analytics: nextAnalytics,
      advertising: nextAdvertising,
      consentId: nextAdvertising ? previous?.consentId || crypto.randomUUID() : undefined,
      updatedAt: new Date().toISOString(),
    };
    setConsent(nextState);
    setAnalyticsEnabled(nextAnalytics);
    setAdvertisingEnabled(nextAdvertising);
    setShowPrefs(false);
    setShowBanner(false);

    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY_V2, JSON.stringify(nextState));
      window.localStorage.setItem(LEGACY_CONSENT_KEY, nextAnalytics ? 'accepted' : 'rejected');
    } catch {
      // Ignore storage errors
    }

    if (nextAdvertising) {
      if (typeof window.fbq === 'function') {
        try {
          window.fbq('consent', 'grant');
        } catch {}
      }
      captureUrlAttributionIfConsented();
    } else {
      clearAdvertisingAttribution(previous?.consentId);
    }
  };

  return (
    <>
      {validGaId && consent?.analytics && (
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${validGaId}`}
          strategy="afterInteractive"
          onLoad={() => {
            window.dataLayer = window.dataLayer || [];
            window.gtag = function gtag(...args: unknown[]) {
              window.dataLayer?.push(args);
            };
            window.gtag('js', new Date());
            window.gtag('config', validGaId, { send_page_view: false, anonymize_ip: true });
            setGaReady(true);
          }}
        />
      )}

      {validClarityId && consent?.analytics && !isPrivateArea && (
        <Script id="ms-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${validClarityId}");`}
        </Script>
      )}

      {mounted && showBanner && !isPrivateArea && (
        <aside
          role="dialog"
          aria-label="Cookie preferences"
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-2xl border border-white/15 bg-[#0d1612]/95 p-4 text-white shadow-2xl backdrop-blur-md sm:inset-x-auto sm:right-5 sm:bottom-5 sm:p-5"
        >
          <div className="flex flex-col gap-3">
            <div className="text-sm leading-relaxed text-white/85">
              <p className="font-semibold text-white">We respect your privacy</p>
              <p className="mt-1 text-xs text-white/75">
                We use essential cookies for authentication and preferences. Optional analytics and advertising cookies stay off until you accept. Read our{' '}
                <Link href="/privacy" className="text-emerald-400 underline underline-offset-2 hover:text-emerald-300">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            {showPrefs && (
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-white">Essential Cookies</p>
                    <p className="text-white/65">Required for login sessions, theme, and language.</p>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-medium text-emerald-300">
                    Always on
                  </span>
                </div>
                <label className="flex cursor-pointer items-center justify-between pt-1">
                  <div>
                    <p className="font-semibold text-white">Analytics Cookies (GA4 &amp; Clarity)</p>
                    <p className="text-white/65">Helps us understand page visits and improve TrackMyCursor.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={analyticsEnabled}
                    onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between border-t border-white/10 pt-2">
                  <div>
                    <p className="font-semibold text-white">Advertising Cookies (Meta Pixel)</p>
                    <p className="text-white/65">Measures campaign attribution and conversion performance.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={advertisingEnabled}
                    onChange={(e) => setAdvertisingEnabled(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPrefs((prev) => !prev)}
                className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                {showPrefs ? 'Hide preferences' : 'Preferences'}
              </button>
              <button
                type="button"
                onClick={() => saveConsent(false, false)}
                className="cursor-pointer rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                Reject all
              </button>
              <button
                type="button"
                onClick={() => saveConsent(showPrefs ? analyticsEnabled : true, showPrefs ? advertisingEnabled : true)}
                className="cursor-pointer rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-[#08120e] transition hover:bg-emerald-400"
              >
                {showPrefs ? 'Save preferences' : 'Accept all'}
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
