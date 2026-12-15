import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  getCompanyScreenRecordingConfig,
  setSuperadminScreenRecordingPermission,
} from '@/lib/screen-recording';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user || session.user.role !== 'SUPERADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const companyId = url.searchParams.get('companyId') || '';
  if (!companyId) return NextResponse.json({ error: 'companyId required' }, { status: 400 });

  const config = await getCompanyScreenRecordingConfig(companyId);
  return NextResponse.json({ ok: true, config });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user || session.user.role !== 'SUPERADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { companyId?: string; approved?: boolean };
  const companyId = String(body.companyId || '').trim();
  if (!companyId) return NextResponse.json({ error: 'companyId required' }, { status: 400 });

  const config = await setSuperadminScreenRecordingPermission(companyId, Boolean(body.approved));
  return NextResponse.json({ ok: true, config });
}
