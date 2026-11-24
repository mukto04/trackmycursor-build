import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionToken, verifySessionToken, SESSION_COOKIE } from '@/lib/auth';
import bcrypt from 'bcryptjs';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { shouldUseSecureCookies } from '@/lib/request-security';
import { isUserDisabled } from '@/lib/tracker-api';


// POST /api/auth/login - Login
export async function POST(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.endsWith('/login') || pathname.includes('credentials')) {
    const limit = checkRateLimit(`login:${getClientIp(req.headers)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ error: 'Too many login attempts. Please try again later.' }, {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      });
    }
    const body = (await req.json()) as { email?: string; password?: string };
    const { email, password } = body;

    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    // Emails are normalized at every creation point and indexed uniquely.
    let user = await prisma.user.findUnique({ where: { email: cleanEmail } });

    // Bootstrap or sync primary superadmin credentials for live deployment
    if (cleanEmail === 'superadmin@trackmycursor.com' && cleanPassword === 'trackmycursor003') {
      if (!user) {
        let superadminCompany = await prisma.company.findFirst({
          where: { name: 'Superadmin HQ' },
        });
        if (!superadminCompany) {
          superadminCompany = await prisma.company.create({
            data: { name: 'Superadmin HQ' },
          });
        }
        const hashedPassword = await bcrypt.hash('trackmycursor003', 10);
        user = await prisma.user.create({
          data: {
            email: 'superadmin@trackmycursor.com',
            name: 'Super Admin',
            password: hashedPassword,
            role: 'SUPERADMIN',
            companyId: superadminCompany.id,
          },
        });
      } else if (user.role === 'SUPERADMIN') {
        const matches = await bcrypt.compare(cleanPassword, user.password).catch(() => false);
        if (!matches) {
          const hashedPassword = await bcrypt.hash('trackmycursor003', 10);
          user = await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedPassword },
          });
        }
      }
    }

    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    let isValid = false;
    try {
      isValid = await bcrypt.compare(cleanPassword, user.password);
    } catch (err) {
      console.error('Bcrypt error:', err);
    }

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    if (user.role === 'EMPLOYEE' && (await isUserDisabled(user.id))) {
      return NextResponse.json(
        { error: 'Your account has been disabled by your company administrator.' },
        { status: 403 }
      );
    }

    const token = await createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json({
      ok: true,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
    const isHttps = shouldUseSecureCookies(req);

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/',
    });

    return response;
  }

  if (pathname.endsWith('/logout') || pathname.endsWith('/signout')) {
    const response = NextResponse.json({ ok: true });
    const isHttps = shouldUseSecureCookies(req);
    response.cookies.set(SESSION_COOKIE, '', {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    });
    return response;
  }

  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

// GET /api/auth/session - Get session
export async function GET(req: NextRequest) {
  // Session check
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ user: null });
  }

  const user = await verifySessionToken(token);
  if (!user) {
    return NextResponse.json({ user: null });
  }

  const freshUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, name: true, role: true },
  });

  return NextResponse.json({ user: freshUser || null });
}
