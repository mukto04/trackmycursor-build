'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { getSuperadminUser } from '@/lib/superadmin';
import { createPasswordSetupUrl } from '@/lib/password-setup';
import { encryptSetting } from '@/lib/secure-settings';

async function ensureSuperadmin() {
  const user = await getSuperadminUser();
  if (!user) return { success: false as const, error: 'Unauthorized' };
  return null;
}

export async function updateCompanyPlan(companyId: string, newPlan: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const safePlan = String(newPlan || '').trim().toUpperCase();
    if (!['FREE', 'PRO', 'ENTERPRISE'].includes(safePlan)) {
      return { success: false, error: 'Invalid plan' };
    }

    await prisma.company.update({
      where: { id: companyId },
      data: { plan: safePlan }
    });
    
    // Revalidate the page so it shows the updated plan immediately
    revalidatePath('/superadmin');
    return { success: true };
  } catch (error) {
    console.error('Failed to update plan:', error);
    return { success: false, error: 'Failed to update plan' };
  }
}

export async function createCompanyManually(
  companyName: string, 
  adminEmail: string, 
  adminName: string, 
  adminPassword: string,
  employeeCount: number = 1,
  validityDays: number = 30,
  plan: string = 'PRO',
  monthlySeatPrice: number = 1,
  whatsappNumber: string = ''
) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const cleanCompanyName = String(companyName || '').trim();
    const cleanAdminEmail = String(adminEmail || '').trim().toLowerCase();
    const cleanAdminName = String(adminName || '').trim();
    const cleanPassword = String(adminPassword || '');
    const cleanWhatsapp = String(whatsappNumber || '').trim() || null;
    const seats = Math.max(1, Math.min(500, Math.round(Number(employeeCount) || 1)));
    const days = Math.max(1, Math.min(3650, Math.round(Number(validityDays) || 30)));
    const safePlan = ['PRO', 'ENTERPRISE'].includes(String(plan).toUpperCase()) ? String(plan).toUpperCase() : 'PRO';
    const unitAmount = Math.max(1, Math.min(1000000, Math.round(Number(monthlySeatPrice) * 100)));

    if (!cleanCompanyName || !cleanAdminEmail || !cleanAdminName || cleanPassword.length < 8) {
      return { success: false, error: 'Company, admin and 8+ character password are required.' };
    }

    const existingUser = await prisma.user.findUnique({ where: { email: cleanAdminEmail } });
    if (existingUser) return { success: false, error: 'User with this email already exists.' };

    const hashedPassword = await bcrypt.hash(cleanPassword, 10);
    
    // Calculate dates
    const purchaseDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    const subscriptionId = crypto.randomUUID();
    const company = await prisma.company.create({
      data: {
        name: cleanCompanyName,
        plan: safePlan,
        paidSeats: seats,
        whatsappNumber: cleanWhatsapp,
        purchaseDate: null,
        endDate: endDate,
        subscriptionStatus: 'Payment Pending',
        subscriptions: {
          create: {
            id: subscriptionId,
            plan: safePlan,
            seatCount: seats,
            unitAmount,
            currency: 'usd',
            interval: 'month',
            status: 'Payment Pending',
          },
        },
        payments: {
          create: {
            id: crypto.randomUUID(),
            subscriptionId,
            amount: seats * unitAmount,
            currency: 'usd',
            status: 'Pending',
            description: `${safePlan} subscription, ${seats} seat${seats === 1 ? '' : 's'} (${days} day access)` ,
            dueAt: purchaseDate,
          },
        },
        users: {
          create: {
            email: cleanAdminEmail,
            name: cleanAdminName,
            password: hashedPassword,
            role: 'ADMIN',
            whatsappNumber: cleanWhatsapp,
          }
        }
      }
    });

    const encryptedAdminPass = await encryptSetting(cleanPassword);
    await prisma.setting.upsert({
      where: { key: `company_admin_pass_${company.id}` },
      update: { value: encryptedAdminPass },
      create: { key: `company_admin_pass_${company.id}`, value: encryptedAdminPass },
    });
    
    revalidatePath('/superadmin');
    revalidatePath('/superadmin/purchases');
    revalidatePath('/superadmin/tenants');
    return { success: true, company };
  } catch (error) {
    console.error('Failed to create company:', error);
    return { success: false, error: 'Failed to create company manually.' };
  }
}

