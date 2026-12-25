import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { deleteScreenshotFiles } from '@/lib/storage';
import { checkCompanyAccess } from '@/lib/subscription-status';

export const MAX_SCREENSHOT_BYTES = 450 * 1024;
export const MAX_SCREENSHOT_REQUEST_BYTES = 650 * 1024;
export const SCREENSHOT_RETENTION_DAYS = 45; // 45-day automatic rolling data retention
const screenshotPruneSchedule = new Map<string, number>();
const SCREENSHOT_PRUNE_INTERVAL_MS = 6 * 60 * 60 * 1000;

function getCookieValue(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;

  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));

  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null;
}

export async function requireTrackerUser(bodyUserId?: string, req?: Request) {
  let token = getCookieValue(req?.headers.get('cookie') || null, SESSION_COOKIE);
  if (!token) {
    try {
      const cookieStore = await cookies();
      token = cookieStore.get(SESSION_COOKIE)?.value ?? null;
    } catch {
      // ignore if outside request context
    }
  }
  const sessionUser = token ? await verifySessionToken(token) : null;

  if (!sessionUser?.id) {
    return { error: NextResponse.json({ error: 'Unauthorized (missing or invalid session)' }, { status: 401 }) };
  }

  if (bodyUserId && bodyUserId !== sessionUser.id) {
    return { error: NextResponse.json({ error: 'Session user mismatch. Please sign in again.' }, { status: 403 }) };
  }

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    include: { company: true },
  });

  if (!user) {
    return { error: NextResponse.json({ error: 'User not found' }, { status: 404 }) };
  }

  if (!['EMPLOYEE', 'ADMIN'].includes(user.role)) {
    return { error: NextResponse.json({ error: 'Tracker access is only available for workspace admin or employee accounts' }, { status: 403 }) };
  }

  const [disabled, access] = await Promise.all([
    isUserDisabled(user.id),
    checkCompanyAccess(user.companyId),
  ]);

  if (disabled) {
    return {
      error: NextResponse.json(
        { error: 'Your tracker account has been disabled by your company administrator.', isDisabled: true },
        { status: 403 }
      ),
    };
  }

  if (access.isFrozen) {
    const msg = access.reason === 'trial_expired'
      ? 'Your company 14-day free trial has expired. Tracking is paused until your administrator updates the workspace billing.'
      : 'Your company workspace is currently paused due to billing. Please contact your company administrator.';
    return {
      error: NextResponse.json({ error: msg, isFrozen: true, reason: access.reason }, { status: 402 }),
    };
  }

  return { user };
}

export function parseOfflineDate(value: unknown, fallback = new Date()) {
  if (typeof value !== 'string') return fallback;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallback;

  const now = Date.now();
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
  const oneHourAhead = now + 60 * 60 * 1000;

  if (parsed.getTime() < thirtyDaysAgo || parsed.getTime() > oneHourAhead) {
    return fallback;
  }

  return parsed;
}

export function decodeDataImage(dataUrl: string) {
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([a-zA-Z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Unsupported screenshot image type');
  }

  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  if (bytes.byteLength > MAX_SCREENSHOT_BYTES) {
    throw new Error('Screenshot is too large');
  }

  const extension = match[1] === 'jpeg' ? 'jpg' : match[1];
  const contentType = extension === 'jpg' ? 'image/jpeg' : `image/${extension}`;

  return { bytes, extension, contentType };
}

export function getScreenshotKeyFromImageUrl(imageUrl: string) {
  try {
    const url = new URL(imageUrl, 'https://tracker.local');
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const key = url.pathname === '/api/tracker/screenshots/image'
      ? url.searchParams.get('file')
      : decodeURIComponent(url.pathname).slice(1);
    if (key?.startsWith('screenshots/') && key.split('/').every(
      (part) => /^[A-Za-z0-9._-]+$/.test(part) && part !== '.' && part !== '..'
    )) return key;
  } catch {}
  return null;
}

export async function deleteScreenshotRecords(screenshots: { id: string; imageUrl: string; userId: string }[]) {
  if (screenshots.length === 0) return 0;
  const keys = screenshots.flatMap((screenshot) => {
    const key = getScreenshotKeyFromImageUrl(screenshot.imageUrl);
    return key?.startsWith(`screenshots/${screenshot.userId}/`) ? [key] : [];
  });
  await deleteScreenshotFiles(keys);
  const result = await prisma.screenshot.deleteMany({
    where: { id: { in: screenshots.map((screenshot) => screenshot.id) } },
  });
  return result.count;
}

export const GLOBAL_RETENTION_SETTING_KEY = 'global_retention_days';

export interface UserTrackerOverride {
  disabled?: boolean;
  captureIntervalMinutes?: number | null;
  idleTimeoutMinutes?: number | null;
}

export async function isUserDisabled(userId: string): Promise<boolean> {
  const pref = await getUserTrackerOverride(userId);
  return pref.disabled === true;
}

export async function getCompanyCaptureInterval(companyId?: string | null): Promise<number> {
  if (!companyId) return 5;
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: `company_capture_interval_${companyId}` },
    });
    if (setting?.value) {
      const parsed = parseInt(setting.value, 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 60) {
        return parsed;
      }
    }
  } catch {}
  return 5;
}

