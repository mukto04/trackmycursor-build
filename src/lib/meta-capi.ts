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
  landingUrl?: string | null;
  referrer?: string | null;
  eventId?: string | null;
}

export interface MetaAttributionRecord {
  fbclid: string | null;
  _fbp: string | null;
  _fbc: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  utm_id: string | null;
  advertisingConsent: boolean;
  landingUrl: string | null;
  referrer: string | null;
  ip: string | null;
  userAgent: string | null;
  capturedAt: string;
}

export interface MetaConfig {
  pixelId: string;
  accessToken: string;
  testEventCode: string;
  liveEnabled: boolean;
}

export interface MetaDeliveryDiagnostic {
  id: string;
  timestamp: string;
  eventName: string;
  eventId: string;
  status: 'sent' | 'skipped_unconfigured' | 'skipped_no_consent' | 'skipped_duplicate' | 'skipped_zero_value' | 'skipped_live_disabled' | 'error';
  httpStatus?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  testMode: boolean;
  value?: number;
  currency?: string;
  companyId?: string;
  reason?: string;
}

const META_GRAPH_VERSION = 'v21.0';
const DIAGNOSTICS_KEY = 'meta_capi_diagnostics';
const MAX_DIAGNOSTICS = 50;

function cleanStr(val: unknown, maxLen = 250): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function sanitizeAttribution(
  input?: MetaAttributionInput | null,
  extras?: { ip?: string | null; userAgent?: string | null }
): MetaAttributionRecord {
  const fbclid = cleanStr(input?.fbclid, 200);
  const fbp = cleanStr(input?._fbp, 200);
  let fbc = cleanStr(input?._fbc, 250);
  if (!fbc && fbclid) {
    fbc = `fb.1.${Date.now()}.${fbclid}`;
  }
  return {
    fbclid,
    _fbp: fbp,
    _fbc: fbc,
    utm_source: cleanStr(input?.utm_source, 120),
    utm_medium: cleanStr(input?.utm_medium, 120),
    utm_campaign: cleanStr(input?.utm_campaign, 160),
    utm_content: cleanStr(input?.utm_content, 160),
    utm_term: cleanStr(input?.utm_term, 160),
    utm_id: cleanStr(input?.utm_id, 120),
    advertisingConsent: Boolean(input?.advertisingConsent),
    landingUrl: cleanStr(input?.landingUrl, 500),
    referrer: cleanStr(input?.referrer, 500),
    ip: cleanStr(extras?.ip, 64),
    userAgent: cleanStr(extras?.userAgent, 400),
    capturedAt: new Date().toISOString(),
  };
}

export async function sha256Hex(value: string): Promise<string> {
  const normalized = value.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hashBuffer)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function getMetaConfig(): Promise<MetaConfig> {
  let dbPixel = '';
  let dbToken = '';
  let dbTestCode = '';
  let dbLive = '';

  try {
    const rows = await prisma.setting.findMany({
      where: {
        key: {
          in: ['meta_pixel_id', 'meta_capi_access_token', 'meta_test_event_code', 'meta_capi_live_enabled'],
        },
      },
    });
    for (const r of rows) {
      if (r.key === 'meta_pixel_id') dbPixel = r.value.trim();
      if (r.key === 'meta_capi_access_token') dbToken = r.value.trim();
      if (r.key === 'meta_test_event_code') dbTestCode = r.value.trim();
      if (r.key === 'meta_capi_live_enabled') dbLive = r.value.trim();
    }
  } catch {
    // Fallback to environment variables if DB is unavailable
  }

  const pixelId = (process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID || dbPixel || '').trim();
  const accessToken = (process.env.META_CAPI_ACCESS_TOKEN || dbToken || '').trim();
  const testEventCode = (process.env.META_TEST_EVENT_CODE || dbTestCode || '').trim();
  const liveRaw = (process.env.META_CAPI_LIVE_ENABLED || dbLive || 'true').trim().toLowerCase();
  const liveEnabled = liveRaw !== 'false' && liveRaw !== '0';

  return { pixelId, accessToken, testEventCode, liveEnabled };
}