export async function recordManualPayment(companyId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const subscription = await prisma.subscription.findFirst({
      where: { companyId, status: { in: ['Payment Pending', 'Past Due'] } },
      include: { payments: { where: { status: 'Pending' }, orderBy: { createdAt: 'asc' }, take: 1 } },
      orderBy: { createdAt: 'desc' },
    });
    const payment = subscription?.payments[0];
    if (!subscription || !payment) return { success: false, error: 'No pending payment was found.' };

    const now = new Date();
    const nextRenewal = new Date(now);
    nextRenewal.setMonth(nextRenewal.getMonth() + 1);
    let targetSeatCount: number | null = null;
    try {
      const metadata = JSON.parse(payment.metadata || '{}') as { type?: string; targetSeatCount?: number };
      if (metadata.type === 'seat_upgrade' && Number.isInteger(metadata.targetSeatCount) && metadata.targetSeatCount! > 0) {
        targetSeatCount = metadata.targetSeatCount ?? null;
      }
    } catch {
      // Legacy payments have no metadata and activate the subscription normally.
    }
    await prisma.$transaction([
      prisma.payment.update({ where: { id: payment.id }, data: { status: 'Paid', paidAt: now, description: `${payment.description} - Manual payment received` } }),
      prisma.subscription.update({
        where: { id: subscription.id },
        data: targetSeatCount
          ? { seatCount: targetSeatCount }
          : { status: 'Active', startedAt: now, currentPeriodEnd: nextRenewal },
      }),
      prisma.company.update({
        where: { id: companyId },
        data: targetSeatCount
          ? { paidSeats: targetSeatCount }
          : { subscriptionStatus: 'Active', purchaseDate: now, renewalDate: nextRenewal },
      }),
    ]);

    revalidatePath('/superadmin');
    revalidatePath('/company-admin/subscriptions');
    revalidatePath('/company-admin/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to record manual payment:', error);
    return { success: false, error: 'Unable to record manual payment.' };
  }
}

export async function softDeleteCompany(companyId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    await prisma.company.update({
      where: { id: companyId },
      data: { subscriptionStatus: 'Deleted' }
    });
    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    return { success: true };
  } catch (error) {
    console.error('Failed to soft delete company:', error);
    return { success: false, error: 'Failed to delete company' };
  }
}

export async function restoreCompany(companyId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    await prisma.company.update({
      where: { id: companyId },
      data: { subscriptionStatus: 'Active' }
    });
    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    return { success: true };
  } catch (error) {
    console.error('Failed to restore company:', error);
    return { success: false, error: 'Failed to restore company' };
  }
}

export async function hardDeleteCompany(companyId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    console.warn(`Permanent delete blocked for company ${companyId}. Use soft delete until backup/export retention is implemented.`);
    return { success: false, error: 'Permanent delete is disabled for data safety. Use soft delete instead.' };
  } catch (error) {
    console.error('Failed to hard delete company:', error);
    return { success: false, error: 'Failed to permanently delete company' };
  }
}

export interface EditCompanyPayload {
  companyName: string;
  adminId?: string | null;
  adminName?: string;
  adminEmail?: string;
  adminPassword?: string;
  employeeCount: number;
  validityDays: number;
  plan: string;
  monthlySeatPrice: number;
}

