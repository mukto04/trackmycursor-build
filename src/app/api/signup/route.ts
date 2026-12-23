import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { createSessionToken, SESSION_COOKIE } from '@/lib/auth';
import { getTrialDaysSetting } from '@/lib/subscription-status';
import { getSeatPriceCents } from '@/lib/pricing-settings';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { shouldUseSecureCookies } from '@/lib/request-security';
import { sanitizeAttribution, saveAttributionRecord, sendMetaCapiEvent, type MetaAttributionInput } from '@/lib/meta-capi';


export async function POST(req: Request) {
  try {
    const limit = checkRateLimit(`signup:${getClientIp(req.headers)}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) return NextResponse.json({ error: 'Too many signup attempts. Please try again later.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } });
    const body = await req.json() as {
      companyName?: string;
      name?: string;
      email?: string;
      whatsappNumber?: string;
      password?: string;
      otpCode?: string;
      attribution?: MetaAttributionInput;
    };

    let companyName = String(body.companyName || '').trim();
    let name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    let whatsappNumber = String(body.whatsappNumber || '').trim();
    let password = String(body.password || '');
    const otpCode = String(body.otpCode || '').trim();

    // Check if there is an unverified record for fallback details
    let savedHashedPassword = '';
    const unverifiedRecord = await prisma.setting.findUnique({
      where: { key: `signup_unverified_${email}` },
    });
    if (unverifiedRecord?.value) {
      try {
        const uData = JSON.parse(unverifiedRecord.value);
        if (!companyName) companyName = uData.companyName || 'Workspace';
        if (!name) name = uData.name || 'Admin';
        if (!whatsappNumber) whatsappNumber = uData.whatsappNumber || '';
        if (uData.hashedPassword) savedHashedPassword = uData.hashedPassword;
      } catch {}
    }

    if (!email || !otpCode || otpCode.length !== 6) {
      return NextResponse.json({ error: 'A 6-digit email verification code is required.' }, { status: 400 });
    }

    if (!password && !savedHashedPassword) {
      return NextResponse.json(
        { error: 'An 8+ character password is required.' },
        { status: 400 }
      );
    }

    // Verify OTP from database
    const otpSetting = await prisma.setting.findUnique({
      where: { key: `signup_otp_${email}` },
    });

    if (!otpSetting?.value) {
      return NextResponse.json(
        { error: 'Verification code not found or expired. Please click "Send Code" to request a new one.' },
        { status: 400 }
      );
    }

    try {
      const parsed = JSON.parse(otpSetting.value) as { code: string; expiresAt: number };
      if (Date.now() > parsed.expiresAt) {
        await prisma.setting.delete({ where: { key: `signup_otp_${email}` } }).catch(() => {});
        return NextResponse.json(
          { error: 'Verification code has expired. Please request a new code.' },
          { status: 400 }
        );
      }
      if (parsed.code !== otpCode) {
        return NextResponse.json(
          { error: 'Invalid verification code. Please check your email and try again.' },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json({ error: 'Invalid verification data. Please request a new code.' }, { status: 400 });
    }

    // Delete used OTP and unverified lead record
    await prisma.setting.deleteMany({
      where: {
        key: { in: [`signup_otp_${email}`, `signup_unverified_${email}`] },
      },
    }).catch(() => {});

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: 'An account already exists for this email' }, { status: 409 });
    }

    const hashedPassword = password && password.length >= 8
      ? await bcrypt.hash(password, 10)
      : savedHashedPassword;
    const company = await prisma.company.create({
      data: {
        name: companyName,
        whatsappNumber,
        plan: 'FREE',
        paidSeats: 0,
        subscriptionStatus: 'Free',
        users: {
          create: {
            name,
            email,
            whatsappNumber,
            password: hashedPassword,
            role: 'ADMIN',
          },
        },
      },
      include: { users: true },
    });

    // Persist validated server-side Meta/UTM attribution & fire CompleteRegistration (consent-gated)
    try {
      const attr = sanitizeAttribution(body.attribution, {
        ip: getClientIp(req.headers),
        userAgent: req.headers.get('user-agent'),
      });
      await saveAttributionRecord({ companyId: company.id, email, attribution: attr });
      if (attr.advertisingConsent) {
        const regEventId = body.attribution?.eventId || `reg_${company.id}`;
        await sendMetaCapiEvent({
          eventName: 'CompleteRegistration',
          eventId: regEventId,
          eventSourceUrl: attr.landingUrl || `${process.env.NEXTAUTH_URL || new URL(req.url).origin}/signup`,
          email,
          phone: whatsappNumber || null,
          companyId: company.id,
          attribution: attr,
          requireConsent: true,
        });
      }
    } catch (metaErr) {
      console.warn('Meta signup attribution/CAPI warning:', metaErr);
    }

    const admin = company.users[0];
    const token = await createSessionToken({
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    const response = NextResponse.json({ ok: true, redirectTo: '/company-admin' });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: shouldUseSecureCookies(req),
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Signup failed:', error);
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}
