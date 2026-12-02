'use server';

import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';
import { revalidatePath } from 'next/cache';

async function requireSuperadmin() {
  const user = await getSuperadminUser();
  if (!user) return { success: false as const, error: 'Unauthorized' };
  return null;
}

export async function refundDealMirrorCode(codeId: string) {
  try {
    const unauthorized = await requireSuperadmin();
    if (unauthorized) return unauthorized;

    const record = await prisma.redemptionCode.findUnique({ where: { id: codeId } });
    if (!record || !record.isRedeemed) {
      return { success: false, error: 'Only redeemed codes can be marked as refunded.' };
    }

    if (record.companyId) {
      await prisma.$transaction([
        prisma.company.update({
          where: { id: record.companyId },
          data: { subscriptionStatus: 'Frozen' },
        }),
        prisma.subscription.updateMany({
          where: { companyId: record.companyId },
          data: { status: 'Frozen' },
        }),
        prisma.payment.updateMany({
          where: { companyId: record.companyId, description: { contains: record.code } },
          data: { status: 'Refunded' },
        }),
      ]);
    }

    revalidatePath('/superadmin/dealmirror');
    revalidatePath('/superadmin/appsumo');
    revalidatePath('/superadmin/dealfuel');
    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/purchases');
    return { success: true };
  } catch (err) {
    console.error('Failed to refund DealMirror code:', err);
    return { success: false, error: 'Failed to mark code as refunded.' };
  }
}

export async function restoreDealMirrorCode(codeId: string) {
  try {
    const unauthorized = await requireSuperadmin();
    if (unauthorized) return unauthorized;

    const record = await prisma.redemptionCode.findUnique({ where: { id: codeId } });
    if (!record || !record.isRedeemed || !record.companyId) {
      return { success: false, error: 'Invalid code or missing workspace.' };
    }

    await prisma.$transaction([
      prisma.company.update({
        where: { id: record.companyId },
        data: { subscriptionStatus: 'Active' },
      }),
      prisma.subscription.updateMany({
        where: { companyId: record.companyId },
        data: { status: 'Active' },
      }),
      prisma.payment.updateMany({
        where: { companyId: record.companyId, description: { contains: record.code } },
        data: { status: 'Paid' },
      }),
    ]);

    revalidatePath('/superadmin/dealmirror');
    revalidatePath('/superadmin/appsumo');
    revalidatePath('/superadmin/dealfuel');
    revalidatePath('/superadmin');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/purchases');
    return { success: true };
  } catch (err) {
    console.error('Failed to restore DealMirror code:', err);
    return { success: false, error: 'Failed to restore workspace.' };
  }
}
