import { prisma } from './prisma';

export const DEFAULT_TRIAL_DAYS = 14;

export type CompanyAccessStatus = {
  isFrozen: boolean;
  isTrialing: boolean;
  daysLeft: number;
  trialEndsAt: Date | null;
  reason?: 'trial_expired' | 'payment_failed' | 'cancelled' | 'frozen' | null;
  status: string;
};

export async function getTrialDaysSetting(): Promise<number> {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: 'trial_period_days' },
    });
    if (setting?.value) {
      const days = parseInt(setting.value, 10);
      if (!isNaN(days) && days >= 0) return days;
    }
  } catch (err) {
    console.error('Error fetching trial days setting:', err);
  }
  return DEFAULT_TRIAL_DAYS;
}

export async function checkCompanyAccess(companyId: string): Promise<CompanyAccessStatus> {
  if (!companyId) {
    return {
      isFrozen: true,
      isTrialing: false,
      daysLeft: 0,
      trialEndsAt: null,
      reason: 'frozen',
      status: 'Frozen',
    };
  }

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: {
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: {
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      },
    },
  });

  if (!company) {
    return {
      isFrozen: true,
      isTrialing: false,
      daysLeft: 0,
      trialEndsAt: null,
      reason: 'frozen',
      status: 'Frozen',
    };
  }

  const now = new Date();
  const rawStatus = (company.subscriptionStatus || 'Active').trim();
  const subscription = company.subscriptions[0];
  const trialEndsAt = company.trialEndsAt || subscription?.trialEndsAt || null;

  // Explicitly frozen or cancelled
  if (['Frozen', 'Cancelled', 'Suspended'].includes(rawStatus)) {
    return {
      isFrozen: true,
      isTrialing: false,
      daysLeft: 0,
      trialEndsAt,
      reason: rawStatus === 'Cancelled' ? 'cancelled' : 'frozen',
      status: rawStatus,
    };
  }

  // Manual onboarding creates the workspace before money is collected so the
  // customer can securely add a card. It must not grant tracker access until
  // that pending invoice is settled.
  const isFreeWorkspace = rawStatus === 'Free' || company.plan === 'FREE';

  if (rawStatus === 'Payment Pending') {
    return {
      isFrozen: true,
      isTrialing: false,
      daysLeft: 0,
      trialEndsAt,
      reason: 'payment_failed',
      status: 'Payment Pending',
    };
  }

  // If a card checkout session was attempted but not completed:
  // If the company is exploring on Free plan and has never had a paid invoice, keep the free exploration active.
  if (subscription?.status === 'Payment Pending') {
    if (isFreeWorkspace) {
      return {
        isFrozen: false,
        isTrialing: false,
        daysLeft: 0,
        trialEndsAt,
        reason: null,
        status: 'Free',
      };
    }
    return {
      isFrozen: true,
      isTrialing: false,
      daysLeft: 0,
      trialEndsAt,
      reason: 'payment_failed',
      status: 'Payment Pending',
    };
  }

  // Check Trialing status
  const isTrial = rawStatus === 'Trialing' || subscription?.status === 'Trialing' || Boolean(trialEndsAt && trialEndsAt > now && rawStatus !== 'Active');

  if (isTrial && trialEndsAt) {
    if (now <= trialEndsAt) {
      // Active Trial with full access
      const msLeft = trialEndsAt.getTime() - now.getTime();
      const daysLeft = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
      return {
        isFrozen: false,
        isTrialing: true,
        daysLeft,
        trialEndsAt,
        reason: null,
        status: 'Trialing',
      };
    } else {
      // Trial has passed its end date!
      // Check if there is an active paid payment or if subscription became Active
      const latestPayment = subscription?.payments[0];
      const hasPaid = latestPayment?.status === 'Paid' && latestPayment.amount > 0;

      if (!hasPaid && subscription?.status !== 'Active') {
        // Automatically freeze the workspace in database
        try {
          await prisma.$transaction([
            prisma.company.update({
              where: { id: companyId },
              data: { subscriptionStatus: 'Frozen' },
            }),
            ...(subscription
              ? [
                  prisma.subscription.update({
                    where: { id: subscription.id },
                    data: { status: 'Past Due' },
                  }),
                ]
              : []),
          ]);
        } catch (updateErr) {
          console.error('Error auto-freezing company on trial expiration:', updateErr);
        }

        return {
          isFrozen: true,
          isTrialing: false,
          daysLeft: 0,
          trialEndsAt,
          reason: 'trial_expired',
          status: 'Frozen',
        };
      }
    }
  }

  // Past due or unpaid subscription
  if (subscription?.status === 'Past Due' || rawStatus === 'Past Due') {
    return {
      isFrozen: true,
      isTrialing: false,
      daysLeft: 0,
      trialEndsAt,
      reason: 'payment_failed',
      status: 'Past Due',
    };
  }

  // Automatic Renewal Expiration Guard:
  // If the company's renewal date has passed by > 24 hours without a renewal payment,
  // automatically transition the workspace to Frozen so operational access is paused.
  const renewalDate = company.renewalDate || subscription?.currentPeriodEnd || null;
  if (rawStatus === 'Active' && renewalDate && now > renewalDate) {
    const gracePeriodMs = 24 * 60 * 60 * 1000; // 24 hours grace
    if (now.getTime() - renewalDate.getTime() > gracePeriodMs) {
      try {
        await prisma.$transaction([
          prisma.company.update({
            where: { id: companyId },
            data: { subscriptionStatus: 'Frozen' },
          }),
          ...(subscription
            ? [
                prisma.subscription.update({
                  where: { id: subscription.id },
                  data: { status: 'Past Due' },
                }),
              ]
            : []),
        ]);
      } catch (err) {
        console.error('Error auto-freezing company on renewal expiration:', err);
      }

      return {
        isFrozen: true,
        isTrialing: false,
        daysLeft: 0,
        trialEndsAt,
        reason: 'payment_failed',
        status: 'Past Due',
      };
    }
  }

  // Active workspace with normal access
  return {
    isFrozen: false,
    isTrialing: false,
    daysLeft: 0,
    trialEndsAt,
    reason: null,
    status: 'Active',
  };
}

export function getSubscriptionStatusMeta(status: string) {
  const norm = (status || 'Active').toLowerCase();
  if (norm.includes('cancel')) {
    return {
      label: 'Canceled',
      color: '#dc2626',
      bg: '#fef2f2',
      border: '#fecaca',
      dot: '#ef4444',
      badge: 'Canceled',
    };
  }
  if (norm.includes('past') || norm.includes('due') || norm.includes('frozen') || norm.includes('suspend')) {
    return {
      label: status || 'Past Due',
      color: '#b45309',
      bg: '#fffbeb',
      border: '#fde68a',
      dot: '#f59e0b',
      badge: status || 'Past Due',
    };
  }
  if (norm.includes('trial')) {
    return {
      label: status || 'Trial Active',
      color: '#0284c7',
      bg: '#f0f9ff',
      border: '#bae6fd',
      dot: '#0ea5e9',
      badge: 'Trial Active',
    };
  }
  return {
    label: 'Active',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    dot: '#10b981',
    badge: 'Active',
  };
}