export async function saveAttributionRecord(params: {
  companyId?: string | null;
  email?: string | null;
  checkoutSessionId?: string | null;
  attribution: MetaAttributionRecord;
}): Promise<void> {
  const payload = JSON.stringify(params.attribution);
  const keys: string[] = [];
  if (params.companyId) keys.push(`meta_attr_company_${params.companyId}`);
  if (params.email) {
    const emailHash = (await sha256Hex(params.email)).slice(0, 24);
    keys.push(`meta_attr_email_${emailHash}`);
  }
  if (params.checkoutSessionId) keys.push(`meta_attr_session_${params.checkoutSessionId}`);

  await Promise.all(
    keys.map((key) =>
      prisma.setting
        .upsert({
          where: { key },
          create: { key, value: payload },
          update: { value: payload },
        })
        .catch(() => {})
    )
  );
}

export async function getAttributionRecord(params: {
  companyId?: string | null;
  email?: string | null;
  checkoutSessionId?: string | null;
}): Promise<MetaAttributionRecord | null> {
  const keys: string[] = [];
  if (params.checkoutSessionId) keys.push(`meta_attr_session_${params.checkoutSessionId}`);
  if (params.companyId) keys.push(`meta_attr_company_${params.companyId}`);
  if (params.email) {
    const emailHash = (await sha256Hex(params.email)).slice(0, 24);
    keys.push(`meta_attr_email_${emailHash}`);
  }
  if (keys.length === 0) return null;

  try {
    const rows = await prisma.setting.findMany({ where: { key: { in: keys } } });
    for (const k of keys) {
      const found = rows.find((r) => r.key === k);
      if (found?.value) {
        return JSON.parse(found.value) as MetaAttributionRecord;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function recordMetaDeliveryDiagnostic(entry: Omit<MetaDeliveryDiagnostic, 'id' | 'timestamp'>): Promise<void> {
  try {
    const existing = await prisma.setting.findUnique({ where: { key: DIAGNOSTICS_KEY } });
    let list: MetaDeliveryDiagnostic[] = [];
    if (existing?.value) {
      try {
        const parsed = JSON.parse(existing.value);
        if (Array.isArray(parsed)) list = parsed;
      } catch {}
    }
    list.unshift({
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      ...entry,
    });
    const trimmed = list.slice(0, MAX_DIAGNOSTICS);
    await prisma.setting.upsert({
      where: { key: DIAGNOSTICS_KEY },
      create: { key: DIAGNOSTICS_KEY, value: JSON.stringify(trimmed) },
      update: { value: JSON.stringify(trimmed) },
    });
  } catch (err) {
    console.warn('Failed to store Meta diagnostic:', err);
  }
}

export async function getMetaDeliveryDiagnostics(): Promise<MetaDeliveryDiagnostic[]> {
  try {
    const existing = await prisma.setting.findUnique({ where: { key: DIAGNOSTICS_KEY } });
    if (!existing?.value) return [];
    const parsed = JSON.parse(existing.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function sendMetaCapiEvent(params: {
  eventName: 'PageView' | 'ViewContent' | 'CompleteRegistration' | 'InitiateCheckout' | 'Purchase';
  eventId: string;
  eventSourceUrl?: string;
  email?: string | null;
  phone?: string | null;
  companyId?: string | null;
  value?: number;
  currency?: string;
  numItems?: number;
  attribution?: MetaAttributionRecord | null;
  requireConsent?: boolean;
}): Promise<{
  sent: boolean;
  status: MetaDeliveryDiagnostic['status'];
  httpStatus?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  error?: string;
}> {
  const cfg = await getMetaConfig();
  const isTestMode = Boolean(cfg.testEventCode);

  if (!cfg.pixelId || !cfg.accessToken) {
    await recordMetaDeliveryDiagnostic({
      eventName: params.eventName,
      eventId: params.eventId,
      status: 'skipped_unconfigured',
      testMode: isTestMode,
      value: params.value,
      currency: params.currency,
      companyId: params.companyId || undefined,
      reason: 'META_PIXEL_ID or META_CAPI_ACCESS_TOKEN is not configured.',
    });
    return { sent: false, status: 'skipped_unconfigured' };
  }

  if (!isTestMode && !cfg.liveEnabled) {
    await recordMetaDeliveryDiagnostic({
      eventName: params.eventName,
      eventId: params.eventId,
      status: 'skipped_live_disabled',
      testMode: false,
      value: params.value,
      currency: params.currency,
      companyId: params.companyId || undefined,
      reason: 'Live CAPI delivery is disabled and no META_TEST_EVENT_CODE is set.',
    });
    return { sent: false, status: 'skipped_live_disabled' };
  }

  if (params.requireConsent !== false && params.attribution && !params.attribution.advertisingConsent) {
    await recordMetaDeliveryDiagnostic({
      eventName: params.eventName,
      eventId: params.eventId,
      status: 'skipped_no_consent',
      testMode: isTestMode,
      value: params.value,
      currency: params.currency,
      companyId: params.companyId || undefined,
      reason: 'User did not grant advertising consent.',
    });
    return { sent: false, status: 'skipped_no_consent' };
  }

  const userData: Record<string, unknown> = {};
  if (params.email) userData.em = [await sha256Hex(params.email)];
  if (params.phone) {
    const digits = params.phone.replace(/[^\d]/g, '');
    if (digits.length >= 7) userData.ph = [await sha256Hex(digits)];
  }
  if (params.attribution?.ip) userData.client_ip_address = params.attribution.ip;
  if (params.attribution?.userAgent) userData.client_user_agent = params.attribution.userAgent;
  if (params.attribution?._fbp) userData.fbp = params.attribution._fbp;
  if (params.attribution?._fbc) userData.fbc = params.attribution._fbc;
  if (params.companyId) userData.external_id = [await sha256Hex(params.companyId)];

  const customData: Record<string, unknown> = {};
  if (typeof params.value === 'number' && Number.isFinite(params.value)) {
    customData.value = Number(params.value.toFixed(2));
  }
  if (params.currency) customData.currency = params.currency.toUpperCase();
  if (typeof params.numItems === 'number' && params.numItems > 0) {
    customData.num_items = params.numItems;
  }
  if (params.eventName === 'Purchase' || params.eventName === 'InitiateCheckout') {
    customData.content_type = 'product';
    customData.content_name = 'TrackMyCursor Subscription';
  }
  if (params.attribution?.utm_source) customData.utm_source = params.attribution.utm_source;
  if (params.attribution?.utm_medium) customData.utm_medium = params.attribution.utm_medium;
  if (params.attribution?.utm_campaign) customData.utm_campaign = params.attribution.utm_campaign;
  if (params.attribution?.utm_content) customData.utm_content = params.attribution.utm_content;
  if (params.attribution?.utm_term) customData.utm_term = params.attribution.utm_term;
  if (params.attribution?.utm_id) customData.utm_id = params.attribution.utm_id;

  const eventPayload: Record<string, unknown> = {
    data: [
      {
        event_name: params.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: params.eventId,
        action_source: 'website',
        event_source_url: params.eventSourceUrl || params.attribution?.landingUrl || 'https://trackmycursor.com',
        user_data: userData,
        custom_data: customData,
      },
    ],
  };

  if (cfg.testEventCode) {
    eventPayload.test_event_code = cfg.testEventCode;
  }

  try {
    const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(cfg.pixelId)}/events?access_token=${encodeURIComponent(cfg.accessToken)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventPayload),
    });
    const resJson = (await res.json().catch(() => ({}))) as {
      events_received?: number;
      fbtrace_id?: string;
      error?: { message?: string };
    };

    if (!res.ok) {
      const errMsg = resJson.error?.message || `HTTP ${res.status}`;
      await recordMetaDeliveryDiagnostic({
        eventName: params.eventName,
        eventId: params.eventId,
        status: 'error',
        httpStatus: res.status,
        fbtraceId: resJson.fbtrace_id,
        testMode: isTestMode,
        value: params.value,
        currency: params.currency,
        companyId: params.companyId || undefined,
        reason: errMsg,
      });
      return { sent: false, status: 'error', httpStatus: res.status, fbtraceId: resJson.fbtrace_id, error: errMsg };
    }

    await recordMetaDeliveryDiagnostic({
      eventName: params.eventName,
      eventId: params.eventId,
      status: 'sent',
      httpStatus: res.status,
      eventsReceived: resJson.events_received,
      fbtraceId: resJson.fbtrace_id,
      testMode: isTestMode,
      value: params.value,
      currency: params.currency,
      companyId: params.companyId || undefined,
    });
    return {
      sent: true,
      status: 'sent',
      httpStatus: res.status,
      eventsReceived: resJson.events_received,
      fbtraceId: resJson.fbtrace_id,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await recordMetaDeliveryDiagnostic({
      eventName: params.eventName,
      eventId: params.eventId,
      status: 'error',
      testMode: isTestMode,
      value: params.value,
      currency: params.currency,
      companyId: params.companyId || undefined,
      reason: msg,
    });
    return { sent: false, status: 'error', error: msg };
  }
}

/**
 * Guarantees at-most-once server-side Meta Purchase delivery for a company/subscription's
 * FIRST confirmed positive-value Stripe payment across webhook retries, Checkout Session
 * completion, and invoice.payment_succeeded events.
 */
export async function sendFirstPurchaseIfEligible(params: {
  companyId?: string | null;
  stripeSubscriptionId?: string | null;
  stripeCheckoutSessionId?: string | null;
  stripeInvoiceId?: string | null;
  email?: string | null;
  phone?: string | null;
  amountCents: number;
  currency: string;
  seats?: number;
  eventSourceUrl?: string;
}): Promise<{ sent: boolean; status: MetaDeliveryDiagnostic['status']; eventId: string }> {
  const dedupBase =
    params.companyId ||
    params.stripeSubscriptionId ||
    params.stripeCheckoutSessionId ||
    params.stripeInvoiceId ||
    crypto.randomUUID();
  const eventId = `purchase_${dedupBase}`;

  if (!Number.isFinite(params.amountCents) || params.amountCents <= 0) {
    await recordMetaDeliveryDiagnostic({
      eventName: 'Purchase',
      eventId,
      status: 'skipped_zero_value',
      testMode: false,
      value: 0,
      currency: params.currency,
      companyId: params.companyId || undefined,
      reason: 'Zero-value payment or trial invoice — Purchase suppressed.',
    });
    return { sent: false, status: 'skipped_zero_value', eventId };
  }

  const dedupKeys: string[] = [];
  if (params.companyId) dedupKeys.push(`meta_purchase_sent_company_${params.companyId}`);
  if (params.stripeSubscriptionId) dedupKeys.push(`meta_purchase_sent_sub_${params.stripeSubscriptionId}`);
  if (params.stripeCheckoutSessionId) dedupKeys.push(`meta_purchase_sent_session_${params.stripeCheckoutSessionId}`);
  if (params.stripeInvoiceId) dedupKeys.push(`meta_purchase_sent_invoice_${params.stripeInvoiceId}`);

  if (dedupKeys.length > 0) {
    const existing = await prisma.setting.findMany({ where: { key: { in: dedupKeys } } });
    if (existing.length > 0) {
      await recordMetaDeliveryDiagnostic({
        eventName: 'Purchase',
        eventId,
        status: 'skipped_duplicate',
        testMode: false,
        value: params.amountCents / 100,
        currency: params.currency,
        companyId: params.companyId || undefined,
        reason: `Duplicate Purchase suppressed (matched ${existing[0].key}).`,
      });
      return { sent: false, status: 'skipped_duplicate', eventId };
    }
  }

  const attribution = await getAttributionRecord({
    companyId: params.companyId,
    email: params.email,
    checkoutSessionId: params.stripeCheckoutSessionId,
  });

  // Claim idempotency keys BEFORE calling Meta to prevent concurrent webhook race duplicates
  const claimVal = JSON.stringify({ eventId, amountCents: params.amountCents, currency: params.currency, at: new Date().toISOString() });
  await Promise.all(
    dedupKeys.map((key) =>
      prisma.setting
        .upsert({
          where: { key },
          create: { key, value: claimVal },
          update: { value: claimVal },
        })
        .catch(() => {})
    )
  );

  const result = await sendMetaCapiEvent({
    eventName: 'Purchase',
    eventId,
    eventSourceUrl: params.eventSourceUrl || 'https://trackmycursor.com/pricing',
    email: params.email,
    phone: params.phone,
    companyId: params.companyId,
    value: params.amountCents / 100,
    currency: params.currency || 'usd',
    numItems: params.seats,
    attribution,
    requireConsent: Boolean(attribution),
  });

  return { sent: result.sent, status: result.status, eventId };
}
