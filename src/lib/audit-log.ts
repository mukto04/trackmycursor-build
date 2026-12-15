import { prisma } from '@/lib/prisma';

export type AuditLogEntry = {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorName: string;
  action: string;
  category: 'app_category' | 'timesheet' | 'department' | 'employee' | 'settings' | 'manual_time';
  target?: string;
  details: string;
};

const MAX_LOGS = 250;

function auditKey(companyId: string) {
  return `company_audit_logs_${companyId}`;
}

export async function getCompanyAuditLogs(companyId: string): Promise<AuditLogEntry[]> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: auditKey(companyId) } });
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? (parsed as AuditLogEntry[]) : [];
  } catch {
    return [];
  }
}

export async function recordCompanyAuditLog(
  companyId: string,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): Promise<void> {
  try {
    const existing = await getCompanyAuditLogs(companyId);
    const nextEntry: AuditLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const updated = [nextEntry, ...existing].slice(0, MAX_LOGS);
    await prisma.setting.upsert({
      where: { key: auditKey(companyId) },
      create: { key: auditKey(companyId), value: JSON.stringify(updated) },
      update: { value: JSON.stringify(updated) },
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record:', err);
  }
}
