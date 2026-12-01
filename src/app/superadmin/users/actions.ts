'use server';

import { prisma } from '@/lib/prisma';
import { requireSuperadmin } from '@/lib/superadmin';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';

export async function deleteUnverifiedLead(email: string) {
  try {
    await requireSuperadmin('/superadmin/users');
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return { success: false, error: 'Email required' };

    await prisma.setting.deleteMany({
      where: {
        key: {
          in: [`signup_unverified_${cleanEmail}`, `signup_otp_${cleanEmail}`],
        },
      },
    });

    revalidatePath('/superadmin/users');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to delete unverified lead:', error);
    return { success: false, error: error?.message || 'Failed to delete' };
  }
}

export async function deleteRegisteredUser(userId: string) {
  try {
    await requireSuperadmin('/superadmin/users');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { company: true },
    });

    if (!user) return { success: false, error: 'User not found' };
    if (user.company.name === 'Superadmin HQ') {
      return { success: false, error: 'Cannot delete Superadmin account' };
    }

    // If this is the company admin or the last user in the company, cascade-delete the entire company and its members
    const totalUsersInCompany = await prisma.user.count({ where: { companyId: user.companyId } });
    if (user.role === 'ADMIN' || totalUsersInCompany <= 1) {
      const companyUsers = await prisma.user.findMany({
        where: { companyId: user.companyId },
        select: { id: true },
      });
      const companyUserIds = companyUsers.map((u) => u.id);

      await prisma.$transaction([
        ...(companyUserIds.length > 0
          ? [
              prisma.screenshot.deleteMany({ where: { userId: { in: companyUserIds } } }),
              prisma.activityLog.deleteMany({ where: { userId: { in: companyUserIds } } }),
              prisma.timeEntry.deleteMany({ where: { userId: { in: companyUserIds } } }),
              prisma.passwordResetToken.deleteMany({ where: { userId: { in: companyUserIds } } }),
            ]
          : []),
        prisma.project.deleteMany({ where: { companyId: user.companyId } }),
        prisma.payment.deleteMany({ where: { companyId: user.companyId } }),
        prisma.subscription.deleteMany({ where: { companyId: user.companyId } }),
        prisma.setting.deleteMany({
          where: {
            key: {
              in: [
                `company_admin_pass_${user.companyId}`,
                ...companyUserIds.map((id) => `user_tracker_prefs_${id}`),
              ],
            },
          },
        }),
        prisma.user.deleteMany({ where: { companyId: user.companyId } }),
        prisma.company.delete({ where: { id: user.companyId } }),
      ]);
    } else {
      await prisma.$transaction([
        prisma.screenshot.deleteMany({ where: { userId } }),
        prisma.activityLog.deleteMany({ where: { userId } }),
        prisma.timeEntry.deleteMany({ where: { userId } }),
        prisma.passwordResetToken.deleteMany({ where: { userId } }),
        prisma.setting.deleteMany({ where: { key: `user_tracker_prefs_${userId}` } }),
        prisma.user.delete({ where: { id: userId } }),
      ]);
    }

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/users');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/dashboard');
    revalidatePath('/superadmin/purchases');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to delete registered user:', error);
    return { success: false, error: error?.message || 'Failed to delete user' };
  }
}

export interface GrantSubscriptionInput {
  companyId: string;
  mode: 'active' | 'trial';
  plan: string;
  seatCount: number;
  durationDays: number;
  amountUsd: number;
  note?: string;
}

export async function grantManualSubscription(input: GrantSubscriptionInput) {
  try {
    await requireSuperadmin('/superadmin/users');

    const companyId = String(input.companyId || '').trim();
    if (!companyId || companyId === 'pending') {
      return { success: false as const, error: 'Cannot grant subscription to an unverified account.' };
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true },
    });
    if (!company) {
      return { success: false as const, error: 'Company workspace not found.' };
    }

    const mode = input.mode === 'trial' ? 'trial' : 'active';
    const allowedPlans = new Set([
      'PRO',
      'ENTERPRISE',
      'DEALMIRROR_T1',
      'DEALMIRROR_T2',
      'DEALMIRROR_T3',
      'APPSUMO_T1',
      'APPSUMO_T2',
      'APPSUMO_T3',
    ]);
    const cleanPlan = allowedPlans.has(input.plan) ? input.plan : 'PRO';
    const seatCount = Math.max(1, Math.min(5000, Math.round(Number(input.seatCount) || 10)));
    const durationDays = Math.max(1, Math.min(36500, Math.round(Number(input.durationDays) || (mode === 'trial' ? 14 : 30))));
    const amountUsd = Math.max(0, Number(input.amountUsd) || 0);

    const now = new Date();
    const endDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const nextStatus = mode === 'trial' ? 'Trialing' : 'Active';

    await prisma.subscription.updateMany({
      where: { companyId, status: { in: ['Active', 'Trialing', 'Past Due'] } },
      data: { status: 'Superseded' },
    });

    await prisma.company.update({
      where: { id: companyId },
      data: {
        plan: cleanPlan,
        paidSeats: seatCount,
        subscriptionStatus: nextStatus,
        purchaseDate: now,
        trialEndsAt: mode === 'trial' ? endDate : null,
        renewalDate: endDate,
        endDate,
      },
    });

    const subscriptionId = crypto.randomUUID();
    const unitAmountCents = seatCount > 0 && amountUsd > 0 ? Math.round((amountUsd * 100) / seatCount) : 100;

    await prisma.subscription.create({
      data: {
        id: subscriptionId,
        companyId,
        plan: cleanPlan,
        seatCount,
        unitAmount: unitAmountCents,
        currency: 'usd',
        interval: durationDays >= 3650 ? 'lifetime' : durationDays >= 360 ? 'year' : 'month',
        status: nextStatus,
        paymentMethodLabel: input.note?.trim() || 'Manual Superadmin Grant',
        startedAt: now,
        trialEndsAt: mode === 'trial' ? endDate : null,
        currentPeriodEnd: endDate,
      },
    });

    if (mode === 'active' && amountUsd > 0) {
      await prisma.payment.create({
        data: {
          id: `pay_${crypto.randomUUID().replace(/-/g, '')}`,
          companyId,
          subscriptionId,
          amount: Math.round(amountUsd * 100),
          currency: 'usd',
          status: 'Paid',
          description: `Manual Subscription: ${cleanPlan} (${seatCount} Seats, ${durationDays} days)`,
          paidAt: now,
          createdAt: now,
        },
      });
    }

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/users');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/purchases');
    revalidatePath('/superadmin/dashboard');
    revalidatePath('/company-admin');
    revalidatePath('/company-admin/subscriptions');
    revalidatePath('/dashboard');

    return {
      success: true as const,
      companyId,
      plan: cleanPlan,
      paidSeats: seatCount,
      subscriptionStatus: nextStatus,
      trialEndsAt: mode === 'trial' ? endDate.toISOString() : null,
      message: `${company.name} upgraded to ${nextStatus} (${cleanPlan}, ${seatCount} seats for ${durationDays} days).`,
    };
  } catch (error: any) {
    console.error('Failed to grant manual subscription:', error);
    return { success: false as const, error: error?.message || 'Failed to activate subscription.' };
  }
}
