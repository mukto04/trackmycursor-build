import { prisma } from '@/lib/prisma';
import { totalTrackedSeconds } from '@/lib/tracker-metrics';
import { cleanupStaleCompanySessions } from '@/lib/tracker-api';

export interface AwardWinner {
  period: 'day' | 'week' | 'month';
  rank: number;
  rankLabel: string; // '1st', '2nd', '3rd', '4th', '5th', etc.
  title: string;
  periodLabel: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  totalSeconds: number;
  hoursFormatted: string;
  activityPercent: number;
}

export interface CompanyAwardsData {
  companyName: string;
  companyLogoUrl: string | null;
  dayLabel: string;
  weekLabel: string;
  monthLabel: string;
  day: AwardWinner | null;
  dayRankings: AwardWinner[];
  weekTop3: AwardWinner[];
  weekRankings: AwardWinner[];
  monthTop5: AwardWinner[];
  monthRankings: AwardWinner[];
}

function fmtHours(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function ordinal(n: number) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export async function getCompanyPerformanceAwards(companyId: string, companyName: string): Promise<CompanyAwardsData> {
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  // Monday-start week
  const dow = (now.getDay() + 6) % 7;
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow, 0, 0, 0, 0);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

  const userScope = { companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } };

  await cleanupStaleCompanySessions(companyId).catch(() => {});

  const [companyRec, users, entries, dayActAvg, weekActAvg, monthActAvg] = await Promise.all([
    prisma.company.findUnique({
      where: { id: companyId },
      select: { logoUrl: true },
    }),
    prisma.user.findMany({
      where: userScope,
      select: { id: true, name: true, email: true, avatarUrl: true },
      take: 200,
    }),
    prisma.timeEntry.findMany({
      where: {
        user: userScope,
        startTime: { lte: dayEnd },
        OR: [{ endTime: null }, { endTime: { gte: monthStart } }],
      },
      select: { userId: true, startTime: true, endTime: true, duration: true },
      take: 10000,
    }),
    prisma.activityLog.groupBy({
      by: ['userId'],
      where: { user: userScope, createdAt: { gte: dayStart, lte: dayEnd } },
      _avg: { productivityScore: true },
      _count: { _all: true },
    }),
    prisma.activityLog.groupBy({
      by: ['userId'],
      where: { user: userScope, createdAt: { gte: weekStart, lte: dayEnd } },
      _avg: { productivityScore: true },
      _count: { _all: true },
    }),
    prisma.activityLog.groupBy({
      by: ['userId'],
      where: { user: userScope, createdAt: { gte: monthStart, lte: dayEnd } },
      _avg: { productivityScore: true },
      _count: { _all: true },
    }),
  ]);

  // Each activityLog represents a 30s sample interval (matching tracker-metrics.ts).
  // True Active Seconds = min(trackedSeconds, logCount * 30 * (avgScore / 100))
  // True Activity % = round((activeSeconds / trackedSeconds) * 100)
  // This guarantees a true time-weighted average across days/weeks/months and prevents
  // unlogged/idle hours inside open sessions from inflating % or winning awards!
  type ActStats = { avgScore: number; count: number };
  const toStatsMap = (rows: Array<{ userId: string; _avg: { productivityScore: number | null }; _count: { _all: number } }>) => {
    const m = new Map<string, ActStats>();
    for (const r of rows) {
      if (typeof r._avg.productivityScore === 'number' && r._count._all > 0) {
        m.set(r.userId, {
          avgScore: Math.max(0, Math.min(100, r._avg.productivityScore)),
          count: r._count._all,
        });
      }
    }
    return m;
  };

  const dayActMap = toStatsMap(dayActAvg);
  const weekActMap = toStatsMap(weekActAvg);
  const monthActMap = toStatsMap(monthActAvg);

  const rankUsers = (
    period: 'day' | 'week' | 'month',
    title: string,
    periodLabel: string,
    start: Date,
    end: Date,
    actMap: Map<string, ActStats>
  ): AwardWinner[] => {
    const scored: Array<AwardWinner & { _score: number }> = [];
    for (const u of users) {
      const uEntries = entries.filter((e) => e.userId === u.id);
      const sec = totalTrackedSeconds(uEntries, start, end);
      if (sec <= 0) continue;

      const stats = actMap.get(u.id);
      const sampledSec = stats ? Math.min(sec, stats.count * 30) : 0;
      const activeSec = stats ? Math.round(Math.min(sec, sampledSec * (stats.avgScore / 100))) : 0;
      const trueActPct = sec > 0 ? Math.min(100, Math.max(0, Math.round((activeSec / sec) * 100))) : 0;

      // Fair Performance Score: based on ACTUAL Active Productive Seconds weighted by Focus Quality
      // (Idle/unlogged hours never boost ranking!)
      const score = activeSec * (0.5 + 0.5 * (trueActPct / 100));
      scored.push({
        period,
        rank: 0,
        rankLabel: '',
        title,
        periodLabel,
        userId: u.id,
        name: u.name || u.email.split('@')[0],
        email: u.email,
        avatarUrl: u.avatarUrl,
        totalSeconds: sec,
        hoursFormatted: fmtHours(sec),
        activityPercent: trueActPct,
        _score: score,
      });
    }
    scored.sort((a, b) => b._score - a._score);
    return scored.map((item, idx) => {
      const rank = idx + 1;
      return {
        period: item.period,
        rank,
        rankLabel: ordinal(rank),
        title: item.title,
        periodLabel: item.periodLabel,
        userId: item.userId,
        name: item.name,
        email: item.email,
        avatarUrl: item.avatarUrl,
        totalSeconds: item.totalSeconds,
        hoursFormatted: item.hoursFormatted,
        activityPercent: item.activityPercent,
      };
    });
  };

  const todayLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const weekEndDate = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6);
  const weekStartStr = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const weekEndStr = weekEndDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const weekLabel = `${weekStartStr} – ${weekEndStr}`;
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const dayRankings = rankUsers('day', 'Employee of the Day', todayLabel, dayStart, dayEnd, dayActMap);
  const weekRankings = rankUsers('week', 'Employee of the Week', weekLabel, weekStart, dayEnd, weekActMap);
  const monthRankings = rankUsers('month', 'Employee of the Month', monthLabel, monthStart, dayEnd, monthActMap);

  return {
    companyName,
    companyLogoUrl: companyRec?.logoUrl || null,
    dayLabel: todayLabel,
    weekLabel,
    monthLabel,
    day: dayRankings[0] || null,
    dayRankings,
    weekTop3: weekRankings.slice(0, 3),
    weekRankings,
    monthTop5: monthRankings.slice(0, 5),
    monthRankings,
  };
}
