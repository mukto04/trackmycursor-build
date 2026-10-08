import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getStripeSecretKey, isStripeConfigured } from '@/lib/stripe-settings';
import { getSeatPriceCents } from '@/lib/pricing-settings';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/subscriptions');
    const body = await req.json() as { newSeatCount?: number };
    const newSeatCount = parseInt(String(body.newSeatCount || '0'), 10);

    if (isNaN(newSeatCount) || newSeatCount < 1 || newSeatCount > 1000) {
      return NextResponse.json(
        { error: 'Invalid seat count. Must be between 1 and 1,000 seats.' },
        { status: 400 }
      );
    }

    // Check active employee count
    const activeEmployeeCount = await prisma.user.count({
      where: { companyId: admin.companyId, role: 'EMPLOYEE' },
    });

    if (newSeatCount < activeEmployeeCount) {
      return NextResponse.json(
        {
          error: `Cannot reduce seats to ${newSeatCount}. You currently have ${activeEmployeeCount} active employees. Please remove employees first before reducing seats.`,
        },
        { status: 400 }
      );
    }

    const subscription = await prisma.subscription.findFirst({
      where: { companyId: admin.companyId },
      orderBy: { createdAt: 'desc' },
    });

    if (!subscription) {
      return NextResponse.json(
        { error: 'No active subscription found for this company.' },
        { status: 404 }
      );
    }

    const previousSeats = subscription.seatCount;
    if (previousSeats === newSeatCount) {
      return NextResponse.json({
        success: true,
        message: 'Seat count unchanged.',
        seatCount: newSeatCount,
      });
    }

    const unitAmount = subscription.unitAmount || (await getSeatPriceCents());
    const newTotalAmountCents = newSeatCount * unitAmount;

    // If active on Stripe, update Stripe subscription item quantity with prorations
    if (subscription.stripeSubscriptionId) {
      const stripeKey = await getStripeSecretKey();
      if (isStripeConfigured(stripeKey)) {
        try {
          // 1. Retrieve Stripe Subscription to get item ID
          const subRes = await fetch(
            `https://api.stripe.com/v1/subscriptions/${subscription.stripeSubscriptionId}`,
            {
              headers: { Authorization: `Bearer ${stripeKey}` },
            }
          );
          if (subRes.ok) {
            const subData = await subRes.json() as {
              items?: { data?: Array<{ id: string }> };
            };
            const itemId = subData.items?.data?.[0]?.id;
            if (itemId) {
              const updateParams = new URLSearchParams();
              updateParams.set('items[0][id]', itemId);
              updateParams.set('items[0][quantity]', String(newSeatCount));
              updateParams.set('proration_behavior', 'create_prorations');

              await fetch(
                `https://api.stripe.com/v1/subscriptions/${subscription.stripeSubscriptionId}`,
                {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${stripeKey}`,
                    'Content-Type': 'application/x-www-form-urlencoded',
                  },
                  body: updateParams,
                }
              );
            }
          }
        } catch (stripeErr) {
          console.error('Error synchronizing seat update with Stripe:', stripeErr);
          // Continue updating database so workspace is not blocked
        }
      }
    }

    // Update Subscription & Company in Database
    await prisma.$transaction([
      prisma.subscription.update({
        where: { id: subscription.id },
        data: { seatCount: newSeatCount },
      }),
      prisma.company.update({
        where: { id: admin.companyId },
        data: { paidSeats: newSeatCount },
      }),
      prisma.payment.create({
        data: {
          id: crypto.randomUUID(),
          companyId: admin.companyId,
          subscriptionId: subscription.id,
          amount: newTotalAmountCents,
          currency: subscription.currency || 'usd',
          status: subscription.status === 'Active' ? 'Paid' : 'Pending',
          description: `Plan updated: ${previousSeats} → ${newSeatCount} seats ($${(unitAmount / 100).toFixed(2)}/seat/mo)`,
          createdAt: new Date(),
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      previousSeats,
      newSeatCount,
      newMonthlyTotal: (newTotalAmountCents / 100).toFixed(2),
      message: `Successfully updated workspace plan to ${newSeatCount} seats.`,
    });
  } catch (error) {
    console.error('Seat update error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred while updating seats.' },
      { status: 500 }
    );
  }
}
