import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { encryptSetting } from '@/lib/secure-settings';
import { sendTrialApprovalEmail } from '@/lib/email';

export const TRIAL_AUTO_APPROVE_KEY = 'trial_auto_approve';

export async function isTrialAutoApproveEnabled(): Promise<boolean> {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: TRIAL_AUTO_APPROVE_KEY },
      select: { value: true },
    });
    return setting?.value === 'true';
  } catch (err) {
    console.error('Failed to read trial_auto_approve setting:', err);
    return false;
  }
}

export async function activateTrialRequest(requestId: string) {
  const request = await prisma.trialRequest.findUnique({
    where: { id: requestId },
  });

  if (!request) {
    return { success: false as const, error: 'Trial request not found.' };
  }

  if (request.status === 'APPROVED') {
    return { success: false as const, error: 'This trial request has already been approved.' };
  }

  const cleanEmail = request.adminEmail.trim().toLowerCase();
  const cleanCompany = request.companyName.trim();
  const seatCount = Math.max(1, request.seatCount || 10);

  const existingUser = await prisma.user.findUnique({
    where: { email: cleanEmail },
    include: { company: true },
  });

  const now = new Date();
  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 14);

  let targetCompanyId: string;
  let targetCompanyName = cleanCompany;
  let plainPassword: string | undefined = undefined;

  if (existingUser) {
    targetCompanyId = existingUser.companyId;
    targetCompanyName = existingUser.company?.name || cleanCompany;

    await prisma.company.update({
      where: { id: targetCompanyId },
      data: {
        plan: 'PRO',
        paidSeats: seatCount,
        subscriptionStatus: 'Trialing',
        purchaseDate: now,
        renewalDate: trialEndsAt,
        endDate: trialEndsAt,
        trialEndsAt: trialEndsAt,
        whatsappNumber: request.whatsappNumber || existingUser.company?.whatsappNumber,
      },
    });

    const subscriptionId = crypto.randomUUID();
    await prisma.subscription.create({
      data: {
        id: subscriptionId,
        companyId: targetCompanyId,
        plan: 'PRO',
        seatCount: seatCount,
        unitAmount: 100,
        currency: 'usd',
        interval: 'month',
        status: 'Trialing',
        startedAt: now,
        trialEndsAt: trialEndsAt,
      },
    });
  } else {
    plainPassword = 'Trial#' + crypto.randomBytes(4).toString('hex') + '!';
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const subscriptionId = crypto.randomUUID();

    const company = await prisma.company.create({
      data: {
        name: cleanCompany,
        plan: 'PRO',
        paidSeats: seatCount,
        subscriptionStatus: 'Trialing',
        whatsappNumber: request.whatsappNumber,
        purchaseDate: now,
        trialEndsAt: trialEndsAt,
        subscriptions: {
          create: {
            id: subscriptionId,
            plan: 'PRO',
            seatCount: seatCount,
            unitAmount: 100,
            currency: 'usd',
            interval: 'month',
            status: 'Trialing',
            startedAt: now,
            trialEndsAt: trialEndsAt,
          },
        },
        users: {
          create: {
            email: cleanEmail,
            name: `${cleanCompany} Admin`,
            password: hashedPassword,
            role: 'ADMIN',
            whatsappNumber: request.whatsappNumber,
          },
        },
      },
    });
    targetCompanyId = company.id;

    const encryptedAdminPass = await encryptSetting(plainPassword);
    await prisma.setting.upsert({
      where: { key: `company_admin_pass_${company.id}` },
      update: { value: encryptedAdminPass },
      create: { key: `company_admin_pass_${company.id}`, value: encryptedAdminPass },
    });
  }

  await prisma.trialRequest.update({
    where: { id: requestId },
    data: {
      status: 'APPROVED',
      approvedAt: now,
      companyId: targetCompanyId,
    },
  });

  const appUrl = process.env.NEXTAUTH_URL || 'https://trackmycursor.com';
  try {
    await sendTrialApprovalEmail({
      to: cleanEmail,
      companyName: targetCompanyName,
      seatCount,
      trialDays: 14,
      loginUrl: `${appUrl}/login`,
      tempPassword: plainPassword,
    });
  } catch (mailErr) {
    console.warn('Could not send approval email:', mailErr);
  }

  return {
    success: true as const,
    companyId: targetCompanyId,
    companyName: targetCompanyName,
    adminEmail: cleanEmail,
    tempPassword: plainPassword,
    message: existingUser
      ? `Trial approved! Upgraded ${targetCompanyName} to 14-day PRO trial (${seatCount} seats).`
      : `Trial approved! Workspace created with ${seatCount} seats for 14 days.`,
  };
}
