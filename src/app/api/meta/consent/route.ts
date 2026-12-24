import { NextResponse } from 'next/server';
import { isMetaConsentId, revokeMetaConsent } from '@/lib/meta-capi';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) {
    return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  }
  if (!checkRateLimit(`meta-consent:${getClientIp(req.headers)}`, 60, 60_000).allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (!isMetaConsentId(body?.consentId)) {
    return NextResponse.json({ error: 'Invalid consent reference.' }, { status: 400 });
  }
  await revokeMetaConsent(body.consentId);
  return new Response(null, { status: 204 });
}
