'use server';

import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { getCompanyAdminSession } from '@/lib/auth';
import { encryptSetting } from '@/lib/secure-settings';
import { isDemoProtectedEmail } from '@/lib/demo-workspace';

async function getSessionUser() {
  const session = await getCompanyAdminSession();
  if (!session?.user?.id) return null;

  return prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, role: true, companyId: true, password: true },
  });
}

export async function updateCompanyLogo(companyId: string, base64Image: string) {
  try {
    const user = await getSessionUser();
    if (!user || user.companyId !== companyId || (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN')) {
      return { error: 'Unauthorized' };
    }

    if (!base64Image.startsWith('data:image/') || base64Image.length > 700_000) {
      return { error: 'Please upload an image under 500 KB' };
    }

    await prisma.company.update({
      where: { id: user.companyId },
      data: { logoUrl: base64Image }
    });
    revalidatePath('/company-admin');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error) {
    console.error('Failed to update company logo:', error);
    return { error: 'Failed to update company logo' };
  }
}

export async function updateUserAvatar(userId: string, base64Image: string) {
  try {
    const user = await getSessionUser();
    if (!user || user.id !== userId) return { error: 'Unauthorized' };

    if (!base64Image.startsWith('data:image/') || base64Image.length > 700_000) {
      return { error: 'Please upload an image under 500 KB' };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: base64Image }
    });
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    revalidatePath('/company-admin');
    return { success: true };
  } catch (error) {
    console.error('Failed to update avatar:', error);
    return { error: 'Failed to update avatar' };
  }
}

export async function changePassword(userId: string, oldPass: string, newPass: string) {
  try {
    const user = await getSessionUser();
    if (!user || user.id !== userId) return { error: 'Unauthorized' };

    if (isDemoProtectedEmail(user.email)) {
      return { error: 'Password changes are disabled for the public demo account.' };
    }

    if (!newPass || newPass.length < 8) {
      return { error: 'New password must be at least 8 characters long' };
    }

    const isValid = await bcrypt.compare(oldPass, user.password);
    if (!isValid) return { error: 'Current password is incorrect' };

    const hashed = await bcrypt.hash(newPass, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashed }
    });

    if (user.role === 'ADMIN' && user.companyId) {
      const encrypted = await encryptSetting(newPass);
      await prisma.setting.upsert({
        where: { key: `company_admin_pass_${user.companyId}` },
        update: { value: encrypted },
        create: { key: `company_admin_pass_${user.companyId}`, value: encrypted },
      });
    }
    
    return { success: true };
  } catch (error) {
    console.error('Failed to change password:', error);
    return { error: 'Failed to change password' };
  }
}

export async function updateUserName(userId: string, name: string) {
  try {
    const user = await getSessionUser();
    if (!user || user.id !== userId) return { error: 'Unauthorized' };

    const trimmed = (name || '').trim();
    if (!trimmed) return { error: 'Name cannot be empty' };

    await prisma.user.update({
      where: { id: userId },
      data: { name: trimmed },
    });
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    revalidatePath('/company-admin');
    return { success: true };
  } catch (error) {
    console.error('Failed to update name:', error);
    return { error: 'Failed to update name' };
  }
}

export async function removeUserAvatar(userId: string) {
  try {
    const user = await getSessionUser();
    if (!user || user.id !== userId) return { error: 'Unauthorized' };

    await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null },
    });
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to remove avatar:', error);
    return { error: 'Failed to remove avatar' };
  }
}
