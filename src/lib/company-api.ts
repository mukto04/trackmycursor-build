import { prisma } from '@/lib/prisma';

export type CompanyApiConfig = {
  apiKey: string | null;
  webhookUrl: string;
  webhookEnabled: boolean;
  createdAt?: string;
};

function apiConfigKey(companyId: string) {
  return `company_api_config_${companyId}`;
}

function apiKeyLookupKey(apiKey: string) {
  return `company_api_key_lookup_${apiKey}`;
}

export function generateApiKey(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let token = '';
  for (let i = 0; i < 36; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `tmc_live_${token}`;
}

export async function getCompanyApiConfig(companyId: string): Promise<CompanyApiConfig> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: apiConfigKey(companyId) } });
    if (!row?.value) return { apiKey: null, webhookUrl: '', webhookEnabled: false };
    const parsed = JSON.parse(row.value) as Partial<CompanyApiConfig>;
    return {
      apiKey: typeof parsed.apiKey === 'string' && parsed.apiKey ? parsed.apiKey : null,
      webhookUrl: typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl : '',
      webhookEnabled: Boolean(parsed.webhookEnabled),
      createdAt: parsed.createdAt,
    };
  } catch {
    return { apiKey: null, webhookUrl: '', webhookEnabled: false };
  }
}

export async function rotateCompanyApiKey(companyId: string): Promise<CompanyApiConfig> {
  const existing = await getCompanyApiConfig(companyId);
  if (existing.apiKey) {
    await prisma.setting.deleteMany({ where: { key: apiKeyLookupKey(existing.apiKey) } });
  }
  const newKey = generateApiKey();
  const next: CompanyApiConfig = {
    ...existing,
    apiKey: newKey,
    createdAt: new Date().toISOString(),
  };
  await Promise.all([
    prisma.setting.upsert({
      where: { key: apiConfigKey(companyId) },
      create: { key: apiConfigKey(companyId), value: JSON.stringify(next) },
      update: { value: JSON.stringify(next) },
    }),
    prisma.setting.upsert({
      where: { key: apiKeyLookupKey(newKey) },
      create: { key: apiKeyLookupKey(newKey), value: companyId },
      update: { value: companyId },
    }),
  ]);
  return next;
}

export async function saveCompanyWebhook(
  companyId: string,
  webhookUrl: string,
  webhookEnabled: boolean
): Promise<CompanyApiConfig> {
  const existing = await getCompanyApiConfig(companyId);
  const next: CompanyApiConfig = {
    ...existing,
    webhookUrl: String(webhookUrl || '').trim(),
    webhookEnabled: Boolean(webhookEnabled),
  };
  await prisma.setting.upsert({
    where: { key: apiConfigKey(companyId) },
    create: { key: apiConfigKey(companyId), value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
  return next;
}

export async function authenticateCompanyApiKey(req: Request): Promise<{ companyId: string; companyName: string } | null> {
  const auth = req.headers.get('authorization') || '';
  const xKey = req.headers.get('x-api-key') || '';
  const rawKey = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : xKey.trim();
  if (!rawKey || !rawKey.startsWith('tmc_live_')) return null;

  const lookup = await prisma.setting.findUnique({ where: { key: apiKeyLookupKey(rawKey) } });
  if (!lookup?.value) return null;

  const company = await prisma.company.findUnique({
    where: { id: lookup.value },
    select: { id: true, name: true },
  });
  if (!company) return null;
  return { companyId: company.id, companyName: company.name };
}
