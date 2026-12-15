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
