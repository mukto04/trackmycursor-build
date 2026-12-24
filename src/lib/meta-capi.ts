import { prisma } from '@/lib/prisma';

export interface MetaAttributionInput {
  fbclid?: string | null;
  _fbp?: string | null;
  _fbc?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
  utm_id?: string | null;
  advertisingConsent?: boolean;
  consentId?: string;
  landingUrl?: string | null;
  referrer?: string | null;
  eventId?: string | null;
}

export type MetaAttributionRecord = Omit<MetaAttributionInput, 'eventId'> & {
  advertisingConsent: true;
  consentId: string;
  ip: string | null;
  userAgent: string | null;
};

export interface MetaDeliveryDiagnostic {
  id: string;
  timestamp: string;
  eventName: string;
  eventId: string;
  stripeEventId?: string;
  status: 'sent' | 'skipped_unconfigured' | 'skipped_no_consent' | 'skipped_live_disabled' | 'error';
  httpStatus?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  testMode: boolean;
  value?: number;
  currency?: string;
  reason?: string;
}

const META_GRAPH_VERSION = 'v21.0';
const DIAGNOSTICS_KEY = 'meta_capi_diagnostics';
const CONFIG_KEYS = ['meta_pixel_id', 'meta_capi_access_token', 'meta_test_event_code', 'meta_capi_live_enabled'];

function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) || null : null;
}

function cleanUrl(value: unknown, expectedOrigin?: string) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || (expectedOrigin && url.origin !== expectedOrigin)) return null;
    return clean(url.origin + url.pathname, 500);
  } catch {
    return null;
  }
}

export function isMetaConsentId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function sanitizeAttribution(
  input: MetaAttributionInput | null | undefined,
  extras: { ip?: string | null; userAgent?: string | null; origin?: string },
): MetaAttributionRecord | null {
  if (input?.advertisingConsent !== true || !isMetaConsentId(input.consentId)) return null;
  const fbclid = clean(input.fbclid, 200);
  return {
    consentId: input.consentId,
    advertisingConsent: true,
    fbclid,
    _fbp: clean(input._fbp, 200),
    _fbc: clean(input._fbc, 250) || (fbclid ? `fb.1.${Date.now()}.${fbclid}` : null),
    utm_source: clean(input.utm_source, 120),
    utm_medium: clean(input.utm_medium, 120),
    utm_campaign: clean(input.utm_campaign, 160),
    utm_content: clean(input.utm_content, 160),
    utm_term: clean(input.utm_term, 160),
    utm_id: clean(input.utm_id, 120),
    landingUrl: cleanUrl(input.landingUrl, extras.origin),
    referrer: cleanUrl(input.referrer),
    ip: clean(extras.ip, 64),
    userAgent: clean(extras.userAgent, 400),
  };
}

export async function registerMetaConsent(id: string) {
  const row = await prisma.metaAdConsent.upsert({ where: { id }, create: { id }, update: { id } });
  return row.revokedAt === null;
}

export async function revokeMetaConsent(id: string) {
  const revokedAt = new Date();
  // A revocation can arrive before an in-flight checkout records its opt-in.
  await prisma.metaAdConsent.upsert({ where: { id }, create: { id, revokedAt }, update: { revokedAt } });
}

export async function hasServerAdvertisingConsent(attribution: MetaAttributionRecord | null) {
  if (attribution?.advertisingConsent !== true || !isMetaConsentId(attribution.consentId)) return false;
  const stored = await prisma.metaAdConsent.findUnique({ where: { id: attribution.consentId } });
  return stored?.revokedAt === null;
}

export async function sha256Hex(value: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.trim().toLowerCase()));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function resolvePixelId(dbId?: string) {
  return [process.env.META_PIXEL_ID, dbId, process.env.NEXT_PUBLIC_META_PIXEL_ID]
    .map((value) => value?.trim())
    .find((value): value is string => Boolean(value && /^\d{5,25}$/.test(value))) || '';
}

export async function getMetaPixelId() {
  const configured = process.env.META_PIXEL_ID?.trim();
  if (configured && /^\d{5,25}$/.test(configured)) return configured;
  const row = await prisma.setting.findUnique({ where: { key: 'meta_pixel_id' } }).catch(() => null);
  return resolvePixelId(row?.value);
}

export async function getMetaConfig() {
  const rows = await prisma.setting.findMany({ where: { key: { in: CONFIG_KEYS } } }).catch(() => []);
  const settings = new Map(rows.map((row) => [row.key, row.value.trim()]));
  return {
    pixelId: resolvePixelId(settings.get('meta_pixel_id')),
    accessToken: (process.env.META_CAPI_ACCESS_TOKEN || settings.get('meta_capi_access_token') || '').trim(),
    testEventCode: (process.env.META_TEST_EVENT_CODE || settings.get('meta_test_event_code') || '').trim(),
    liveEnabled: settings.get('meta_capi_live_enabled') === 'true' &&
      !/^(0|false)$/i.test(process.env.META_CAPI_LIVE_ENABLED?.trim() ?? ''),
  };
}

