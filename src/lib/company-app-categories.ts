import { prisma } from '@/lib/prisma';

export type AppCategoryValue = 'productive' | 'unproductive';

function appCatKey(companyId: string) {
  return `company_app_categories_${companyId}`;
}

export function normalizeAppKey(appName: string): string {
  return String(appName || '').trim().toLowerCase();
}

export async function getCompanyAppCategories(companyId: string): Promise<Record<string, AppCategoryValue>> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: appCatKey(companyId) } });
    if (!row?.value) return {};
    const parsed = JSON.parse(row.value);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, AppCategoryValue>;
  } catch {
    return {};
  }
}

export async function setCompanyAppCategory(
  companyId: string,
  appName: string,
  category: AppCategoryValue
): Promise<Record<string, AppCategoryValue>> {
  const key = normalizeAppKey(appName);
  const existing = await getCompanyAppCategories(companyId);
  const next = { ...existing, [key]: category };
  await prisma.setting.upsert({
    where: { key: appCatKey(companyId) },
    create: { key: appCatKey(companyId), value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
  return next;
}
