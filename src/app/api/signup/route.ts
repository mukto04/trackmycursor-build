import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { createSessionToken, SESSION_COOKIE } from '@/lib/auth';
import { getTrialDaysSetting } from '@/lib/subscription-status';
import { getSeatPriceCents } from '@/lib/pricing-settings';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { shouldUseSecureCookies } from '@/lib/request-security';


export async function POST(req: Request) {
  try {
    const limit = checkRateLimit(`signup:${getClientIp(req.headers)}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) return NextResponse.json({ error: 'Too many signup attempts. Please try again later.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } });
    const body = await req.json() as {
      companyName?: string;
      name?: string;
      email?: string;
      password?: string;
    };

    const companyName = String(body.companyName || '').trim();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!companyName || !name || !email || password.length < 8) {
      return NextResponse.json({ error: 'Company, name, email and an 8+ character password are required' }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: 'An account already exists for this email' }, { status: 409 });
    }

    const [trialDays, unitAmount] = await Promise.all([getTrialDaysSetting(), getSeatPriceCents()]);
    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
    const subscriptionId = crypto.randomUUID();
    const hashedPassword = await bcrypt.hash(password, 10);
    const company = await prisma.company.create({
      data: {
        name: companyName,
        plan: 'PRO',
        paidSeats: 3,
        subscriptionStatus: 'Trialing',
        trialEndsAt,
        renewalDate: trialEndsAt,
        subscriptions: {
          create: {
            id: subscriptionId,
            plan: 'PRO',
            seatCount: 3,
            unitAmount,
            status: 'Trialing',
            trialEndsAt,
            currentPeriodEnd: trialEndsAt,
          },
        },
        payments: {
          create: {
            id: crypto.randomUUID(),
            subscriptionId,
            amount: 0,
            status: 'Paid',
            description: `${trialDays}-day free trial`,
            paidAt: now,
          },
        },
        users: {
          create: {
            name,
            email,
            password: hashedPassword,
            role: 'ADMIN',
          },
        },
      },
      include: { users: true },
    });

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