export async function editCompany(companyId: string, payload: EditCompanyPayload) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const cleanCompanyName = String(payload.companyName || '').trim();
    const cleanAdminName = String(payload.adminName || '').trim();
    const cleanAdminEmail = String(payload.adminEmail || '').trim().toLowerCase();
    const cleanAdminPassword = String(payload.adminPassword || '');
    const safePlan = ['FREE', 'PRO', 'ENTERPRISE'].includes(String(payload.plan || '').toUpperCase())
      ? String(payload.plan).toUpperCase()
      : 'PRO';
    const seats = Math.max(1, Math.min(500, Math.round(Number(payload.employeeCount) || 1)));
    const days = Math.max(0, Math.min(3650, Math.round(Number(payload.validityDays) || 0)));
    const priceUsd = Number(payload.monthlySeatPrice);
    const unitAmount = Number.isFinite(priceUsd) && priceUsd >= 0 ? Math.round(priceUsd * 100) : 100;

    if (!cleanCompanyName) return { success: false, error: 'Company name is required.' };
    if (cleanAdminPassword && cleanAdminPassword.length < 6) {
      return { success: false, error: 'New password must be at least 6 characters.' };
    }

    // Check email collision if an admin user is being updated
    if (payload.adminId && cleanAdminEmail) {
      const existingEmailOwner = await prisma.user.findUnique({
        where: { email: cleanAdminEmail },
        select: { id: true },
      });
      if (existingEmailOwner && existingEmailOwner.id !== payload.adminId) {
        return { success: false, error: 'This admin email is already used by another account.' };
      }
    }

    const existingCompany = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!existingCompany) {
      return { success: false, error: 'Company not found.' };
    }

    const now = new Date();
    const endDate = new Date(now);
    endDate.setDate(endDate.getDate() + days);

    const isFreeTarget = safePlan === 'FREE';
    const nextStatus = isFreeTarget ? 'Free' : 'Active';
    const wasUnsubscribed =
      existingCompany.subscriptionStatus === 'Free' ||
      existingCompany.plan === 'FREE' ||
      !existingCompany.purchaseDate;
    const effectivePurchaseDate = isFreeTarget
      ? null
      : wasUnsubscribed
      ? now
      : existingCompany.purchaseDate || now;

    const latestSub = existingCompany.subscriptions[0];

    const ops: any[] = [
      prisma.company.update({
        where: { id: companyId },
        data: {
          name: cleanCompanyName,
          plan: safePlan,
          paidSeats: isFreeTarget ? 0 : seats,
          subscriptionStatus: nextStatus,
          purchaseDate: effectivePurchaseDate,
          renewalDate: isFreeTarget ? null : endDate,
          endDate: isFreeTarget ? null : endDate,
          ...(isFreeTarget ? {} : { trialEndsAt: null }),
        },
      }),
    ];

    if (latestSub) {
      ops.push(
        prisma.subscription.update({
          where: { id: latestSub.id },
          data: {
            plan: safePlan,
            seatCount: isFreeTarget ? 0 : seats,
            unitAmount,
            status: isFreeTarget ? 'Cancelled' : 'Active',
            startedAt: wasUnsubscribed || latestSub.status !== 'Active' ? now : latestSub.startedAt,
            currentPeriodEnd: isFreeTarget ? null : endDate,
            trialEndsAt: null,
          },
        })
      );
    } else if (!isFreeTarget) {
      ops.push(
        prisma.subscription.create({
          data: {
            id: crypto.randomUUID(),
            companyId,
            plan: safePlan,
            seatCount: seats,
            unitAmount,
            currency: 'usd',
            interval: 'month',
            status: 'Active',
            startedAt: now,
            currentPeriodEnd: endDate,
          },
        })
      );
    }

    if (payload.adminId) {
      const userUpdateData: { name?: string; email?: string; password?: string } = {};
      if (cleanAdminName) userUpdateData.name = cleanAdminName;
      if (cleanAdminEmail) userUpdateData.email = cleanAdminEmail;
      if (cleanAdminPassword) {
        userUpdateData.password = await bcrypt.hash(cleanAdminPassword, 10);
        const encryptedAdminPass = await encryptSetting(cleanAdminPassword);
        ops.push(
          prisma.setting.upsert({
            where: { key: `company_admin_pass_${companyId}` },
            update: { value: encryptedAdminPass },
            create: { key: `company_admin_pass_${companyId}`, value: encryptedAdminPass },
          })
        );
      }
      if (Object.keys(userUpdateData).length > 0) {
        ops.push(
          prisma.user.update({
            where: { id: payload.adminId },
            data: userUpdateData,
          })
        );
      }
    }

    await prisma.$transaction(ops);

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/dashboard');
    revalidatePath('/superadmin/users');
    revalidatePath('/company-admin');
    revalidatePath('/company-admin/employees');
    revalidatePath('/company-admin/subscriptions');
    revalidatePath('/company-admin/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to edit company:', error);
    return { success: false, error: 'Failed to update company details.' };
  }
}

