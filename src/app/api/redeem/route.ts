import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDealMirrorCodesSeeded } from '@/lib/dealmirror-seed';
import { ensureAppSumoCodesSeeded } from '@/lib/appsumo-seed';
import { ensureDealFuelCodesSeeded } from '@/lib/dealfuel-seed';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendDealMirrorRedemptionEmail } from '@/lib/email';
import { runInBackground } from '@/lib/worker-request';

// GET: Validate / Preview a code live without redeeming it
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCode = searchParams.get('code');

    if (!rawCode) {
      return NextResponse.json({ error: 'Code parameter is required.' }, { status: 400 });
    }

    const cleanCode = rawCode.trim().toUpperCase();
    await Promise.all([ensureDealMirrorCodesSeeded(), ensureAppSumoCodesSeeded(), ensureDealFuelCodesSeeded()]);
    const record = await prisma.redemptionCode.findUnique({
      where: { code: cleanCode },
      select: {
        code: true,
        tier: true,
        planName: true,
        priceUsd: true,
        seatCount: true,
        durationDays: true,
        source: true,
        isRedeemed: true,
        redeemedAt: true,
      },
    });

    if (!record) {
      return NextResponse.json(
        { valid: false, error: 'Invalid purchase code. Please verify the code from your DealMirror, AppSumo, or DealFuel receipt.' },
        { status: 404 }
      );
    }

    if (record.isRedeemed) {
      const formattedDate = record.redeemedAt
        ? new Date(record.redeemedAt).toLocaleDateString('en-US', { dateStyle: 'medium' })
        : 'recently';
      return NextResponse.json(
        {
          valid: false,
          isRedeemed: true,
          error: `This code was already redeemed on ${formattedDate}. Each code can only be used once.`,
        },
        { status: 409 }
      );
    }

    const isLifetime = record.source === 'AppSumo' || record.durationDays >= 36500;
    return NextResponse.json({
      valid: true,
      code: record.code,
      tier: record.tier,
      planName: record.planName,
      priceUsd: record.priceUsd,
      seatCount: record.seatCount,
      durationDays: record.durationDays,
      durationYears: record.durationDays / 365,
      source: record.source,
      isLifetime,
    });
  } catch (error) {
    console.error('Error verifying redemption code:', error);
    return NextResponse.json({ error: 'Failed to verify code. Please try again.' }, { status: 500 });
  }
}

