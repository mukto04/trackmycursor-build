import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const auth = await requireTrackerUser(undefined, req);
    if ('error' in auth) return auth.error;

    const projects = await prisma.project.findMany({
      where: { companyId: auth.user.companyId },
      select: {
        id: true,
        name: true,
        description: true,
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ success: true, projects });
  } catch (error) {
    console.error('Failed to fetch projects:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
