'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Script from 'next/script';

const CONSENT_KEY = 'tmc-cookie-consent';
type ConsentValue = 'accepted' | 'rejected';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const PRIVATE_PREFIXES = ['/desktop', '/company-admin', '/dashboard', '/superadmin'];

export function ConsentAndAnalytics({ gaId, clarityId }: { gaId?: string; clarityId?: string }) {
  const pathname = usePathname() || '/';
  const [consent, setConsent] = useState<ConsentValue | null>(null);
  const [mounted, setMounted] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(true);
  const [gaReady, setGaReady] = useState(false);
  const lastTrackedPath = useRef<string | null>(null);

  const isPrivateArea = PRIVATE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const validGaId = gaId && /^G-[A-Z0-9]+$/i.test(gaId.trim()) ? gaId.trim() : '';
  const validClarityId = clarityId && /^[a-z0-9]+$/i.test(clarityId.trim()) ? clarityId.trim() : '';

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);
      if (saved === 'accepted' || saved === 'rejected') {
        setConsent(saved);
        setAnalyticsEnabled(saved === 'accepted');
      }
    } catch {
      // Storage unavailable
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!validGaId || consent !== 'accepted' || !gaReady || typeof window.gtag !== 'function') return;
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;
    window.gtag('event', 'page_view', {
      page_path: pathname,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [pathname, consent, gaReady, validGaId]);

  const saveConsent = (value: ConsentValue) => {
    setConsent(value);
    setAnalyticsEnabled(value === 'accepted');
    setShowPrefs(false);
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      {validGaId && consent === 'accepted' && (
        <>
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
        </>
      )}

      {validClarityId && consent === 'accepted' && !isPrivateArea && (
        <Script id="ms-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${validClarityId}");`}
        </Script>
      )}

      {mounted && consent === null && !isPrivateArea && (
        <aside
          role="dialog"
          aria-label="Cookie preferences"
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-2xl border border-white/15 bg-[#0d1612]/95 p-4 text-white shadow-2xl backdrop-blur-md sm:inset-x-auto sm:right-5 sm:bottom-5 sm:p-5"
        >
          <div className="flex flex-col gap-3">
            <div className="text-sm leading-relaxed text-white/85">
              <p className="font-semibold text-white">We respect your privacy</p>
              <p className="mt-1 text-xs text-white/75">
                We use essential cookies for authentication and preferences. Optional analytics cookies stay off until you accept. Read our{' '}
                <Link href="/privacy" className="text-emerald-400 underline underline-offset-2 hover:text-emerald-300">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            {showPrefs && (
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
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
                onClick={() => saveConsent('rejected')}
                className="cursor-pointer rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => saveConsent(showPrefs ? (analyticsEnabled ? 'accepted' : 'rejected') : 'accepted')}
                className="cursor-pointer rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-[#08120e] transition hover:bg-emerald-400"
              >
                {showPrefs ? 'Save preferences' : 'Accept'}
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
