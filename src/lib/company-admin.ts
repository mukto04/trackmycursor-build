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

export const requireAdminCompany = cache(async (callbackUrl: string, enforceOperationalAccess = true): Promise<AdminCompanyContext> => {
  const session = await getCompanyAdminSession();
  if (!session?.user?.id) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      companyId: true,
      company: { select: { name: true } },
    },
  });

  if (!user?.companyId || (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN')) {
    redirect('/dashboard');
  }

  // Allow Superadmin Support Access to inspect even frozen workspaces without redirect loops
  const isSupportAccess = Boolean(session.user.impersonatedBy);

  // If workspace is frozen and user is attempting to access operational features, redirect to subscriptions
  const isBillingRoute = callbackUrl.startsWith('/company-admin/subscriptions') || callbackUrl.startsWith('/company-admin/settings');
  if (enforceOperationalAccess && !isBillingRoute && !isSupportAccess) {
    const { checkCompanyAccess } = await import('@/lib/subscription-status');
    const access = await checkCompanyAccess(user.companyId);
    if (access.isFrozen) {
      redirect(`/company-admin/subscriptions?frozen=true&reason=${encodeURIComponent(access.reason || 'trial_expired')}`);
    }
  }

  return {
    userId: user.id,
    companyId: user.companyId,
    companyName: user.company?.name || 'Sigma Workspace',
    impersonatedBy: session.user.impersonatedBy || null,
  };
});

export function clampDateRange(fromDate: Date, toDate: Date, maxDays = 31) {
  const maxMs = maxDays * 24 * 60 * 60 * 1000;
  if (toDate.getTime() - fromDate.getTime() <= maxMs) {
    return { fromDate, toDate };
  }

  const clampedFrom = new Date(toDate.getTime() - maxMs);
  clampedFrom.setHours(0, 0, 0, 0);
  return { fromDate: clampedFrom, toDate };
}
