import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { recordCompanyAuditLog } from '@/lib/audit-log';

export const dynamic = 'force-dynamic';

type ApprovalRecord = {
  status: 'APPROVED' | 'REJECTED';
  reviewedBy: string;
  reviewedAt: string;
};

function approvalsKey(companyId: string) {
  return `company_timesheet_approvals_${companyId}`;
}

async function loadApprovals(companyId: string): Promise<Record<string, ApprovalRecord>> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: approvalsKey(companyId) } });
    if (!row?.value) return {};
    const parsed = JSON.parse(row.value);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ApprovalRecord>) : {};
  } catch {
    return {};
  }
}

export async function GET(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/timesheets');
    const url = new URL(req.url);
    const rangeKey = url.searchParams.get('rangeKey') || '';
    const all = await loadApprovals(admin.companyId);

    if (!rangeKey) {
      return NextResponse.json({ ok: true, approvals: all });
    }

    const filtered: Record<string, ApprovalRecord> = {};
    const suffix = `:${rangeKey}`;
    for (const [k, v] of Object.entries(all)) {
      if (k.endsWith(suffix)) {
        const userId = k.slice(0, -suffix.length);
        filtered[userId] = v;
      }
    }
    return NextResponse.json({ ok: true, approvals: filtered });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/timesheets');
    const body = (await req.json().catch(() => ({}))) as {
      userId?: string;
      employeeName?: string;
      rangeKey?: string;
      status?: 'APPROVED' | 'REJECTED' | 'PENDING';
    };

    const userId = String(body.userId || '').trim();
    const rangeKey = String(body.rangeKey || '').trim();
    const status = body.status;

    if (!userId || !rangeKey || !status) {
      return NextResponse.json({ error: 'userId, rangeKey, and status are required' }, { status: 400 });
    }

    const all = await loadApprovals(admin.companyId);
    const mapKey = `${userId}:${rangeKey}`;
    const actor = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { name: true, email: true },
    });
    const actorName = actor?.name || actor?.email || 'Admin';
    const actorEmail = actor?.email || 'admin';

    if (status === 'PENDING') {
      delete all[mapKey];
    } else {
      all[mapKey] = {
        status,
        reviewedBy: actorName,
        reviewedAt: new Date().toISOString(),
      };
    }

    await prisma.setting.upsert({
      where: { key: approvalsKey(admin.companyId) },
      create: { key: approvalsKey(admin.companyId), value: JSON.stringify(all) },
      update: { value: JSON.stringify(all) },
    });

    await recordCompanyAuditLog(admin.companyId, {
      actorEmail,
      actorName,
      action: status === 'APPROVED' ? 'Approved Timesheet' : status === 'REJECTED' ? 'Rejected Timesheet' : 'Reset Timesheet Status',
      category: 'timesheet',
      target: body.employeeName || userId,
      details: `Marked timesheet (${rangeKey}) for ${body.employeeName || userId} as ${status}`,
    });

    return NextResponse.json({ ok: true, record: all[mapKey] || null });
  } catch (err) {
    console.error('[TimesheetApprovals] POST error:', err);
    return NextResponse.json({ error: 'Failed to update timesheet approval' }, { status: 500 });
  }
}
