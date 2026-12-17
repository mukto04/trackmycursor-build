import { prisma } from '@/lib/prisma';

export type AppCategoryValue = 'productive' | 'unproductive';

export type CompanyAppCategoryRules = {
  global: Record<string, AppCategoryValue>;
  byDepartment: Record<string, Record<string, AppCategoryValue>>;
};

function appCatKey(companyId: string) {
  return `company_app_categories_${companyId}`;
}

export function normalizeAppKey(appName: string): string {
  return String(appName || '').trim().toLowerCase();
}

export async function getCompanyAppCategoryRules(companyId: string): Promise<CompanyAppCategoryRules> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: appCatKey(companyId) } });
    if (!row?.value) return { global: {}, byDepartment: {} };
    const parsed = JSON.parse(row.value);
    if (!parsed || typeof parsed !== 'object') return { global: {}, byDepartment: {} };

    // New structured format
    if ('global' in parsed || 'byDepartment' in parsed) {
      return {
        global: parsed.global && typeof parsed.global === 'object' ? parsed.global : {},
        byDepartment: parsed.byDepartment && typeof parsed.byDepartment === 'object' ? parsed.byDepartment : {},
      };
    }

    // Backward compatibility with legacy flat map
    return {
      global: parsed as Record<string, AppCategoryValue>,
      byDepartment: {},
    };
  } catch {
    return { global: {}, byDepartment: {} };
  }
}

export async function setCompanyAppCategoryRule(
  companyId: string,
  appName: string,
  category: AppCategoryValue,
  departmentId?: string | null
): Promise<CompanyAppCategoryRules> {
  const key = normalizeAppKey(appName);
  const existing = await getCompanyAppCategoryRules(companyId);

  const deptId = departmentId && departmentId !== 'all' && departmentId !== 'unassigned' ? departmentId : null;

  const next: CompanyAppCategoryRules = {
    global: { ...existing.global },
    byDepartment: { ...existing.byDepartment },
  };

  if (deptId) {
    next.byDepartment[deptId] = {
      ...(next.byDepartment[deptId] || {}),
      [key]: category,
    };
  } else {
    next.global[key] = category;
  }

  await prisma.setting.upsert({
    where: { key: appCatKey(companyId) },
    create: { key: appCatKey(companyId), value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
  return next;
}

export function resolveAppIsUnproductive(
  rules: CompanyAppCategoryRules,
  appName: string,
  departmentId: string | null | undefined,
  defaultIsUnproductive: boolean
): { isUnproductive: boolean; isDeptOverride: boolean } {
  const key = normalizeAppKey(appName);
  if (departmentId && departmentId !== 'all' && departmentId !== 'unassigned') {
    const deptRule = rules.byDepartment?.[departmentId]?.[key];
    if (deptRule === 'productive' || deptRule === 'unproductive') {
      return { isUnproductive: deptRule === 'unproductive', isDeptOverride: true };
    }
  }
  const globalRule = rules.global?.[key];
  if (globalRule === 'productive' || globalRule === 'unproductive') {
    return { isUnproductive: globalRule === 'unproductive', isDeptOverride: false };
  }
  return { isUnproductive: defaultIsUnproductive, isDeptOverride: false };
}

const DEFAULT_UNPRODUCTIVE_PATTERNS = [
  /youtube/i,
  /facebook/i,
  /instagram/i,
  /tiktok/i,
  /netflix/i,
  /reddit/i,
  /twitch/i,
  /steam/i,
  /epic games/i,
  /spotify/i,
  /prime video/i,
  /disney\+/i,
  /twitter/i,
  /\bx\.com\b/i,
  /9gag/i,
  /pinterest/i,
];

export function isDefaultUnproductiveApp(appName: string): boolean {
  const s = String(appName || '').trim();
  if (!s) return false;
  return DEFAULT_UNPRODUCTIVE_PATTERNS.some((re) => re.test(s));
}

/**
 * Computes true Productive vs Unproductive seconds for an employee from their
 * activity logs' `activeApps` using company + department App Categorisation rules.
 * Never penalizes normal reading/thinking/meeting time (unlike mouse/keyboard idle %).
 */
export function computeEmployeeProductivitySplit(
  workedSeconds: number,
  activities: Array<{ activeApps: string | null }>,
  rules: CompanyAppCategoryRules,
  departmentId?: string | null
): { productiveSeconds: number; unproductiveSeconds: number } {
  if (workedSeconds <= 0) return { productiveSeconds: 0, unproductiveSeconds: 0 };

  let prodAppSec = 0;
  let unprodAppSec = 0;

  for (const act of activities) {
    if (!act.activeApps) continue;
    try {
      const parsed = JSON.parse(act.activeApps);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const name = typeof item === 'string' ? item : String(item?.name || item?.app || item?.title || '');
          const dur = typeof item === 'object' && item !== null ? Number(item.duration || item.seconds || 60) : 60;
          if (!name || !Number.isFinite(dur) || dur <= 0) continue;
          const { isUnproductive } = resolveAppIsUnproductive(
            rules,
            name,
            departmentId,
            isDefaultUnproductiveApp(name)
          );
          if (isUnproductive) unprodAppSec += dur;
          else prodAppSec += dur;
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [name, val] of Object.entries(parsed)) {
          const dur = Number(val);
          if (!name || !Number.isFinite(dur) || dur <= 0) continue;
          const { isUnproductive } = resolveAppIsUnproductive(
            rules,
            name,
            departmentId,
            isDefaultUnproductiveApp(name)
          );
          if (isUnproductive) unprodAppSec += dur;
          else prodAppSec += dur;
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const totalAppSec = prodAppSec + unprodAppSec;
  if (totalAppSec <= 0 || unprodAppSec <= 0) {
    return { productiveSeconds: workedSeconds, unproductiveSeconds: 0 };
  }

  const unprodRatio = Math.min(1, unprodAppSec / totalAppSec);
  const unproductiveSeconds = Math.min(workedSeconds, Math.round(workedSeconds * unprodRatio));
  const productiveSeconds = Math.max(0, workedSeconds - unproductiveSeconds);
  return { productiveSeconds, unproductiveSeconds };
}
