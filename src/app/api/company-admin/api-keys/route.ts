import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import {
  getCompanyApiConfig,
  rotateCompanyApiKey,
  saveCompanyWebhook,
} from '@/lib/company-api';
import { recordCompanyAuditLog } from '@/lib/audit-log';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const config = await getCompanyApiConfig(admin.companyId);
    return NextResponse.json({ ok: true, config });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/settings');
    const body = (await req.json().catch(() => ({}))) as {
      action?: 'rotate_key' | 'save_webhook' | 'test_webhook';
      webhookUrl?: string;
      webhookEnabled?: boolean;
    };

    const actor = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { name: true, email: true },
    });
    const actorName = actor?.name || actor?.email || 'Admin';
    const actorEmail = actor?.email || 'admin';

    if (body.action === 'rotate_key') {
      const config = await rotateCompanyApiKey(admin.companyId);
      await recordCompanyAuditLog(admin.companyId, {
        actorEmail,
        actorName,
        action: 'Generated Public API Key',
        category: 'settings',
        target: 'REST API v1',
        details: 'Generated / rotated company REST API key',
      });
      return NextResponse.json({ ok: true, config });
    }

    if (body.action === 'save_webhook') {
      const url = String(body.webhookUrl || '').trim();
      if (url && !/^https?:\/\//i.test(url)) {
        return NextResponse.json({ error: 'Webhook URL must start with https:// or http://' }, { status: 400 });
      }
      const config = await saveCompanyWebhook(admin.companyId, url, Boolean(body.webhookEnabled));
      await recordCompanyAuditLog(admin.companyId, {
        actorEmail,
        actorName,
        action: 'Updated Webhook Settings',
        category: 'settings',
        target: url || 'Webhook',
        details: `${config.webhookEnabled ? 'Enabled' : 'Disabled'} webhook integration`,
      });
      return NextResponse.json({ ok: true, config });
    }

    if (body.action === 'test_webhook') {
      const cfg = await getCompanyApiConfig(admin.companyId);
      const targetUrl = String(body.webhookUrl || cfg.webhookUrl || '').trim();
      if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
        return NextResponse.json({ error: 'Enter a valid webhook URL first.' }, { status: 400 });
      }
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'trackmycursor.webhook.test',
          text: `✅ TrackMyCursor Webhook connected successfully for ${admin.companyName}!`,
          company: admin.companyName,
          timestamp: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        return NextResponse.json({ error: `Webhook returned HTTP ${res.status}` }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: 'Test event delivered successfully!' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[CompanyApiKeys] POST error:', err);
    return NextResponse.json({ error: 'Failed to process API settings' }, { status: 500 });
  }
}
