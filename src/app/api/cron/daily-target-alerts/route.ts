import { NextResponse } from 'next/server';
import { processDailyTargetAlerts } from '@/lib/target-alerts';
import { getCompanyAdminSession } from '@/lib/auth';
import { ensureDailyDemoReset } from '@/lib/demo-workspace';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;
    
    // Require CRON_SECRET so external unauthenticated callers cannot trigger alerts
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [summary, demoReset] = await Promise.all([
      processDailyTargetAlerts(),
      ensureDailyDemoReset().catch((err) => {
        console.error('Daily demo auto-reset failed:', err);
        return { reset: false, error: true };
      }),
    ]);
    return NextResponse.json({ ...summary, demoReset });
  } catch (error) {
    console.error('Error running daily target alerts cron:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getCompanyAdminSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { action, recipientEmail } = body as { action?: string; recipientEmail?: string };

    const isTest = action === 'test';
    const summary = await processDailyTargetAlerts({
      companyId: (session.user as any).companyId,
      testMode: isTest,
      recipientEmail: isTest ? (recipientEmail?.trim() || session.user.email) : undefined,
    });

    return NextResponse.json(summary);
  } catch (error) {
    console.error('Error running company target alert:', error);
    return NextResponse.json({ error: 'Failed to process target alerts' }, { status: 500 });
  }
}
