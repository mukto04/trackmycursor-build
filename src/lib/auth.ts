import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const FALLBACK_SECRET = 'sigma-tracker-production-auth-jwt-secret-key-must-be-long-32chars';

function getSessionSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (secret && secret.trim().length >= 32) {
    return secret.trim();
  }
  if (secret && secret.trim().length > 0) {
    return secret.trim().padEnd(32, '0');
  }
  return FALLBACK_SECRET;
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getSessionSecret());
}

export const SESSION_COOKIE = 'sigma-session';
export const IMPERSONATOR_COOKIE = 'sigma-impersonator';

export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  role: string;
  impersonatedBy?: string;
}

export interface Session {
  user: SessionUser;
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return await new SignJWT({ ...user })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      id: payload.id as string,
      email: payload.email as string,
      name: payload.name as string | null,
      role: payload.role as string,
      ...(typeof payload.impersonatedBy === 'string' ? { impersonatedBy: payload.impersonatedBy } : {}),
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const user = await verifySessionToken(token);
  if (!user) return null;
  return { user };
}

/**
 * Resolves the active session for /company-admin routes.
 * If a verified SUPERADMIN has an active support-access cookie (`sigma-impersonator`),
 * returns the target company admin session without disturbing the Superadmin's own session in other tabs.
 */
export async function getCompanyAdminSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const baseToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!baseToken) return null;
  const baseUser = await verifySessionToken(baseToken);
  if (!baseUser) return null;

  if (baseUser.role === 'SUPERADMIN') {
    const supportToken = cookieStore.get(IMPERSONATOR_COOKIE)?.value;
    if (supportToken) {
      const targetUser = await verifySessionToken(supportToken);
      if (targetUser && targetUser.id) {
        return {
          user: {
            ...targetUser,
            impersonatedBy: targetUser.impersonatedBy || baseUser.email,
          },
        };
      }
    }
  }

  return { user: baseUser };
}
