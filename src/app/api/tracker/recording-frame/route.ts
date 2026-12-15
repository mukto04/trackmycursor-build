import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';
import { getWorkerRequest } from '@/lib/worker-request';
import {
  getCompanyScreenRecordingConfig,
  SCREEN_RECORDING_RETENTION_DAYS,
} from '@/lib/screen-recording';

export const dynamic = 'force-dynamic';

type RecIndexItem = {
  key: string;
  ts: number;
};

function recIndexKey(userId: string) {
  return `rec_index_${userId}`;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || '';
    if (!userId) {
      return NextResponse.json({ enabled: false, error: 'Missing userId' }, { status: 400 });
    }
    const auth = await requireTrackerUser(userId, req);
    if ('error' in auth) return auth.error;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { companyId: true },
    });
    if (!user?.companyId) {
      return NextResponse.json({ enabled: false });
    }
    const config = await getCompanyScreenRecordingConfig(user.companyId);
    return NextResponse.json({
      ok: true,
      enabled: config.enabled,
      intervalSeconds: 5,
      retentionDays: config.retentionDays,
    });
  } catch {
    return NextResponse.json({ enabled: false }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { userId?: string; frameBase64?: string };
    const userId = String(body.userId || '');
    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }
    const auth = await requireTrackerUser(userId, req);
    if ('error' in auth) return auth.error;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { companyId: true },
    });
    if (!user?.companyId) {
      return NextResponse.json({ error: 'No company' }, { status: 400 });
    }

    const config = await getCompanyScreenRecordingConfig(user.companyId);
    if (!config.enabled) {
      return NextResponse.json({ ok: false, enabled: false });
    }

    const raw = String(body.frameBase64 || '');
    if (!raw) {
      return NextResponse.json({ error: 'frameBase64 required' }, { status: 400 });
    }

    const cleaned = raw.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const buf = Buffer.from(cleaned, 'base64');
    if (buf.length === 0 || buf.length > 2 * 1024 * 1024) {
      return NextResponse.json({ error: 'Invalid frame size' }, { status: 400 });
    }

    const bucket = getWorkerRequest()?.screenshots;
    if (!bucket) {
      return NextResponse.json({ ok: false, error: 'Storage bucket unavailable' }, { status: 503 });
    }

    const now = Date.now();
    const fileKey = `recordings/${userId}/${now}.jpg`;
    await bucket.put(fileKey, buf, {
      httpMetadata: { contentType: 'image/jpeg' },
    });

    // Update rolling 3-day index & auto-prune expired frames
    const cutoff = now - SCREEN_RECORDING_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const existingRow = await prisma.setting.findUnique({ where: { key: recIndexKey(userId) } });
    let items: RecIndexItem[] = [];
    if (existingRow?.value) {
      try {
        const parsed = JSON.parse(existingRow.value);
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        items = [];
      }
    }

    const expired = items.filter((it) => it.ts < cutoff);
    const active = [...items.filter((it) => it.ts >= cutoff), { key: fileKey, ts: now }].slice(-2500);

    await prisma.setting.upsert({
      where: { key: recIndexKey(userId) },
      create: { key: recIndexKey(userId), value: JSON.stringify(active) },
      update: { value: JSON.stringify(active) },
    });

    if (expired.length > 0) {
      await Promise.allSettled(expired.slice(0, 50).map((it) => bucket.delete(it.key)));
    }

    return NextResponse.json({ ok: true, key: fileKey, ts: now });
  } catch (err) {
    console.error('[RecordingFrame] POST error:', err);
    return NextResponse.json({ error: 'Failed to store recording frame' }, { status: 500 });
  }
}
