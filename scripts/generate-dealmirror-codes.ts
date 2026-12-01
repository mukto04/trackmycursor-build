import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required');
const prisma = connectionString.startsWith('file:')
  ? new PrismaClient()
  : new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

interface TierConfig {
  tier: number;
  planName: string;
  priceUsd: number;
  seatCount: number;
  durationDays: number;
  prefix: string;
  count: number;
}

const TIERS: TierConfig[] = [
  {
    tier: 1,
    planName: 'DealMirror Tier 1 (Lifetime - 10 Seats)',
    priceUsd: 69,
    seatCount: 10,
    durationDays: 36500,
    prefix: 'DM1',
    count: 100,
  },
  {
    tier: 2,
    planName: 'DealMirror Tier 2 (Lifetime - 30 Seats)',
    priceUsd: 199,
    seatCount: 30,
    durationDays: 36500,
    prefix: 'DM2',
    count: 100,
  },
  {
    tier: 3,
    planName: 'DealMirror Tier 3 (Lifetime - 50 Seats)',
    priceUsd: 299,
    seatCount: 50,
    durationDays: 36500,
    prefix: 'DM3',
    count: 100,
  },
];

// Clean alphanumeric character set avoiding confusing characters (no 0/O, no 1/I)
const CHARSET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateRandomSegment(length: number): string {
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += CHARSET[bytes[i] % CHARSET.length];
  }
  return result;
}

function generateCode(prefix: string): string {
  // Format: PREFIX-XXXX-XXXX-XXXX (e.g. DM1-A8F2-9X4K-7B2Q)
  return `${prefix}-${generateRandomSegment(4)}-${generateRandomSegment(4)}-${generateRandomSegment(4)}`;
}

async function main() {
  console.log('🚀 Starting DealMirror License Code Generation...');

  const outputDir = path.join(process.cwd(), 'dealmirror-codes');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const allGeneratedCodes: Array<{
    code: string;
    tier: number;
    planName: string;
    priceUsd: number;
    seatCount: number;
    durationDays: number;
  }> = [];

  for (const config of TIERS) {
    console.log(`\n📦 Generating ${config.count} codes for Tier ${config.tier} ($${config.priceUsd} / ${config.durationDays / 365} Year(s) / ${config.seatCount} Seats)...`);

    const tierCodes: string[] = [];
    const dbRecords: any[] = [];

    while (tierCodes.length < config.count) {
      const code = generateCode(config.prefix);
      if (!tierCodes.includes(code)) {
        tierCodes.push(code);
        dbRecords.push({
          code,
          tier: config.tier,
          planName: config.planName,
          priceUsd: config.priceUsd,
          seatCount: config.seatCount,
          durationDays: config.durationDays,
          source: 'DealMirror',
        });
        allGeneratedCodes.push({
          code,
          tier: config.tier,
          planName: config.planName,
          priceUsd: config.priceUsd,
          seatCount: config.seatCount,
          durationDays: config.durationDays,
        });
      }
    }

    // Insert into database
    for (const record of dbRecords) {
      await prisma.redemptionCode.upsert({
        where: { code: record.code },
        update: {},
        create: record,
      });
    }

    // Export individual tier CSV & TXT
    const csvContent = ['Code,Tier,Plan,PriceUSD,Seats,DurationYears', ...dbRecords.map((r) => `${r.code},${r.tier},"${r.planName}",$${r.priceUsd},${r.seatCount},${r.durationDays / 365}`)].join('\n');
    const txtContent = tierCodes.join('\n');

    const csvPath = path.join(outputDir, `dealmirror_tier${config.tier}_${config.seatCount}seats_${config.durationDays / 365}yr_${config.count}codes.csv`);
    const txtPath = path.join(outputDir, `dealmirror_tier${config.tier}_${config.seatCount}seats_${config.durationDays / 365}yr_${config.count}codes.txt`);

    fs.writeFileSync(csvPath, csvContent, 'utf-8');
    fs.writeFileSync(txtPath, txtContent, 'utf-8');

    console.log(`✅ Tier ${config.tier} completed: Saved ${config.count} codes to DB and files:`);
    console.log(`   - CSV: ${path.basename(csvPath)}`);
    console.log(`   - TXT: ${path.basename(txtPath)}`);
  }

  // Export Master 300 Codes CSV
  const masterCsvContent = [
    'Code,Tier,Plan,PriceUSD,Seats,DurationDays,DurationYears,Source,Status',
    ...allGeneratedCodes.map(
      (r) => `${r.code},${r.tier},"${r.planName}",$${r.priceUsd},${r.seatCount},${r.durationDays},${r.durationDays / 365},DealMirror,Available`
    ),
  ].join('\n');

  const masterCsvPath = path.join(outputDir, 'dealmirror_all_300_master_codes.csv');
  fs.writeFileSync(masterCsvPath, masterCsvContent, 'utf-8');

  console.log('\n🎉 ALL 300 DEALMIRROR CODES SUCCESSFULLY GENERATED & EXPORTED!');
  console.log(`📁 Master File: ${masterCsvPath}`);

  const totalInDb = await prisma.redemptionCode.count({ where: { source: 'DealMirror' } });
  console.log(`📊 Verified: Total DealMirror codes in Database = ${totalInDb}`);
}

main()
  .catch((e) => {
    console.error('Error generating codes:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
