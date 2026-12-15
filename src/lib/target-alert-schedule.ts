import { prisma } from '@/lib/prisma';

export type CompanyAlertSchedule = {
  /** 24h HH:MM in the company's local timezone (e.g. "09:00" or "18:30") */
  sendTime: string;
  /** Company office start time 24h HH:MM (e.g. "09:30") for On-time / Late attendance */
  workStartTime: string;
  /** Company office end time 24h HH:MM (e.g. "18:30") */
  workEndTime: string;
  /** Offset east of UTC in minutes (e.g. +330 for IST, +360 for BST, -300 for EST) */
  tzOffsetMinutes: number;
  /** IANA timezone name (e.g. "Asia/Kolkata", "Asia/Dhaka", "America/New_York") */
  timeZone: string;
  /** YYYY-MM-DD in the company's local timezone when alerts were last dispatched */
  lastSentDate: string | null;
};

const DEFAULT_SCHEDULE: CompanyAlertSchedule = {
  sendTime: '18:00',
  workStartTime: '09:30',
  workEndTime: '18:30',
  tzOffsetMinutes: 0,
  timeZone: 'UTC',
  lastSentDate: null,
};

function scheduleKey(companyId: string) {
  return `company_target_alert_schedule_${companyId}`;
}

export function normalizeSendTime(raw: string | undefined): string {
  const m = String(raw || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return DEFAULT_SCHEDULE.sendTime;
  const hh = Math.max(0, Math.min(23, Number(m[1])));
  const mm = Math.max(0, Math.min(59, Number(m[2])));
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export async function getCompanyAlertSchedule(companyId: string): Promise<CompanyAlertSchedule> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: scheduleKey(companyId) } });
    if (!row?.value) return { ...DEFAULT_SCHEDULE };
    const parsed = JSON.parse(row.value) as Partial<CompanyAlertSchedule>;
    return {
      sendTime: normalizeSendTime(parsed.sendTime),
      workStartTime: parsed.workStartTime ? normalizeSendTime(parsed.workStartTime) : DEFAULT_SCHEDULE.workStartTime,
      workEndTime: parsed.workEndTime ? normalizeSendTime(parsed.workEndTime) : DEFAULT_SCHEDULE.workEndTime,
      tzOffsetMinutes:
        typeof parsed.tzOffsetMinutes === 'number' && Number.isFinite(parsed.tzOffsetMinutes)
          ? Math.max(-720, Math.min(840, Math.round(parsed.tzOffsetMinutes)))
          : 0,
      timeZone: typeof parsed.timeZone === 'string' && parsed.timeZone.trim() ? parsed.timeZone.trim() : 'UTC',
      lastSentDate: typeof parsed.lastSentDate === 'string' ? parsed.lastSentDate : null,
    };
  } catch {
    return { ...DEFAULT_SCHEDULE };
  }
}

export async function saveCompanyAlertSchedule(
  companyId: string,
  input: {
    sendTime?: string;
    workStartTime?: string;
    workEndTime?: string;
    tzOffsetMinutes?: number;
    timeZone?: string;
  }
): Promise<CompanyAlertSchedule> {
  const existing = await getCompanyAlertSchedule(companyId);
  const next: CompanyAlertSchedule = {
    sendTime: input.sendTime !== undefined ? normalizeSendTime(input.sendTime) : existing.sendTime,
    workStartTime: input.workStartTime !== undefined ? normalizeSendTime(input.workStartTime) : existing.workStartTime,
    workEndTime: input.workEndTime !== undefined ? normalizeSendTime(input.workEndTime) : existing.workEndTime,
    tzOffsetMinutes:
      typeof input.tzOffsetMinutes === 'number' && Number.isFinite(input.tzOffsetMinutes)
        ? Math.max(-720, Math.min(840, Math.round(input.tzOffsetMinutes)))
        : existing.tzOffsetMinutes,
    timeZone:
      typeof input.timeZone === 'string' && input.timeZone.trim()
        ? input.timeZone.trim()
        : existing.timeZone,
    lastSentDate: existing.lastSentDate,
  };

  await prisma.setting.upsert({
    where: { key: scheduleKey(companyId) },
    create: { key: scheduleKey(companyId), value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
  return next;
}

export async function markCompanyAlertSent(companyId: string, localDateStr: string): Promise<void> {
  const existing = await getCompanyAlertSchedule(companyId);
  const next: CompanyAlertSchedule = {
    ...existing,
    lastSentDate: localDateStr,
  };
  await prisma.setting.upsert({
    where: { key: scheduleKey(companyId) },
    create: { key: scheduleKey(companyId), value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
}
