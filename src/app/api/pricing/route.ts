import { NextResponse } from 'next/server';
import { getSeatPriceCents, getSeatPriceDollars } from '@/lib/pricing-settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [cents, dollars] = await Promise.all([
    getSeatPriceCents(),
    getSeatPriceDollars(),
  ]);

  return NextResponse.json({
    seatPriceCents: cents,
    seatPriceDollars: dollars,
    currency: 'usd',
    billingInterval: 'month',
  });
}
