import { prisma } from '@/lib/prisma';
import { getCompanyByosConfig } from '@/lib/byos-storage';

export const SCREEN_RECORDING_PRICE_PER_SEAT = 3; // $3 / employee / month
export const SCREEN_RECORDING_RETENTION_DAYS = 3; // 3-day rolling backup

export type ScreenRecordingStoredState = {
  enabled: boolean;
  superadminApproved: boolean;
  updatedAt?: string;
};

export type ScreenRecordingResolvedConfig = {
  enabled: boolean;
  superadminApproved: boolean;
  byosConnected: boolean;
  canEnable: boolean;
  storageTarget: 'byos' | 'platform' | 'none';
  retentionDays: number;
  pricePerSeat: number;
};

function recConfigKey(companyId: string) {
  return `company_screen_recording_${companyId}`;
}

export async function getRawScreenRecordingState(companyId: string): Promise<ScreenRecordingStoredState> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: recConfigKey(companyId) } });
    if (!row?.value) return { enabled: false, superadminApproved: false };
    const parsed = JSON.parse(row.value) as Partial<ScreenRecordingStoredState>;
    return {
      enabled: Boolean(parsed.enabled),
      superadminApproved: Boolean(parsed.superadminApproved),
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { enabled: false, superadminApproved: false };
  }
}

export async function getCompanyScreenRecordingConfig(
  companyId: string
): Promise<ScreenRecordingResolvedConfig> {
  const [state, byos] = await Promise.all([
    getRawScreenRecordingState(companyId),
    getCompanyByosConfig(companyId).catch(() => null),
  ]);

  const byosConnected = Boolean(byos && byos.enabled && byos.bucket && byos.accessKeyId);
  const canEnable = byosConnected || state.superadminApproved;
  const storageTarget: 'byos' | 'platform' | 'none' = byosConnected
    ? 'byos'
    : state.superadminApproved
    ? 'platform'
    : 'none';

  return {
    enabled: canEnable ? state.enabled : false,
    superadminApproved: state.superadminApproved,
    byosConnected,
    canEnable,
    storageTarget,
    retentionDays: SCREEN_RECORDING_RETENTION_DAYS,
    pricePerSeat: SCREEN_RECORDING_PRICE_PER_SEAT,
  };
}

export async function setCompanyScreenRecordingEnabled(
  companyId: string,
  enabled: boolean
): Promise<{ ok: boolean; error?: string; config?: ScreenRecordingResolvedConfig }> {
  const current = await getCompanyScreenRecordingConfig(companyId);
  if (enabled && !current.canEnable) {
    return {
      ok: false,
      error:
        'Connect your own Cloud Storage (BYOS) or request SuperAdmin approval ($3/employee/month) to enable Screen Recording.',
    };
  }

  const next: ScreenRecordingStoredState = {
    enabled: Boolean(enabled),
    superadminApproved: current.superadminApproved,
    updatedAt: new Date().toISOString(),
  };

  await prisma.setting.upsert({
    where: { key: recConfigKey(companyId) },
    create: { key: recConfigKey(companyId), value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });

  const updated = await getCompanyScreenRecordingConfig(companyId);
  return { ok: true, config: updated };
}

export async function setSuperadminScreenRecordingPermission(
  companyId: string,
  approved: boolean
): Promise<ScreenRecordingResolvedConfig> {
  const raw = await getRawScreenRecordingState(companyId);
  const next: ScreenRecordingStoredState = {
    enabled: approved ? raw.enabled : raw.enabled, // BYOS can still keep enabled if connected
    superadminApproved: Boolean(approved),
    updatedAt: new Date().toISOString(),
  };

  await prisma.setting.upsert({
    where: { key: recConfigKey(companyId) },
    create: { key: recConfigKey(companyId), value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });

  return getCompanyScreenRecordingConfig(companyId);
}
