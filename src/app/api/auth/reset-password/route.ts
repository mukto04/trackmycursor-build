import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { isDemoProtectedEmail } from '@/lib/demo-workspace';

async function hashToken(token: string) {
  const data = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function POST(request: NextRequest) {
  const limit = checkRateLimit(`reset-submit:${getClientIp(request.headers)}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: 'Too many attempts. Please try again later.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } });
  try {
    const { token, password } = await request.json() as { token?: string; password?: string };
    if (!token || !password || password.length < 8) {
      return NextResponse.json({ error: 'Use a password with at least 8 characters.' }, { status: 400 });
    }

    const tokenHash = await hashToken(token);
    const reset = await prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        expiresAt: { gt: BigInt(Date.now()) },
      },
      select: { userId: true, user: { select: { email: true } } },
    });

    if (!reset) {
      return NextResponse.json({ error: 'This reset link is invalid or has expired.' }, { status: 400 });
    }

    if (isDemoProtectedEmail(reset.user?.email)) {
      return NextResponse.json({ error: 'Password resets are disabled for the public demo account.' }, { status: 403 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: reset.userId },
        data: { password: passwordHash },
      }),
      prisma.passwordResetToken.deleteMany({
        where: { userId: reset.userId },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Password reset failed:', error);
    return NextResponse.json({ error: 'Unable to reset the password. Please request a new link.' }, { status: 500 });
  }
}
