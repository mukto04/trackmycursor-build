'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { getSuperadminUser } from '@/lib/superadmin';
import { activateTrialRequest, TRIAL_AUTO_APPROVE_KEY } from '@/lib/trial-approval';

async function ensureSuperadmin() {
  const user = await getSuperadminUser();
  if (!user) return { success: false as const, error: 'Unauthorized. Superadmin session required.' };
  return null;
}

export async function setTrialAutoApprove(enabled: boolean) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    await prisma.setting.upsert({
      where: { key: TRIAL_AUTO_APPROVE_KEY },
      update: { value: enabled ? 'true' : 'false' },
      create: { key: TRIAL_AUTO_APPROVE_KEY, value: enabled ? 'true' : 'false' },
    });

    revalidatePath('/superadmin/trials');
    return { success: true as const, autoApprove: enabled };
  } catch (error) {
    console.error('Failed to update trial auto-approve setting:', error);
    return { success: false as const, error: 'Failed to update approval mode.' };
  }
}

export async function approveTrialRequest(requestId: string) {
  try {
    const unauthorized = await ensureSuperadmin();
    if (unauthorized) return unauthorized;

    const result = await activateTrialRequest(requestId);
    if (!result.success) return result;

    revalidatePath('/superadmin');
    revalidatePath('/superadmin/trials');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/users');

    return result;
  } catch (error) {
    console.error('Failed to approve trial request:', error);
    return { success: false as const, error: 'Failed to approve trial request: ' + String(error) };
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
    return { success: false, error: 'Failed to reject trial request: ' + String(error) };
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
    return { success: false, error: 'Failed to delete trial request: ' + String(error) };
  }
}
