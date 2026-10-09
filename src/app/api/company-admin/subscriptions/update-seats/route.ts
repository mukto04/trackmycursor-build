import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getSeatPriceCents } from '@/lib/pricing-settings';

export const dynamic = 'force-dynamic';

function hasPendingSeatUpgrade(metadata: string | null) {
  try {
    return JSON.parse(metadata || '{}').type === 'seat_upgrade';
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/subscriptions');
    const body = (await req.json()) as { newSeatCount?: number };
    const newSeatCount = parseInt(String(body.newSeatCount || '0'), 10);

    if (!Number.isInteger(newSeatCount) || newSeatCount < 1 || newSeatCount > 1000) {
      return NextResponse.json({ error: 'Seat count must be between 1 and 1,000.' }, { status: 400 });
    }

    const [activeEmployeeCount, subscription] = await Promise.all([
      prisma.user.count({ where: { companyId: admin.companyId, role: 'EMPLOYEE' } }),
      prisma.subscription.findFirst({
        where: { companyId: admin.companyId },
        orderBy: { createdAt: 'desc' },
        include: { payments: { where: { status: 'Pending' }, select: { metadata: true } } },
      }),
    ]);

    if (newSeatCount < activeEmployeeCount) {
      return NextResponse.json(
        { error: `Cannot reduce seats to ${newSeatCount}; ${activeEmployeeCount} employee accounts are active.` },
        { status: 400 }
      );
    }
    if (!subscription) return NextResponse.json({ error: 'No subscription was found for this company.' }, { status: 404 });

    const previousSeats = subscription.seatCount;
    if (newSeatCount === previousSeats) {
      return NextResponse.json({ success: true, message: 'Seat count is already up to date.', seatCount: previousSeats });
    }
    if (subscription.payments.some((payment) => hasPendingSeatUpgrade(payment.metadata))) {
      return NextResponse.json(
        { error: 'A seat upgrade payment is already pending. Complete it before requesting another seat change.' },
        { status: 409 }
      );
    }

    const unitAmount = subscription.unitAmount || (await getSeatPriceCents());
    const seatsDiff = newSeatCount - previousSeats;
    const newMonthlyTotal = newSeatCount * unitAmount;

    // An increase is an entitlement change: create an auditable amount due first.
    // Payment completion applies the additional seats in the webhook/manual-payment flow.
    if (seatsDiff > 0) {
      const now = new Date();
      const amount = seatsDiff * unitAmount;
      await prisma.payment.create({
        data: {
          id: crypto.randomUUID(),
          companyId: admin.companyId,
          subscriptionId: subscription.id,
          amount,
          currency: subscription.currency || 'usd',
          status: 'Pending',
          dueAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
          description: `Seat upgrade: ${previousSeats} to ${newSeatCount} seats`,
          metadata: JSON.stringify({ type: 'seat_upgrade', targetSeatCount: newSeatCount, previousSeatCount: previousSeats }),
        },
      });

      return NextResponse.json({
        success: true,
        previousSeats,
        newSeatCount: previousSeats,
        requestedSeatCount: newSeatCount,
        additionalCostOwed: (amount / 100).toFixed(2),
        newMonthlyTotal: (newMonthlyTotal / 100).toFixed(2),
        message: `The ${newSeatCount}-seat upgrade is pending payment. Seats become available as soon as payment clears.`,
      });
    }

    await prisma.$transaction([
      prisma.subscription.update({ where: { id: subscription.id }, data: { seatCount: newSeatCount } }),
      prisma.company.update({ where: { id: admin.companyId }, data: { paidSeats: newSeatCount } }),
    ]);

    return NextResponse.json({
      success: true,
      previousSeats,
      newSeatCount,
      newMonthlyTotal: (newMonthlyTotal / 100).toFixed(2),
      message: `Workspace plan updated to ${newSeatCount} seats.`,
    });
  } catch (error) {
    console.error('Seat update error:', error);
    return NextResponse.json({ error: 'Unable to update seats right now.' }, { status: 500 });
  }
}
