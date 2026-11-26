'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { getSuperadminUser } from '@/lib/superadmin';
import { encryptSetting } from '@/lib/secure-settings';
import { sendTrialApprovalEmail } from '@/lib/email';

async function ensureSuperadmin() {
  const user = await getSuperadminUser();
  if (!user) return { success: false as const, error: 'Unauthorized. Superadmin session required.' };
  return null;
}

export async function approveTrialRequest(requestId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const request = await prisma.trialRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return { success: false, error: 'Trial request not found.' };
    }

    if (request.status === 'APPROVED') {
      return { success: false, error: 'This trial request has already been approved.' };
    }

    const cleanEmail = request.adminEmail.trim().toLowerCase();
    const cleanCompany = request.companyName.trim();
    const seatCount = Math.max(1, request.seatCount || 10);

    // Check if user already registered on the website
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
      // User registered on the website! Seamlessly activate 14-day Free Trial on their existing company workspace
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
      // Fallback: If user had not registered yet, generate temporary credentials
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
              unitAmount: 100, // $1/seat nominal price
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

      // Store encrypted password for superadmin recovery
      const encryptedAdminPass = await encryptSetting(plainPassword);
      await prisma.setting.upsert({
        where: { key: `company_admin_pass_${company.id}` },
        update: { value: encryptedAdminPass },
        create: { key: `company_admin_pass_${company.id}`, value: encryptedAdminPass },
      });
    }

    // Update TrialRequest
    await prisma.trialRequest.update({
      where: { id: requestId },
      data: {
        status: 'APPROVED',
        approvedAt: now,
        companyId: targetCompanyId,
      },
    });

    // Send Welcome / Trial Approval Email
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

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/trials');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/users');

    return {
      success: true,
      companyId: targetCompanyId,
      companyName: targetCompanyName,
      adminEmail: cleanEmail,
      tempPassword: plainPassword,
      message: existingUser
        ? `Trial approved! Upgraded ${targetCompanyName} to 14-day PRO trial (${seatCount} seats).`
        : `Trial approved! Workspace created with ${seatCount} seats for 14 days.`,
    };
  } catch (error) {
    console.error('Failed to approve trial request:', error);
    return { success: false, error: 'Failed to approve trial request: ' + String(error) };
  }
}

export async function rejectTrialRequest(requestId: string, notes?: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const request = await prisma.trialRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return { success: false, error: 'Trial request not found.' };
    }

    await prisma.trialRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        rejectedAt: new Date(),
        notes: notes || null,
      },
    });

    revalidatePath('/superadmin/trials');
    return { success: true, message: 'Trial request rejected.' };
  } catch (error) {
    console.error('Failed to reject trial request:', error);
    return { success: false, error: 'Failed to reject trial request.' };
  }
}

export async function deleteTrialRequest(requestId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    await prisma.trialRequest.delete({
      where: { id: requestId },
    });

    revalidatePath('/superadmin/trials');
    return { success: true, message: 'Trial request deleted.' };
  } catch (error) {
    console.error('Failed to delete trial request:', error);
    return { success: false, error: 'Failed to delete trial request.' };
  }
}
