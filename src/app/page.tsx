import PremiumLanding from './PremiumLanding';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const seatSetting = await prisma.setting.findUnique({
    where: { key: 'seat_price_usd' },
  });
  const seatPrice = seatSetting ? parseFloat(seatSetting.value) || 1 : 1;

  return <PremiumLanding seatPrice={seatPrice} />;
}
