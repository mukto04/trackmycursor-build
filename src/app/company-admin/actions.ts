'use server';

import { prisma } from '@/lib/prisma';
import { getCompanyAdminSession } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { sendWelcomeEmail, sendPasswordResetEmail } from '@/lib/email';
import { runInBackground } from '@/lib/worker-request';
import { assignEmployeeDepartment } from '@/lib/company-departments';

async function getAdminContext() {
  const session = await getCompanyAdminSession();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      companyId: true,
      company: { select: { name: true, paidSeats: true } },
    },
  });

  if (!user?.companyId || (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN')) return null;
  return user;
}

function normalizeEmail(email: string) {
  return String(email || '').trim().toLowerCase();
}

export async function addEmployee(
  companyId: string,
  name: string,
  email: string,
  pass: string,
  departmentId?: string
) {
  try {
    const admin = await getAdminContext();
    if (!admin || admin.companyId !== companyId) return { success: false, error: 'Unauthorized' };

    const cleanName = String(name || '').trim();
    const cleanEmail = normalizeEmail(email);
    const cleanPass = String(pass || '');

    if (!cleanName || !cleanEmail || cleanPass.length < 6) {
      return { success: false, error: 'Name, email and a 6+ character password are required' };
    }

    const seatLimit = admin.company?.paidSeats || 0;
    if (seatLimit <= 0) {
      return {
        success: false,
        requiresSubscription: true,
        error: 'A subscription is required to add team members. Please choose a plan in Subscriptions.',
      };
    }

    const usedSeats = await prisma.user.count({
      where: { companyId: admin.companyId, role: 'EMPLOYEE' },
    });
    if (usedSeats >= seatLimit) {
      return {
        success: false,
        requiresSubscription: true,
        error: `Seat limit reached. Your current plan allows ${seatLimit} user${seatLimit > 1 ? 's' : ''}. Please add more seats in Subscriptions.`,
      };
    }

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { company: { select: { subscriptionStatus: true } } },
    });
    if (existing) {
      const canReclaimFromInactiveCompany =
        existing.role === 'EMPLOYEE' &&
        ['Deleted', 'Terminated', 'Expired'].includes(existing.company?.subscriptionStatus || '');

      if (!canReclaimFromInactiveCompany) {
        return { success: false, error: 'Email already exists' };
      }

      await prisma.$transaction([
        prisma.screenshot.deleteMany({ where: { userId: existing.id } }),
        prisma.activityLog.deleteMany({ where: { userId: existing.id } }),
        prisma.timeEntry.deleteMany({ where: { userId: existing.id } }),
        prisma.passwordResetToken.deleteMany({ where: { userId: existing.id } }),
        prisma.setting.deleteMany({ where: { key: `user_tracker_prefs_${existing.id}` } }),
        prisma.user.delete({ where: { id: existing.id } }),
      ]);
    }

    const bcrypt = (await import('bcryptjs')).default;
    const hashedPassword = await bcrypt.hash(cleanPass, 10);

    const newUser = await prisma.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        role: 'EMPLOYEE',
        companyId: admin.companyId,
      },
    });

    if (departmentId && String(departmentId).trim()) {
      await assignEmployeeDepartment(admin.companyId, newUser.id, String(departmentId).trim());
    }

    const loginUrl = process.env.NEXTAUTH_URL || 'https://trackmycursor.com';
    runInBackground(sendWelcomeEmail({
      to: cleanEmail,
      employeeName: cleanName,
      companyName: admin.company?.name || 'Your Company',
      loginUrl,
      password: cleanPass,
    }).catch(console.error));

    revalidatePath('/company-admin');
    revalidatePath('/company-admin/employees');
    return { success: true, user: newUser };
  } catch (error) {
    console.error('Error adding employee:', error);
    return { success: false, error: 'Internal server error' };
  }
}

export async function updateIdleTimeout(companyId: string, minutes: number) {
  try {
    const admin = await getAdminContext();
    if (!admin || admin.companyId !== companyId) return { success: false, error: 'Unauthorized' };

    const safeMinutes = Math.max(0, Math.min(120, Math.round(Number(minutes) || 0)));
    await prisma.company.update({
      where: { id: admin.companyId },
      data: { idleTimeoutMinutes: safeMinutes },
    });
    revalidatePath('/company-admin');
    revalidatePath('/company-admin/settings');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    return { success: true };
  } catch (error) {
    console.error('Error updating timeout:', error);
    return { success: false, error: 'Internal server error' };
  }
}

