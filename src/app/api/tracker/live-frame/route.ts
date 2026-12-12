import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';
import { saveScreenshotFile } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const MAX_LIVE_FRAME_BYTES = 550 * 1024; // 550 KB max per live frame

function liveReqKey(userId: string) {
  return `live_view_req_${userId}`;
}

function liveMetaKey(userId: string) {
  return `live_view_meta_${userId}`;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || '';
    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    const auth = await requireTrackerUser(userId, req);
    if ('error' in auth) return auth.error;

    const setting = await prisma.setting.findUnique({
      where: { key: liveReqKey(userId) },
    });

    if (!setting) {
      return NextResponse.json({ active: false });
    }

    try {
      const parsed = JSON.parse(setting.value) as { expiresAt?: number };
      const active = typeof parsed.expiresAt === 'number' && parsed.expiresAt > Date.now();
      return NextResponse.json({ active });
    } catch {
      return NextResponse.json({ active: false });
    }
  } catch (err) {
    console.error('[LiveFrame] GET error:', err);
    return NextResponse.json({ active: false });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      userId?: string;
      imageBase64?: string;
      activeApp?: string;
      activityScore?: number;
    };

    const userId = body.userId || '';
    if (!userId || !body.imageBase64) {
      return NextResponse.json({ error: 'Missing userId or imageBase64' }, { status: 400 });
    }

    const auth = await requireTrackerUser(userId, req);
    if ('error' in auth) return auth.error;

    // Verify a company admin is actively watching before storing frame
    const reqSetting = await prisma.setting.findUnique({
      where: { key: liveReqKey(userId) },
    });
    let isRequested = false;
    if (reqSetting) {
      try {
        const parsed = JSON.parse(reqSetting.value) as { expiresAt?: number };
        isRequested = typeof parsed.expiresAt === 'number' && parsed.expiresAt > Date.now();
      } catch {
        isRequested = false;
      }
    }
    if (!isRequested) {
      return NextResponse.json({ ok: true, active: false });
    }

    const match = body.imageBase64.match(/^data:image\/(jpeg|jpg|webp|png);base64,(.+)$/i);
    if (!match) {
      return NextResponse.json({ error: 'Invalid image format' }, { status: 400 });
    }

    const rawBytes = Buffer.from(match[2], 'base64');
    if (rawBytes.byteLength > MAX_LIVE_FRAME_BYTES) {
      return NextResponse.json({ error: 'Live frame too large' }, { status: 413 });
    }

    const contentType = match[1].toLowerCase() === 'png'
      ? 'image/png'
      : match[1].toLowerCase() === 'webp'
      ? 'image/webp'
      : 'image/jpeg';

    const filename = `screenshots/live-${userId}.jpg`;
    await saveScreenshotFile(filename, new Uint8Array(rawBytes), contentType, auth.user.companyId);

    const updatedAt = Date.now();
    const metaValue = JSON.stringify({
      updatedAt,
      activeApp: typeof body.activeApp === 'string' ? body.activeApp.slice(0, 120) : '',
      activityScore:
        typeof body.activityScore === 'number' && Number.isFinite(body.activityScore)
          ? Math.max(0, Math.min(100, Math.round(body.activityScore)))
          : 0,
    });

    await prisma.setting.upsert({
      where: { key: liveMetaKey(userId) },
      create: { key: liveMetaKey(userId), value: metaValue },
      update: { value: metaValue },
    });

    return NextResponse.json({ ok: true, active: true, updatedAt });
  } catch (err) {
    console.error('[LiveFrame] POST error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
