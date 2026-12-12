import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import {
  ByosProvider,
  byosPutObject,
  CompanyByosConfig,
  deleteCompanyByosConfig,
  getCompanyByosConfig,
  saveCompanyByosConfig,
  testByosConnection,
  toPublicByosConfig,
} from '@/lib/byos-storage';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const company = await requireAdminCompany('/company-admin/settings');
    const config = await getCompanyByosConfig(company.companyId);
    return NextResponse.json({ ok: true, config: toPublicByosConfig(config) });
  } catch (err) {
    console.error('[BYOS] GET error:', err);
    return NextResponse.json({ error: 'Unauthorized or server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/settings');
    const body = (await req.json()) as {
      action?: 'test' | 'save' | 'disconnect' | 'backup-now';
      enabled?: boolean;
      provider?: ByosProvider;
      endpoint?: string;
      bucket?: string;
      region?: string;
      accessKeyId?: string;
      secretAccessKey?: string;
      keyPrefix?: string;
    };

    const action = body.action || 'save';

    if (action === 'disconnect') {
      await deleteCompanyByosConfig(company.companyId);
      return NextResponse.json({ ok: true, config: toPublicByosConfig(null) });
    }

    const existing = await getCompanyByosConfig(company.companyId);

    if (action === 'backup-now') {
      if (!existing?.enabled) {
        return NextResponse.json(
          { error: 'Please connect and enable your Custom Cloud Storage first.' },
          { status: 400 }
        );
      }

      const [employees, timeEntries, activityLogs] = await Promise.all([
        prisma.user.findMany({
          where: { companyId: company.companyId },
          select: { id: true, name: true, email: true, role: true, createdAt: true },
        }),
        prisma.timeEntry.findMany({
          where: { user: { companyId: company.companyId } },
          select: {
            id: true,
            userId: true,
            startTime: true,
            endTime: true,
            duration: true,
            description: true,
            projectId: true,
            createdAt: true,
          },
          orderBy: { startTime: 'desc' },
          take: 10000,
        }),
        prisma.activityLog.findMany({
          where: { user: { companyId: company.companyId } },
          select: {
            id: true,
            userId: true,
            productivityScore: true,
            activeApps: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 10000,
        }),
      ]);

      const dateStr = new Date().toISOString().slice(0, 10);
      const snapshot = {
        exportedAt: new Date().toISOString(),
        companyId: company.companyId,
        companyName: company.companyName,
        counts: {
          employees: employees.length,
          timeEntries: timeEntries.length,
          activityLogs: activityLogs.length,
        },
        employees,
        timeEntries,
        activityLogs,
      };

      const bytes = new TextEncoder().encode(JSON.stringify(snapshot, null, 2));
      const backupKey = `backups/company-data-${dateStr}.json`;
      await byosPutObject(existing, backupKey, bytes, 'application/json');

      return NextResponse.json({
        ok: true,
        backupKey: `${existing.keyPrefix || 'trackmycursor'}/${backupKey}`,
        counts: snapshot.counts,
      });
    }

    const endpoint = String(body.endpoint || '').trim();
    const bucket = String(body.bucket || '').trim();
    const region = String(body.region || 'auto').trim();
    const accessKeyId = String(body.accessKeyId || '').trim();
    const secretAccessKey = String(body.secretAccessKey || '').trim() || existing?.secretAccessKey || '';
    const keyPrefix = String(body.keyPrefix || 'trackmycursor').trim();
    const provider: ByosProvider = body.provider || 's3';

    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      return NextResponse.json(
        { error: 'Endpoint URL, Bucket Name, Access Key ID, and Secret Access Key are required.' },
        { status: 400 }
      );
    }

    try {
      const parsed = new URL(endpoint);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Invalid protocol');
      }
    } catch {
      return NextResponse.json(
        { error: 'Please enter a valid Endpoint URL starting with https://' },
        { status: 400 }
      );
    }

    const candidate: CompanyByosConfig = {
      enabled: body.enabled !== false,
      provider,
      endpoint,
      bucket,
      region: region || 'auto',
      accessKeyId,
      secretAccessKey,
      keyPrefix: keyPrefix || 'trackmycursor',
    };

    if (action === 'test') {
      const result = await testByosConnection(candidate);
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: 'Connection verified! Read/Write/Delete permissions look good.' });
    }

    // Verify connection before saving enabled config
    if (candidate.enabled) {
      const check = await testByosConnection(candidate);
      if (!check.ok) {
        return NextResponse.json(
          { ok: false, error: `Connection test failed: ${check.error}` },
          { status: 400 }
        );
      }
    }

    await saveCompanyByosConfig(company.companyId, candidate);
    return NextResponse.json({
      ok: true,
      config: toPublicByosConfig(candidate),
      message: 'Custom Cloud Storage (BYOS) saved and active! Unlimited retention is now enabled.',
    });
  } catch (err) {
    console.error('[BYOS] POST error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
