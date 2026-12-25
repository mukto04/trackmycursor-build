import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';

export const dynamic = 'force-dynamic';

const MAX_DATA_URL_BYTES = 48 * 1024;

function appIconKey(appName: string) {
  const slug = String(appName || '')
    .trim()
    .toLowerCase()
    .replace(/\.exe$/i, '')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 80);
  return slug ? `app_icon_${slug}` : '';
}

// Desktop tracker uploads the real OS icon (extracted from the .exe / .app) once per app.
export async function POST(req: Request) {
  try {
    const auth = await requireTrackerUser(undefined, req);
    if ('error' in auth) return auth.error;

    const body = (await req.json().catch(() => ({}))) as { appName?: string; dataUrl?: string };
    const key = appIconKey(body.appName || '');
    const dataUrl = String(body.dataUrl || '');
    if (!key || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > MAX_DATA_URL_BYTES) {
      return NextResponse.json({ error: 'Invalid icon payload' }, { status: 400 });
    }

    const existing = await prisma.setting.findUnique({ where: { key } });
    if (existing?.value !== dataUrl) {
      await prisma.setting.upsert({
        where: { key },
        create: { key, value: dataUrl },
        update: { value: dataUrl },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Failed to save app icon:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Public, cacheable PNG for admin/employee web panels.
export async function GET(req: Request) {
  try {
    const name = new URL(req.url).searchParams.get('name') || '';
    const key = appIconKey(name);
    if (!key) return new NextResponse('Not found', { status: 404 });

    const setting = await prisma.setting.findUnique({ where: { key } });
    const value = setting?.value || '';
    const match = value.match(/^data:image\/png;base64,(.+)$/);
    if (!match) {
      return new NextResponse('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=600' } });
    }
    const bytes = Uint8Array.from(atob(match[1]), (c) => c.charCodeAt(0));
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
