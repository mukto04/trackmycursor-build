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
    const subscription = await prisma.subscription.findFirst({
      where: { companyId: admin.companyId },
      orderBy: { createdAt: 'desc' },
      select: { stripeCustomerId: true },
    });
    if (!subscription?.stripeCustomerId) {
      return NextResponse.json({
        error: 'No Stripe customer is connected yet. Use the payment button to add a card securely during checkout.',
      }, { status: 400 });
    }

    const stripeKey = await getStripeSecretKey();
    if (!isStripeConfigured(stripeKey)) {
      return NextResponse.json({ error: 'Online payments are not configured yet.' }, { status: 503 });
    }

    const origin = new URL(req.url).origin;
    const response = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        customer: subscription.stripeCustomerId,
        return_url: `${origin}/company-admin/subscriptions`,
      }),
    });
    const data = await response.json() as { url?: string; error?: { message?: string } };
    if (!response.ok || !data.url) {
      return NextResponse.json({ error: data.error?.message || 'Unable to open the secure payment portal.' }, { status: 502 });
    }

    return NextResponse.json({ url: data.url });
  } catch (error) {
    console.error('Stripe billing portal error:', error);
    return NextResponse.json({ error: 'Unable to open the secure payment portal.' }, { status: 500 });
  }
}