export async function extendTrial(companyId: string, additionalDays: number = 7) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) return { success: false, error: 'Company not found' };

    const baseDate = company.trialEndsAt && company.trialEndsAt > new Date() ? company.trialEndsAt : new Date();
    const newTrialEndsAt = new Date(baseDate.getTime() + additionalDays * 24 * 60 * 60 * 1000);

    await prisma.$transaction([
      prisma.company.update({
        where: { id: companyId },
        data: {
          subscriptionStatus: 'Trialing',
          trialEndsAt: newTrialEndsAt,
          renewalDate: newTrialEndsAt,
        },
      }),
      prisma.subscription.updateMany({
        where: { companyId },
        data: {
          status: 'Trialing',
          trialEndsAt: newTrialEndsAt,
          currentPeriodEnd: newTrialEndsAt,
        },
      }),
    ]);

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    return { success: true, newTrialEndsAt };
  } catch (error) {
    console.error('Failed to extend trial:', error);
    return { success: false, error: 'Failed to extend trial' };
  }
}

export async function toggleFreezeCompany(companyId: string, freeze: boolean) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const newStatus = freeze ? 'Frozen' : 'Active';

    await prisma.$transaction([
      prisma.company.update({
        where: { id: companyId },
        data: { subscriptionStatus: newStatus },
      }),
      prisma.subscription.updateMany({
        where: { companyId },
        data: { status: freeze ? 'Past Due' : 'Active' },
      }),
    ]);

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/dashboard');
    return { success: true, status: newStatus };
  } catch (error) {
    console.error('Failed to toggle freeze status:', error);
    return { success: false, error: 'Failed to update status' };
  }
}

export async function updateWorkspaceOperations(
  companyId: string,
  payload: { plan: string; idleTimeoutMinutes: number; subscriptionStatus: string }
) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const allowedPlans = new Set(['FREE', 'PRO', 'ENTERPRISE']);
    const allowedStatuses = new Set(['Active', 'Frozen', 'Terminated']);
    const cleanPlan = allowedPlans.has(payload.plan) ? payload.plan : 'PRO';
    const cleanStatus = allowedStatuses.has(payload.subscriptionStatus) ? payload.subscriptionStatus : 'Active';
    const cleanIdle = Math.max(0, Math.min(60, Math.round(Number(payload.idleTimeoutMinutes) || 0)));

    await prisma.$transaction([
      prisma.company.update({
        where: { id: companyId },
        data: {
          plan: cleanPlan,
          idleTimeoutMinutes: cleanIdle,
          subscriptionStatus: cleanStatus,
        },
      }),
      prisma.subscription.updateMany({
        where: { companyId },
        data: {
          plan: cleanPlan,
          status: cleanStatus === 'Frozen' ? 'Past Due' : cleanStatus,
        },
      }),
    ]);

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/dashboard');
    revalidatePath('/superadmin/users');
    revalidatePath('/company-admin');
    revalidatePath('/company-admin/employees');
    revalidatePath('/company-admin/subscriptions');
    revalidatePath('/company-admin/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to update workspace operations:', error);
    return { success: false, error: 'Failed to update operational settings' };
  }
}

export async function forceStopCompanySessions(companyId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const openSessions = await prisma.timeEntry.findMany({
      where: {
        endTime: null,
        user: { companyId },
      },
      select: { id: true, startTime: true },
    });

    const now = new Date();
    await prisma.$transaction(
      openSessions.map((entry) => {
        const duration = Math.max(0, Math.floor((now.getTime() - new Date(entry.startTime).getTime()) / 1000));
        return prisma.timeEntry.update({
          where: { id: entry.id },
          data: { endTime: now, duration },
        });
      })
    );

    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/dashboard');
    return { success: true, stoppedCount: openSessions.length };
  } catch (error) {
    console.error('Failed to stop company sessions:', error);
    return { success: false, error: 'Failed to stop active sessions' };
  }
}

export async function generateAdminResetLink(userId: string, origin: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
    });
    if (!user || user.role === 'SUPERADMIN') {
      return { success: false, error: 'Client admin account not found.' };
    }

    const safeOrigin = /^https?:\/\/[^/\s]+$/i.test(origin)
      ? origin
      : process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://trackmycursor.com';

    const resetUrl = await createPasswordSetupUrl(user.id, safeOrigin);
    return { success: true, resetUrl, email: user.email };
  } catch (error) {
    console.error('Failed to generate reset link:', error);
    return { success: false, error: 'Failed to generate password reset link.' };
  }
}
