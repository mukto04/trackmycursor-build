import { NextResponse } from 'next/server';
import { getStripeSecretKey, isStripeConfigured } from '@/lib/stripe-settings';
import { prisma } from '@/lib/prisma';
import { getSeatPriceCents } from '@/lib/pricing-settings';
import { getTrialDaysSetting } from '@/lib/subscription-status';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sanitizeAttribution, saveAttributionRecord, sendMetaCapiEvent, type MetaAttributionInput } from '@/lib/meta-capi';


export async function POST(req: Request) {
  try {
    const limit = checkRateLimit(`public-checkout:${getClientIp(req.headers)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) return NextResponse.json({ error: 'Too many checkout attempts. Please try again later.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } });
    const body = await req.json() as {
      employees?: number;
      companyName?: string;
      email?: string;
      whatsappNumber?: string;
      isTrial?: boolean;
      attribution?: MetaAttributionInput;
    };
    const employees = Math.max(1, Math.min(1000, Number(body.employees || 1)));
    const companyName = String(body.companyName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const whatsappNumber = String(body.whatsappNumber || '').trim();
    const isTrial = Boolean(body.isTrial);

    if (!companyName || companyName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Enter a valid company name and administrator email.' }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser) {
      return NextResponse.json({ error: 'An account already exists for this email. Sign in or use Forgot password.' }, { status: 409 });
    }

    const stripeKey = await getStripeSecretKey();
    if (!isStripeConfigured(stripeKey)) {
      return NextResponse.json({ error: 'Online payments are not available yet. Please contact TrackMyCursor support.' }, { status: 503 });
    }

    const [seatPriceCents, trialDays] = await Promise.all([getSeatPriceCents(), getTrialDaysSetting()]);

    const origin = new URL(req.url).origin;
    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('success_url', `${process.env.NEXTAUTH_URL || origin}/login?success=true`);
    params.set('cancel_url', `${process.env.NEXTAUTH_URL || origin}/?canceled=true`);
    params.set('customer_email', email);
    params.set('line_items[0][quantity]', String(employees));
    params.set('line_items[0][price_data][currency]', 'usd');
    params.set('line_items[0][price_data][unit_amount]', String(seatPriceCents));
    params.set('line_items[0][price_data][recurring][interval]', 'month');
    params.set('line_items[0][price_data][product_data][name]', `TrackMyCursor Subscription - ${companyName}`);
    
    if (isTrial) {
      params.set('line_items[0][price_data][product_data][description]', `14-Day Free Trial • ${employees} employee seats`);
      params.set('subscription_data[trial_period_days]', String(trialDays));
      params.set('metadata[isTrial]', 'true');
      params.set('metadata[trialDays]', String(trialDays));
    } else {
      params.set('line_items[0][price_data][product_data][description]', `Direct Monthly Subscription • ${employees} employee seats`);
      params.set('metadata[isTrial]', 'false');
    }

    params.set('metadata[companyName]', companyName);
    params.set('metadata[email]', email);
    params.set('metadata[employees]', String(employees));
    if (whatsappNumber) {
      params.set('metadata[whatsappNumber]', whatsappNumber);
    }
    params.set('subscription_data[metadata][companyName]', companyName);
    params.set('subscription_data[metadata][email]', email);
    params.set('subscription_data[metadata][employees]', String(employees));
    params.set('subscription_data[metadata][isTrial]', isTrial ? 'true' : 'false');
    if (whatsappNumber) {
      params.set('subscription_data[metadata][whatsappNumber]', whatsappNumber);
    }
    if (isTrial) params.set('subscription_data[metadata][trialDays]', String(trialDays));

    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });

    const data = await response.json() as { id?: string; url?: string; error?: { message?: string } };
    if (!response.ok || !data.url) {
      return NextResponse.json({ error: data.error?.message || 'Failed to create checkout session' }, { status: 502 });
    }

    // Persist validated server-side attribution & fire consent-gated InitiateCheckout
    try {
      const attr = sanitizeAttribution(body.attribution, {
        ip: getClientIp(req.headers),
        userAgent: req.headers.get('user-agent'),
      });
      await saveAttributionRecord({
        email,
        checkoutSessionId: data.id || null,
        attribution: attr,
      });
      if (attr.advertisingConsent) {
        const icEventId = body.attribution?.eventId || `ic_${data.id || crypto.randomUUID()}`;
        await sendMetaCapiEvent({
          eventName: 'InitiateCheckout',
          eventId: icEventId,
          eventSourceUrl: attr.landingUrl || `${process.env.NEXTAUTH_URL || origin}/pricing`,
          email,
          phone: whatsappNumber || null,
          value: isTrial ? 0 : (employees * seatPriceCents) / 100,
          currency: 'usd',
          numItems: employees,
          attribution: attr,
          requireConsent: true,
        });
      }
    } catch (metaErr) {
      console.warn('Meta checkout attribution/CAPI warning:', metaErr);
    }

    return NextResponse.json({ url: data.url });
  } catch (error) {
    console.error('Stripe checkout error:', error);
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}
