import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import {
  verifySessionToken,
  SESSION_COOKIE,
  IMPERSONATOR_COOKIE,
} from '@/lib/auth';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const originalToken = cookieStore.get(IMPERSONATOR_COOKIE)?.value;

    if (!originalToken) {
      return NextResponse.json({ error: 'No active support session found.' }, { status: 400 });
    }

    const originalUser = await verifySessionToken(originalToken);
    if (!originalUser || originalUser.role !== 'SUPERADMIN') {
      return NextResponse.json({ error: 'Invalid superadmin restore token.' }, { status: 403 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: originalUser.id },
      select: { id: true, role: true },
    });

    if (!dbUser || dbUser.role !== 'SUPERADMIN') {
      return NextResponse.json({ error: 'Superadmin account no longer valid.' }, { status: 403 });
    }

    const response = NextResponse.json({
      success: true,
      redirectTo: '/superadmin/tenants',
    });

    response.cookies.set({
      name: SESSION_COOKIE,
      value: originalToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    response.cookies.set({
      name: IMPERSONATOR_COOKIE,
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error('Failed to exit impersonation:', error);
    return NextResponse.json({ error: 'Failed to return to Superadmin.' }, { status: 500 });
  }
}
