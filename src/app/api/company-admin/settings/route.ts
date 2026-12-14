import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getStripeSecretKey, isStripeConfigured } from '@/lib/stripe-settings';
import { getGlobalRetentionDays } from '@/lib/tracker-api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await requireAdminCompany('/company-admin/settings');

  const { getCompanyAlertSchedule } = await import('@/lib/target-alert-schedule');
  const [company, stripeKey, activeEmployeeCount, retentionDays, alertSchedule] = await Promise.all([
    prisma.company.findUnique({
    where: { id: admin.companyId },
    select: {
      id: true,
      name: true,
      logoUrl: true,
      idleTimeoutMinutes: true,
      dailyTargetHours: true,
      targetAlertsEnabled: true,
      plan: true,
      paidSeats: true,
      subscriptionStatus: true,
      trialEndsAt: true,
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          plan: true,
          seatCount: true,
          unitAmount: true,
          currency: true,
          interval: true,
          status: true,
          trialEndsAt: true,
          paymentMethodLabel: true,
          stripeCustomerId: true,
          stripeSubscriptionId: true,
          currentPeriodEnd: true,
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 12,
            select: { id: true, amount: true, currency: true, status: true, description: true, dueAt: true, paidAt: true, createdAt: true },
          },
        },
      },
      projects: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: { id: true, name: true, description: true },
      },
    },
    }),
    getStripeSecretKey(),
    prisma.user.count({ where: { companyId: admin.companyId, role: 'EMPLOYEE' } }),
    getGlobalRetentionDays(),
    getCompanyAlertSchedule(admin.companyId),
  ]);

  const { checkCompanyAccess } = await import('@/lib/subscription-status');
  const access = await checkCompanyAccess(admin.companyId);

  return NextResponse.json(
    {
      userId: admin.userId,
      retentionDays,
      activeEmployeeCount,
      alertSchedule,
      access,
      billing: { stripeConfigured: isStripeConfigured(stripeKey) },
      company: company || {
        id: admin.companyId,
        logoUrl: null,
        idleTimeoutMinutes: 10,
        plan: 'FREE',
        paidSeats: 0,
        subscriptionStatus: 'Inactive',
        purchaseDate: null,
        subscriptions: [],
        projects: [],
      },
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
