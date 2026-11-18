import { NextResponse } from 'next/server';
import { SESSION_COOKIE, IMPERSONATOR_COOKIE } from '@/lib/auth';


export async function POST() {
  const response = NextResponse.json({ success: true });
  for (const name of [SESSION_COOKIE, IMPERSONATOR_COOKIE]) {
    response.cookies.set({
      name,
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
  }
  return response;
}

export async function GET(req: Request) {
  const response = NextResponse.redirect(new URL('/login', req.url));
  for (const name of [SESSION_COOKIE, IMPERSONATOR_COOKIE]) {
    response.cookies.set({
      name,
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
  }
  return response;
}
