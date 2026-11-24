import { prisma } from '@/lib/prisma';
import { sendDailyTargetMissedAlertEmail } from '@/lib/email';
import { totalTrackedSeconds } from '@/lib/tracker-metrics';

function formatHoursAndMinutes(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export async function processDailyTargetAlerts({
  companyId,
  targetDate,
  testMode = false,
  recipientEmail,
}: {
  companyId?: string;
  targetDate?: Date;
  testMode?: boolean;
  recipientEmail?: string;
} = {}) {
  // If no date specified, evaluate yesterday's full day (00:00:00 to 23:59:59.999)
  const evalDate = targetDate ? new Date(targetDate) : new Date(Date.now() - 24 * 60 * 60 * 1000);
  const startOfDay = new Date(evalDate.getFullYear(), evalDate.getMonth(), evalDate.getDate(), 0, 0, 0, 0);
  const endOfDay = new Date(evalDate.getFullYear(), evalDate.getMonth(), evalDate.getDate(), 23, 59, 59, 999);

  const dateFormatted = startOfDay.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const loginUrl = process.env.NEXTAUTH_URL || 'https://trackmycursor.com';

  // Find companies with alerts enabled (or the specific requested company)
  const whereCompany: any = {
    targetAlertsEnabled: true,
  };
  if (companyId) {
    whereCompany.id = companyId;
    delete whereCompany.targetAlertsEnabled; // Allow manual test even if disabled
  }

  const companies = await prisma.company.findMany({
    where: whereCompany,
    select: {
      id: true,
      name: true,
      dailyTargetHours: true,
      users: {
        where: { role: 'EMPLOYEE' },
        select: { id: true, name: true, email: true },
      },
    },
  });

  const results: {
    employeeName: string;
    email: string;
    companyName: string;
    targetSeconds: number;
    loggedSeconds: number;
    shortfallSeconds: number;
    sent: boolean;
    reason?: string;
  }[] = [];

  for (const comp of companies) {
    const targetHours = comp.dailyTargetHours || 8.0;
    const targetSeconds = Math.round(targetHours * 3600);

    for (const emp of comp.users) {
      // Find all time entries for this employee for yesterday
      const entries = await prisma.timeEntry.findMany({
        where: {
          userId: emp.id,
          startTime: { lte: endOfDay },
          OR: [{ endTime: null }, { endTime: { gte: startOfDay } }],
        },
        select: {
          startTime: true,
          endTime: true,
          duration: true,
        },
      });

      const loggedSeconds = totalTrackedSeconds(entries, startOfDay, endOfDay);
      const shortfallSeconds = Math.max(0, targetSeconds - loggedSeconds);

      if (shortfallSeconds > 0 || testMode) {
        const destEmail = recipientEmail || emp.email;
        const completionPercent = targetSeconds > 0
          ? Math.min(100, Math.round((loggedSeconds / targetSeconds) * 100))
          : 0;

        const emailResult = await sendDailyTargetMissedAlertEmail({
          to: destEmail,
          employeeName: emp.name || emp.email.split('@')[0],
          companyName: comp.name,
          targetHoursFormatted: formatHoursAndMinutes(targetSeconds),
          loggedHoursFormatted: formatHoursAndMinutes(loggedSeconds),
          shortfallHoursFormatted: formatHoursAndMinutes(shortfallSeconds || 3600),
          completionPercent: testMode && completionPercent === 0 ? 65 : completionPercent,
          dateFormatted,
          loginUrl,
        });

        results.push({
          employeeName: emp.name || emp.email,
          email: destEmail,
          companyName: comp.name,
          targetSeconds,
          loggedSeconds,
          shortfallSeconds,
          sent: emailResult.success,
          reason: emailResult.error,
        });

        if (testMode) {
          // In test mode, only send 1 test email and return
          break;
        }
      } else {
        results.push({
          employeeName: emp.name || emp.email,
          email: emp.email,
          companyName: comp.name,
          targetSeconds,
          loggedSeconds,
          shortfallSeconds: 0,
          sent: false,
          reason: 'Target achieved or exceeded',
        });
      }
    }
  }

  const sentCount = results.filter((r) => r.sent).length;
  return {
    success: true,
    dateFormatted,
    totalEvaluated: results.length,
    sentCount,
    results,
  };
}
