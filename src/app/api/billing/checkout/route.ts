import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getStripeSecretKey, isStripeConfigured } from '@/lib/stripe-settings';
import { getClientIp } from '@/lib/rate-limit';
import { sanitizeAttribution, saveAttributionRecord, sendMetaCapiEvent, type MetaAttributionInput } from '@/lib/meta-capi';

function getPaymentKind(metadata: string | null) {
  try {
    return JSON.parse(metadata || '{}').type as string | undefined;
  } catch {
    return undefined;
  }
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { companyId: true, role: true, email: true } });
  if (!user?.companyId || !['ADMIN', 'SUPERADMIN'].includes(user.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { requestedSeats?: number; attribution?: MetaAttributionInput };

  // Guard: Verify Stripe is configured BEFORE touching database or creating pending records
  const stripeKey = await getStripeSecretKey();
  if (!isStripeConfigured(stripeKey)) {
    return NextResponse.json(
      { error: 'Online card payment gateway is not yet configured by the platform administrator. Please contact support or request a free trial.' },
      { status: 503 }
    );
  }

  let subscription = await prisma.subscription.findFirst({
    where: { companyId: user.companyId },
    include: {
      company: { select: { name: true } },
      payments: { where: { status: 'Pending' }, orderBy: { createdAt: 'asc' }, take: 1 },
    },
    orderBy: { createdAt: 'desc' },
  });
  let payment = subscription?.payments[0];

  // If the workspace does not have an active subscription or pending payment, create one on the fly
  if (!subscription || !payment) {
    const { getSeatPriceCents } = await import('@/lib/pricing-settings');
    const unitAmount = await getSeatPriceCents();
    const seats = Math.max(1, Math.min(500, Number(body.requestedSeats || 5)));
    const subId = subscription?.id || crypto.randomUUID();

    if (!subscription) {
      subscription = await prisma.subscription.create({
        data: {
          id: subId,
          companyId: user.companyId,
          plan: 'PRO',
          seatCount: seats,
          unitAmount,
          currency: 'usd',
          interval: 'month',
          status: 'Payment Pending',
        },
        include: { company: { select: { name: true } }, payments: true },
      });
    }

    payment = await prisma.payment.create({
      data: {
        id: crypto.randomUUID(),
        companyId: user.companyId,
        subscriptionId: subscription.id,
        amount: seats * unitAmount,
        currency: 'usd',
        status: 'Pending',
        description: `TrackMyCursor PRO plan (${seats} seat${seats === 1 ? '' : 's'})`,
      },
    });
  }

  const origin = new URL(req.url).origin;
  const seatUpgrade = getPaymentKind(payment.metadata) === 'seat_upgrade';
  const params = new URLSearchParams();
  params.set('mode', seatUpgrade ? 'payment' : 'subscription');
  params.set('success_url', `${origin}/company-admin/subscriptions?billing=success`);
  params.set('cancel_url', `${origin}/company-admin/subscriptions?billing=cancelled`);
  if (subscription.stripeCustomerId) params.set('customer', subscription.stripeCustomerId);
  else params.set('customer_email', user.email);
  params.set('line_items[0][quantity]', '1');
  params.set('line_items[0][price_data][currency]', subscription.currency);
  params.set('line_items[0][price_data][unit_amount]', String(payment.amount));
  if (!seatUpgrade) params.set('line_items[0][price_data][recurring][interval]', subscription.interval);
  params.set('line_items[0][price_data][product_data][name]', seatUpgrade ? 'TrackMyCursor seat upgrade' : `TrackMyCursor ${subscription.plan} subscription`);
  params.set('line_items[0][price_data][product_data][description]', payment.description);
  params.set('metadata[flow]', 'manual_subscription_payment');
  params.set('metadata[companyId]', user.companyId);
  params.set('metadata[subscriptionId]', subscription.id);
  params.set('metadata[paymentId]', payment.id);
  params.set('metadata[paymentKind]', seatUpgrade ? 'seat_upgrade' : 'subscription');
  if (!seatUpgrade) {
    params.set('subscription_data[metadata][companyId]', user.companyId);
    params.set('subscription_data[metadata][subscriptionId]', subscription.id);
  } else {
    params.set('payment_intent_data[setup_future_usage]', 'off_session');
  }

  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  const data = await response.json() as { id?: string; url?: string; error?: { message?: string } };
  if (!response.ok || !data.url || !data.id) return NextResponse.json({ error: data.error?.message || 'Unable to start secure checkout.' }, { status: 502 });

  await prisma.payment.update({ where: { id: payment.id }, data: { stripeCheckoutSessionId: data.id } });

  try {
    if (body.attribution) {
      const attr = sanitizeAttribution(body.attribution, {
        ip: getClientIp(req.headers),
        userAgent: req.headers.get('user-agent'),
      });
      await saveAttributionRecord({
        companyId: user.companyId,
        email: user.email,
        checkoutSessionId: data.id,
        attribution: attr,
      });
      if (attr.advertisingConsent) {
        await sendMetaCapiEvent({
          eventName: 'InitiateCheckout',
          eventId: body.attribution.eventId || `ic_${data.id}`,
          eventSourceUrl: attr.landingUrl || `${origin}/company-admin/subscriptions`,
          email: user.email,
          companyId: user.companyId,
          value: (payment.amount || 0) / 100,
          currency: subscription.currency || 'usd',
          numItems: subscription.seatCount,
          attribution: attr,
          requireConsent: true,
        });
      }
    }
  } catch (metaErr) {
    console.warn('Meta billing checkout attribution/CAPI warning:', metaErr);
  }

  return NextResponse.json({ url: data.url });
}
