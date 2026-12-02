import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const admin = await getSuperadminUser();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as {
    privateKey?: string;
    clientId?: string;
    clientSecret?: string;
  };

  const entries: Array<[string, string]> = [];
  if (typeof body.privateKey === 'string' && body.privateKey.trim()) {
    entries.push(['appsumo_private_key', body.privateKey.trim()]);
  }
  if (typeof body.clientId === 'string' && body.clientId.trim()) {
    entries.push(['appsumo_client_id', body.clientId.trim()]);
  }
  if (typeof body.clientSecret === 'string' && body.clientSecret.trim()) {
    entries.push(['appsumo_client_secret', body.clientSecret.trim()]);
  }

  for (const [key, value] of entries) {
    await prisma.setting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });
  }

  return NextResponse.json({ success: true });
}
