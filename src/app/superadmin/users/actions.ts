'use server';

import { prisma } from '@/lib/prisma';
import { requireSuperadmin } from '@/lib/superadmin';
import { revalidatePath } from 'next/cache';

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

    // If this is the company admin and the company only has this user, delete the company
    const totalUsersInCompany = await prisma.user.count({ where: { companyId: user.companyId } });
    if (totalUsersInCompany <= 1) {
      await prisma.company.delete({ where: { id: user.companyId } });
    } else {
      await prisma.user.delete({ where: { id: userId } });
    }

    revalidatePath('/superadmin/users');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to delete registered user:', error);
    return { success: false, error: error?.message || 'Failed to delete user' };
  }
}
