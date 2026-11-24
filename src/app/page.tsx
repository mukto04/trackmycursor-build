import PremiumLanding from './PremiumLanding';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function Home() {
  let seatPrice = 1;
  try {
    const seatSetting = await prisma.setting.findUnique({
      where: { key: 'seat_price_usd' },
    });
    if (seatSetting) {
      seatPrice = parseFloat(seatSetting.value) || 1;
    }
  } catch (err) {
    console.warn('[Landing Page] Dynamic seat price fetch bypassed:', err);
  }

  return <PremiumLanding seatPrice={seatPrice} />;
}
