import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { calcLeaveDays, getCompanyWorkforce, saveCompanyWorkforce } from '@/lib/workforce';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, companyId: true },
    });
    if (!user?.companyId) return NextResponse.json({ error: 'No company' }, { status: 400 });

    const state = await getCompanyWorkforce(user.companyId);
    const myLeaves = state.leaves.filter((l) => l.userId === user.id);

    return NextResponse.json({
      ok: true,
      quota: state.leaveQuota,
      leaves: myLeaves,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to load leaves' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, companyId: true },
    });
    if (!user?.companyId) return NextResponse.json({ error: 'No company' }, { status: 400 });

    const body = (await req.json().catch(() => ({}))) as {
      leaveType?: string;
      startDate?: string;
      endDate?: string;
      reason?: string;
    };

    const startDate = String(body.startDate || '').trim();
    const endDate = String(body.endDate || startDate).trim();
    const reason = String(body.reason || '').trim();
    const leaveType = (['Sick Leave', 'Casual Leave', 'Annual Leave', 'Unpaid Leave'].includes(body.leaveType || '')
      ? body.leaveType
      : 'Casual Leave') as 'Sick Leave' | 'Casual Leave' | 'Annual Leave' | 'Unpaid Leave';

    if (!startDate || !reason) {
      return NextResponse.json({ error: 'Start date and reason are required' }, { status: 400 });
    }

    const state = await getCompanyWorkforce(user.companyId);
    state.leaves.unshift({
      id: `lv-${Date.now()}`,
      userId: user.id,
      employeeName: user.name || user.email.split('@')[0],
      employeeEmail: user.email,
      leaveType,
      startDate,
      endDate,
      days: calcLeaveDays(startDate, endDate),
      reason,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });

    await saveCompanyWorkforce(user.companyId, state);

    return NextResponse.json({
      ok: true,
      quota: state.leaveQuota,
      leaves: state.leaves.filter((l) => l.userId === user.id),
    });
  } catch (err) {
    console.error('[Employee Leaves] POST error:', err);
    return NextResponse.json({ error: 'Failed to submit leave request' }, { status: 500 });
  }
}
