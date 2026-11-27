import PremiumLanding from './PremiumLanding';
import { prisma } from '@/lib/prisma';
import { getBrandPrefs } from '@/i18n/server';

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

  // Saved language/theme from cookies, so the HTML arrives in the visitor's language (no English flash).
  const prefs = await getBrandPrefs();

  return <PremiumLanding seatPrice={seatPrice} prefs={prefs} />;
}
