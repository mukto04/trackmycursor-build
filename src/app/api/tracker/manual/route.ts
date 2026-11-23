import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: 'Manual time entries are disabled across the system.' },
    { status: 403 }
  );
}
