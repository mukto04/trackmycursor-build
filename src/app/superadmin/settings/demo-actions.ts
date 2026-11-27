'use server';

import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { revalidatePath } from 'next/cache';

const DEMO_ADMIN_EMAIL = 'trackmycursor@gmail.com';
const TEST_DEALMIRROR_CODE = 'DM1-TEST-LIVE-9999';

const DEMO_PROJECTS = [
  { name: 'Core API v2', description: 'High-throughput backend microservices & webhooks' },
  { name: 'Mobile Checkout', description: 'iOS & Android streamlined payment flow' },
  { name: 'Design System', description: 'Unified Figma tokens & React UI kit' },
  { name: 'Client Portal', description: 'Customer analytics & self-serve workspace' },
  { name: 'QA Automation', description: 'End-to-end Playwright & regression pipelines' },
];

const DEMO_EMPLOYEES = [
  {
    name: 'Sarah Chen',
    email: 'sarah.chen@demo.trackmycursor.com',
    projectIdx: 0,
    liveToday: true,
    memo: 'Optimizing PostgreSQL query indexes & webhook retries',
    apps: [
      { name: 'VS Code', weight: 46 },
      { name: 'Google Chrome', weight: 24 },
      { name: 'Postman', weight: 16 },
      { name: 'Slack', weight: 14 },
    ],
    baseScore: 91,
  },
  {
    name: 'Marcus Rivera',
    email: 'marcus.rivera@demo.trackmycursor.com',
    projectIdx: 1,
    liveToday: true,
    memo: 'Polishing Apple Pay & responsive checkout screens',
    apps: [
      { name: 'VS Code', weight: 42 },
      { name: 'Google Chrome', weight: 28 },
      { name: 'Terminal', weight: 16 },
      { name: 'Slack', weight: 14 },
    ],
    baseScore: 87,
  },
  {
    name: 'Elena Rostova',
    email: 'elena.rostova@demo.trackmycursor.com',
    projectIdx: 2,
    liveToday: true,
    memo: 'Updating dark-mode component variants in Figma',
    apps: [
      { name: 'Figma', weight: 52 },
      { name: 'Google Chrome', weight: 22 },
      { name: 'Notion', weight: 14 },
      { name: 'Slack', weight: 12 },
    ],
    baseScore: 89,
  },
  {
    name: 'David Kim',
    email: 'david.kim@demo.trackmycursor.com',
    projectIdx: 3,
    liveToday: false,
    memo: 'Building exportable CSV & PDF client reports',
    apps: [
      { name: 'VS Code', weight: 44 },
      { name: 'Google Chrome', weight: 26 },
      { name: 'Linear', weight: 16 },
      { name: 'Slack', weight: 14 },
    ],
    baseScore: 83,
  },
  {
    name: 'Aria Patel',
    email: 'aria.patel@demo.trackmycursor.com',
    projectIdx: 4,
    liveToday: true,
    memo: 'Running automated checkout & billing regression suite',
    apps: [
      { name: 'VS Code', weight: 38 },
      { name: 'Google Chrome', weight: 32 },
      { name: 'Terminal', weight: 18 },
      { name: 'Slack', weight: 12 },
    ],
    baseScore: 93,
  },
  {
    name: "Liam O'Connor",
    email: 'liam.oconnor@demo.trackmycursor.com',
    projectIdx: 0,
    liveToday: false,
    memo: 'Cloudflare edge caching & deployment pipeline checks',
    apps: [
      { name: 'Terminal', weight: 40 },
      { name: 'VS Code', weight: 28 },
      { name: 'Google Chrome', weight: 20 },
      { name: 'Slack', weight: 12 },
    ],
    baseScore: 85,
  },
];

const DEMO_SCREENSHOT_IMAGES = [
  '/images/hero-dashboard.jpg',
  '/images/hero-desktop-widget.jpg',
  '/images/hero-dual-screen.jpg',
];

