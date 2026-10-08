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
    const seatsDiff = newSeatCount - previousSeats;
    const additionalCostCents = seatsDiff > 0 ? seatsDiff * unitAmount : 0;
    const newTotalAmountCents = newSeatCount * unitAmount;

    let isPaid = false;

    // If seats are being ADDED and customer is connected to Stripe:
    if (seatsDiff > 0 && subscription.stripeSubscriptionId) {
      const stripeKey = await getStripeSecretKey();
      if (isStripeConfigured(stripeKey)) {
        try {
          const subRes = await fetch(
            `https://api.stripe.com/v1/subscriptions/${subscription.stripeSubscriptionId}`,
            {
              headers: { Authorization: `Bearer ${stripeKey}` },
            }
          );
          if (subRes.ok) {
            const subData = (await subRes.json()) as {
              items?: { data?: Array<{ id: string }> };
            };
            const itemId = subData.items?.data?.[0]?.id;
            if (itemId) {
              const updateParams = new URLSearchParams();
              updateParams.set('items[0][id]', itemId);
              updateParams.set('items[0][quantity]', String(newSeatCount));
              updateParams.set('proration_behavior', 'always_invoice');

              const stripeUpdateRes = await fetch(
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

              if (stripeUpdateRes.ok) {
                isPaid = true;
              }
            }
          }
        } catch (stripeErr) {
          console.error('Error synchronizing seat update with Stripe:', stripeErr);
        }
      }
    }

    const now = new Date();

    // REAL BUSINESS LOGIC:
    // If seats increased:
    // - Only marked 'Paid' if Stripe actually successfully charged the card right now.
    // - Otherwise, marked 'Pending' with amount = additionalCostCents (the actual difference owed)!
    const paymentsToCreate =
      seatsDiff > 0
        ? [
            prisma.payment.create({
              data: {
                id: crypto.randomUUID(),
                companyId: admin.companyId,
                subscriptionId: subscription.id,
                amount: additionalCostCents,
                currency: subscription.currency || 'USD',
                status: isPaid ? 'Paid' : 'Pending',
                paidAt: isPaid ? now : null,
                dueAt: isPaid ? null : new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
                description: isPaid
                  ? `Added ${seatsDiff} seat${seatsDiff === 1 ? '' : 's'} (${previousSeats} → ${newSeatCount}) - Charged to card`
                  : `Added ${seatsDiff} seat${seatsDiff === 1 ? '' : 's'} (${previousSeats} → ${newSeatCount}) - Payment Due`,
                createdAt: now,
              },
            }),
          ]
        : [];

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
      ...paymentsToCreate,
    ]);

    return NextResponse.json({
      success: true,
      previousSeats,
      newSeatCount,
      additionalCostOwed: (additionalCostCents / 100).toFixed(2),
      isPaid,
      newMonthlyTotal: (newTotalAmountCents / 100).toFixed(2),
      message:
        seatsDiff > 0 && !isPaid
          ? `Plan updated to ${newSeatCount} seats. Additional $${(additionalCostCents / 100).toFixed(2)} payment is pending.`
          : `Successfully updated workspace plan to ${newSeatCount} seats.`,
    });
  } catch (error) {
    console.error('Seat update error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred while updating seats.' },
      { status: 500 }
    );
  }
}
