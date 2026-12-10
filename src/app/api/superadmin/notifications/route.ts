import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSuperadminUser } from '@/lib/superadmin';

export const dynamic = 'force-dynamic';

export interface AdminNotification {
  id: string;
  type: 'user' | 'trial' | 'purchase' | 'dealmirror' | 'appsumo' | 'dealfuel';
  title: string;
  message: string;
  timestamp: string;
  link: string;
  badgeText: string;
  badgeColor: string;
}

export async function GET() {
  try {
    const admin = await getSuperadminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [unverifiedSettings, recentUsers, pendingTrials, recentPayments, recentRedemptions, readSetting] =
      await Promise.all([
        prisma.setting.findMany({
          where: { key: { startsWith: 'signup_unverified_' } },
        }),
        prisma.user.findMany({
          where: {
            role: 'ADMIN',
            company: { name: { not: 'Superadmin HQ' } },
            createdAt: { gte: sevenDaysAgo },
          },
          include: {
            company: {
              select: { name: true, plan: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 15,
        }),
        prisma.trialRequest.findMany({
          where: { status: 'PENDING' },
          orderBy: { createdAt: 'desc' },
          take: 15,
        }),
        prisma.payment.findMany({
          where: {
            OR: [{ status: 'PAID' }, { status: 'Paid' }],
            createdAt: { gte: sevenDaysAgo },
          },
          include: {
            company: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        prisma.redemptionCode.findMany({
          where: {
            isRedeemed: true,
            redeemedAt: { gte: sevenDaysAgo },
          },
          orderBy: { redeemedAt: 'desc' },
          take: 10,
        }),
        prisma.setting.findUnique({
          where: { key: 'superadmin_read_notifications' },
        }),
      ]);

    let serverReadIds: string[] = [];
    if (readSetting?.value) {
      try {
        const parsed = JSON.parse(readSetting.value);
        if (Array.isArray(parsed)) {
          serverReadIds = parsed.filter((id): id is string => typeof id === 'string');
        }
      } catch {}
    }

    const notifications: AdminNotification[] = [];

    // 1. Unverified Signup Leads
    for (const s of unverifiedSettings) {
      try {
        const data = JSON.parse(s.value);
        const email = String(data.email || '').toLowerCase().trim();
        notifications.push({
          id: `unverified_${email}`,
          type: 'user',
          title: `Signup Attempt: ${data.companyName || data.name || email}`,
          message: `${data.name || 'User'} (${email}) entered details, OTP verification pending.`,
          timestamp: data.createdAt || new Date().toISOString(),
          link: '/superadmin/users',
          badgeText: 'OTP Pending',
          badgeColor: '#eab308',
        });
      } catch {}
    }

    // 2. Verified Accounts
    for (const u of recentUsers) {
      notifications.push({
        id: `user_${u.id}`,
        type: 'user',
        title: `New Account: ${u.name || u.email}`,
        message: `${u.company?.name || 'Company'} joined on ${u.company?.plan || 'FREE'} plan.`,
        timestamp: u.createdAt.toISOString(),
        link: '/superadmin/users',
        badgeText: 'Verified User',
        badgeColor: '#22c55e',
      });
    }

    // 3. Trial Requests
    for (const t of pendingTrials) {
      notifications.push({
        id: `trial_${t.id}`,
        type: 'trial',
        title: `Free Trial Request: ${t.companyName}`,
        message: `${t.adminEmail} requested ${t.seatCount || 10}-seat free trial. Awaiting approval.`,
        timestamp: t.createdAt.toISOString(),
        link: '/superadmin/trials',
        badgeText: 'Trial Review',
        badgeColor: '#38bdf8',
      });
    }

    // 4. Payments
    for (const p of recentPayments) {
      const amountStr = `$${(p.amount / 100).toFixed(2)}`;
      notifications.push({
        id: `payment_${p.id}`,
        type: 'purchase',
        title: `Payment: ${amountStr} Received`,
        message: `${p.company?.name || 'Workspace'} completed purchase.`,
        timestamp: p.createdAt.toISOString(),
        link: '/superadmin/purchases',
        badgeText: 'Payment Paid',
        badgeColor: '#10b981',
      });
    }

    // 5. Partner LTD Redemptions (DealMirror, AppSumo, DealFuel)
    let dealmirrorCount = 0;
    let appsumoCount = 0;
    let dealfuelCount = 0;

    for (const r of recentRedemptions) {
      const upperCode = String(r.code || '').toUpperCase();
      const isDealFuel = upperCode.startsWith('DF');
      const isAppSumo = upperCode.startsWith('AS');

      if (isDealFuel) {
        dealfuelCount++;
        notifications.push({
          id: `df_${r.id}`,
          type: 'dealfuel',
          title: `DealFuel License: ${r.code}`,
          message: `${r.companyName || r.redeemedByEmail || 'Client'} redeemed ${r.seatCount || 10}-seat LTD code.`,
          timestamp: r.redeemedAt ? r.redeemedAt.toISOString() : r.createdAt.toISOString(),
          link: '/superadmin/dealfuel',
          badgeText: 'DealFuel',
          badgeColor: '#f97316',
        });
      } else if (isAppSumo) {
        appsumoCount++;
        notifications.push({
          id: `as_${r.id}`,
          type: 'appsumo',
          title: `AppSumo License: ${r.code}`,
          message: `${r.companyName || r.redeemedByEmail || 'Client'} redeemed ${r.seatCount || 10}-seat LTD code.`,
          timestamp: r.redeemedAt ? r.redeemedAt.toISOString() : r.createdAt.toISOString(),
          link: '/superadmin/appsumo',
          badgeText: 'AppSumo',
          badgeColor: '#eab308',
        });
      } else {
        dealmirrorCount++;
        notifications.push({
          id: `dm_${r.id}`,
          type: 'dealmirror',
          title: `DealMirror License: ${r.code}`,
          message: `${r.companyName || r.redeemedByEmail || 'Client'} redeemed ${r.seatCount || 50}-seat LTD code.`,
          timestamp: r.redeemedAt ? r.redeemedAt.toISOString() : r.createdAt.toISOString(),
          link: '/superadmin/dealmirror',
          badgeText: 'DealMirror',
          badgeColor: '#a855f7',
        });
      }
    }

    // Sort newest first
    notifications.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    const counts = {
      newUsers: unverifiedSettings.length + recentUsers.length,
      trials: pendingTrials.length,
      purchases: recentPayments.length,
      dealmirror: dealmirrorCount,
      appsumo: appsumoCount,
      dealfuel: dealfuelCount,
      total: notifications.length,
    };

    return NextResponse.json({
      ok: true,
      counts,
      readIds: serverReadIds,
      notifications,
    });
  } catch (error: any) {
    console.error('Failed to fetch superadmin notifications:', error);
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await getSuperadminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as { readIds?: unknown };
    const incoming = Array.isArray(body.readIds)
      ? body.readIds.filter((id): id is string => typeof id === 'string')
      : [];

    const existing = await prisma.setting.findUnique({
      where: { key: 'superadmin_read_notifications' },
    });
    let current: string[] = [];
    if (existing?.value) {
      try {
        const parsed = JSON.parse(existing.value);
        if (Array.isArray(parsed)) {
          current = parsed.filter((id): id is string => typeof id === 'string');
        }
      } catch {}
    }

    const merged = Array.from(new Set([...current, ...incoming])).slice(-500);
    await prisma.setting.upsert({
      where: { key: 'superadmin_read_notifications' },
      update: { value: JSON.stringify(merged) },
      create: { key: 'superadmin_read_notifications', value: JSON.stringify(merged) },
    });

    return NextResponse.json({ ok: true, readIds: merged });
  } catch (error: any) {
    console.error('Failed to persist read notifications:', error);
    return NextResponse.json({ error: 'Failed to save read state' }, { status: 500 });
  }
}
