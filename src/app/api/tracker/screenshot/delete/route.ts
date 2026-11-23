import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireTrackerUser } from '@/lib/tracker-api';
import fs from 'fs';
import path from 'path';

export async function POST(req: Request) {
  try {
    const body = await req.json() as { screenshotId?: string };
    const { screenshotId } = body;

    if (!screenshotId) {
      return NextResponse.json({ error: 'Missing screenshotId' }, { status: 400 });
    }

    const auth = await requireTrackerUser(undefined, req);
    if ('error' in auth) return auth.error;
    const { user } = auth;

    const screenshot = await prisma.screenshot.findUnique({
      where: { id: screenshotId },
      include: { user: true }
    });

    if (!screenshot) {
      return NextResponse.json({ error: 'Screenshot not found' }, { status: 404 });
    }

    // Employees cannot delete monitoring screenshots. Only company administrators can remove captures.
    const isAdmin = (user.role === 'COMPANY_ADMIN' || user.role === 'ADMIN' || user.role === 'SUPERADMIN') && screenshot.user.companyId === user.companyId;

    if (!isAdmin) {
      return NextResponse.json({ error: 'Screenshots cannot be deleted by employees.' }, { status: 403 });
    }

    // Delete image file from filesystem if local
    if (screenshot.imageUrl && !screenshot.imageUrl.startsWith('data:')) {
      try {
        const cleanedPath = screenshot.imageUrl.replace(/^\//, '');
        const fullDiskPath = path.join(process.cwd(), 'public', cleanedPath);
        if (fs.existsSync(fullDiskPath)) {
          fs.unlinkSync(fullDiskPath);
        }
      } catch (fileErr) {
        console.warn('Could not remove screenshot file from disk:', fileErr);
      }
    }

    await prisma.screenshot.delete({
      where: { id: screenshotId }
    });

    return NextResponse.json({ success: true, deletedId: screenshotId });
  } catch (error) {
    console.error('Failed to delete screenshot:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
