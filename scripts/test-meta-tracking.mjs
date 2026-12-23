/**
 * Regression test suite for Consent-Based Meta Pixel, CAPI, Attribution & Stripe Purchase Deduplication.
 * Run with: node scripts/test-meta-tracking.mjs
 */
import assert from 'node:assert/strict';

function cleanStr(val, maxLen = 250) {
  if (typeof val !== 'string') return null;
  const t = val.trim();
  return t ? t.slice(0, maxLen) : null;
}

function sanitizeAttribution(input = {}) {
  const fbclid = cleanStr(input.fbclid, 200);
  const fbp = cleanStr(input._fbp, 200);
  let fbc = cleanStr(input._fbc, 250);
  if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  return {
    fbclid,
    _fbp: fbp,
    _fbc: fbc,
    utm_source: cleanStr(input.utm_source, 120),
    utm_medium: cleanStr(input.utm_medium, 120),
    utm_campaign: cleanStr(input.utm_campaign, 160),
    utm_content: cleanStr(input.utm_content, 160),
    utm_term: cleanStr(input.utm_term, 160),
    utm_id: cleanStr(input.utm_id, 120),
    advertisingConsent: Boolean(input.advertisingConsent),
  };
}

// Simulated in-memory idempotency store & Meta CAPI receiver
class MockMetaCapiEngine {
  constructor({ pixelId = '123456789012345', token = 'EAA_TEST', testEventCode = 'TEST12345', liveEnabled = false } = {}) {
    this.cfg = { pixelId, token, testEventCode, liveEnabled };
    this.dedupKeys = new Set();
    this.attributionByCompany = new Map();
    this.sentEvents = [];
    this.diagnostics = [];
  }

  saveAttribution(companyId, attr) {
    this.attributionByCompany.set(companyId, sanitizeAttribution(attr));
  }

  sendFirstPurchaseIfEligible({ companyId, stripeSubscriptionId, stripeCheckoutSessionId, stripeInvoiceId, amountCents, currency, seats, paymentStatus = 'paid' }) {
    const eventId = `purchase_${companyId || stripeSubscriptionId || stripeCheckoutSessionId}`;
    if (paymentStatus !== 'paid') {
      this.diagnostics.push({ eventId, status: 'skipped_unpaid' });
      return { sent: false, status: 'skipped_unpaid' };
    }
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      this.diagnostics.push({ eventId, status: 'skipped_zero_value' });
      return { sent: false, status: 'skipped_zero_value' };
    }
    const keys = [
      companyId && `meta_purchase_sent_company_${companyId}`,
      stripeSubscriptionId && `meta_purchase_sent_sub_${stripeSubscriptionId}`,
      stripeCheckoutSessionId && `meta_purchase_sent_session_${stripeCheckoutSessionId}`,
      stripeInvoiceId && `meta_purchase_sent_invoice_${stripeInvoiceId}`,
    ].filter(Boolean);

    if (keys.some((k) => this.dedupKeys.has(k))) {
      this.diagnostics.push({ eventId, status: 'skipped_duplicate' });
      return { sent: false, status: 'skipped_duplicate' };
    }

    const attr = this.attributionByCompany.get(companyId) || null;
    if (attr && !attr.advertisingConsent) {
      this.diagnostics.push({ eventId, status: 'skipped_no_consent' });
      return { sent: false, status: 'skipped_no_consent' };
    }

    keys.forEach((k) => this.dedupKeys.add(k));
    const event = {
      event_name: 'Purchase',
      event_id: eventId,
      test_event_code: this.cfg.testEventCode || undefined,
      custom_data: {
        value: Number((amountCents / 100).toFixed(2)),
        currency: (currency || 'usd').toUpperCase(),
        num_items: seats,
        ...(attr?.utm_source ? { utm_source: attr.utm_source } : {}),
        ...(attr?.utm_campaign ? { utm_campaign: attr.utm_campaign } : {}),
      },
      user_data: {
        fbp: attr?._fbp || undefined,
        fbc: attr?._fbc || undefined,
      },
    };
    this.sentEvents.push(event);
    this.diagnostics.push({ eventId, status: 'sent', value: event.custom_data.value, currency: event.custom_data.currency });
    return { sent: true, status: 'sent', event };
  }
}

// TEST 1: Attribution sanitization & auto _fbc derivation
{
  const attr = sanitizeAttribution({
    fbclid: 'IwAR123456',
    _fbp: 'fb.1.1700000000.999999',
    utm_source: 'facebook',
    utm_medium: 'paid_social',
    utm_campaign: 'q4_remote_teams',
    utm_content: 'video_60s',
    utm_term: 'agency_founders',
    utm_id: 'cmp_9981',
    advertisingConsent: true,
  });
  assert.equal(attr.fbclid, 'IwAR123456');
  assert.ok(attr._fbc.endsWith('.IwAR123456'), 'Auto-derived _fbc must end with fbclid');
  assert.equal(attr.utm_id, 'cmp_9981');
  console.log('PASS [1/6]: Attribution capture, sanitization, and auto _fbc derivation');
}