export async function getUserTrackerOverride(userId: string): Promise<UserTrackerOverride> {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: `user_tracker_prefs_${userId}` },
    });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value) as UserTrackerOverride;
      return {
        disabled: parsed.disabled === true,
        captureIntervalMinutes:
          typeof parsed.captureIntervalMinutes === 'number' && parsed.captureIntervalMinutes >= 1 && parsed.captureIntervalMinutes <= 60
            ? parsed.captureIntervalMinutes
            : null,
        idleTimeoutMinutes:
          typeof parsed.idleTimeoutMinutes === 'number' && parsed.idleTimeoutMinutes >= 0 && parsed.idleTimeoutMinutes <= 60
            ? parsed.idleTimeoutMinutes
            : null,
      };
    }
  } catch {}
  return { disabled: false, captureIntervalMinutes: null, idleTimeoutMinutes: null };
}

export async function getEffectiveUserTrackerSettings(
  userId: string,
  companyId?: string | null,
  companyIdleTimeoutMinutes: number = 10
) {
  const [companyCaptureInterval, override] = await Promise.all([
    getCompanyCaptureInterval(companyId),
    getUserTrackerOverride(userId),
  ]);

  return {
    captureIntervalMinutes:
      override.captureIntervalMinutes !== null && override.captureIntervalMinutes !== undefined
        ? override.captureIntervalMinutes
        : companyCaptureInterval,
    idleTimeoutMinutes:
      override.idleTimeoutMinutes !== null && override.idleTimeoutMinutes !== undefined
        ? override.idleTimeoutMinutes
        : companyIdleTimeoutMinutes,
    isCustomCapture: override.captureIntervalMinutes !== null && override.captureIntervalMinutes !== undefined,
    isCustomIdle: override.idleTimeoutMinutes !== null && override.idleTimeoutMinutes !== undefined,
  };
}

export async function getGlobalRetentionDays(): Promise<number> {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: GLOBAL_RETENTION_SETTING_KEY },
    });
    if (setting?.value) {
      const parsed = parseInt(setting.value, 10);
      if (Number.isFinite(parsed) && parsed >= 7 && parsed <= 365) {
        return parsed;
      }
    }
  } catch {}
  return SCREENSHOT_RETENTION_DAYS; // Default 45 days
}

// Always enforces platform-wide Superadmin retention policy (companies cannot override)
export async function getCompanyRetentionDays(_companyId?: string): Promise<number> {
  return getGlobalRetentionDays();
}

export async function pruneOldScreenshots(userId: string) {
  const now = Date.now();
  const lastPrunedAt = screenshotPruneSchedule.get(userId) ?? 0;
  if (now - lastPrunedAt < SCREENSHOT_PRUNE_INTERVAL_MS) return;

  screenshotPruneSchedule.set(userId, now);

  // Check user company's custom retention policy if configured
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true },
  });
  const retentionDays = await getCompanyRetentionDays(user?.companyId);

  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const oldScreenshots = await prisma.screenshot.findMany({
    where: { userId, createdAt: { lt: cutoff } },
    select: { id: true, imageUrl: true, userId: true },
    take: 200,
  });

  if (oldScreenshots.length === 0) return;

  await deleteScreenshotRecords(oldScreenshots);
}

export async function pruneGlobalRetentionBatch(batchSize: number = 250) {
  const retentionDays = await getGlobalRetentionDays();
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const oldScreenshots = await prisma.screenshot.findMany({
    where: { createdAt: { lt: cutoff } },
    select: { id: true, imageUrl: true, userId: true },
    orderBy: { createdAt: 'asc' },
    take: batchSize,
  });

  let deletedScreenshots = 0;
  if (oldScreenshots.length > 0) {
    deletedScreenshots = await deleteScreenshotRecords(oldScreenshots);
  }

  const deletedLogs = await prisma.activityLog.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  return { deletedScreenshots, deletedLogs: deletedLogs.count, retentionDays };
}

export async function cleanupStaleEntries(openEntries: { id: string; userId: string; startTime: Date }[]) {
  if (openEntries.length === 0) return;

  const staleCutoff = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes

  for (const entry of openEntries) {
    if (entry.startTime >= staleCutoff) continue;

    const latestLog = await prisma.activityLog.findFirst({
      where: { userId: entry.userId, createdAt: { gte: entry.startTime } },
      orderBy: { createdAt: 'desc' },
    });

    if (!latestLog) {
      // No activity logs were ever recorded for this open session >10m old — delete orphan ghost entry
      await prisma.timeEntry.delete({ where: { id: entry.id } });
      continue;
    }

    if (latestLog.createdAt < staleCutoff) {
      // Session is stale — close it at lastActivityTime + 30s
      const realEndTime = new Date(latestLog.createdAt.getTime() + 30_000);
      const rawDuration = Math.floor((realEndTime.getTime() - entry.startTime.getTime()) / 1000);
      const duration = Math.max(0, Math.min(rawDuration, 16 * 60 * 60)); // cap at 16h
      if (duration <= 0) {
        await prisma.timeEntry.delete({ where: { id: entry.id } });
      } else {
        await prisma.timeEntry.update({
          where: { id: entry.id },
          data: { endTime: realEndTime, duration },
        });
      }
    }
  }
}

export async function cleanupStaleUserSessions(userId: string) {
  const openEntries = await prisma.timeEntry.findMany({
    where: { userId, endTime: null },
    select: { id: true, userId: true, startTime: true },
  });
  await cleanupStaleEntries(openEntries);
}

export async function cleanupStaleCompanySessions(companyId: string) {
  const openEntries = await prisma.timeEntry.findMany({
    where: {
      endTime: null,
      user: { companyId },
    },
    select: { id: true, userId: true, startTime: true },
  });
  await cleanupStaleEntries(openEntries);
}
