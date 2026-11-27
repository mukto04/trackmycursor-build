import { cache } from 'react';
import { redirect } from 'next/navigation';
import { getCompanyAdminSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type AdminCompanyContext = {
  userId: string;
  companyId: string;
  companyName: string;
  impersonatedBy: string | null;
};

/**
 * Request-scoped deduplicated loader for Company Admin layout + pages.
 * Because React `cache()` keys on arguments, taking 0 arguments guarantees
 * `layout.tsx` and any child `page.tsx` share ONE single DB query per navigation.
 */
export const getAdminShellData = cache(async () => {
  const session = await getCompanyAdminSession();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      role: true,
      companyId: true,
      company: {
        select: {
          id: true,
          name: true,
          plan: true,
          paidSeats: true,
          logoUrl: true,
          dailyTargetHours: true,
          idleTimeoutMinutes: true,
          subscriptionStatus: true,
          trialEndsAt: true,
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              status: true,
              plan: true,
              trialEndsAt: true,
            },
          },
        },
      },
    },
  });

  if (!user) return null;

  return {
    user,
    impersonatedBy: session.user.impersonatedBy || null,
  };
});

export async function requireAdminCompany(
  callbackUrl: string,
  enforceOperationalAccess = true
): Promise<AdminCompanyContext> {
  const shell = await getAdminShellData();
  if (!shell) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);

  const { user, impersonatedBy } = shell;
  if (!user.companyId || (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN')) {
    redirect('/dashboard');
  }

  const isSupportAccess = Boolean(impersonatedBy);
  const isBillingRoute =
    callbackUrl.startsWith('/company-admin/subscriptions') ||
    callbackUrl.startsWith('/company-admin/settings');

  if (enforceOperationalAccess && !isBillingRoute && !isSupportAccess) {
    // Fast-path check from already-loaded company & latest subscription (0 extra DB queries!)
    const rawStatus = (user.company?.subscriptionStatus || 'Active').trim();
    const latestSub = user.company?.subscriptions?.[0];
    const subStatus = (latestSub?.status || rawStatus).trim();

    if (['Frozen', 'Cancelled', 'Suspended', 'Payment Pending'].includes(rawStatus) || subStatus === 'Frozen') {
      const reason = rawStatus === 'Cancelled' ? 'cancelled' : rawStatus === 'Payment Pending' ? 'payment_failed' : 'frozen';
      redirect(`/company-admin/subscriptions?frozen=true&reason=${encodeURIComponent(reason)}`);
    }

    const trialEndsAt = user.company?.trialEndsAt || latestSub?.trialEndsAt || null;
    if (
      (rawStatus === 'Trial' || rawStatus === 'Trialing' || subStatus === 'Trialing') &&
      trialEndsAt &&
      new Date(trialEndsAt).getTime() < Date.now()
    ) {
      redirect(`/company-admin/subscriptions?frozen=true&reason=trial_expired`);
    }
  }

  return {
    userId: user.id,
    companyId: user.companyId,
    companyName: user.company?.name || 'Sigma Workspace',
    impersonatedBy,
  };
}

export function clampDateRange(fromDate: Date, toDate: Date, maxDays = 31) {
  const maxMs = maxDays * 24 * 60 * 60 * 1000;
  if (toDate.getTime() - fromDate.getTime() <= maxMs) {
    return { fromDate, toDate };
  }

  const clampedFrom = new Date(toDate.getTime() - maxMs);
  clampedFrom.setHours(0, 0, 0, 0);
  return { fromDate: clampedFrom, toDate };
}
