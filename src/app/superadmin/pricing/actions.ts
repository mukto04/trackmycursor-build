'use server';

import { getSuperadminUser } from '@/lib/superadmin';
import { getSeatPriceCents, setSeatPriceCents } from '@/lib/pricing-settings';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';

export async function getPricingData() {
  const admin = await getSuperadminUser();
  if (!admin) {
    throw new Error('Unauthorized');
  }

  const cents = await getSeatPriceCents();
  const dollars = Number((cents / 100).toFixed(2));

  // Get active subscription stats
  const activeSubs = await prisma.subscription.findMany({
    where: { status: 'Active' },
    select: { seatCount: true, unitAmount: true, company: { select: { name: true } } },
  });

  const totalActiveSeats = activeSubs.reduce((acc, sub) => acc + sub.seatCount, 0);
  const estimatedMonthlyRevenueCents = activeSubs.reduce((acc, sub) => acc + (sub.seatCount * sub.unitAmount), 0);

  return {
    seatPriceDollars: dollars,
    seatPriceCents: cents,
    totalActiveSeats,
    activeCompanyCount: activeSubs.length,
    estimatedMonthlyRevenueDollars: Number((estimatedMonthlyRevenueCents / 100).toFixed(2)),
  };
}

export async function updateSeatPriceAction(newDollars: number) {
  const admin = await getSuperadminUser();
  if (!admin) {
    return { success: false, error: 'Unauthorized' };
  }

  if (typeof newDollars !== 'number' || isNaN(newDollars) || newDollars <= 0) {
    return { success: false, error: 'Price must be a valid positive number.' };
  }

  if (newDollars > 1000) {
    return { success: false, error: 'Price exceeds maximum allowable limit ($1,000/seat).' };
  }

  const cents = Math.round(newDollars * 100);
  const ok = await setSeatPriceCents(cents);
  if (!ok) {
    return { success: false, error: 'Failed to save price setting.' };
  }

  revalidatePath('/superadmin/pricing');
  revalidatePath('/');
  return { success: true, seatPriceDollars: Number((cents / 100).toFixed(2)) };
}
