import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { sendPurchaseAccessEmail } from '@/lib/email';
import { getStripeSecretKey, getStripeWebhookSecret, isStripeConfigured } from '@/lib/stripe-settings';
import { getSeatPriceCents } from '@/lib/pricing-settings';
import { createPasswordSetupUrl } from '@/lib/password-setup';
import { sendFirstPurchaseIfEligible } from '@/lib/meta-capi';


type StripeEvent = {
  type?: string;
  data?: {
    object?: {
      id?: string;
      customer?: string;
      subscription?: string;
      payment_status?: string;
      amount_total?: number;
      currency?: string;
      metadata?: {
        companyName?: string;
        email?: string;
        whatsappNumber?: string;
        employees?: string;
        isTrial?: string;
        trialDays?: string;
        flow?: string;
        companyId?: string;
        subscriptionId?: string;
        paymentId?: string;
      };
    };
  };
};

function toHex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function makeTemporaryPassword() {
  return `${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}A1!`;
}

async function verifyStripeSignature(body: string, signature: string | null, secret: string) {
  if (!signature) return false;

  const parts = signature.split(',').map((part) => part.trim().split('='));
  const timestamp = parts.find(([key]) => key === 't')?.[1];
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value).filter(Boolean);

  if (!timestamp || signatures.length === 0) return false;
  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds) || Math.abs(Date.now() - timestampSeconds * 1000) > 5 * 60 * 1000) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`));
  const expected = toHex(digest);

  return signatures.some((candidate) => {
    if (candidate.length !== expected.length) return false;
    let diff = 0;
    for (let index = 0; index < expected.length; index += 1) diff |= expected.charCodeAt(index) ^ candidate.charCodeAt(index);
    return diff === 0;
  });
}

async function syncStripeSeatQuantity(subscriptionId: string, targetSeatCount: number) {
  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: { stripeSubscriptionId: true },
  });
  if (!subscription?.stripeSubscriptionId) return;

  const stripeKey = await getStripeSecretKey();
  if (!isStripeConfigured(stripeKey)) throw new Error('Stripe is not configured for seat synchronization.');
  const details = await fetch(`https://api.stripe.com/v1/subscriptions/${subscription.stripeSubscriptionId}`, {
    headers: { Authorization: `Bearer ${stripeKey}` },
  });
  const detail = (await details.json()) as { items?: { data?: Array<{ id: string }> } };
  const itemId = detail.items?.data?.[0]?.id;
  if (!details.ok || !itemId) throw new Error('Unable to retrieve Stripe subscription item.');

  const update = await fetch(`https://api.stripe.com/v1/subscriptions/${subscription.stripeSubscriptionId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      'items[0][id]': itemId,
      'items[0][quantity]': String(targetSeatCount),
      proration_behavior: 'none',
    }),
  });
  if (!update.ok) throw new Error('Unable to synchronize the Stripe subscription quantity.');
}

export async function POST(req: Request) {
  const webhookSecret = await getStripeWebhookSecret();
  if (!webhookSecret || webhookSecret.includes('12345')) {
    return NextResponse.json({ error: 'Stripe webhook is not configured.' }, { status: 503 });
  }

  const contentLength = Number(req.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > 1_000_000) {
    return NextResponse.json({ error: 'Webhook payload is too large.' }, { status: 413 });
  }
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');
  const isValid = await verifyStripeSignature(body, signature, webhookSecret);

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(body) as StripeEvent;
  } catch {
    return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const metadata = event.data?.object?.metadata;
    const sessionObject = event.data?.object;
    if (metadata?.flow === 'manual_subscription_payment' && metadata.companyId && metadata.subscriptionId && metadata.paymentId) {
      if (sessionObject?.payment_status !== 'paid') {
        return NextResponse.json({ received: true, pending: true });
      }
      try {
        const now = new Date();
        const nextRenewal = new Date(now);
        nextRenewal.setMonth(nextRenewal.getMonth() + 1);
        const payment = await prisma.payment.findUnique({ where: { id: metadata.paymentId }, select: { status: true, metadata: true, amount: true } });
        if (!payment || payment.status !== 'Pending') {
          return NextResponse.json({ received: true, duplicate: true });
        }

        let targetSeatCount: number | null = null;
        try {
          const paymentMetadata = JSON.parse(payment?.metadata || '{}') as { type?: string; targetSeatCount?: number };
          if (paymentMetadata.type === 'seat_upgrade' && Number.isInteger(paymentMetadata.targetSeatCount) && paymentMetadata.targetSeatCount! > 0) {
            targetSeatCount = paymentMetadata.targetSeatCount ?? null;
          }
        } catch {
          // Legacy payment records without metadata remain valid subscription payments.
        }

        if (targetSeatCount) await syncStripeSeatQuantity(metadata.subscriptionId, targetSeatCount);

        await prisma.$transaction([
          prisma.payment.update({ where: { id: metadata.paymentId }, data: { status: 'Paid', paidAt: now, stripeCheckoutSessionId: sessionObject?.id || undefined } }),
          prisma.subscription.update({
            where: { id: metadata.subscriptionId },
            data: {
              ...(targetSeatCount ? { seatCount: targetSeatCount } : {}),
              ...(targetSeatCount ? {} : {
                status: 'Active',
                stripeCustomerId: sessionObject?.customer || undefined,
                stripeSubscriptionId: sessionObject?.subscription || undefined,
                startedAt: now,
                currentPeriodEnd: nextRenewal,
              }),
            },
          }),
          prisma.company.update({
            where: { id: metadata.companyId },
            data: targetSeatCount
              ? { paidSeats: targetSeatCount }
              : { subscriptionStatus: 'Active', purchaseDate: now, renewalDate: nextRenewal },
          }),
        ]);

        // Send payment confirmation email to company admin
        let adminEmailForMeta: string | null = null;
        let adminPhoneForMeta: string | null = null;
        let finalSeatCount = targetSeatCount || 1;
        try {
          const companyWithAdmin = await prisma.company.findUnique({
            where: { id: metadata.companyId },
            include: { users: { where: { role: 'ADMIN' }, take: 1 } },
          });
          const adminUser = companyWithAdmin?.users[0];
          finalSeatCount = targetSeatCount || companyWithAdmin?.paidSeats || 1;
          if (adminUser) {
            adminEmailForMeta = adminUser.email;
            adminPhoneForMeta = adminUser.whatsappNumber || companyWithAdmin?.whatsappNumber || null;
            await sendPurchaseAccessEmail({
              to: adminUser.email,
              companyName: companyWithAdmin.name,
              seatCount: finalSeatCount,
              amountCents: typeof sessionObject?.amount_total === 'number' ? sessionObject.amount_total : (payment.amount || 0),
              currency: sessionObject?.currency || 'usd',
            });
          }
        } catch (mailErr) {
          console.warn('Failed to send purchase confirmation email:', mailErr);
        }

        // Send deduplicated server-side Meta Purchase for first confirmed positive-value payment
        try {
          const actualPaidCents =
            typeof sessionObject?.amount_total === 'number' ? sessionObject.amount_total : (payment.amount || 0);
          await sendFirstPurchaseIfEligible({
            companyId: metadata.companyId,
            stripeSubscriptionId: sessionObject?.subscription || null,
            stripeCheckoutSessionId: sessionObject?.id || null,
            email: adminEmailForMeta,
            phone: adminPhoneForMeta,
            amountCents: actualPaidCents,
            currency: sessionObject?.currency || 'usd',
            seats: finalSeatCount,
          });
        } catch (metaErr) {
          console.warn('Meta CAPI manual_subscription Purchase warning:', metaErr);
        }
      } catch (error) {
        console.error('Error activating manual subscription:', error);
        return NextResponse.json({ received: false, error: 'Unable to activate subscription' }, { status: 500 });
      }
      return NextResponse.json({ received: true, activated: 'manual_subscription' });
    }

    const companyName = metadata?.companyName;
    const email = metadata?.email?.trim().toLowerCase();
    const whatsappNumber = metadata?.whatsappNumber ? String(metadata.whatsappNumber).trim() : null;
    const employees = Math.max(1, Math.min(1000, parseInt(metadata?.employees || '1', 10)));

    if (companyName && email) {
      const isTrialCheckout = metadata?.isTrial === 'true';
      if (!isTrialCheckout && sessionObject?.payment_status !== 'paid') {
        return NextResponse.json({ received: true, pending: true });
      }
      try {
        const existingUser = await prisma.user.findUnique({
          where: { email },
          include: { company: { include: { subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 } } } },
        });
        if (existingUser) {
          const subscription = existingUser.company.subscriptions[0];
          // User already exists and created their password during registration.
          // Send a clean purchase confirmation receipt with direct login link.
          const delivery = await sendPurchaseAccessEmail({
            to: email,
            companyName: existingUser.company.name,
            seatCount: subscription?.seatCount || existingUser.company.paidSeats,
            amountCents: subscription ? subscription.seatCount * subscription.unitAmount : 0,
            currency: subscription?.currency || 'usd',
          });
          if (!delivery.success) return NextResponse.json({ received: false, error: 'Payment confirmed but receipt email could not be delivered.' }, { status: 500 });
          return NextResponse.json({ received: true, accessEmail: 'confirmation_sent' });
        }

        const subscriptionId = crypto.randomUUID();
        const seatPriceCents = await getSeatPriceCents();
        const amount = employees * seatPriceCents;
        const isTrial = isTrialCheckout;
        const trialDays = parseInt(metadata?.trialDays || '14', 10);
        const now = new Date();
        const trialEndsAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
        const renewalDate = isTrial ? trialEndsAt : new Date(new Date().setMonth(new Date().getMonth() + 1));
        const initialStatus = isTrial ? 'Trialing' : 'Active';
        // A random initial hash satisfies the account model; the buyer chooses their
        // own password through the one-time setup link below.
        const initialPasswordHash = await bcrypt.hash(makeTemporaryPassword(), 12);

        const newCompany = await prisma.company.create({
          data: {
            name: companyName,
            plan: 'PRO',
            paidSeats: employees,
            subscriptionStatus: initialStatus,
            whatsappNumber: whatsappNumber,
            purchaseDate: now,
            trialEndsAt: isTrial ? trialEndsAt : null,
            renewalDate,
            subscriptions: {
              create: {
                id: subscriptionId,
                plan: 'PRO',
                seatCount: employees,
                unitAmount: seatPriceCents,
                status: initialStatus,
                trialEndsAt: isTrial ? trialEndsAt : null,
                stripeCustomerId: sessionObject?.customer || undefined,
                stripeSubscriptionId: sessionObject?.subscription || undefined,
                startedAt: now,
                currentPeriodEnd: renewalDate,
              },
            },
            payments: {
              create: {
                id: crypto.randomUUID(),
                subscriptionId,
                amount: isTrial ? 0 : amount,
                status: 'Paid',
                description: isTrial ? `${trialDays}-Day Free Trial (100% full access activated)` : `Pro subscription, ${employees} seat${employees === 1 ? '' : 's'}`,
                paidAt: now,
                stripeCheckoutSessionId: sessionObject?.id || undefined,
              },
            },
            users: {
              create: {
                name: 'Admin',
                email,
                whatsappNumber: whatsappNumber,
                password: initialPasswordHash,
                role: 'ADMIN',
              },
            },
          },
          include: { users: true },
        });

        const admin = newCompany.users[0];
        const actualPaidCents =
          typeof sessionObject?.amount_total === 'number'
            ? sessionObject.amount_total
            : isTrial
            ? 0
            : amount;
        const actualCurrency = sessionObject?.currency || 'usd';

        const setupUrl = await createPasswordSetupUrl(admin.id, process.env.NEXTAUTH_URL || new URL(req.url).origin);
        const delivery = await sendPurchaseAccessEmail({
          to: email,
          companyName,
          seatCount: employees,
          amountCents: actualPaidCents,
          currency: actualCurrency,
          setupUrl,
        });
        if (!delivery.success) {
          return NextResponse.json({ received: false, error: 'Payment completed but the access email could not be delivered.' }, { status: 500 });
        }

        // Send deduplicated server-side Meta Purchase only if first confirmed payment has positive value (skips $0 trials)
        if (!isTrial && actualPaidCents > 0) {
          try {
            await sendFirstPurchaseIfEligible({
              companyId: newCompany.id,
              stripeSubscriptionId: sessionObject?.subscription || null,
              stripeCheckoutSessionId: sessionObject?.id || null,
              email,
              phone: whatsappNumber,
              amountCents: actualPaidCents,
              currency: actualCurrency,
              seats: employees,
            });
          } catch (metaErr) {
            console.warn('Meta CAPI checkout Purchase warning:', metaErr);
          }
        }
      } catch (error) {
        console.error('Error provisioning company from webhook:', error);
        return NextResponse.json({ received: false, error: 'Unable to provision purchased workspace.' }, { status: 500 });
      }
    }
  }

  // Handle automatic Stripe billing events at trial end
  if (event.type === 'invoice.payment_succeeded') {
    const invoice = (event.data?.object || {}) as { subscription?: string; customer?: string; amount_paid?: number; currency?: string; id?: string };
    const stripeSubId = invoice.subscription;
    const stripeCustId = invoice.customer;
    if (stripeSubId || stripeCustId) {
      try {
        const sub = await prisma.subscription.findFirst({
          where: stripeSubId ? { stripeSubscriptionId: stripeSubId } : { stripeCustomerId: stripeCustId },
        });
        if (sub) {
          const now = new Date();
          const nextRenewal = new Date(now);
          nextRenewal.setMonth(nextRenewal.getMonth() + 1);

          await prisma.$transaction([
            prisma.subscription.update({
              where: { id: sub.id },
              data: {
                status: 'Active',
                currentPeriodEnd: nextRenewal,
              },
            }),
            prisma.company.update({
              where: { id: sub.companyId },
              data: {
                subscriptionStatus: 'Active',
                renewalDate: nextRenewal,
              },
            }),
            prisma.payment.create({
              data: {
                id: crypto.randomUUID(),
                companyId: sub.companyId,
                subscriptionId: sub.id,
                amount: typeof invoice.amount_paid === 'number' ? invoice.amount_paid : (sub.seatCount * sub.unitAmount),
                currency: invoice.currency || 'usd',
                status: 'Paid',
                description: `Monthly renewal (${sub.seatCount} seats)`,
                paidAt: now,
                stripeInvoiceId: invoice.id || undefined,
              },
            }),
          ]);

          // Trial-to-paid conversion & first positive-value invoice Purchase (deduplicated; skips $0 invoices & renewals)
          const actualInvoicePaidCents = typeof invoice.amount_paid === 'number' ? invoice.amount_paid : 0;
          if (actualInvoicePaidCents > 0) {
            try {
              const adminUser = await prisma.user.findFirst({
                where: { companyId: sub.companyId, role: 'ADMIN' },
                select: { email: true, whatsappNumber: true },
              });
              await sendFirstPurchaseIfEligible({
                companyId: sub.companyId,
                stripeSubscriptionId: stripeSubId || sub.stripeSubscriptionId || null,
                stripeInvoiceId: invoice.id || null,
                email: adminUser?.email || null,
                phone: adminUser?.whatsappNumber || null,
                amountCents: actualInvoicePaidCents,
                currency: invoice.currency || 'usd',
                seats: sub.seatCount,
              });
            } catch (metaErr) {
              console.warn('Meta CAPI invoice Purchase warning:', metaErr);
            }
          }
        }
      } catch (err) {
        console.error('Error handling invoice.payment_succeeded:', err);
      }
    }
    return NextResponse.json({ received: true });
  }

  if (event.type === 'invoice.payment_failed') {
    const invoice = (event.data?.object || {}) as { subscription?: string; customer?: string; amount_due?: number; currency?: string; id?: string };
    const stripeSubId = invoice.subscription;
    const stripeCustId = invoice.customer;
    if (stripeSubId || stripeCustId) {
      try {
        const sub = await prisma.subscription.findFirst({
          where: stripeSubId ? { stripeSubscriptionId: stripeSubId } : { stripeCustomerId: stripeCustId },
        });
        if (sub) {
          await prisma.$transaction([
            prisma.subscription.update({
              where: { id: sub.id },
              data: { status: 'Past Due' },
            }),
            prisma.company.update({
              where: { id: sub.companyId },
              data: { subscriptionStatus: 'Frozen' },
            }),
            prisma.payment.create({
              data: {
                id: crypto.randomUUID(),
                companyId: sub.companyId,
                subscriptionId: sub.id,
                amount: invoice.amount_due || (sub.seatCount * sub.unitAmount),
                currency: invoice.currency || 'usd',
                status: 'Failed',
                description: 'Subscription payment failed — Workspace Frozen',
                dueAt: new Date(),
                stripeInvoiceId: invoice.id || undefined,
              },
            }),
          ]);
        }
      } catch (err) {
        console.error('Error handling invoice.payment_failed:', err);
      }
    }
    return NextResponse.json({ received: true });
  }

  // Handle subscription cancellation in Stripe
  if (event.type === 'customer.subscription.deleted') {
    const subObj = (event.data?.object || {}) as { id?: string; customer?: string };
    const stripeSubId = subObj.id;
    const stripeCustId = subObj.customer;
    if (stripeSubId || stripeCustId) {
      try {
        const sub = await prisma.subscription.findFirst({
          where: stripeSubId ? { stripeSubscriptionId: stripeSubId } : { stripeCustomerId: stripeCustId },
        });
        if (sub) {
          await prisma.$transaction([
            prisma.subscription.update({
              where: { id: sub.id },
              data: { status: 'Cancelled' },
            }),
            prisma.company.update({
              where: { id: sub.companyId },
              data: { subscriptionStatus: 'Frozen' },
            }),
          ]);
        }
      } catch (err) {
        console.error('Error handling customer.subscription.deleted:', err);
      }
    }
    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true });
}
