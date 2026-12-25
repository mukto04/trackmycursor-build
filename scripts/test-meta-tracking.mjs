// Run on Node 24: node scripts/test-meta-tracking.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const root = new URL('../', import.meta.url);
Object.assign(process.env, {
  DATABASE_URL: 'file:meta-test.db',
  NEXTAUTH_URL: 'https://checkout.test',
  STRIPE_SECRET_KEY: 'sk_test_fixture',
  STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
  META_PIXEL_ID: '2456399524897305',
  META_CAPI_ACCESS_TOKEN: 'fixture-token',
  META_TEST_EVENT_CODE: 'TEST_FIXTURE',
  META_CAPI_LIVE_ENABLED: 'false',
});
for (const key of Object.keys(process.env)) {
  if (/^(SMTP_|REACHEAD_|EMAIL_)/.test(key)) delete process.env[key];
}
// The app has SMTP defaults. Force all fixture email connections to loopback.
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '1';

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['next/cache', 'next/headers', 'next/server'].includes(specifier)) return nextResolve(specifier + '.js', context);
    const url = specifier.startsWith('@/')
      ? new URL('src/' + specifier.slice(2), root)
      : specifier.startsWith('.') && context.parentURL?.startsWith(root.href)
        ? new URL(specifier, context.parentURL)
        : null;
    if (url && existsSync(new URL(url.href + '.ts'))) return nextResolve(url.href + '.ts', context);
    return nextResolve(specifier, context);
  },
});

