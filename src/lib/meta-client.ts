'use client';

export const CONSENT_STORAGE_KEY_V2 = 'tmc-cookie-consent-v2';
export const LEGACY_CONSENT_KEY = 'tmc-cookie-consent';
export const ATTRIBUTION_STORAGE_KEY = 'tmc-meta-attribution';
const PENDING_REVOCATIONS_KEY = 'tmc-meta-consent-revocations';

export interface CookieConsentState {
  essential: true;
  analytics: boolean;
  advertising: boolean;
  updatedAt: string;
  consentId?: string;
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
  consentId?: string;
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
        advertising: parsed.advertising === true,
        consentId: typeof parsed.consentId === 'string' ? parsed.consentId : undefined,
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
  try {
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function pendingRevocations(): string[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(PENDING_REVOCATIONS_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((value) => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

export function flushMetaConsentRevocations(): void {
  for (const consentId of pendingRevocations()) sendMetaRevocation(consentId);
}

function sendMetaRevocation(consentId: string) {
  void fetch('/api/meta/consent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ consentId }),
    keepalive: true,
  }).then((response) => {
    if (!response.ok) return;
    const remaining = pendingRevocations().filter((id) => id !== consentId);
    if (remaining.length) window.localStorage.setItem(PENDING_REVOCATIONS_KEY, JSON.stringify(remaining));
    else window.localStorage.removeItem(PENDING_REVOCATIONS_KEY);
  }).catch(() => {});
}

export function clearAdvertisingAttribution(consentId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
    if (consentId) {
      window.localStorage.setItem(PENDING_REVOCATIONS_KEY, JSON.stringify([...new Set([...pendingRevocations(), consentId])]));
    }
  } catch {}
  if (consentId) sendMetaRevocation(consentId);
  for (const name of ['_fbp', '_fbc']) {
    document.cookie = `${name}=; Path=/; Max-Age=0`;
    document.cookie = `${name}=; Path=/; Domain=${window.location.hostname}; Max-Age=0`;
    if (window.location.hostname === 'www.trackmycursor.com') {
      document.cookie = `${name}=; Path=/; Domain=trackmycursor.com; Max-Age=0`;
    }
  }
  window.fbq?.('consent', 'revoke');
}

export function captureUrlAttributionIfConsented(): ClientAttributionPayload {
  if (typeof window === 'undefined') {
    return { advertisingConsent: false };
  }
  const consent = readStoredConsent();
  if (!consent?.advertising) {
    return { advertisingConsent: false };
  }

  const consentId = consent.consentId || crypto.randomUUID();
  if (!consent.consentId) {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY_V2, JSON.stringify({ ...consent, consentId }));
    } catch {
      return { advertisingConsent: false };
    }
  }

  let existing: Partial<ClientAttributionPayload> = {};
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.consentId === consentId) existing = parsed;
    }
  } catch {}

  const params = new URLSearchParams(window.location.search);
  const newFbclid = params.get('fbclid');
  const fbclid = newFbclid || existing.fbclid || null;
  const fbp = readCookie('_fbp') || existing._fbp || null;
  let fbc = readCookie('_fbc') || existing._fbc || null;
  if (fbclid && (!fbc || (newFbclid && !fbc.endsWith('.' + newFbclid)))) {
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
    consentId,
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
