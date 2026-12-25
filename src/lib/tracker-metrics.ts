export type TimeEntryMetric = {
  startTime: Date;
  endTime: Date | null;
  duration: number | null;
};

export type ActivityMetric = {
  createdAt: Date;
  productivityScore: number;
  activeApps: string;
};

export type AppUsage = { name: string; duration: number };

const DEFAULT_ACTIVITY_INTERVAL_SECONDS = 30; // matches the 30s frontend polling interval
const MAX_ACTIVITY_INTERVAL_SECONDS = 45;      // allows for network delays without data loss

export function secondsInRange(entry: TimeEntryMetric, from: Date, to: Date, now = new Date()) {
  const start = Math.max(entry.startTime.getTime(), from.getTime());
  const naturalEnd = entry.endTime?.getTime() ?? now.getTime();
  const end = Math.min(naturalEnd, to.getTime());
  const spanSeconds = Math.max(0, Math.floor((end - start) / 1000));
  if (entry.duration !== null && entry.duration !== undefined && entry.duration >= 0) {
    return Math.min(spanSeconds, entry.duration);
  }
  return spanSeconds;
}

export function totalTrackedSeconds(entries: TimeEntryMetric[], from: Date, to: Date, now = new Date()) {
  return entries.reduce((total, entry) => total + secondsInRange(entry, from, to, now), 0);
}

export function activityIntervalSeconds(log: ActivityMetric, nextLog?: ActivityMetric) {
  if (!nextLog) return DEFAULT_ACTIVITY_INTERVAL_SECONDS;
  const gap = Math.floor((nextLog.createdAt.getTime() - log.createdAt.getTime()) / 1000);
  return Math.max(1, Math.min(MAX_ACTIVITY_INTERVAL_SECONDS, gap || DEFAULT_ACTIVITY_INTERVAL_SECONDS));
}

export function activityMetrics(logs: ActivityMetric[], trackedSeconds: number) {
  const chronological = [...logs].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  let sampledSeconds = 0;
  let activeSeconds = 0;
  let weightedScore = 0;
  let idleSampledSeconds = 0;

  chronological.forEach((log, index) => {
    const seconds = activityIntervalSeconds(log, chronological[index + 1]);
    const rawScore = Math.max(0, Math.min(100, Number(log.productivityScore) || 0));
    // Keep true idle time separate from work intensity:
    // rawScore === 0 means 0 user input (idle); rawScore 1..100 scales active work time by input intensity.
    const score = rawScore > 0 ? applyUnproductiveAppPenalty(rawScore, log.activeApps) : 0;
    sampledSeconds += seconds;
    activeSeconds += seconds * (score / 100);
    weightedScore += seconds * score;
    // An interval is only counted as idle when there was 0 user input (away from keyboard/mouse)
    if (rawScore === 0) {
      idleSampledSeconds += seconds;
    }
  });

  const cappedSampleSeconds = Math.min(trackedSeconds, sampledSeconds);
  const ratio = sampledSeconds > 0 ? cappedSampleSeconds / sampledSeconds : 0;
  const cappedActiveSeconds = Math.round(Math.min(trackedSeconds, activeSeconds * ratio));
  const cappedIdleSeconds = Math.max(0, trackedSeconds - cappedActiveSeconds);

  // Industry Formula (Trackabi / Hubstaff Standard):
  // Activity % = (Actual Active Seconds / Total Logged Seconds) * 100
  const activityPercentage = trackedSeconds > 0
    ? Math.min(100, Math.max(0, Math.round((cappedActiveSeconds / trackedSeconds) * 100)))
    : (sampledSeconds > 0 ? Math.round(weightedScore / sampledSeconds) : 0);

  return {
    sampledSeconds: cappedSampleSeconds,
    activeSeconds: cappedActiveSeconds,
    idleSeconds: cappedIdleSeconds,
    averageScore: activityPercentage,
  };
}

export function parseAppUsage(value: string): AppUsage[] {
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AppUsage => typeof item?.name === 'string' && Number.isFinite(item?.duration))
      .map((item) => ({ name: item.name.trim(), duration: Math.max(0, Math.floor(item.duration)) }))
      .filter((item) => item.name.length > 0 && item.duration > 0);
  } catch {
    return [];
  }
}

// A native client reports app samples per sync interval. Scale malformed or
// overlapping samples so application usage never exceeds tracked time.
export function aggregateAppUsage(logs: ActivityMetric[]) {
  const usage: Record<string, number> = {};
  const chronological = [...logs].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  chronological.forEach((log, index) => {
    const apps = parseAppUsage(log.activeApps);
    const reported = apps.reduce((sum, app) => sum + app.duration, 0);
    if (reported <= 0) return;
    const interval = activityIntervalSeconds(log, chronological[index + 1]);
    const scale = reported > interval ? interval / reported : 1;
    apps.forEach((app) => {
      usage[app.name] = (usage[app.name] || 0) + Math.round(app.duration * scale);
    });
  });

  return usage;
}

const UNPRODUCTIVE_APPS = [
  'youtube', 'netflix', 'facebook', 'twitter', 'instagram', 'tiktok', 'twitch',
  'discord', 'steam', 'minecraft', 'fortnite', 'valorant', 'league of legends',
  'roblox', 'origin', 'epic games', 'battle.net', 'spotify', 'prime video',
];

export function isUnproductiveAppName(name: string): boolean {
  const lower = String(name || '').toLowerCase();
  return UNPRODUCTIVE_APPS.some((u) => lower.includes(u));
}

export function applyUnproductiveAppPenalty(score: number, activeAppsJson: string): number {
  try {
    const apps = parseAppUsage(activeAppsJson);
    const totalDuration = apps.reduce((s, a) => s + a.duration, 0);
    if (totalDuration === 0) return score;
    const unproductiveDuration = apps
      .filter(a => UNPRODUCTIVE_APPS.some(u => a.name.toLowerCase().includes(u)))
      .reduce((s, a) => s + a.duration, 0);
    const unproductiveRatio = unproductiveDuration / totalDuration;
    // Down-weight by up to 40% based on how much time is unproductive
    return Math.round(score * (1 - unproductiveRatio * 0.4));
  } catch {
    return score;
  }
}
