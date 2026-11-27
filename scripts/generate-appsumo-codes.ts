import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomBlock(length = 4): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

const TIERS = [
  {
    tier: 1,
    prefix: 'AS1',
    planName: 'AppSumo Tier 1 (Lifetime - 25 Seats)',
    priceUsd: 69,
    seatCount: 25,
    durationDays: 36500, // 100 years = Lifetime access
    csvFile: 'appsumo_tier1_25seats_lifetime_100codes.csv',
    count: 100,
  },
  {
    tier: 2,
    prefix: 'AS2',
    planName: 'AppSumo Tier 2 (Lifetime - 75 Seats)',
    priceUsd: 139,
    seatCount: 75,
    durationDays: 36500,
    csvFile: 'appsumo_tier2_75seats_lifetime_100codes.csv',
    count: 100,
  },
  {
    tier: 3,
    prefix: 'AS3',
    planName: 'AppSumo Tier 3 (Lifetime - 200 Seats)',
    priceUsd: 229,
    seatCount: 200,
    durationDays: 36500,
    csvFile: 'appsumo_tier3_200seats_lifetime_100codes.csv',
    count: 100,
  },
];

const outDir = path.join(process.cwd(), 'appsumo-codes');
fs.mkdirSync(outDir, { recursive: true });

const seen = new Set<string>();
const allCodes: Array<{
  code: string;
  tier: number;
  planName: string;
  priceUsd: number;
  seatCount: number;
  durationDays: number;
  source: string;
}> = [];

for (const t of TIERS) {
  const tierRows: string[] = ['Code,Tier,Plan Name,Price (USD),Seats,Duration'];
  let generated = 0;
  while (generated < t.count) {
    const code = `${t.prefix}-${randomBlock(4)}-${randomBlock(4)}-${randomBlock(4)}`;
    if (seen.has(code)) continue;
    seen.add(code);
    generated++;
    allCodes.push({
      code,
      tier: t.tier,
      planName: t.planName,
      priceUsd: t.priceUsd,
      seatCount: t.seatCount,
      durationDays: t.durationDays,
      source: 'AppSumo',
    });
    tierRows.push(`${code},Tier ${t.tier},"${t.planName}",$${t.priceUsd},${t.seatCount},Lifetime`);
  }
  fs.writeFileSync(path.join(outDir, t.csvFile), tierRows.join('\n') + '\n', 'utf8');
}

const masterRows = ['Code,Tier,Plan Name,Price (USD),Seats,Duration'];
for (const c of allCodes) {
  masterRows.push(`${c.code},Tier ${c.tier},"${c.planName}",$${c.priceUsd},${c.seatCount},Lifetime`);
}
fs.writeFileSync(path.join(outDir, 'appsumo_all_300_master_codes.csv'), masterRows.join('\n') + '\n', 'utf8');

const seedFile = `import { prisma } from './prisma';

export const APPSUMO_MASTER_CODES = ${JSON.stringify(allCodes)} as const;

export async function ensureAppSumoCodesSeeded() {
  const count = await prisma.redemptionCode.count({ where: { source: 'AppSumo' } });
  if (count > 0) {
    return;
  }

  // Insert in chunks of 100 to stay well within serverless/DB parameter limits
  for (let i = 0; i < APPSUMO_MASTER_CODES.length; i += 100) {
    const batch = APPSUMO_MASTER_CODES.slice(i, i + 100).map((c) => ({ ...c }));
    try {
      await prisma.redemptionCode.createMany({ data: batch });
    } catch {
      // Ignore duplicate race if two concurrent requests seed simultaneously
    }
  }
}
`;

fs.writeFileSync(path.join(process.cwd(), 'src', 'lib', 'appsumo-seed.ts'), seedFile, 'utf8');
console.log(`Generated ${allCodes.length} AppSumo Lifetime codes in appsumo-codes/ and src/lib/appsumo-seed.ts`);
