import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';
import { createSessionToken, getSession, SESSION_COOKIE, IMPERSONATOR_COOKIE } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const [superadmin, session] = await Promise.all([getSuperadminUser(), getSession()]);
    if (!superadmin || !session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const companyId = String(body?.companyId || '').trim();
    if (!companyId) {
      return NextResponse.json({ error: 'Company ID is required.' }, { status: 400 });
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        users: {
          where: { role: 'ADMIN' },
          orderBy: { createdAt: 'asc' },
          take: 1,
          select: { id: true, email: true, name: true, role: true },
        },
      },
    });

    if (!company) {
      return NextResponse.json({ error: 'Company not found.' }, { status: 404 });
    }

    const targetAdmin = company.users[0];
    if (!targetAdmin) {
      return NextResponse.json(
        { error: `No Admin user found for ${company.name}.` },
        { status: 404 }
      );
    }

    const cookieStore = await cookies();
    const currentSuperadminToken = cookieStore.get(SESSION_COOKIE)?.value;
    if (!currentSuperadminToken) {
      return NextResponse.json({ error: 'Active Superadmin session missing.' }, { status: 401 });
    }

    const impersonatedToken = await createSessionToken({
      id: targetAdmin.id,
      email: targetAdmin.email,
      name: targetAdmin.name,
      role: targetAdmin.role,
      impersonatedBy: session.user.email,
    });

    const response = NextResponse.json({
      success: true,
      redirectTo: '/company-admin',
      companyName: company.name,
    });

    // Save original Superadmin session token in a separate httpOnly cookie
    response.cookies.set({
      name: IMPERSONATOR_COOKIE,
      value: currentSuperadminToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 2, // 2 hours
    });

    // Switch active session to client company admin
    response.cookies.set({
      name: SESSION_COOKIE,
      value: impersonatedToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 2,
    });

    return response;
  } catch (error) {
    console.error('Impersonation error:', error);
    return NextResponse.json({ error: 'Failed to open workspace access.' }, { status: 500 });
  }
}