let prisma;
const worker = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response(null) } }',
  compatibilityDate: '2026-11-24',
  d1Databases: ['DB'],
}));
const actualFetch = globalThis.fetch;
try {
  const setup = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'generate'], {
    cwd: fileURLToPath(root),
    stdio: 'inherit',
  });
  assert.equal(setup.status, 0);
  const { ensureD1Schema } = await import('../worker/d1-bootstrap.ts');
  const { withWorkerRequest } = await import('../src/lib/worker-request.ts');
  const db = await worker.getD1Database('DB');
  await ensureD1Schema(db);
  ({ prisma } = await import('../src/lib/prisma.ts'));
  const background = [];
  withWorkerRequest({ d1: db, waitUntil(task) { background.push(task); } }, () => {});
  const { POST: checkout } = await import('../src/app/api/checkout/route.ts');
  const { POST: webhook } = await import('../src/app/api/webhook/route.ts');
  const { POST: revoke } = await import('../src/app/api/meta/consent/route.ts');
  const { POST: resetPassword } = await import('../src/app/api/auth/reset-password/route.ts');
  const { retryCheckoutAccessEmails } = await import('../src/lib/checkout-access-email.ts');
  const { retryPendingMetaPurchases } = await import('../src/lib/meta-purchase.ts');
  const { getMetaPixelId } = await import('../src/lib/meta-capi.ts');

  async function set(key, value) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }

  await set('meta_pixel_id', '999999999999999');
  await set('meta_capi_live_enabled', 'true');
  assert.equal(await getMetaPixelId(), '2456399524897305');
  delete process.env.META_PIXEL_ID;
  assert.equal(await getMetaPixelId(), '999999999999999');
  process.env.META_PIXEL_ID = '2456399524897305';

  let sessionNumber = 0;
  let session;
  let stripeFailure = false;
  const attempts = [];
  let metaStatus = 200;
  let acknowledged = true;
  let stripeLive = false;
  let mailResponseOk = false;
  const mailAttempts = [];
  await set('email_provider', 'reachead');
  await set('reachead_api_key', 'test-fixture-key');
  await set('reachead_from_email', 'sender@example.test');

  globalThis.fetch = async (url, options) => {
    if (url === 'https://api.stripe.com/v1/checkout/sessions') {
      if (stripeFailure) return Response.json({ error: { message: 'fixture failure' } }, { status: 502 });
      const params = new URLSearchParams(options.body);
      const id = ++sessionNumber;
      const ref = params.get('metadata[metaCheckoutRef]');
      assert.equal(params.get('line_items[0][quantity]'), '10');
      assert.equal(params.get('line_items[0][price_data][unit_amount]'), '100');
      assert.equal(params.get('subscription_data[metadata][metaCheckoutRef]'), ref);
      assert.equal([...params.keys()].some((key) => /(utm|fbclid|_fbp|_fbc)/.test(key)), false);
      session = {
        id: 'cs_fixture_' + id,
        customer: 'cus_fixture_' + id,
        subscription: 'sub_fixture_' + id,
        invoice: 'in_fixture_' + id,
        metadata: {
          metaCheckoutRef: ref,
          email: params.get('metadata[email]'),
          companyName: params.get('metadata[companyName]'),
          employees: '10',
        },
        amount_total: 1000,
        currency: 'usd',
        payment_status: 'paid',
      };
      return Response.json({ id: session.id, url: 'https://checkout.stripe.com/fixture', amount_total: 1000, currency: 'usd', livemode: stripeLive });
    }
    if (url === 'https://api.reachead.com/v1/email/send') {
      mailAttempts.push(JSON.parse(options.body));
      return Response.json({}, { status: mailResponseOk ? 200 : 503 });
    }
    if (String(url).startsWith('https://graph.facebook.com/')) {
      assert.match(url, /\/2456399524897305\/events$/);
      assert.equal(options.headers.Authorization, 'Bearer fixture-token');
      const body = JSON.parse(options.body);
      attempts.push(body);
      const receipt = metaStatus === 200 ? { events_received: acknowledged ? 1 : 0, fbtrace_id: 'fixture_trace' } : { error: { is_transient: true } };
      return Response.json(receipt, { status: metaStatus });
    }
    assert.fail('Unexpected outbound fetch in test');
  };

  const purchases = () => attempts.filter(({ data }) => data[0].event_name === 'Purchase');
  const headers = { 'Content-Type': 'application/json', Origin: 'https://checkout.test' };
  const timestamp = () => Math.floor(Date.now() / 1000);

  async function openCheckout({ consent = true, failed = false } = {}) {
    const consentId = randomUUID();
    const email = `fixture-${randomUUID()}@example.test`;
    const response = await checkout(new Request('https://checkout.test/api/checkout', {
      method: 'POST', headers,
      body: JSON.stringify({
        companyName: 'Fixture workspace', email, employees: 10,
        attribution: {
          advertisingConsent: consent, consentId, fbclid: 'fixture-click',
          _fbp: 'fb.1.123.fixture', utm_source: ' facebook ', utm_campaign: 'qa_test',
          landingUrl: 'https://checkout.test/pricing?utm_campaign=qa_test#plans',
        },
      }),
    }));
    assert.equal(response.status, failed ? 502 : 200);
    return { session, consentId, email, response: await response.json() };
  }

  function stripeEvent(type, object, livemode = false) {
    return { type, id: 'evt_fixture_' + randomUUID(), created: timestamp(), livemode, data: { object } };
  }

  async function sendStripe(event, valid = true) {
    const body = JSON.stringify(event);
    const time = timestamp();
    const signature = createHmac('sha256', valid ? process.env.STRIPE_WEBHOOK_SECRET : 'wrong').update(time + '.' + body).digest('hex');
    const response = await withWorkerRequest({ d1: db, waitUntil(task) { background.push(task); } }, () =>
      webhook(new Request('https://checkout.test/api/webhook', {
        method: 'POST', body, headers: { 'stripe-signature': `t=${time},v1=${signature}` },
      }))
    );
    await Promise.all(background.splice(0));
    return response;
  }

  function invoiceFor(session) {
    return {
      id: session.invoice, amount_paid: 1000, currency: 'usd',
      parent: { subscription_details: { subscription: session.subscription, metadata: session.metadata } },
    };
  }

  function rowFor(session) {
    return prisma.metaPurchase.findUnique({ where: { eventId: 'purchase_' + session.subscription } });
  }

  async function withdraw(consentId) {
    const response = await revoke(new Request('https://checkout.test/api/meta/consent', {
      method: 'POST', headers, body: JSON.stringify({ consentId }),
    }));
    assert.equal(response.status, 204);
  }

  async function retryNow(session) {
    await prisma.metaPurchase.update({
      where: { eventId: 'purchase_' + session.subscription },
      data: { nextAttemptAt: new Date(0) },
    });
    await Promise.all([retryPendingMetaPurchases(), retryPendingMetaPurchases()]);
  }

  stripeFailure = true;
  await openCheckout({ failed: true });
  assert.equal(attempts.length, 0);
  stripeFailure = false;

  const first = await openCheckout();
  const checkoutEvent = attempts[0].data[0];
  assert.equal(checkoutEvent.event_name, 'InitiateCheckout');
  assert.equal(checkoutEvent.event_id, 'ic_' + first.session.id);
  assert.equal(checkoutEvent.event_source_url, 'https://checkout.test/pricing');
  assert.equal(first.response.meta, null);

  const completed = stripeEvent('checkout.session.completed', first.session);
  assert.equal((await sendStripe(completed, false)).status, 400);
  assert.equal(await rowFor(first.session), null);

  const paidInvoice = stripeEvent('invoice.payment_succeeded', invoiceFor(first.session));
  assert.equal((await sendStripe(paidInvoice)).status, 200);
  const newWorkspace = await sendStripe(completed);
  assert.equal(newWorkspace.status, 200, 'New workspace still acknowledges Stripe if email fails');
  assert.equal((await newWorkspace.json()).accessEmail, 'queued');
  const jobWhere = { checkoutSessionId: first.session.id };
  const pendingEmail = await prisma.checkoutAccessEmail.findUniqueOrThrow({ where: jobWhere });
  assert.equal(pendingEmail.status, 'pending');
  assert.equal(pendingEmail.workspaceSetup, true);
  assert.equal((await sendStripe(completed)).status, 200);
  assert.equal(mailAttempts.length, 1, 'Stripe replay must not send a receipt or repeat the setup attempt');
  assert.equal(mailAttempts[0].subject, 'Your TrackMyCursor workspace is ready');
  const userBeforeRetry = await prisma.user.findUniqueOrThrow({ where: { email: first.email } });
  const interruptedLink = new URL(mailAttempts[0].html.match(/href="([^"]+\/reset-password\?token=[^"]+)"/)[1]);
  await prisma.checkoutAccessEmail.update({ where: jobWhere, data: { nextAttemptAt: new Date(0) } });
  mailResponseOk = true;
  await Promise.all([retryCheckoutAccessEmails(), retryCheckoutAccessEmails()]);
  const deliveredEmail = await prisma.checkoutAccessEmail.findUniqueOrThrow({ where: jobWhere });
  assert.equal(deliveredEmail.status, 'delivered');
  assert.equal(deliveredEmail.attempts, 2);
  assert.equal(mailAttempts.length, 2);
  const setupLink = new URL(mailAttempts[1].html.match(/href="([^"]+\/reset-password\?token=[^"]+)"/)[1]);
  assert.notEqual(setupLink.searchParams.get('token'), interruptedLink.searchParams.get('token'));
  assert.equal(setupLink.origin, 'https://checkout.test');
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { email: first.email } })).id, userBeforeRetry.id);
  assert.equal((await sendStripe(completed)).status, 200);
  assert.equal(mailAttempts.length, 2, 'A replay after successful delivery does not send again');
  const resetRequest = (link) => new Request('https://checkout.test/api/auth/reset-password', {
    method: 'POST', headers, body: JSON.stringify({ token: link.searchParams.get('token'), password: 'LocalFixturePassword!' }),
  });
  assert.equal((await resetPassword(resetRequest(setupLink))).status, 200);
  assert.equal((await resetPassword(resetRequest(interruptedLink))).status, 400);
  assert.equal((await resetPassword(resetRequest(setupLink))).status, 400);
  await sendStripe(paidInvoice);
  assert.equal(purchases().length, 1);
  const receipt = await rowFor(first.session);
  assert.equal(receipt.status, 'delivered');
  assert.equal(receipt.stripeEventId, paidInvoice.id);
  assert.equal(receipt.stripePaymentId, first.session.invoice);
  assert.equal(receipt.amountMinor, 1000);
  assert.equal(receipt.currency, 'usd');
  assert.equal(receipt.httpStatus, 200);
  assert.equal(receipt.eventsReceived, 1);
  assert.equal(receipt.fbtraceId, 'fixture_trace');
  const received = purchases()[0];
  assert.equal(received.test_event_code, 'TEST_FIXTURE');
  assert.equal(received.data[0].custom_data.value, 10);
  assert.equal(received.data[0].custom_data.currency, 'USD');
  assert.equal(received.data[0].custom_data.num_items, 10);
  assert.equal(received.data[0].custom_data.utm_source, 'facebook');
  assert.equal(received.data[0].custom_data.utm_campaign, 'qa_test');
  assert.equal(received.data[0].user_data.fbp, 'fb.1.123.fixture');
  assert.match(received.data[0].user_data.fbc, /\.fixture-click$/);

  const existing = await openCheckout();
  await prisma.company.create({ data: {
    name: 'Existing fixture', users: { create: { email: existing.email, password: 'unused' } },
  } });
  assert.equal((await sendStripe(stripeEvent('checkout.session.completed', existing.session))).status, 200);
  assert.equal((await rowFor(existing.session)).status, 'delivered');
  assert.match(mailAttempts.at(-1).subject, /Payment Confirmed/);
  assert.doesNotMatch(mailAttempts.at(-1).html, /reset-password/);

  const canceled = await openCheckout();
  await sendStripe(stripeEvent('checkout.session.expired', canceled.session));
  await sendStripe(stripeEvent('checkout.session.completed', { ...canceled.session, payment_status: 'unpaid' }));
  await sendStripe(stripeEvent('invoice.payment_succeeded', { ...invoiceFor(canceled.session), amount_paid: 0 }));
  assert.equal(await rowFor(canceled.session), null);

  const noConsent = await openCheckout({ consent: false });
  assert.equal(noConsent.session.metadata.metaCheckoutRef, null);
  await sendStripe(stripeEvent('invoice.payment_succeeded', invoiceFor(noConsent.session)));
  assert.equal(await rowFor(noConsent.session), null);

  const withdrawn = await openCheckout();
  await withdraw(withdrawn.consentId);
  await sendStripe(stripeEvent('invoice.payment_succeeded', invoiceFor(withdrawn.session)));
  assert.equal((await rowFor(withdrawn.session)).status, 'skipped_no_consent');
  assert.equal(purchases().length, 2);

  const retried = await openCheckout();
  metaStatus = 503;
  await sendStripe(stripeEvent('invoice.payment_succeeded', invoiceFor(retried.session)));
  assert.equal((await rowFor(retried.session)).status, 'pending');
  assert.equal((await rowFor(retried.session)).deliveredAt, null);
  metaStatus = 200;
  acknowledged = false;
  await retryNow(retried.session);
  assert.equal((await rowFor(retried.session)).status, 'pending');
  acknowledged = true;
  await retryNow(retried.session);
  assert.equal((await rowFor(retried.session)).status, 'delivered');
  assert.equal((await rowFor(retried.session)).attempts, 3);
  const retryIds = purchases().slice(-3).map(({ data }) => data[0].event_id);
  assert.deepEqual(new Set(retryIds), new Set(['purchase_' + retried.session.subscription]));

  const optOutDuringRetry = await openCheckout();
  metaStatus = 503;
  await sendStripe(stripeEvent('invoice.payment_succeeded', invoiceFor(optOutDuringRetry.session)));
  await withdraw(optOutDuringRetry.consentId);
  const beforeRetry = purchases().length;
  metaStatus = 200;
  await retryNow(optOutDuringRetry.session);
  assert.equal((await rowFor(optOutDuringRetry.session)).status, 'skipped_no_consent');
  assert.equal(purchases().length, beforeRetry);

  stripeLive = true;
  const live = await openCheckout();
  assert.equal(live.response.meta.eventId, 'ic_' + live.session.id);
  await sendStripe(stripeEvent('invoice.payment_succeeded', invoiceFor(live.session), true));
  assert.equal((await rowFor(live.session)).status, 'skipped_live_disabled');
  assert.equal(purchases().length, beforeRetry);
  console.log('Local fixtures passed: signed webhooks, $10 USD/10 seats, attribution, email retry, one-time password setup, replay, consent, and live delivery lock.');
} finally {
  globalThis.fetch = actualFetch;
  await prisma?.$disconnect();
  hooks.deregister();
  await worker.dispose();
}
