import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getStripeSecretKey, isStripeConfigured } from '@/lib/stripe-settings';

export const dynamic = 'force-dynamic';

// Card data must never pass through our application. Stripe hosts this page,
// keeps the workspace out of PCI card-data scope, and manages 3DS when needed.
export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/subscriptions');
    const stripeKey = await getStripeSecretKey();
    if (!isStripeConfigured(stripeKey)) {
      return NextResponse.json({ error: 'Online payments are not configured yet.' }, { status: 503 });
    }

    const [subscription, adminUser] = await Promise.all([
      prisma.subscription.findFirst({
        where: { companyId: admin.companyId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, stripeCustomerId: true },
      }),
      prisma.user.findUnique({
        where: { id: admin.userId },
        select: { email: true },
      }),
    ]);

    const origin = new URL(req.url).origin;
    let stripeCustomerId = subscription?.stripeCustomerId || null;

    if (!stripeCustomerId) {
      const customerParams = new URLSearchParams({
        name: admin.companyName,
        'metadata[companyId]': admin.companyId,
      });
      if (adminUser?.email) customerParams.set('email', adminUser.email);

      const custRes = await fetch('https://api.stripe.com/v1/customers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: customerParams,
      });
      const custData = (await custRes.json()) as { id?: string; error?: { message?: string } };
      if (!custRes.ok || !custData.id) {
        return NextResponse.json(
          { error: custData.error?.message || 'Unable to initialize Stripe customer.' },
          { status: 502 },
        );
      }
      stripeCustomerId = custData.id;

      if (subscription?.id) {
        await prisma.subscription.update({
          where: { id: subscription.id },
          data: { stripeCustomerId },
        });
      }

      // Open Stripe Checkout in setup mode so trial workspaces can securely add a card without being charged now.
      const setupRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          mode: 'setup',
          currency: 'usd',
          customer: stripeCustomerId,
          success_url: `${origin}/company-admin/subscriptions?card=added`,
          cancel_url: `${origin}/company-admin/subscriptions`,
          'metadata[companyId]': admin.companyId,
        }),
      });
      const setupData = (await setupRes.json()) as { url?: string; error?: { message?: string } };
      if (!setupRes.ok || !setupData.url) {
        return NextResponse.json(
          { error: setupData.error?.message || 'Unable to open Stripe card setup.' },
          { status: 502 },
        );
      }
      return NextResponse.json({ url: setupData.url });
    }

    const response = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        customer: stripeCustomerId,
        return_url: `${origin}/company-admin/subscriptions`,
      }),
    });
    const data = (await response.json()) as { url?: string; error?: { message?: string } };
    if (response.ok && data.url) {
      return NextResponse.json({ url: data.url });
    }

    // Fallback to Stripe Checkout setup mode if Customer Portal isn't configured in Stripe Dashboard yet.
    const fallbackRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        mode: 'setup',
        currency: 'usd',
        customer: stripeCustomerId,
        success_url: `${origin}/company-admin/subscriptions?card=added`,
        cancel_url: `${origin}/company-admin/subscriptions`,
        'metadata[companyId]': admin.companyId,
      }),
    });
    const fallbackData = (await fallbackRes.json()) as { url?: string; error?: { message?: string } };
    if (!fallbackRes.ok || !fallbackData.url) {
      return NextResponse.json(
        { error: fallbackData.error?.message || data.error?.message || 'Unable to open the secure payment portal.' },
        { status: 502 },
      );
    }

    return NextResponse.json({ url: fallbackData.url });
  } catch (error) {
    console.error('Stripe billing portal error:', error);
    return NextResponse.json({ error: 'Unable to open the secure payment portal.' }, { status: 500 });
  }
}