export async function resetAndSeedDemoWorkspace() {
  const superadmin = await getSuperadminUser();
  if (!superadmin) {
    return { success: false, error: 'Unauthorized: Superadmin access required.' };
  }

  try {
    const demoAdmin = await prisma.user.findUnique({
      where: { email: DEMO_ADMIN_EMAIL },
      include: { company: true },
    });

    if (!demoAdmin) {
      return {
        success: false,
        error: `Account "${DEMO_ADMIN_EMAIL}" was not found in the database.`,
      };
    }

    const companyId = demoAdmin.companyId;

    // 1. Wipe ONLY operational data belonging to trackmycursor@gmail.com's company
    const existingUsers = await prisma.user.findMany({
      where: { companyId },
      select: { id: true },
    });
    const existingUserIds = existingUsers.map((u) => u.id);

    if (existingUserIds.length > 0) {
      await prisma.screenshot.deleteMany({ where: { userId: { in: existingUserIds } } });
      await prisma.activityLog.deleteMany({ where: { userId: { in: existingUserIds } } });
      await prisma.timeEntry.deleteMany({ where: { userId: { in: existingUserIds } } });
      await prisma.passwordResetToken.deleteMany({ where: { userId: { in: existingUserIds } } });
    }

    await prisma.project.deleteMany({ where: { companyId } });
    await prisma.user.deleteMany({
      where: { companyId, id: { not: demoAdmin.id } },
    });
    await prisma.payment.deleteMany({ where: { companyId } });
    await prisma.subscription.deleteMany({ where: { companyId } });

    // 2. Update company profile & active Pro subscription for a clean demo experience
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await prisma.company.update({
      where: { id: companyId },
      data: {
        name: 'TrackMyCursor Demo',
        plan: 'PRO',
        paidSeats: 15,
        subscriptionStatus: 'Active',
        dailyTargetHours: 8,
        idleTimeoutMinutes: 10,
        purchaseDate: thirtyDaysAgo,
        renewalDate: thirtyDaysAhead,
        endDate: thirtyDaysAhead,
      },
    });

    await prisma.user.update({
      where: { id: demoAdmin.id },
      data: {
        name: 'TrackMyCursor Demo Admin',
        screenshotsEnabled: true,
      },
    });

    const subscription = await prisma.subscription.create({
      data: {
        id: `sub_${crypto.randomUUID().replace(/-/g, '')}`,
        companyId,
        plan: 'PRO',
        seatCount: 15,
        unitAmount: 100,
        currency: 'usd',
        interval: 'month',
        status: 'Active',
        paymentMethodLabel: 'Visa ending in 4242',
        currentPeriodEnd: thirtyDaysAhead,
      },
    });

    await prisma.payment.createMany({
      data: [
        {
          id: `pay_${crypto.randomUUID().replace(/-/g, '')}`,
          companyId,
          subscriptionId: subscription.id,
          amount: 1500,
          currency: 'usd',
          status: 'Paid',
          description: 'TrackMyCursor Pro Plan (15 Seats)',
          paidAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
          createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          id: `pay_${crypto.randomUUID().replace(/-/g, '')}`,
          companyId,
          subscriptionId: subscription.id,
          amount: 1500,
          currency: 'usd',
          status: 'Paid',
          description: 'TrackMyCursor Pro Plan (15 Seats)',
          paidAt: thirtyDaysAgo,
          createdAt: thirtyDaysAgo,
        },
      ],
    });

    // 3. Create 5 realistic demo projects
    const createdProjects: Array<{ id: string; name: string }> = [];
    for (const proj of DEMO_PROJECTS) {
      const p = await prisma.project.create({
        data: {
          name: proj.name,
          description: proj.description,
          companyId,
        },
      });
      createdProjects.push(p);
    }

    // 4. Create 6 realistic demo employees
    const demoPasswordHash = await bcrypt.hash('DemoUser123!', 8);
    const createdEmployees: Array<{ id: string; spec: (typeof DEMO_EMPLOYEES)[number] }> = [];
    for (const spec of DEMO_EMPLOYEES) {
      // Remove any stray user with same demo email if it existed elsewhere
      await prisma.user.deleteMany({ where: { email: spec.email } });
      const emp = await prisma.user.create({
        data: {
          name: spec.name,
          email: spec.email,
          password: demoPasswordHash,
          role: 'EMPLOYEE',
          screenshotsEnabled: true,
          companyId,
        },
      });
      createdEmployees.push({ id: emp.id, spec });
    }

    // 5. Generate 7 days of realistic TimeEntries, ActivityLogs & Screenshots
    const timeEntriesData: Array<{
      userId: string;
      projectId: string;
      startTime: Date;
      endTime: Date | null;
      duration: number | null;
      description: string;
    }> = [];

    const activityLogsData: Array<{
      userId: string;
      productivityScore: number;
      activeApps: string;
      createdAt: Date;
    }> = [];

    const screenshotsData: Array<{
      userId: string;
      imageUrl: string;
      activityScore: number;
      createdAt: Date;
    }> = [];

    const startOfTodayMs = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    ).getTime();

    const makeAppsJson = (
      apps: Array<{ name: string; weight: number }>,
      intervalSecs: number
    ) =>
      JSON.stringify(
        apps.map((a) => ({
          name: a.name,
          duration: Math.max(10, Math.round((intervalSecs * a.weight) / 100)),
        }))
      );

    for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
      const dayBaseMs = startOfTodayMs - dayOffset * 24 * 60 * 60 * 1000;
      const isToday = dayOffset === 0;

      createdEmployees.forEach(({ id: empId, spec }, empIndex) => {
        const projectId = createdProjects[spec.projectIdx].id;

        if (!isToday) {
          // Past days: Morning session (4h) + Afternoon session (3h–4h)
          const morningStart = new Date(dayBaseMs + (9 * 60 + empIndex * 7) * 60_000);
          const morningDuration = (3.5 + ((dayOffset + empIndex) % 3) * 0.35) * 3600;
          const morningEnd = new Date(morningStart.getTime() + morningDuration * 1000);

          const afternoonStart = new Date(morningEnd.getTime() + 45 * 60_000);
          const afternoonDuration = (3.0 + ((dayOffset * 2 + empIndex) % 3) * 0.4) * 3600;
          const afternoonEnd = new Date(afternoonStart.getTime() + afternoonDuration * 1000);

          timeEntriesData.push(
            {
              userId: empId,
              projectId,
              startTime: morningStart,
              endTime: morningEnd,
              duration: Math.round(morningDuration),
              description: spec.memo,
            },
            {
              userId: empId,
              projectId,
              startTime: afternoonStart,
              endTime: afternoonEnd,
              duration: Math.round(afternoonDuration),
              description: spec.memo,
            }
          );

          // Sample activity logs every 20 minutes during both sessions
          for (const [sStart, sEnd] of [
            [morningStart, morningEnd],
            [afternoonStart, afternoonEnd],
          ]) {
            for (let t = sStart.getTime() + 5 * 60_000; t < sEnd.getTime(); t += 20 * 60_000) {
              const jitter = ((t / 60_000 + empIndex * 7) % 13) - 6;
              const score = Math.max(72, Math.min(98, Math.round(spec.baseScore + jitter)));
              activityLogsData.push({
                userId: empId,
                productivityScore: score,
                activeApps: makeAppsJson(spec.apps, 1200),
                createdAt: new Date(t),
              });
            }
          }

          // Screenshots for the past 2 days
          if (dayOffset <= 2) {
            for (let s = 0; s < 3; s++) {
              const shotTime = new Date(morningStart.getTime() + (s + 1) * 65 * 60_000);
              screenshotsData.push({
                userId: empId,
                imageUrl: DEMO_SCREENSHOT_IMAGES[(empIndex + s + dayOffset) % DEMO_SCREENSHOT_IMAGES.length],
                activityScore: Math.max(76, Math.min(97, spec.baseScore + (s - 1) * 3)),
                createdAt: shotTime,
              });
            }
          }
        } else {
          // TODAY: realistic session anchored before `now` so live Presence & charts look active!
          const hoursWorked = 2.4 + (empIndex % 3) * 0.9;
          const startMs = Math.max(startOfTodayMs + 60_000, now.getTime() - hoursWorked * 3600 * 1000);
          const sessionStart = new Date(startMs);
          const sessionEnd = spec.liveToday
            ? null
            : new Date(now.getTime() - 25 * 60_000);
          const effectiveEndMs = sessionEnd ? sessionEnd.getTime() : now.getTime();
          const durationSecs = Math.max(600, Math.floor((effectiveEndMs - startMs) / 1000));

          timeEntriesData.push({
            userId: empId,
            projectId,
            startTime: sessionStart,
            endTime: sessionEnd,
            duration: sessionEnd ? durationSecs : null,
            description: spec.memo,
          });

          // Activity logs every 10 minutes up to right now
          for (let t = startMs + 2 * 60_000; t <= effectiveEndMs; t += 10 * 60_000) {
            const jitter = ((Math.floor(t / 60_000) + empIndex * 5) % 11) - 5;
            const score = Math.max(75, Math.min(98, Math.round(spec.baseScore + jitter)));
            activityLogsData.push({
              userId: empId,
              productivityScore: score,
              activeApps: makeAppsJson(spec.apps, 600),
              createdAt: new Date(t),
            });
          }

          // Fresh activity heartbeat within last 45s for live online employees
          if (spec.liveToday) {
            activityLogsData.push({
              userId: empId,
              productivityScore: spec.baseScore,
              activeApps: makeAppsJson(spec.apps, 30),
              createdAt: new Date(now.getTime() - 20_000),
            });
          }

          // 4 crisp screenshots today per employee
          const stepMs = Math.max(15 * 60_000, Math.floor((effectiveEndMs - startMs) / 4));
          for (let s = 0; s < 4; s++) {
            const shotMs = Math.min(effectiveEndMs - 60_000, startMs + (s + 1) * stepMs);
            if (shotMs > startMs) {
              screenshotsData.push({
                userId: empId,
                imageUrl: DEMO_SCREENSHOT_IMAGES[(empIndex + s) % DEMO_SCREENSHOT_IMAGES.length],
                activityScore: Math.max(78, Math.min(98, spec.baseScore + (s - 1) * 2)),
                createdAt: new Date(shotMs),
              });
            }
          }
        }
      });
    }

    // Also add a clean 2h session today for the demo admin account itself
    const adminStart = new Date(Math.max(startOfTodayMs + 60_000, now.getTime() - 2 * 3600 * 1000));
    const adminEnd = new Date(now.getTime() - 10 * 60_000);
    timeEntriesData.push({
      userId: demoAdmin.id,
      projectId: createdProjects[0].id,
      startTime: adminStart,
      endTime: adminEnd,
      duration: Math.max(600, Math.floor((adminEnd.getTime() - adminStart.getTime()) / 1000)),
      description: 'Reviewing team productivity & weekly sprints',
    });
    activityLogsData.push({
      userId: demoAdmin.id,
      productivityScore: 92,
      activeApps: makeAppsJson(
        [
          { name: 'Google Chrome', weight: 50 },
          { name: 'Slack', weight: 25 },
          { name: 'Notion', weight: 25 },
        ],
        600
      ),
      createdAt: new Date(adminEnd.getTime() - 5 * 60_000),
    });

    await prisma.timeEntry.createMany({ data: timeEntriesData });
    for (let i = 0; i < activityLogsData.length; i += 200) {
      await prisma.activityLog.createMany({ data: activityLogsData.slice(i, i + 200) });
    }
    await prisma.screenshot.createMany({ data: screenshotsData });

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
      summary: {
        companyName: 'TrackMyCursor Demo',
        employees: createdEmployees.length,
        projects: createdProjects.length,
        timeEntries: timeEntriesData.length,
        activityLogs: activityLogsData.length,
        screenshots: screenshotsData.length,
      },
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