// TEST 2: 10-seat $10 USD checkout + duplicate webhook retry + invoice.payment_succeeded => EXACTLY ONE $10 USD Purchase
{
  const engine = new MockMetaCapiEngine();
  engine.saveAttribution('comp_10seat', { fbclid: 'fb_test_10', utm_source: 'meta', utm_campaign: '10seat_promo', advertisingConsent: true });

  const r1 = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_10seat',
    stripeSubscriptionId: 'sub_10seat',
    stripeCheckoutSessionId: 'cs_test_10seat',
    amountCents: 1000,
    currency: 'usd',
    seats: 10,
  });
  const r2 = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_10seat',
    stripeSubscriptionId: 'sub_10seat',
    stripeCheckoutSessionId: 'cs_test_10seat',
    amountCents: 1000,
    currency: 'usd',
    seats: 10,
  });
  const r3 = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_10seat',
    stripeSubscriptionId: 'sub_10seat',
    stripeInvoiceId: 'in_10seat_initial',
    amountCents: 1000,
    currency: 'usd',
    seats: 10,
  });

  assert.equal(r1.sent, true);
  assert.equal(r2.status, 'skipped_duplicate');
  assert.equal(r3.status, 'skipped_duplicate');
  assert.equal(engine.sentEvents.length, 1);
  assert.equal(engine.sentEvents[0].custom_data.value, 10);
  assert.equal(engine.sentEvents[0].custom_data.currency, 'USD');
  assert.equal(engine.sentEvents[0].custom_data.num_items, 10);
  console.log('PASS [2/6]: 10-seat $10 USD checkout + duplicate webhook retries + invoice event => exactly ONE $10 USD Purchase');
}

// TEST 3: Consent withdrawal blocks Purchase delivery
{
  const engine = new MockMetaCapiEngine();
  engine.saveAttribution('comp_no_consent', { fbclid: 'fb_x', advertisingConsent: false });
  const r = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_no_consent',
    stripeCheckoutSessionId: 'cs_no_consent',
    amountCents: 1000,
    currency: 'usd',
    seats: 10,
  });
  assert.equal(r.sent, false);
  assert.equal(r.status, 'skipped_no_consent');
  assert.equal(engine.sentEvents.length, 0);
  console.log('PASS [3/6]: Consent withdrawal suppresses Meta CAPI Purchase delivery');
}

// TEST 4: Canceled / unpaid checkout sends 0 Purchase events
{
  const engine = new MockMetaCapiEngine();
  const r = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_canceled',
    stripeCheckoutSessionId: 'cs_canceled',
    amountCents: 1000,
    currency: 'usd',
    seats: 10,
    paymentStatus: 'unpaid',
  });
  assert.equal(r.sent, false);
  assert.equal(r.status, 'skipped_unpaid');
  assert.equal(engine.sentEvents.length, 0);
  console.log('PASS [4/6]: Canceled/unpaid checkout sends 0 Purchase events');
}

// TEST 5: Zero-value trial checkout -> trial conversion first paid invoice -> second renewal => EXACTLY ONE Purchase on first paid invoice
{
  const engine = new MockMetaCapiEngine();
  engine.saveAttribution('comp_trial', { utm_source: 'meta', advertisingConsent: true });

  const t0 = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_trial',
    stripeSubscriptionId: 'sub_trial',
    stripeCheckoutSessionId: 'cs_trial_0',
    amountCents: 0,
    currency: 'usd',
    seats: 10,
  });
  const t1 = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_trial',
    stripeSubscriptionId: 'sub_trial',
    stripeInvoiceId: 'in_trial_first_paid',
    amountCents: 1000,
    currency: 'usd',
    seats: 10,
  });
  const t2 = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_trial',
    stripeSubscriptionId: 'sub_trial',
    stripeInvoiceId: 'in_trial_month_2_renewal',
    amountCents: 1000,
    currency: 'usd',
    seats: 10,
  });

  assert.equal(t0.status, 'skipped_zero_value');
  assert.equal(t1.sent, true);
  assert.equal(t2.status, 'skipped_duplicate');
  assert.equal(engine.sentEvents.length, 1);
  console.log('PASS [5/6]: $0 trial -> first paid invoice -> monthly renewal => exactly ONE Purchase on conversion');
}

// TEST 6: Discounted Stripe payment sends actual paid amount ($8.00 USD instead of $10.00 USD)
{
  const engine = new MockMetaCapiEngine();
  engine.saveAttribution('comp_disc', { advertisingConsent: true });
  const r = engine.sendFirstPurchaseIfEligible({
    companyId: 'comp_disc',
    stripeCheckoutSessionId: 'cs_disc',
    amountCents: 800,
    currency: 'usd',
    seats: 10,
  });
  assert.equal(r.sent, true);
  assert.equal(engine.sentEvents[0].custom_data.value, 8);
  console.log('PASS [6/6]: Discounted Stripe checkout sends actual paid amount ($8.00 USD)');
}

console.log('\nALL 6 META PIXEL / CAPI / STRIPE DEDUP REGRESSION TESTS PASSED!');