// POST: Atomic redemption and workspace creation
export async function POST(req: Request) {
  try {
    // 1. Rate-limiting check to prevent brute-force attacks
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`redeem:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many redemption attempts. Please wait 15 minutes before trying again.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    // 2. Parse request body
    const body = (await req.json()) as {
      code?: string;
      email?: string;
      companyName?: string;
      password?: string;
      whatsappNumber?: string;
    };

    const cleanCode = String(body.code || '').trim().toUpperCase();
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const cleanCompanyName = String(body.companyName || '').trim();
    const cleanPassword = String(body.password || '').trim();
    const cleanWhatsapp = String(body.whatsappNumber || '').trim();

    if (!cleanCode) {
      return NextResponse.json({ error: 'Please enter your DealMirror or AppSumo purchase license code.' }, { status: 400 });
    }

    if (!cleanCompanyName || cleanCompanyName.length < 2 || cleanCompanyName.length > 120) {
      return NextResponse.json({ error: 'Please enter a valid company or workspace name (2 to 120 characters).' }, { status: 400 });
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
      return NextResponse.json({ error: 'Please enter a valid administrator work email address.' }, { status: 400 });
    }

    if (!cleanWhatsapp || cleanWhatsapp.replace(/[^0-9]/g, '').length < 7) {
      return NextResponse.json({ error: 'Please enter a valid WhatsApp contact number with country code (e.g. +1... or +880...).' }, { status: 400 });
    }

    if (!cleanPassword || cleanPassword.length < 6) {
      return NextResponse.json({ error: 'Please set a secure administrator password of at least 6 characters.' }, { status: 400 });
    }

    // 3. Check existing user
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in or use a different administrator email.' },
        { status: 409 }
      );
    }

    // 4. Pre-check code validity (ensure partner registries are seeded)
    await Promise.all([ensureDealMirrorCodesSeeded(), ensureAppSumoCodesSeeded(), ensureDealFuelCodesSeeded()]);
    const codeRecord = await prisma.redemptionCode.findUnique({
      where: { code: cleanCode },
    });

    if (!codeRecord) {
      return NextResponse.json(
        { error: 'Invalid purchase code. Please verify the code from your DealMirror, AppSumo, or DealFuel invoice and try again.' },
        { status: 404 }
      );
    }

    if (codeRecord.isRedeemed) {
      const formattedDate = codeRecord.redeemedAt
        ? new Date(codeRecord.redeemedAt).toLocaleDateString('en-US', { dateStyle: 'medium' })
        : 'earlier';
      return NextResponse.json(
        { error: `This code has already been redeemed on ${formattedDate}. Each license code is single-use only.` },
        { status: 409 }
      );
    }

    // 5. Execute Atomic Lock & Workspace Creation (Cloudflare D1 compatible — no interactive $transaction)
    const now = new Date();
    const isAppSumo = codeRecord.source === 'AppSumo';
    const isDealFuel = codeRecord.source === 'DealFuel';
    const isLifetime = isAppSumo || isDealFuel || codeRecord.durationDays >= 36500;
    const planCode = isAppSumo
      ? `APPSUMO_T${codeRecord.tier}`
      : isDealFuel
        ? `DEALFUEL_T${codeRecord.tier}`
        : `DEALMIRROR_T${codeRecord.tier}`;
    const durationDays = codeRecord.durationDays;
    const endDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const passwordHash = await bcrypt.hash(cleanPassword, 12);
    const subscriptionId = crypto.randomUUID();

    // Conditional update ensures zero race conditions (only 1 request can mark isRedeemed=true)
    const lockCheck = await prisma.redemptionCode.updateMany({
      where: { id: codeRecord.id, isRedeemed: false },
      data: {
        isRedeemed: true,
        redeemedAt: now,
        redeemedByEmail: cleanEmail,
        redeemedByWhatsapp: cleanWhatsapp,
        companyName: cleanCompanyName,
      },
    });

    if (lockCheck.count === 0) {
      throw new Error('CODE_ALREADY_USED_CONCURRENT');
    }

    let result: { company: { id: string; name: string }; user: { id: string } };
    try {
      const company = await prisma.company.create({
        data: {
          name: cleanCompanyName,
          plan: planCode,
          paidSeats: codeRecord.seatCount,
          subscriptionStatus: 'Active',
          whatsappNumber: cleanWhatsapp,
          purchaseDate: now,
          endDate: endDate,
          renewalDate: endDate,
        },
      });

      await prisma.subscription.create({
        data: {
          id: subscriptionId,
          companyId: company.id,
          plan: planCode,
          seatCount: codeRecord.seatCount,
          unitAmount: Math.round((codeRecord.priceUsd * 100) / codeRecord.seatCount),
          currency: 'usd',
          interval: isLifetime ? 'lifetime' : codeRecord.tier === 1 ? 'year' : `${codeRecord.durationDays / 365} years`,
          status: 'Active',
          paymentMethodLabel: isAppSumo ? 'AppSumo Lifetime License' : isDealFuel ? 'DealFuel Lifetime License' : 'DealMirror Prepaid License',
          startedAt: now,
          currentPeriodEnd: endDate,
        },
      });

      await prisma.payment.create({
        data: {
          id: crypto.randomUUID(),
          companyId: company.id,
          subscriptionId: subscriptionId,
          amount: codeRecord.priceUsd * 100,
          currency: 'usd',
          status: 'Paid',
          description: `${isAppSumo ? 'AppSumo Lifetime' : isDealFuel ? 'DealFuel Lifetime' : 'DealMirror'} License Redemption: ${codeRecord.planName} (Code: ${cleanCode})`,
          paidAt: now,
        },
      });

      const user = await prisma.user.create({
        data: {
          email: cleanEmail,
          name: `${cleanCompanyName} Admin`,
          whatsappNumber: cleanWhatsapp,
          password: passwordHash,
          role: 'ADMIN',
          companyId: company.id,
        },
      });

      await prisma.redemptionCode.update({
        where: { id: codeRecord.id },
        data: { companyId: company.id },
      });

      result = { company, user };
    } catch (provisionErr) {
      // Roll back lock if workspace creation failed so the buyer can retry
      await prisma.redemptionCode.update({
        where: { id: codeRecord.id },
        data: {
          isRedeemed: false,
          redeemedAt: null,
          redeemedByEmail: null,
          redeemedByWhatsapp: null,
          companyName: null,
        },
      }).catch(() => {});
      throw provisionErr;
    }

    // 6. Send Welcome / Activation Confirmation Email
    const origin = process.env.NEXTAUTH_URL || new URL(req.url).origin;
    const loginUrl = `${origin}/login?email=${encodeURIComponent(cleanEmail)}`;

    // Fire email asynchronously without blocking HTTP response
    runInBackground(sendDealMirrorRedemptionEmail({
      to: cleanEmail,
      companyName: cleanCompanyName,
      planName: codeRecord.planName,
      tier: codeRecord.tier,
      seatCount: codeRecord.seatCount,
      durationYears: codeRecord.durationDays / 365,
      code: cleanCode,
      loginUrl,
      source: codeRecord.source,
    }).catch((err) => console.error('Failed to send redemption email:', err)));

    return NextResponse.json({
      success: true,
      message: 'Workspace successfully activated!',
      companyName: result.company.name,
      tier: codeRecord.tier,
      planName: codeRecord.planName,
      seats: codeRecord.seatCount,
      durationYears: codeRecord.durationDays / 365,
      source: codeRecord.source,
      isLifetime,
      endDate: isLifetime ? 'Lifetime Access' : endDate.toLocaleDateString('en-US', { dateStyle: 'long' }),
      email: cleanEmail,
      loginUrl,
    });
  } catch (error: any) {
    if (error?.message === 'CODE_ALREADY_USED_CONCURRENT') {
      return NextResponse.json(
        { error: 'This code was already redeemed just now. Each code can only be used once.' },
        { status: 409 }
      );
    }
    console.error('Redemption error:', error);
    return NextResponse.json({ error: 'Failed to redeem purchase code. Please try again or contact support.' }, { status: 500 });
  }
}
