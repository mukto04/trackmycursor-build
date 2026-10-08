import { prisma } from './prisma';

export const DEFAULT_SEAT_PRICE_CENTS = 100; // $1.00 USD default

export async function getSeatPriceCents(): Promise<number> {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: 'seat_price_cents' },
    });
    if (setting?.value) {
      const val = parseInt(setting.value, 10);
      if (!isNaN(val) && val > 0) {
        return val;
      }
    }
  } catch (err) {
    console.error('Error fetching seat price setting:', err);
  }
  return DEFAULT_SEAT_PRICE_CENTS;
}

export async function getSeatPriceDollars(): Promise<number> {
  const cents = await getSeatPriceCents();
  return Number((cents / 100).toFixed(2));
}

export async function setSeatPriceCents(cents: number): Promise<boolean> {
  if (typeof cents !== 'number' || cents <= 0 || isNaN(cents)) {
    return false;
  }
  try {
    await prisma.setting.upsert({
      where: { key: 'seat_price_cents' },
      update: { value: String(Math.round(cents)) },
      create: { key: 'seat_price_cents', value: String(Math.round(cents)) },
    });
    return true;
  } catch (err) {
    console.error('Error saving seat price setting:', err);
    return false;
  }
}
