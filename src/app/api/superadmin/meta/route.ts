import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getMetaConfig, getMetaDeliveryDiagnostics } from '@/lib/meta-capi';

export const dynamic = 'force-dynamic';

async function requireSuperadmin() {
  const session = await getSession();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'SUPERADMIN') {
    return null;
  }
  return session;
}

export async function GET() {
  const session = await requireSuperadmin();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [cfg, diagnostics] = await Promise.all([getMetaConfig(), getMetaDeliveryDiagnostics()]);
  return NextResponse.json({
    success: true,
    config: {
      pixelId: cfg.pixelId,
      pixelLocked: /^\d{5,25}$/.test(process.env.META_PIXEL_ID?.trim() ?? ''),
      accessTokenConfigured: Boolean(cfg.accessToken),
      testEventCode: cfg.testEventCode,
      liveEnabled: cfg.liveEnabled,
      liveLocked: /^(0|false)$/i.test(process.env.META_CAPI_LIVE_ENABLED?.trim() ?? ''),
      envOverrides: {
        pixelId: Boolean(process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID),
        accessToken: Boolean(process.env.META_CAPI_ACCESS_TOKEN),
        testEventCode: Boolean(process.env.META_TEST_EVENT_CODE),
      },
    },
    diagnostics,
  });
}

export async function POST(req: Request) {
  const session = await requireSuperadmin();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    pixelId?: string;
    accessToken?: string;
    testEventCode?: string;
    liveEnabled?: boolean;
  };

  if (body.liveEnabled === true && /^(0|false)$/i.test(process.env.META_CAPI_LIVE_ENABLED?.trim() ?? '')) {
    return NextResponse.json({ error: 'Live delivery is disabled by deployment configuration.' }, { status: 409 });
  }

  const ops: Array<Promise<unknown>> = [];
  if (typeof body.pixelId === 'string' && !/^\d{5,25}$/.test(process.env.META_PIXEL_ID?.trim() ?? '')) {
    const val = body.pixelId.trim();
    if (val && !/^\d{5,25}$/.test(val)) return NextResponse.json({ error: "Invalid Meta Pixel ID." }, { status: 400 });
    ops.push(
      prisma.setting.upsert({
        where: { key: 'meta_pixel_id' },
        create: { key: 'meta_pixel_id', value: val },
        update: { value: val },
      })
    );
  }
  if (typeof body.accessToken === 'string' && body.accessToken.trim().length > 0) {
    const val = body.accessToken.trim();
    ops.push(
      prisma.setting.upsert({
        where: { key: 'meta_capi_access_token' },
        create: { key: 'meta_capi_access_token', value: val },
        update: { value: val },
      })
    );
  }
  if (typeof body.testEventCode === 'string') {
    const val = body.testEventCode.trim();
    ops.push(
      prisma.setting.upsert({
        where: { key: 'meta_test_event_code' },
        create: { key: 'meta_test_event_code', value: val },
        update: { value: val },
      })
    );
  }
  if (typeof body.liveEnabled === 'boolean') {
    const val = body.liveEnabled ? 'true' : 'false';
    ops.push(
      prisma.setting.upsert({
        where: { key: 'meta_capi_live_enabled' },
        create: { key: 'meta_capi_live_enabled', value: val },
        update: { value: val },
      })
    );
  }

  await Promise.all(ops);
  return NextResponse.json({ success: true });
}
