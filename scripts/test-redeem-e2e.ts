import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required');
const prisma = connectionString.startsWith('file:')
  ? new PrismaClient()
  : new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const BASE_URL = 'http://localhost:3000';

async function runTests() {
  console.log('🧪 Starting Exhaustive 100% Verification Test Suite for DealMirror Redemption...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  // -------------------------------------------------------------
  // TEST 1: Database Seed Verification (300 codes present)
  // -------------------------------------------------------------
  console.log('📦 Test Suite 1: Database Inventory Verification');
  const totalCodes = await prisma.redemptionCode.count({ where: { source: 'DealMirror' } });
  const t1Codes = await prisma.redemptionCode.count({ where: { tier: 1 } });
  const t2Codes = await prisma.redemptionCode.count({ where: { tier: 2 } });
  const t3Codes = await prisma.redemptionCode.count({ where: { tier: 3 } });

  assert(totalCodes === 300, 'Total 300 codes exist in database', `Found: ${totalCodes}`);
  assert(t1Codes === 100, 'Tier 1 has exactly 100 codes', `Found: ${t1Codes}`);
  assert(t2Codes === 100, 'Tier 2 has exactly 100 codes', `Found: ${t2Codes}`);
  assert(t3Codes === 100, 'Tier 3 has exactly 100 codes', `Found: ${t3Codes}`);

  // -------------------------------------------------------------
  // TEST 2: Live Verification API (GET /api/redeem?code=...)
  // -------------------------------------------------------------
  console.log('\n🔍 Test Suite 2: Code Verification API (GET /api/redeem)');
  
  const sampleT1 = await prisma.redemptionCode.findFirst({ where: { tier: 1, isRedeemed: false } });
  const sampleT2 = await prisma.redemptionCode.findFirst({ where: { tier: 2, isRedeemed: false } });
  const sampleT3 = await prisma.redemptionCode.findFirst({ where: { tier: 3, isRedeemed: false } });

  if (!sampleT1 || !sampleT2 || !sampleT3) {
    throw new Error('Missing sample codes for testing');
  }

  // Verify Tier 1
  const t1Res = await fetch(`${BASE_URL}/api/redeem?code=${sampleT1.code}`);
  const t1Data = await t1Res.json();
  assert(t1Res.ok && t1Data.valid && t1Data.seatCount === 50 && t1Data.durationYears === 1 && t1Data.priceUsd === 69,
    `Tier 1 code verification matches ($69 / 50 seats / 1 yr)`
  );

  // Verify Tier 2
  const t2Res = await fetch(`${BASE_URL}/api/redeem?code=${sampleT2.code}`);
  const t2Data = await t2Res.json();
  assert(t2Res.ok && t2Data.valid && t2Data.seatCount === 100 && t2Data.durationYears === 2 && t2Data.priceUsd === 139,
    `Tier 2 code verification matches ($139 / 100 seats / 2 yrs)`
  );

  // Verify Tier 3
  const t3Res = await fetch(`${BASE_URL}/api/redeem?code=${sampleT3.code}`);
  const t3Data = await t3Res.json();
  assert(t3Res.ok && t3Data.valid && t3Data.seatCount === 300 && t3Data.durationYears === 5 && t3Data.priceUsd === 199,
    `Tier 3 code verification matches ($199 / 300 seats / 5 yrs)`
  );

  // Verify Invalid Code
  const invalidRes = await fetch(`${BASE_URL}/api/redeem?code=FAKE-CODE-9999`);
  const invalidData = await invalidRes.json();
  assert(invalidRes.status === 404 && invalidData.valid === false, 'Invalid code properly returns 404 with error message');

  // -------------------------------------------------------------
  // TEST 3: Validation Guardrails (POST /api/redeem)
  // -------------------------------------------------------------
  console.log('\n🛡️ Test Suite 3: Validation & Error Handling (POST /api/redeem)');

  // Missing code
  const val1 = await (await fetch(`${BASE_URL}/api/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@example.com', companyName: 'Acme', password: 'password123' })
  })).json();
  assert(Boolean(val1.error), 'Rejects request when purchase code is missing');

  // Invalid email
  const val2 = await (await fetch(`${BASE_URL}/api/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: sampleT1.code, email: 'not-an-email', companyName: 'Acme', password: 'password123' })
  })).json();
  assert(Boolean(val2.error), 'Rejects request when email format is invalid');

  // Password too short
  const val3 = await (await fetch(`${BASE_URL}/api/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: sampleT1.code, email: 'valid@example.com', companyName: 'Acme', password: '123' })
  })).json();
  assert(Boolean(val3.error), 'Rejects request when password is shorter than 6 characters');

  // -------------------------------------------------------------
  // TEST 4: Full End-to-End Real Redemption & Database Sync
  // -------------------------------------------------------------
  console.log('\n🚀 Test Suite 4: Complete Workspace Redemption & Database Integrity');

  const testEmail = `dealmirror.e2e.${Date.now()}@example.com`;
  const testCompanyName = 'E2E DealMirror Studio Ltd';
  const testPassword = 'SecurePassword2026!';
  const testCode = sampleT2.code; // Let's test with Tier 2 (100 seats, 2 years)

  const redeemRes = await fetch(`${BASE_URL}/api/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: testCode,
      email: testEmail,
      companyName: testCompanyName,
      password: testPassword,
    }),
  });

  const redeemData = await redeemRes.json();
  assert(redeemRes.ok && redeemData.success === true, 'Redemption HTTP response returns success: true');
  assert(redeemData.seats === 100, 'Redemption response specifies exactly 100 seats');
  assert(redeemData.durationYears === 2, 'Redemption response specifies 2 years duration');

  // Deep Database Record Assertions
  const updatedCode = await prisma.redemptionCode.findUnique({ where: { code: testCode } });
  assert(updatedCode?.isRedeemed === true, 'Code marked isRedeemed = true in database');
  assert(updatedCode?.redeemedByEmail === testEmail, 'Code records exact redeemedByEmail');
  assert(Boolean(updatedCode?.redeemedAt), 'Code records exact redeemedAt timestamp');

  const createdCompany = await prisma.company.findFirst({
    where: { id: updatedCode?.companyId || '' },
    include: { users: true, subscriptions: true, payments: true }
  });

  assert(Boolean(createdCompany), 'Company workspace record successfully created in DB');
  assert(createdCompany?.paidSeats === 100, 'Company workspace paidSeats = 100');
  assert(createdCompany?.subscriptionStatus === 'Active', 'Company subscriptionStatus = Active');
  assert(Boolean(createdCompany?.endDate), 'Company endDate is configured');

  // Verify Admin User
  const createdUser = createdCompany?.users.find((u) => u.email === testEmail);
  assert(Boolean(createdUser), 'Administrator user created in DB');
  assert(createdUser?.role === 'ADMIN', 'User role assigned as ADMIN');
  
  const isPasswordCorrect = await bcrypt.compare(testPassword, createdUser?.password || '');
  assert(isPasswordCorrect === true, 'Password securely hashed and verified with bcrypt');

  // Verify Subscription & Payment
  assert(createdCompany?.subscriptions.length === 1, 'Subscription record created in DB');
  assert(createdCompany?.subscriptions[0].seatCount === 100, 'Subscription seatCount = 100');
  assert(createdCompany?.payments.length === 1, 'Payment accounting record created in DB');
  assert(createdCompany?.payments[0].amount === 12900, 'Payment amount matches Tier 2 price ($129.00)');

  // -------------------------------------------------------------
  // TEST 5: Single-Use Guarantee (Second redemption attempt MUST fail)
  // -------------------------------------------------------------
  console.log('\n🔒 Test Suite 5: Single-Use Security (Attempting re-use of same code)');

  const reuseRes = await fetch(`${BASE_URL}/api/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: testCode,
      email: `another.${Date.now()}@example.com`,
      companyName: 'Duplicate Attacker Inc',
      password: 'password123',
    }),
  });

  const reuseData = await reuseRes.json();
  assert(reuseRes.status === 409, 'Re-use attempt rejected with HTTP 409 Conflict');
  assert(reuseData.error?.includes('already been redeemed'), 'Re-use attempt returns clear single-use error message');

  // -------------------------------------------------------------
  // TEST 6: Atomic Race-Condition Test (5 concurrent requests for 1 code)
  // -------------------------------------------------------------
  console.log('\n⚡ Test Suite 6: Atomic Race Condition Test (5 simultaneous requests for 1 code)');

  const raceCode = sampleT3.code; // Use sample Tier 3 code
  const concurrentPromises = Array.from({ length: 5 }).map((_, index) =>
    fetch(`${BASE_URL}/api/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: raceCode,
        email: `race.user.${index}.${Date.now()}@example.com`,
        companyName: `Race Corp ${index}`,
        password: 'password123',
      }),
    }).then(async (r) => ({ status: r.status, data: await r.json() }))
  );

  const results = await Promise.all(concurrentPromises);
  const successes = results.filter((r) => r.status === 200 && r.data.success);
  const rejections = results.filter((r) => r.status === 409 || r.status === 400);

  assert(successes.length === 1, 'EXACTLY ONE concurrent request succeeded (1 winner)', `Success count: ${successes.length}`);
  assert(rejections.length === 4, 'ALL other 4 concurrent requests safely rejected', `Rejection count: ${rejections.length}`);

  // -------------------------------------------------------------
  // CLEANUP: Reset test codes so all 300 codes remain available for DealMirror!
  // -------------------------------------------------------------
  console.log('\n🧹 Cleaning up test companies & resetting test codes...');

  // Reset testCode (sampleT2)
  if (createdCompany) {
    await prisma.payment.deleteMany({ where: { companyId: createdCompany.id } });
    await prisma.subscription.deleteMany({ where: { companyId: createdCompany.id } });
    await prisma.user.deleteMany({ where: { companyId: createdCompany.id } });
    await prisma.company.delete({ where: { id: createdCompany.id } });
  }

  // Reset raceCode winner company
  const raceWinnerCode = await prisma.redemptionCode.findUnique({ where: { code: raceCode } });
  if (raceWinnerCode?.companyId) {
    await prisma.payment.deleteMany({ where: { companyId: raceWinnerCode.companyId } });
    await prisma.subscription.deleteMany({ where: { companyId: raceWinnerCode.companyId } });
    await prisma.user.deleteMany({ where: { companyId: raceWinnerCode.companyId } });
    await prisma.company.delete({ where: { id: raceWinnerCode.companyId } });
  }

  // Reset both codes in redemptionCode table
  await prisma.redemptionCode.update({
    where: { code: testCode },
    data: { isRedeemed: false, redeemedAt: null, redeemedByEmail: null, companyId: null, companyName: null },
  });
  await prisma.redemptionCode.update({
    where: { code: raceCode },
    data: { isRedeemed: false, redeemedAt: null, redeemedByEmail: null, companyId: null, companyName: null },
  });

  const finalAvailable = await prisma.redemptionCode.count({ where: { isRedeemed: false } });
  assert(finalAvailable === 300, 'All 300 codes safely reset and 100% available for DealMirror customers');

  // -------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------
  console.log('\n========================================');
  console.log(`🎯 TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log('========================================');

  if (failed > 0) {
    console.error('❌ Some tests failed. Please review the output above.');
    process.exit(1);
  } else {
    console.log('🎉 100% VERIFIED: DEALMIRROR REDEMPTION IS BULLETPROOF & PRODUCTION-READY!');
  }
}

runTests()
  .catch((e) => {
    console.error('Test execution error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
