import { prisma } from '@/lib/prisma';

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function createPasswordSetupUrl(userId: string, origin: string, { preserveExistingTokens = false } = {}) {
  const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
  const tokenHash = await hashToken(token);

  const data = {
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt: BigInt(Date.now() + 30 * 60 * 1000),
  };
  if (preserveExistingTokens) {
    await prisma.passwordResetToken.create({ data });
  } else {
    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { userId } }),
      prisma.passwordResetToken.create({ data }),
    ]);
  }

  const setupUrl = new URL('/reset-password', origin);
  setupUrl.searchParams.set('token', token);
  return setupUrl.toString();
}