export async function getMetaDeliveryDiagnostics(): Promise<MetaDeliveryDiagnostic[]> {
  try {
    const existing = await prisma.setting.findUnique({ where: { key: DIAGNOSTICS_KEY } });
    const parsed = JSON.parse(existing?.value ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function recordDiagnostic(entry: Omit<MetaDeliveryDiagnostic, 'id' | 'timestamp'>) {
  try {
    const entries = await getMetaDeliveryDiagnostics();
    const value = JSON.stringify([{ id: crypto.randomUUID(), timestamp: new Date().toISOString(), ...entry }, ...entries].slice(0, 50));
    await prisma.setting.upsert({ where: { key: DIAGNOSTICS_KEY }, create: { key: DIAGNOSTICS_KEY, value }, update: { value } });
  } catch {
    console.warn('Could not store a Meta delivery diagnostic');
  }
}

export async function sendMetaCapiEvent(params: {
  eventName: 'PageView' | 'ViewContent' | 'CompleteRegistration' | 'InitiateCheckout' | 'Purchase';
  eventId: string;
  eventTime?: number;
  stripeEventId?: string;
  eventSourceUrl?: string;
  email?: string | null;
  phone?: string | null;
  emailHash?: string | null;
  phoneHash?: string | null;
  companyId?: string | null;
  value?: number;
  currency?: string;
  numItems?: number;
  attribution: MetaAttributionRecord | null;
  testMode?: boolean;
}) {
  const testMode = params.testMode === true;
  const report = async (status: MetaDeliveryDiagnostic['status'], details: {
    httpStatus?: number; eventsReceived?: number; fbtraceId?: string; reason?: string; retryable?: boolean;
  } = {}) => {
    const { retryable = false, ...diagnostic } = details;
    await recordDiagnostic({
      status, eventName: params.eventName, eventId: params.eventId, stripeEventId: params.stripeEventId,
      testMode, value: params.value, currency: params.currency, ...diagnostic,
    });
    return { sent: status === 'sent', status, retryable, ...diagnostic };
  };

  if (!await hasServerAdvertisingConsent(params.attribution)) return report('skipped_no_consent');

  const cfg = await getMetaConfig();
  if (!cfg.pixelId || !cfg.accessToken || (testMode && !cfg.testEventCode)) {
    return report('skipped_unconfigured');
  }
  if (!testMode && !cfg.liveEnabled) return report('skipped_live_disabled');

  const attr = params.attribution;
  const userData: Record<string, unknown> = {};
  if (params.emailHash || params.email) userData.em = [params.emailHash || await sha256Hex(params.email!)];
  const digits = params.phone?.replace(/\D/g, '');
  if (params.phoneHash || (digits && digits.length >= 7)) userData.ph = [params.phoneHash || await sha256Hex(digits!)];
  if (attr?.ip) userData.client_ip_address = attr.ip;
  if (attr?.userAgent) userData.client_user_agent = attr.userAgent;
  if (attr?._fbp) userData.fbp = attr._fbp;
  if (attr?._fbc) userData.fbc = attr._fbc;
  if (params.companyId) userData.external_id = [await sha256Hex(params.companyId)];

  const customData: Record<string, unknown> = {};
  if (typeof params.value === 'number' && Number.isFinite(params.value)) customData.value = params.value;
  if (params.currency) customData.currency = params.currency.toUpperCase();
  if (params.numItems && params.numItems > 0) customData.num_items = params.numItems;
  if (params.eventName === 'Purchase' || params.eventName === 'InitiateCheckout') {
    customData.content_type = 'product';
    customData.content_name = 'TrackMyCursor Subscription';
  }
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'] as const) {
    if (attr?.[key]) customData[key] = attr[key];
  }

  // Check the current server-side consent immediately before delivery, including retries.
  if (!await hasServerAdvertisingConsent(attr)) return report('skipped_no_consent');

  try {
    const response = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${cfg.pixelId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.accessToken}` },
      signal: AbortSignal.timeout(7000),
      body: JSON.stringify({
        data: [{
          event_name: params.eventName,
          event_time: params.eventTime ?? Math.floor(Date.now() / 1000),
          event_id: params.eventId,
          action_source: 'website',
          event_source_url: params.eventSourceUrl || attr?.landingUrl || 'https://trackmycursor.com/pricing',
          user_data: userData,
          custom_data: customData,
        }],
        ...(testMode ? { test_event_code: cfg.testEventCode } : {}),
      }),
    });
    const result = await response.json().catch(() => ({})) as {
      events_received?: number; fbtrace_id?: string; error?: { is_transient?: boolean; fbtrace_id?: string };
    };
    const details = {
      httpStatus: response.status,
      eventsReceived: typeof result.events_received === 'number' ? result.events_received : undefined,
      fbtraceId: clean(result.fbtrace_id || result.error?.fbtrace_id, 100) ?? undefined,
    };
    if (response.ok && !result.error && result.events_received === 1) return report('sent', details);
    return report('error', {
      ...details,
      reason: 'Meta did not acknowledge receipt.',
      retryable: response.ok || response.status === 429 || response.status >= 500 || result.error?.is_transient === true,
    });
  } catch {
    return report('error', { reason: 'Meta request failed or timed out.', retryable: true });
  }
}
