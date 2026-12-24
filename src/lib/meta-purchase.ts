import { isMetaConsentId, sendMetaCapiEvent } from '@/lib/meta-capi';
import { metaCheckoutKey, type MetaCheckoutAttribution } from '@/lib/meta-checkout';
import { prisma } from '@/lib/prisma';

type StripeReference = string | { id?: string } | null;
type CheckoutMetadata = { metaCheckoutRef?: string; paymentKind?: string };
type SubscriptionDetails = { subscription?: StripeReference; metadata?: CheckoutMetadata };

type StripePaymentObject = {
  id?: string;
  subscription?: StripeReference;
  invoice?: StripeReference;
  payment_intent?: StripeReference;
  metadata?: CheckoutMetadata;
  subscription_details?: SubscriptionDetails;
  parent?: { subscription_details?: SubscriptionDetails };
  payment_status?: string;
  amount_total?: number;
  amount_paid?: number;
  currency?: string;
};

export type StripePaymentEvent = {
  id?: string;
  created?: number;
  livemode?: boolean;
  type?: string;
  data?: { object?: StripePaymentObject };
};

function stripeId(reference: StripeReference | undefined) {
  return typeof reference === 'string' ? reference : reference?.id;
}

export function stripeInvoiceSubscription(invoice: StripePaymentObject) {
  return stripeId(invoice.parent?.subscription_details?.subscription ??
    invoice.subscription_details?.subscription ?? invoice.subscription);
}

function getPaidCheckout(event: StripePaymentEvent) {
  const object = event.data?.object;
  if (!object?.id || !event.id || !event.created || typeof event.livemode !== 'boolean') return null;

  const invoice = event.type === 'invoice.payment_succeeded';
  if (!invoice) {
    if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return null;
    if (object.payment_status !== 'paid' || object.metadata?.paymentKind === 'seat_upgrade') return null;
  }

  const amountMinor = invoice ? object.amount_paid : object.amount_total;
  const currency = object.currency?.toLowerCase();
  if (!amountMinor || !Number.isSafeInteger(amountMinor) || amountMinor < 1 || !currency || !/^[a-z]{3}$/.test(currency)) return null;

  const subscription = invoice ? stripeInvoiceSubscription(object) : stripeId(object.subscription);
  // Acquisition Purchase is the first positive payment for the subscription.
  const paymentIntent = stripeId(object.payment_intent);
  const eventKey = subscription || (!invoice && (paymentIntent || object.id));
  if (!eventKey) return null;
  const metadata = invoice ? object.parent?.subscription_details?.metadata ?? object.subscription_details?.metadata : object.metadata;
  if (!isMetaConsentId(metadata?.metaCheckoutRef)) return null;

  return {
    eventId: 'purchase_' + eventKey,
    stripeEventId: event.id,
    stripePaymentId: invoice ? object.id : stripeId(object.invoice) || paymentIntent || object.id,
    checkoutKey: metaCheckoutKey(metadata.metaCheckoutRef),
    eventTime: event.created,
    testMode: !event.livemode,
    amountMinor,
    currency,
  };
}

const LEASE_MS = 60_000;
const MAX_ATTEMPTS = 8;

async function deliverMetaPurchase(eventId: string) {
  const now = new Date();
  const claimed = await prisma.metaPurchase.updateMany({
    where: { eventId, status: 'pending', nextAttemptAt: { lte: now } },
    data: { attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + LEASE_MS) },
  });
  if (!claimed.count) return;

  const purchase = await prisma.metaPurchase.findUniqueOrThrow({ where: { eventId } });
  const row = await prisma.setting.findUnique({ where: { key: purchase.checkoutKey } });
  const checkout = row ? JSON.parse(row.value) as MetaCheckoutAttribution : null;
  const result = await sendMetaCapiEvent({
    eventName: 'Purchase',
    eventId,
    eventTime: purchase.eventTime,
    stripeEventId: purchase.stripeEventId,
    testMode: purchase.testMode,
    value: purchase.amountMinor / 100,
    currency: purchase.currency,
    numItems: checkout?.seats,
    emailHash: checkout?.emailHash,
    phoneHash: checkout?.phoneHash,
    attribution: checkout?.attribution ?? null,
  });

  const retry = result.retryable && purchase.attempts < MAX_ATTEMPTS;
  await prisma.metaPurchase.updateMany({
    where: { eventId, status: 'pending', attempts: purchase.attempts },
    data: {
      status: result.sent ? 'delivered' : retry ? 'pending' : result.status,
      deliveredAt: result.sent ? new Date() : null,
      httpStatus: result.httpStatus ?? null,
      eventsReceived: result.eventsReceived ?? null,
      fbtraceId: result.fbtraceId ?? null,
      nextAttemptAt: new Date(Date.now() + Math.min(60, 2 ** purchase.attempts) * 60_000),
    },
  });
}

export async function recordVerifiedMetaPurchase(event: StripePaymentEvent) {
  const payment = getPaidCheckout(event);
  if (!payment) return;

  await prisma.metaPurchase.upsert({
    where: { eventId: payment.eventId },
    create: { ...payment, nextAttemptAt: new Date() },
    update: { eventId: payment.eventId },
  });
  try {
    await deliverMetaPurchase(payment.eventId);
  } catch {
    // The record is already durable. A scheduled run can recover an expired lease.
    console.warn('Meta Purchase delivery deferred');
  }
}

export async function retryPendingMetaPurchases() {
  const pending = await prisma.metaPurchase.findMany({
    where: { status: 'pending', nextAttemptAt: { lte: new Date() } },
    select: { eventId: true }, orderBy: { nextAttemptAt: 'asc' }, take: 20,
  });
  await Promise.allSettled(pending.map(({ eventId }) => deliverMetaPurchase(eventId)));
}
