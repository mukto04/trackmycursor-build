import { prisma } from '@/lib/prisma';

export type ManualTimeStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ManualTimeRequestRecord {
  id: string;
  companyId: string;
  userId: string;
  userName: string;
  userEmail: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationSeconds: number;
  projectId?: string | null;
  projectName?: string | null;
  reason: string;
  status: ManualTimeStatus;
  createdAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  reviewNote?: string | null;
  timeEntryId?: string | null;
  preservedActivityScore?: number | null;
}

const MAX_REQUESTS_PER_COMPANY = 300;

export function manualRequestsKey(companyId: string) {
  return `manual_time_requests_${companyId}`;
}

export async function getCompanyManualTimeRequests(
  companyId: string
): Promise<ManualTimeRequestRecord[]> {
  if (!companyId) return [];
  const setting = await prisma.setting.findUnique({
    where: { key: manualRequestsKey(companyId) },
  });
  if (!setting?.value) return [];
  try {
    const parsed = JSON.parse(setting.value);
    if (!Array.isArray(parsed)) return [];
    return parsed as ManualTimeRequestRecord[];
  } catch {
    return [];
  }
}

export async function saveCompanyManualTimeRequests(
  companyId: string,
  requests: ManualTimeRequestRecord[]
): Promise<void> {
  const trimmed = requests.slice(0, MAX_REQUESTS_PER_COMPANY);
  await prisma.setting.upsert({
    where: { key: manualRequestsKey(companyId) },
    update: { value: JSON.stringify(trimmed) },
    create: {
      key: manualRequestsKey(companyId),
      value: JSON.stringify(trimmed),
    },
  });
}

export function computeDurationSeconds(date: string, startHHMM: string, endHHMM: string): {
  startDate: Date;
  endDate: Date;
  durationSeconds: number;
} | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!/^\d{2}:\d{2}$/.test(startHHMM) || !/^\d{2}:\d{2}$/.test(endHHMM)) return null;

  const startDate = new Date(`${date}T${startHHMM}:00`);
  const endDate = new Date(`${date}T${endHHMM}:00`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return null;

  const durationSeconds = Math.floor((endDate.getTime() - startDate.getTime()) / 1000);
  if (durationSeconds < 60 || durationSeconds > 16 * 3600) return null;

  return { startDate, endDate, durationSeconds };
}
