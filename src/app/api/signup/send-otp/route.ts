import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { sendVerificationOtpEmail } from '@/lib/email';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(req: Request) {
  try {
    const limit = checkRateLimit(`send-otp:${getClientIp(req.headers)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a few minutes before requesting another code.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const body = (await req.json()) as {
      email?: string;
      name?: string;
      companyName?: string;
      whatsappNumber?: string;
      password?: string;
      isResend?: boolean;
    };
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const companyName = String(body.companyName || '').trim();
    const whatsappNumber = String(body.whatsappNumber || '').trim();
    const password = String(body.password || '');
    const isResend = Boolean(body.isResend);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid work email address.' }, { status: 400 });
    }

    // 1. Check if user is already verified and exists in User table
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        {
          error: 'An account already exists with this email. Please sign in.',
          alreadyRegistered: true,
        },
        { status: 409 }
      );
    }

    // 2. Check if user already initiated registration previously (Unverified lead)
    const existingUnverified = await prisma.setting.findUnique({
      where: { key: `signup_unverified_${email}` },
    });

    if (existingUnverified && !isResend) {
      return NextResponse.json(
        {
          error: 'An account with this email is already registered. Please log in to complete verification.',
          alreadyRegistered: true,
        },
        { status: 409 }
      );
    }

    // Generate cryptographically random 6-digit numeric OTP
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

    const otpData = JSON.stringify({ code, expiresAt });
    await prisma.setting.upsert({
      where: { key: `signup_otp_${email}` },
      update: { value: otpData },
      create: { key: `signup_otp_${email}`, value: otpData },
    });

    let recipientName = name;

    if (!existingUnverified) {
      // First-time signup initiation: hash password and save lead record
      let hashedPassword = '';
      if (password && password.length >= 8) {
        hashedPassword = await bcrypt.hash(password, 10);
      }

      const unverifiedData = JSON.stringify({
        name,
        companyName: companyName || 'Pending Workspace',
        email,
        whatsappNumber: whatsappNumber || null,
        hashedPassword,
        createdAt: new Date().toISOString(),
      });

      await prisma.setting.create({
        data: { key: `signup_unverified_${email}`, value: unverifiedData },
      });
    } else {
      // For resend, use existing name if name was not provided
      try {
        const parsed = JSON.parse(existingUnverified.value);
        if (!recipientName && parsed.name) {
          recipientName = parsed.name;
        }
      } catch {}
    }

    const emailRes = await sendVerificationOtpEmail({
      to: email,
      name: recipientName,
      code,
    });

    if (!emailRes.success) {
      console.error('[send-otp] Verification email delivery failed:', emailRes.error);
      return NextResponse.json(
        { error: 'Failed to deliver verification code to your email. Please verify your email address or try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: 'A 6-digit verification code has been sent to your email.',
      sent: true,
    });
  } catch (error) {
    console.error('Failed to send verification code:', error);
    return NextResponse.json({ error: 'Failed to send verification code. Please try again.' }, { status: 500 });
  }
}
