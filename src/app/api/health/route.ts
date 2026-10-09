import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// Intentionally contains no tenant, secret, or provider information.
// Office-server monitoring can use this endpoint to detect application/DB failures.
export async function GET() {
  try {
    await prisma.$queryRawUnsafe('SELECT 1');
    return NextResponse.json(
      { status: 'ok', timestamp: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Health check failed:', error);
    return NextResponse.json(
      { status: 'unhealthy' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
