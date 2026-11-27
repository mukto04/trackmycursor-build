import { prisma } from '@/lib/prisma';

/** Live per-seat price (USD) for marketing pages; falls back to 1 if the setting is missing or the DB is unreachable. */
export async function getSeatPrice() {
  try {
    const seatSetting = await prisma.setting.findUnique({ where: { key: 'seat_price_usd' } });
    return seatSetting ? parseFloat(seatSetting.value) || 1 : 1;
  } catch (err) {
    console.warn('[Marketing] Dynamic seat price fetch bypassed:', err);
    return 1;
  }
}
