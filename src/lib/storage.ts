import path from 'path';
import fs from 'fs/promises';
import { NextResponse } from 'next/server';
import { getWorkerRequest } from '@/lib/worker-request';

const PRIVATE_CACHE = 'private, no-store';

function getStorageDir(): string {
  return path.join(process.cwd(), 'storage');
}

function getSafeStoragePath(filename: string): string {
  const storageDir = path.resolve(getStorageDir());
  const fullPath = path.resolve(storageDir, filename);
  if (!fullPath.startsWith(`${storageDir}${path.sep}`)) {
    throw new Error('Invalid storage path');
  }
  return fullPath;
}

function requireScreenshotKey(key: string) {
  const parts = key.split('/');
  if (parts.length < 2 || parts[0] !== 'screenshots' || parts.some(
    (part) => !/^[A-Za-z0-9._-]+$/.test(part) || part === '.' || part === '..'
  )) {
    throw new Error('Invalid screenshot key');
  }
  return key;
}

function getContentType(filename: string) {
  if (filename.endsWith('.png')) return 'image/png';
  if (filename.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export async function saveScreenshotFile(
  filename: string,
  bytes: Uint8Array,
  contentType: string
): Promise<void> {
  const key = requireScreenshotKey(filename);
  const bucket = getWorkerRequest()?.screenshots;
  if (bucket) {
    await bucket.put(key, Buffer.from(bytes), { httpMetadata: { contentType } });
    return;
  }

  const fullPath = getSafeStoragePath(key);
  const dir = path.dirname(fullPath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(fullPath, Buffer.from(bytes));
}

/**
 * Read a screenshot for streaming to the browser.
 */
export async function getScreenshotResponse(
  filename: string
): Promise<NextResponse> {
  try {
    const key = requireScreenshotKey(filename);
    const headers = { 'Content-Type': getContentType(key), 'Cache-Control': PRIVATE_CACHE };
    const bucket = getWorkerRequest()?.screenshots;
    if (bucket) {
      const object = await bucket.get(key);
      if (!object) return new NextResponse('Image not found', { status: 404, headers: { 'Cache-Control': PRIVATE_CACHE } });
      headers['Content-Type'] = object.httpMetadata?.contentType ?? headers['Content-Type'];
      return new NextResponse(object.body as ReadableStream<Uint8Array>, { headers });
    }

    const data = await fs.readFile(getSafeStoragePath(key));
    return new NextResponse(data, { headers });
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === 'ENOENT') {
      return new NextResponse('Image not found', { status: 404, headers: { 'Cache-Control': PRIVATE_CACHE } });
    }
    console.error('Failed to read screenshot:', err);
    return new NextResponse('Internal server error', { status: 500 });
  }
}

export async function deleteScreenshotFiles(filenames: string[]): Promise<void> {
  const keys = [...new Set(filenames.map(requireScreenshotKey))];
  const bucket = getWorkerRequest()?.screenshots;
  if (bucket) {
    // R2 accepts at most 1,000 keys per delete. Each batch is safe to retry.
    for (let index = 0; index < keys.length; index += 1000) {
      await bucket.delete(keys.slice(index, index + 1000));
    }
    return;
  }

  for (const key of keys) {
    await fs.rm(getSafeStoragePath(key), { force: true });
  }
}
