'use server';

import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';
import { seedDemoWorkspaceInternal } from '@/lib/demo-workspace';
import { revalidatePath } from 'next/cache';

const TEST_DEALMIRROR_CODE = 'DM1-TEST-LIVE-9999';

export async function resetAndSeedDemoWorkspace() {
  const superadmin = await getSuperadminUser();
  if (!superadmin) {
    return { success: false, error: 'Unauthorized: Superadmin access required.' };
  }

  try {
    const summary = await seedDemoWorkspaceInternal();

    revalidatePath('/company-admin');
    revalidatePath('/company-admin/employees');
    revalidatePath('/company-admin/timesheets');
    revalidatePath('/company-admin/screenshots');
    revalidatePath('/company-admin/apps');
    revalidatePath('/company-admin/reports');
    revalidatePath('/company-admin/subscriptions');
    revalidatePath('/dashboard');

    return {
      success: true,
      summary,
    };
  } catch (error) {
    console.error('Failed to reset and seed demo workspace:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to reset demo workspace.',
    };
  }
}

export async function cleanupDealMirrorTestCode() {
  const superadmin = await getSuperadminUser();
  if (!superadmin) {
    return { success: false, error: 'Unauthorized: Superadmin access required.' };
  }

  try {
    const codeRecord = await prisma.redemptionCode.findUnique({
      where: { code: TEST_DEALMIRROR_CODE },
    });

    let deletedCompanyName: string | null = null;

    if (codeRecord?.companyId) {
      const testCompanyId = codeRecord.companyId;
      const testCompany = await prisma.company.findUnique({
        where: { id: testCompanyId },
        select: { id: true, name: true },
      });

      if (testCompany) {
        const users = await prisma.user.findMany({
          where: { companyId: testCompanyId },
          select: { id: true },
        });
        const userIds = users.map((u) => u.id);

        if (userIds.length > 0) {
          await prisma.screenshot.deleteMany({ where: { userId: { in: userIds } } });
          await prisma.activityLog.deleteMany({ where: { userId: { in: userIds } } });
          await prisma.timeEntry.deleteMany({ where: { userId: { in: userIds } } });
          await prisma.passwordResetToken.deleteMany({ where: { userId: { in: userIds } } });
        }
        await prisma.project.deleteMany({ where: { companyId: testCompanyId } });
        await prisma.payment.deleteMany({ where: { companyId: testCompanyId } });
        await prisma.subscription.deleteMany({ where: { companyId: testCompanyId } });
        await prisma.user.deleteMany({ where: { companyId: testCompanyId } });
        await prisma.company.delete({ where: { id: testCompanyId } });
        deletedCompanyName = testCompany.name;
      }
    }

    if (codeRecord) {
      await prisma.redemptionCode.delete({ where: { id: codeRecord.id } });
    }

    revalidatePath('/superadmin/dealmirror');
    revalidatePath('/superadmin/tenants');
    revalidatePath('/superadmin/purchases');

    return {
      success: true,
      message: codeRecord
        ? `Removed test code ${TEST_DEALMIRROR_CODE}${deletedCompanyName ? ` and test workspace "${deletedCompanyName}"` : ''}.`
        : `Test code ${TEST_DEALMIRROR_CODE} was already removed.`,
    };
  } catch (error) {
    console.error('Failed to cleanup DealMirror test code:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to cleanup test code.',
    };
  }
}
