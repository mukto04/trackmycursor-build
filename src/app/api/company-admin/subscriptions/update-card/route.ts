import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getStripeSecretKey, isStripeConfigured } from '@/lib/stripe-settings';

export const dynamic = 'force-dynamic';

function detectBrand(cleanNumber: string): string {
  if (cleanNumber.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(cleanNumber)) return 'Mastercard';
  if (/^3[47]/.test(cleanNumber)) return 'American Express';
  if (/^6(011|5)/.test(cleanNumber)) return 'Discover';
  return 'Card';
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/subscriptions');
    const body = (await req.json()) as {
      cardHolder?: string;
      cardNumber?: string;
      expMonth?: string;
      expYear?: string;
      cvc?: string;
    };

    const cleanNumber = String(body.cardNumber || '').replace(/[\s-]/g, '');
    const cleanHolder = String(body.cardHolder || '').trim();
    const cleanExpMonth = String(body.expMonth || '').trim().padStart(2, '0');
    const cleanExpYear = String(body.expYear || '').trim();
    const cleanCvc = String(body.cvc || '').trim();

    if (!cleanNumber || cleanNumber.length < 13 || cleanNumber.length > 19 || !/^\d+$/.test(cleanNumber)) {
      return NextResponse.json({ error: 'Please enter a valid card number (13-19 digits).' }, { status: 400 });
    }

    const monthNum = parseInt(cleanExpMonth, 10);
    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json({ error: 'Invalid expiry month (01-12).' }, { status: 400 });
    }

    if (!cleanExpYear || cleanExpYear.length < 2) {
      return NextResponse.json({ error: 'Please enter a valid expiry year.' }, { status: 400 });
    }

    if (!cleanCvc || cleanCvc.length < 3 || cleanCvc.length > 4) {
      return NextResponse.json({ error: 'Please enter a valid CVC / CVV (3-4 digits).' }, { status: 400 });
    }

    const brand = detectBrand(cleanNumber);
    const last4 = cleanNumber.slice(-4);
    const paymentMethodLabel = `${brand} ending in ${last4}`;

    const subscription = await prisma.subscription.findFirst({
      where: { companyId: admin.companyId },
      orderBy: { createdAt: 'desc' },
    });

    if (!subscription) {
      return NextResponse.json({ error: 'No subscription found for this company.' }, { status: 404 });
    }

    // If Stripe is configured and there's a Stripe customer ID, attempt to register payment method on Stripe
    const stripeKey = await getStripeSecretKey();
    if (subscription.stripeCustomerId && isStripeConfigured(stripeKey)) {
      try {
        const fullYear = cleanExpYear.length === 2 ? `20${cleanExpYear}` : cleanExpYear;
        const pmParams = new URLSearchParams({
          type: 'card',
          'card[number]': cleanNumber,
          'card[exp_month]': String(monthNum),
          'card[exp_year]': fullYear,
          'card[cvc]': cleanCvc,
        });

        if (cleanHolder) {
          pmParams.append('billing_details[name]', cleanHolder);
        }

        const pmRes = await fetch('https://api.stripe.com/v1/payment_methods', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: pmParams,
        });

        const pmData = (await pmRes.json()) as { id?: string; error?: { message?: string } };

        if (pmRes.ok && pmData.id) {
          // Attach payment method to customer
          await fetch(`https://api.stripe.com/v1/payment_methods/${pmData.id}/attach`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({ customer: subscription.stripeCustomerId }),
          });

          // Set as default payment method on customer
          await fetch(`https://api.stripe.com/v1/customers/${subscription.stripeCustomerId}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              'invoice_settings[default_payment_method]': pmData.id,
            }),
          });
        }
      } catch (stripeErr) {
        console.warn('Stripe card sync warning (fallback used):', stripeErr);
      }
    }

    // Update subscription in database
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        paymentMethodLabel,
      },
    });

    return NextResponse.json({
      success: true,
      paymentMethodLabel,
    });
  } catch (error) {
    console.error('Error updating payment method card:', error);
    return NextResponse.json({ error: 'Failed to update card. Please try again.' }, { status: 500 });
  }
}
