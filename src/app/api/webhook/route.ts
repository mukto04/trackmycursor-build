import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { sendWelcomeEmail } from '@/lib/email';
import { getStripeWebhookSecret } from '@/lib/stripe-settings';
import { getSeatPriceCents } from '@/lib/pricing-settings';


type StripeEvent = {
  type?: string;
  data?: {
    object?: {
      id?: string;
      customer?: string;
      subscription?: string;
      metadata?: {
        companyName?: string;
        email?: string;
        employees?: string;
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

  const parts = Object.fromEntries(
    signature.split(',').map((part) => {
      const [key, value] = part.split('=');
      return [key, value];
    })
  );

  if (!parts.t || !parts.v1) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${parts.t}.${body}`));

  return toHex(digest) === parts.v1;
}

export async function POST(req: Request) {
  const webhookSecret = await getStripeWebhookSecret();
  if (!webhookSecret || webhookSecret.includes('12345')) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const body = await req.text();
  const signature = req.headers.get('stripe-signature');
  const isValid = await verifyStripeSignature(body, signature, webhookSecret);

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  const event = JSON.parse(body) as StripeEvent;

  if (event.type === 'checkout.session.completed') {
    const metadata = event.data?.object?.metadata;
    const sessionObject = event.data?.object;
    if (metadata?.flow === 'manual_subscription_payment' && metadata.companyId && metadata.subscriptionId && metadata.paymentId) {
      try {
        const now = new Date();
        const nextRenewal = new Date(now);
        nextRenewal.setMonth(nextRenewal.getMonth() + 1);
        await prisma.payment.updateMany({
          where: { id: metadata.paymentId, companyId: metadata.companyId, subscriptionId: metadata.subscriptionId, status: 'Pending' },
          data: { status: 'Paid', paidAt: now, stripeCheckoutSessionId: sessionObject?.id || undefined },
        });
        await prisma.subscription.update({
          where: { id: metadata.subscriptionId },
          data: {
            status: 'Active',
            stripeCustomerId: sessionObject?.customer || undefined,
            stripeSubscriptionId: sessionObject?.subscription || undefined,
            startedAt: now,
            currentPeriodEnd: nextRenewal,
          },
        });
        await prisma.company.update({
          where: { id: metadata.companyId },
          data: { subscriptionStatus: 'Active', purchaseDate: now, renewalDate: nextRenewal },
        });
      } catch (error) {
        console.error('Error activating manual subscription:', error);
        return NextResponse.json({ received: false, error: 'Unable to activate subscription' }, { status: 500 });
      }
      return NextResponse.json({ received: true, activated: 'manual_subscription' });
    }

    const companyName = metadata?.companyName;
    const email = metadata?.email?.trim().toLowerCase();
    const employees = Math.max(1, Math.min(1000, parseInt(metadata?.employees || '1', 10)));

    if (companyName && email) {
      try {
        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
          console.warn(`Stripe webhook skipped provisioning because ${email} already exists.`);
          return NextResponse.json({ received: true, skipped: 'email_exists' });
        }

        const subscriptionId = crypto.randomUUID();
        const seatPriceCents = await getSeatPriceCents();
        const amount = employees * seatPriceCents;
        const isTrial = metadata?.isTrial === 'true';
        const trialDays = parseInt(metadata?.trialDays || '14', 10);
        const now = new Date();
        const trialEndsAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
        const renewalDate = isTrial ? trialEndsAt : new Date(new Date().setMonth(new Date().getMonth() + 1));
        const initialStatus = isTrial ? 'Trialing' : 'Active';

        const newCompany = await prisma.company.create({
          data: {
            name: companyName,
            plan: 'PRO',
            paidSeats: employees,
            subscriptionStatus: initialStatus,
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
          },
        });

        const tempPassword = makeTemporaryPassword();
        const hashedPassword = await bcrypt.hash(tempPassword, 10);

        await prisma.user.create({
          data: {
            name: 'Admin',
            email,
            password: hashedPassword,
            role: 'ADMIN',
            companyId: newCompany.id,
          },
        });

        const loginUrl = process.env.NEXTAUTH_URL || new URL(req.url).origin;
        await sendWelcomeEmail({
          to: email,
          employeeName: 'Admin',
          companyName,
          loginUrl,
          password: tempPassword,
        });
      } catch (error) {
        console.error('Error provisioning company from webhook:', error);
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
                amount: invoice.amount_paid || (sub.seatCount * sub.unitAmount),
                currency: invoice.currency || 'usd',
                status: 'Paid',
                description: `Monthly renewal (${sub.seatCount} seats)`,
                paidAt: now,
                stripeInvoiceId: invoice.id || undefined,
              },
            }),
          ]);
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

  return NextResponse.json({ received: true });
}
