'use client';

export const CONSENT_STORAGE_KEY_V2 = 'tmc-cookie-consent-v2';
export const LEGACY_CONSENT_KEY = 'tmc-cookie-consent';
export const ATTRIBUTION_STORAGE_KEY = 'tmc-meta-attribution';

export interface CookieConsentState {
  essential: true;
  analytics: boolean;
  advertising: boolean;
  updatedAt: string;
}

export interface ClientAttributionPayload {
  fbclid?: string | null;
  _fbp?: string | null;
  _fbc?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
  utm_id?: string | null;
  advertisingConsent: boolean;
  landingUrl?: string | null;
  referrer?: string | null;
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export function readStoredConsent(): CookieConsentState | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawV2 = window.localStorage.getItem(CONSENT_STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<CookieConsentState>;
      return {
        essential: true,
        analytics: Boolean(parsed.analytics),
        advertising: Boolean(parsed.advertising),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    const legacy = window.localStorage.getItem(LEGACY_CONSENT_KEY);
    if (legacy === 'accepted') {
      return { essential: true, analytics: true, advertising: false, updatedAt: new Date().toISOString() };
    }
    if (legacy === 'rejected') {
      return { essential: true, analytics: false, advertising: false, updatedAt: new Date().toISOString() };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function hasAdvertisingConsent(): boolean {
  const c = readStoredConsent();
  return Boolean(c?.advertising);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function clearAdvertisingAttribution(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
  } catch {}
  try {
    if (typeof window.fbq === 'function') {
      window.fbq('consent', 'revoke');
    }
  } catch {}
}

export function captureUrlAttributionIfConsented(): ClientAttributionPayload {
  if (typeof window === 'undefined') {
    return { advertisingConsent: false };
  }
  const consent = hasAdvertisingConsent();
  if (!consent) {
    return { advertisingConsent: false };
  }

  let existing: Partial<ClientAttributionPayload> = {};
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (raw) existing = JSON.parse(raw);
  } catch {}

  const params = new URLSearchParams(window.location.search);
  const fbclid = params.get('fbclid') || existing.fbclid || null;
  const fbp = readCookie('_fbp') || existing._fbp || null;
  let fbc = readCookie('_fbc') || existing._fbc || null;
  if (!fbc && fbclid) {
    fbc = `fb.1.${Date.now()}.${fbclid}`;
  }

  const next: ClientAttributionPayload = {
    fbclid,
    _fbp: fbp,
    _fbc: fbc,
    utm_source: params.get('utm_source') || existing.utm_source || null,
    utm_medium: params.get('utm_medium') || existing.utm_medium || null,
    utm_campaign: params.get('utm_campaign') || existing.utm_campaign || null,
    utm_content: params.get('utm_content') || existing.utm_content || null,
    utm_term: params.get('utm_term') || existing.utm_term || null,
    utm_id: params.get('utm_id') || existing.utm_id || null,
    advertisingConsent: true,
    landingUrl: existing.landingUrl || window.location.href,
    referrer: existing.referrer || document.referrer || null,
  };

  try {
    window.localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(next));
  } catch {}

  return next;
}

export function getClientAttributionPayload(): ClientAttributionPayload {
  return captureUrlAttributionIfConsented();
}

export function trackMetaBrowserEvent(
  eventName: 'PageView' | 'ViewContent' | 'CompleteRegistration' | 'InitiateCheckout',
  params?: Record<string, unknown>,
  eventId?: string
): void {
  if (typeof window === 'undefined') return;
  if (!hasAdvertisingConsent()) return;
  if (typeof window.fbq !== 'function') return;
  try {
    if (eventId) {
      window.fbq('track', eventName, params || {}, { eventID: eventId });
    } else if (params) {
      window.fbq('track', eventName, params);
    } else {
      window.fbq('track', eventName);
    }
  } catch {}
}
