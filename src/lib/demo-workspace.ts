import { prisma } from '@/lib/prisma';
import { deleteScreenshotFiles } from '@/lib/storage';
import { getScreenshotKeyFromImageUrl } from '@/lib/tracker-api';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export const DEMO_ADMIN_EMAIL = 'trackmycursor@gmail.com';
export const DEMO_EMPLOYEE_EMAIL = 'empoylee@trackmycursor.com';
export const DEMO_DEFAULT_PASSWORD = 'trackmycursor';
export const DEMO_LAST_RESET_KEY = 'demo_workspace_last_reset_date';

const DEMO_PROTECTED_EMAILS = new Set([DEMO_ADMIN_EMAIL, DEMO_EMPLOYEE_EMAIL]);

export function isDemoProtectedEmail(email?: string | null): boolean {
  if (!email) return false;
  return DEMO_PROTECTED_EMAILS.has(email.trim().toLowerCase());
}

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
    email: DEMO_EMPLOYEE_EMAIL,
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

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function seedDemoWorkspaceInternal() {
  const demoPasswordHash = await bcrypt.hash(DEMO_DEFAULT_PASSWORD, 8);

  let demoAdmin = await prisma.user.findUnique({
    where: { email: DEMO_ADMIN_EMAIL },
    include: { company: true },
  });

  if (!demoAdmin) {
    const createdCompany = await prisma.company.create({
      data: {
        name: 'TrackMyCursor Demo',
        plan: 'PRO',
        paidSeats: 15,
        subscriptionStatus: 'Active',
        dailyTargetHours: 8,
        idleTimeoutMinutes: 10,
      },
    });
    demoAdmin = await prisma.user.create({
      data: {
        email: DEMO_ADMIN_EMAIL,
        name: 'TrackMyCursor Demo Admin',
        password: demoPasswordHash,
        role: 'ADMIN',
        screenshotsEnabled: true,
        companyId: createdCompany.id,
      },
      include: { company: true },
    });
  }

  const companyId = demoAdmin.companyId;

  // 1. Wipe ONLY operational data belonging to trackmycursor@gmail.com's company
  const existingUsers = await prisma.user.findMany({
    where: { companyId },
    select: { id: true, email: true },
  });
  const existingUserIds = existingUsers.map((u) => u.id);
  const existingDemoEmp = existingUsers.find(
    (u) => u.email.trim().toLowerCase() === DEMO_EMPLOYEE_EMAIL
  );
  const preservedUserIds = [demoAdmin.id, ...(existingDemoEmp ? [existingDemoEmp.id] : [])];

  if (existingUserIds.length > 0) {
    // Also remove any real R2 screenshots uploaded by desktop app demo testers
    const existingShots = await prisma.screenshot.findMany({
      where: { userId: { in: existingUserIds } },
      select: { imageUrl: true },
    });
    const r2Keys = existingShots
      .map((s) => getScreenshotKeyFromImageUrl(s.imageUrl))
      .filter((k): k is string => Boolean(k));
    if (r2Keys.length > 0) {
      await deleteScreenshotFiles(r2Keys).catch((err) => {
        console.error('[DemoReset] Failed to delete demo R2 screenshots:', err);
      });
    }

    await prisma.screenshot.deleteMany({ where: { userId: { in: existingUserIds } } });
    await prisma.activityLog.deleteMany({ where: { userId: { in: existingUserIds } } });
    await prisma.timeEntry.deleteMany({ where: { userId: { in: existingUserIds } } });
    await prisma.passwordResetToken.deleteMany({ where: { userId: { in: existingUserIds } } });
  }

  await prisma.project.deleteMany({ where: { companyId } });
  await prisma.user.deleteMany({
    where: { companyId, id: { notIn: preservedUserIds } },
  });
  await prisma.payment.deleteMany({ where: { companyId } });
  await prisma.subscription.deleteMany({ where: { companyId } });

  // 2. Update company profile, admin password, and active Pro subscription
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
      password: demoPasswordHash,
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

  // 4. Create/update 6 realistic demo employees (preserving empoylee@trackmycursor.com's ID so desktop sessions stay valid)
  const createdEmployees: Array<{ id: string; spec: (typeof DEMO_EMPLOYEES)[number] }> = [];
  for (const spec of DEMO_EMPLOYEES) {
    if (spec.email === DEMO_EMPLOYEE_EMAIL && existingDemoEmp) {
      const emp = await prisma.user.update({
        where: { id: existingDemoEmp.id },
        data: {
          name: spec.name,
          password: demoPasswordHash,
          role: 'EMPLOYEE',
          screenshotsEnabled: true,
          companyId,
        },
      });
      createdEmployees.push({ id: emp.id, spec });
      continue;
    }

    // Clean any stray user with this email in another company before recreating
    const stray = await prisma.user.findUnique({ where: { email: spec.email }, select: { id: true } });
    if (stray) {
      await prisma.screenshot.deleteMany({ where: { userId: stray.id } });
      await prisma.activityLog.deleteMany({ where: { userId: stray.id } });
      await prisma.timeEntry.deleteMany({ where: { userId: stray.id } });
      await prisma.passwordResetToken.deleteMany({ where: { userId: stray.id } });
      await prisma.user.delete({ where: { id: stray.id } });
    }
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

  // 5. Generate 7 days (past 6 days + TODAY) of realistic TimeEntries, ActivityLogs & Screenshots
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

        // Activity logs every 40 seconds up to right now (matches MAX_ACTIVITY_INTERVAL_SECONDS=45
        // so today's Focus & Activity % and Active Applications durations calculate accurately!)
        for (let t = startMs + 30_000; t <= effectiveEndMs; t += 40_000) {
          const stepIndex = Math.floor((t - startMs) / 40_000);
          // Occasional brief 40s idle pause (~8% of intervals) so activity % lands realistically at ~88-93%
          const isBriefIdle = (stepIndex + empIndex * 3) % 13 === 0;
          const jitter = ((stepIndex + empIndex * 5) % 11) - 5;
          const score = isBriefIdle ? 0 : Math.max(75, Math.min(98, Math.round(spec.baseScore + jitter)));
          activityLogsData.push({
            userId: empId,
            productivityScore: score,
            activeApps: makeAppsJson(spec.apps, 40),
            createdAt: new Date(t),
          });
        }

        if (spec.liveToday) {
          activityLogsData.push({
            userId: empId,
            productivityScore: spec.baseScore,
            activeApps: makeAppsJson(spec.apps, 30),
            createdAt: new Date(now.getTime() - 20_000),
          });
        }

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

  // Insert in small chunks to stay within Cloudflare D1's 100 bound-parameter limit per query
  for (let i = 0; i < timeEntriesData.length; i += 10) {
    await prisma.timeEntry.createMany({ data: timeEntriesData.slice(i, i + 10) });
  }
  for (let i = 0; i < activityLogsData.length; i += 15) {
    await prisma.activityLog.createMany({ data: activityLogsData.slice(i, i + 15) });
  }
  for (let i = 0; i < screenshotsData.length; i += 15) {
    await prisma.screenshot.createMany({ data: screenshotsData.slice(i, i + 15) });
  }

  const todayKey = getTodayDateKey();
  await prisma.setting.upsert({
    where: { key: DEMO_LAST_RESET_KEY },
    update: { value: todayKey },
    create: { key: DEMO_LAST_RESET_KEY, value: todayKey },
  });

  return {
    companyName: 'TrackMyCursor Demo',
    demoAdminEmail: DEMO_ADMIN_EMAIL,
    demoEmployeeEmail: DEMO_EMPLOYEE_EMAIL,
    employees: createdEmployees.length,
    projects: createdProjects.length,
    timeEntries: timeEntriesData.length,
    activityLogs: activityLogsData.length,
    screenshots: screenshotsData.length,
    resetDate: todayKey,
  };
}

let inFlightDemoReset: Promise<unknown> | null = null;

/**
 * Automatically resets and reseeds the demo workspace once per calendar day
 * so demo data always stays fresh with today's dates.
 */
export async function ensureDailyDemoReset() {
  const todayKey = getTodayDateKey();
  const [setting, demoEmp] = await Promise.all([
    prisma.setting.findUnique({
      where: { key: DEMO_LAST_RESET_KEY },
      select: { value: true },
    }),
    prisma.user.findUnique({
      where: { email: DEMO_EMPLOYEE_EMAIL },
      select: { id: true },
    }),
  ]);

  if (setting?.value === todayKey && demoEmp) {
    return { reset: false, date: todayKey };
  }

  if (!inFlightDemoReset) {
    inFlightDemoReset = seedDemoWorkspaceInternal().finally(() => {
      inFlightDemoReset = null;
    });
  }
  await inFlightDemoReset;
  return { reset: true, date: todayKey };
}
