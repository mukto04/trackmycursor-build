import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const EVENT_RANK: Record<string, number> = {
  purchase: 1,
  activate: 2,
  upgrade: 3,
  downgrade: 3,
  migrate: 3,
  deactivate: 4,
};

const TIER_MAP: Record<number, { tier: number; seatCount: number; priceUsd: number; planName: string }> = {
  1: { tier: 1, seatCount: 10, priceUsd: 69, planName: 'AppSumo Tier 1 (Lifetime - 10 Seats)' },
  2: { tier: 2, seatCount: 30, priceUsd: 199, planName: 'AppSumo Tier 2 (Lifetime - 30 Seats)' },
  3: { tier: 3, seatCount: 50, priceUsd: 299, planName: 'AppSumo Tier 3 (Lifetime - 50 Seats)' },
};

function resolveTierSpec(payload: Record<string, any>) {
  const rawTier = String(payload.tier ?? payload.plan_id ?? payload.planId ?? '1').toLowerCase();
  if (rawTier.includes('3')) return TIER_MAP[3];
  if (rawTier.includes('2')) return TIER_MAP[2];
  return TIER_MAP[1];
}

function parseTimestampSec(raw: string | number | undefined | null): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) {
    return num > 1e12 ? Math.floor(num / 1000) : Math.floor(num);
  }
  const parsed = Date.parse(String(raw));
  if (!Number.isNaN(parsed)) {
    return Math.floor(parsed / 1000);
  }
  return null;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (cleanA.length !== cleanB.length || cleanA.length === 0) return false;
  return crypto.timingSafeEqual(Buffer.from(cleanA, 'utf8'), Buffer.from(cleanB, 'utf8'));
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signatureHeader = req.headers.get('x-appsumo-signature') || '';
    const timestampHeader = req.headers.get('x-appsumo-timestamp') || '';

    const tsSec = parseTimestampSec(timestampHeader);
    if (!tsSec || !signatureHeader) {
      return NextResponse.json({ error: 'Missing signature or timestamp' }, { status: 401 });
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - tsSec) > 300) {
      return NextResponse.json({ error: 'Timestamp expired' }, { status: 401 });
    }

    const secretSetting = await prisma.setting.findUnique({ where: { key: 'appsumo_private_key' } });
    const privateKey = (secretSetting?.value || process.env.APPSUMO_WEBHOOK_SECRET || '').trim();
    if (!privateKey) {
      return NextResponse.json({ error: 'AppSumo private key not configured' }, { status: 401 });
    }

    const expectedSig = crypto
      .createHmac('sha256', privateKey)
      .update(`${timestampHeader}${rawBody}`)
      .digest('hex');

    if (!timingSafeHexEqual(signatureHeader, expectedSig)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody || '{}') as Record<string, any>;
    const event = String(payload.event || '').trim().toLowerCase();
    const licenseKey = String(payload.license_key || '').trim().toUpperCase();
    const prevLicenseKey = String(payload.prev_license_key || '').trim().toUpperCase();

    if (!event) {
      return NextResponse.json({ error: 'Missing event' }, { status: 400 });
    }

    // Synthetic test pings without a license_key still succeed cleanly
    if (!licenseKey) {
      return NextResponse.json({ success: true, event });
    }

    // Event ordering check: ignore events older than the last applied event for this license_key
    const eventTs = parseTimestampSec(payload.created_at) ?? tsSec;
    const eventRank = EVENT_RANK[event] ?? 0;
    const evtStateKey = `appsumo_evt_${licenseKey}`;
    const prevStateRow = await prisma.setting.findUnique({ where: { key: evtStateKey } });
    if (prevStateRow?.value) {
      try {
        const prev = JSON.parse(prevStateRow.value) as { ts: number; rank: number };
        if (eventTs < prev.ts || (eventTs === prev.ts && eventRank <= prev.rank && eventRank > 0)) {
          return NextResponse.json({ success: true, event });
        }
      } catch {
        // Ignore malformed state row
      }
    }

    const spec = resolveTierSpec(payload);
    const planCode = `APPSUMO_T${spec.tier}`;

    await prisma.$transaction(async (tx) => {
      const existing = await tx.redemptionCode.findUnique({ where: { code: licenseKey } });

      if (event === 'purchase' || event === 'activate') {
        if (!existing) {
          await tx.redemptionCode.create({
            data: {
              code: licenseKey,
              tier: spec.tier,
              planName: spec.planName,
              priceUsd: spec.priceUsd,
              seatCount: spec.seatCount,
              durationDays: 36500,
              source: 'AppSumo',
              isRedeemed: false,
            },
          });
        } else {
          await tx.redemptionCode.update({
            where: { id: existing.id },
            data: {
              tier: spec.tier,
              planName: spec.planName,
              priceUsd: spec.priceUsd,
              seatCount: spec.seatCount,
              durationDays: 36500,
            },
          });
          if (event === 'activate' && existing.companyId) {
            await tx.company.update({
              where: { id: existing.companyId },
              data: { plan: planCode, paidSeats: spec.seatCount, subscriptionStatus: 'Active' },
            });
            await tx.subscription.updateMany({
              where: { companyId: existing.companyId },
              data: { plan: planCode, seatCount: spec.seatCount, status: 'Active' },
            });
          }
        }
      } else if (event === 'upgrade' || event === 'downgrade') {
        if (existing) {
          await tx.redemptionCode.update({
            where: { id: existing.id },
            data: {
              tier: spec.tier,
              planName: spec.planName,
              priceUsd: spec.priceUsd,
              seatCount: spec.seatCount,
              durationDays: 36500,
            },
          });
          if (existing.companyId) {
            await tx.company.update({
              where: { id: existing.companyId },
              data: { plan: planCode, paidSeats: spec.seatCount, subscriptionStatus: 'Active' },
            });
            await tx.subscription.updateMany({
              where: { companyId: existing.companyId },
              data: { plan: planCode, seatCount: spec.seatCount, status: 'Active' },
            });
          }
        } else {
          await tx.redemptionCode.create({
            data: {
              code: licenseKey,
              tier: spec.tier,
              planName: spec.planName,
              priceUsd: spec.priceUsd,
              seatCount: spec.seatCount,
              durationDays: 36500,
              source: 'AppSumo',
              isRedeemed: false,
            },
          });
        }
      } else if (event === 'deactivate') {
        if (existing) {
          await tx.redemptionCode.update({
            where: { id: existing.id },
            data: { isRedeemed: true },
          });
          if (existing.companyId) {
            await tx.company.update({
              where: { id: existing.companyId },
              data: { subscriptionStatus: 'Frozen' },
            });
            await tx.subscription.updateMany({
              where: { companyId: existing.companyId },
              data: { status: 'Frozen' },
            });
          }
        } else {
          await tx.redemptionCode.create({
            data: {
              code: licenseKey,
              tier: spec.tier,
              planName: spec.planName,
              priceUsd: spec.priceUsd,
              seatCount: spec.seatCount,
              durationDays: 36500,
              source: 'AppSumo',
              isRedeemed: true,
            },
          });
        }
      } else if (event === 'migrate') {
        const prevCode = prevLicenseKey
          ? await tx.redemptionCode.findUnique({ where: { code: prevLicenseKey } })
          : null;

        await tx.redemptionCode.upsert({
          where: { code: licenseKey },
          create: {
            code: licenseKey,
            tier: spec.tier,
            planName: spec.planName,
            priceUsd: spec.priceUsd,
            seatCount: spec.seatCount,
            durationDays: 36500,
            source: 'AppSumo',
            isRedeemed: prevCode?.isRedeemed ?? false,
            redeemedAt: prevCode?.redeemedAt ?? null,
            redeemedByEmail: prevCode?.redeemedByEmail ?? null,
            redeemedByWhatsapp: prevCode?.redeemedByWhatsapp ?? null,
            companyId: prevCode?.companyId ?? null,
            companyName: prevCode?.companyName ?? null,
          },
          update: {
            tier: spec.tier,
            planName: spec.planName,
            priceUsd: spec.priceUsd,
            seatCount: spec.seatCount,
            durationDays: 36500,
            companyId: prevCode?.companyId ?? existing?.companyId ?? null,
          },
        });

        const linkedCompanyId = prevCode?.companyId ?? existing?.companyId;
        if (linkedCompanyId) {
          await tx.company.update({
            where: { id: linkedCompanyId },
            data: { plan: planCode, paidSeats: spec.seatCount, subscriptionStatus: 'Active' },
          });
          await tx.subscription.updateMany({
            where: { companyId: linkedCompanyId },
            data: { plan: planCode, seatCount: spec.seatCount, status: 'Active' },
          });
        }
      }

      await tx.setting.upsert({
        where: { key: evtStateKey },
        create: { key: evtStateKey, value: JSON.stringify({ ts: eventTs, rank: eventRank }) },
        update: { value: JSON.stringify({ ts: eventTs, rank: eventRank }) },
      });
    });

    return NextResponse.json({ success: true, event });
  } catch (err) {
    console.error('AppSumo webhook error:', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
