import { NextResponse } from 'next/server';
import { IMPERSONATOR_COOKIE } from '@/lib/auth';

export async function POST() {
  const response = NextResponse.json({
    success: true,
    redirectTo: '/superadmin/tenants',
  });

  // Only clear the support-access cookie; the Superadmin's main session remains active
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
}
