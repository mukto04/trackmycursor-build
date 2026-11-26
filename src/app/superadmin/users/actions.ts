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