export async function updateDailyTarget(
  companyId: string,
  hours: number,
  alertsEnabled: boolean,
  alertSendTime?: string,
  alertTzOffset?: number,
  alertTimeZone?: string,
  workStartTime?: string,
  workEndTime?: string
) {
  try {
    const admin = await getAdminContext();
    if (!admin || admin.companyId !== companyId) return { success: false, error: 'Unauthorized' };

    const safeHours = Math.max(0.5, Math.min(24, Math.round((Number(hours) || 8) * 100) / 100));
    await prisma.company.update({
      where: { id: admin.companyId },
      data: {
        dailyTargetHours: safeHours,
        targetAlertsEnabled: Boolean(alertsEnabled),
      },
    });
    if (
      alertSendTime !== undefined ||
      alertTzOffset !== undefined ||
      alertTimeZone !== undefined ||
      workStartTime !== undefined ||
      workEndTime !== undefined
    ) {
      const { saveCompanyAlertSchedule } = await import('@/lib/target-alert-schedule');
      await saveCompanyAlertSchedule(admin.companyId, {
        sendTime: alertSendTime,
        workStartTime,
        workEndTime,
        tzOffsetMinutes: alertTzOffset,
        timeZone: alertTimeZone,
      });
    }
    revalidatePath('/company-admin');
    revalidatePath('/company-admin/settings');
    revalidatePath('/company-admin/reports');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/timesheets');
    return { success: true };
  } catch (error) {
    console.error('Error updating daily target:', error);
    return { success: false, error: 'Internal server error' };
  }
}

export async function addProject(companyId: string, name: string, description: string) {
  try {
    const admin = await getAdminContext();
    if (!admin || admin.companyId !== companyId) return { success: false, error: 'Unauthorized' };

    const cleanName = String(name || '').trim();
    const cleanDescription = String(description || '').trim();
    if (!cleanName || cleanName.length > 80) {
      return { success: false, error: 'Project name is required and must be 80 characters or less' };
    }

    await prisma.project.create({
      data: {
        name: cleanName,
        description: cleanDescription,
        companyId: admin.companyId,
      },
    });

    revalidatePath('/company-admin');
    revalidatePath('/company-admin/settings');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to add project:', error);
    return { success: false, error: 'Internal error' };
  }
}

export async function editProject(companyId: string, projectId: string, name: string, description: string) {
  try {
    const admin = await getAdminContext();
    if (!admin || (admin.role !== 'SUPERADMIN' && admin.companyId !== companyId)) {
      return { success: false, error: 'Unauthorized' };
    }

    const cleanName = String(name || '').trim();
    const cleanDescription = String(description || '').trim();
    if (!cleanName || cleanName.length > 80) {
      return { success: false, error: 'Project name is required and must be 80 characters or less' };
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, companyId },
    });
    if (!project) return { success: false, error: 'Project not found' };

    await prisma.project.update({
      where: { id: projectId },
      data: {
        name: cleanName,
        description: cleanDescription,
      },
    });

    revalidatePath('/company-admin');
    revalidatePath('/company-admin/settings');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to edit project:', error);
    return { success: false, error: 'Failed to update project' };
  }
}

export async function deleteProject(companyId: string, projectId: string) {
  try {
    const admin = await getAdminContext();
    if (!admin || (admin.role !== 'SUPERADMIN' && admin.companyId !== companyId)) {
      return { success: false, error: 'Unauthorized' };
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, companyId },
      include: { _count: { select: { timeEntries: true } } },
    });
    if (!project) return { success: false, error: 'Project not found' };

    // Unbind any time entries referencing this project so tracked work logs are preserved safely
    if (project._count.timeEntries > 0) {
      await prisma.timeEntry.updateMany({
        where: { projectId: projectId },
        data: { projectId: null },
      });
    }

    await prisma.project.delete({
      where: { id: projectId },
    });

    revalidatePath('/company-admin');
    revalidatePath('/company-admin/settings');
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to delete project:', error);
    return { success: false, error: 'Failed to delete project' };
  }
}

export async function resetEmployeePassword(userId: string, newPassword: string) {
  try {
    const admin = await getAdminContext();
    if (!admin) return { success: false, error: 'Unauthorized' };

    const cleanPassword = String(newPassword || '');
    if (cleanPassword.length < 8) {
      return { success: false, error: 'New password must be at least 8 characters long' };
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { company: true },
    });
    if (!targetUser || targetUser.companyId !== admin.companyId || targetUser.role !== 'EMPLOYEE') {
      return { success: false, error: 'Employee not found' };
    }

    const { isDemoProtectedEmail } = await import('@/lib/demo-workspace');
    if (isDemoProtectedEmail(targetUser.email)) {
      return { success: false, error: 'Password changes are disabled for the public demo employee account.' };
    }

    const bcrypt = (await import('bcryptjs')).default;
    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    const user = await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
      include: { company: true },
    });

    const loginUrl = process.env.NEXTAUTH_URL || 'https://trackmycursor.com';
    runInBackground(sendPasswordResetEmail({
      to: user.email,
      employeeName: user.name || user.email,
      companyName: user.company?.name || 'Your Company',
      loginUrl,
      newPassword: cleanPassword,
    }).catch(console.error));

    revalidatePath('/company-admin/employees');
    return { success: true };
  } catch (error) {
    console.error('Failed to reset password:', error);
    return { success: false, error: 'Failed to reset password' };
  }
}
