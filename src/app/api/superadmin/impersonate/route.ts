import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';
import { createSessionToken, getSession, IMPERSONATOR_COOKIE } from '@/lib/auth';

async function buildSupportToken(companyId: string) {
  const [superadmin, session] = await Promise.all([getSuperadminUser(), getSession()]);
  if (!superadmin || !session?.user) {
    return { error: 'Unauthorized', status: 403 as const };
  }

  const cleanCompanyId = String(companyId || '').trim();
  if (!cleanCompanyId) {
    return { error: 'Company ID is required.', status: 400 as const };
  }

  const company = await prisma.company.findUnique({
    where: { id: cleanCompanyId },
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
    return { error: 'Company not found.', status: 404 as const };
  }

  const targetAdmin = company.users[0];
  if (!targetAdmin) {
    return { error: `No Admin user found for ${company.name}.`, status: 404 as const };
  }

  const supportToken = await createSessionToken({
    id: targetAdmin.id,
    email: targetAdmin.email,
    name: targetAdmin.name,
    role: targetAdmin.role,
    impersonatedBy: session.user.email,
  });

  return { supportToken, companyName: company.name };
}

// GET allows opening directly in a new tab (<a target="_blank">) without popup blockers
export async function GET(req: NextRequest) {
  try {
    const companyId = req.nextUrl.searchParams.get('companyId') || '';
    const result = await buildSupportToken(companyId);

    if ('error' in result) {
      return NextResponse.redirect(new URL('/superadmin/tenants', req.url));
    }

    const response = NextResponse.redirect(new URL('/company-admin', req.url));
    response.cookies.set({
      name: IMPERSONATOR_COOKIE,
      value: result.supportToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 2, // 2 hours
    });
    return response;
  } catch (error) {
    console.error('Impersonation GET error:', error);
    return NextResponse.redirect(new URL('/superadmin/tenants', req.url));
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const result = await buildSupportToken(body?.companyId || '');

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const response = NextResponse.json({
      success: true,
      redirectTo: '/company-admin',
      companyName: result.companyName,
    });

    response.cookies.set({
      name: IMPERSONATOR_COOKIE,
      value: result.supportToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 2,
    });

    return response;
  } catch (error) {
    console.error('Impersonation POST error:', error);
    return NextResponse.json({ error: 'Failed to open workspace access.' }, { status: 500 });
  }
}
