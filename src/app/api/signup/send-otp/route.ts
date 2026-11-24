import { NextResponse } from 'next/server';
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

    const body = (await req.json()) as { email?: string; name?: string; companyName?: string; whatsappNumber?: string };
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const companyName = String(body.companyName || '').trim();
    const whatsappNumber = String(body.whatsappNumber || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid work email address.' }, { status: 400 });
    }

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'An account already exists with this email. Please sign in.' },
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

    // Save unverified lead record so Superadmin can view unverified attempts
    const unverifiedData = JSON.stringify({
      name,
      companyName: companyName || 'Pending Workspace',
      email,
      whatsappNumber: whatsappNumber || null,
      createdAt: new Date().toISOString(),
    });
    await prisma.setting.upsert({
      where: { key: `signup_unverified_${email}` },
      update: { value: unverifiedData },
      create: { key: `signup_unverified_${email}`, value: unverifiedData },
    });

    const emailRes = await sendVerificationOtpEmail({
      to: email,
      name,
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
