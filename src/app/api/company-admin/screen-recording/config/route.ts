import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import {
  getCompanyScreenRecordingConfig,
  setCompanyScreenRecordingEnabled,
} from '@/lib/screen-recording';
import { prisma } from '@/lib/prisma';
import { recordCompanyAuditLog } from '@/lib/audit-log';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const config = await getCompanyScreenRecordingConfig(admin.companyId);
    return NextResponse.json({ ok: true, config });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const body = (await req.json().catch(() => ({}))) as { enabled?: boolean };
    const enabled = Boolean(body.enabled);

    const res = await setCompanyScreenRecordingEnabled(admin.companyId, enabled);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 403 });
    }

    const actor = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { name: true, email: true },
    });

    await recordCompanyAuditLog(admin.companyId, {
      actorEmail: actor?.email || 'admin',
      actorName: actor?.name || actor?.email || 'Admin',
      action: enabled ? 'Enabled Screen Recording' : 'Disabled Screen Recording',
      category: 'settings',
      target: 'Screen Recording (3-Day Backup)',
      details: `${enabled ? 'Enabled' : 'Disabled'} HD Screen Recording & Playback (${res.config?.storageTarget === 'byos' ? 'Own Cloud Server' : 'TrackMyCursor Cloud'})`,
    });

    return NextResponse.json({ ok: true, config: res.config });
  } catch (err) {
    console.error('[ScreenRecording Config] POST error:', err);
    return NextResponse.json({ error: 'Failed to update screen recording setting' }, { status: 500 });
  }
}
