import { prisma } from '@/lib/prisma';
import { decryptSetting, encryptSetting } from '@/lib/secure-settings';

export type ByosProvider = 's3' | 'r2' | 'spaces' | 'wasabi' | 'b2' | 'minio' | 'custom';

export interface CompanyByosConfig {
  enabled: boolean;
  provider: ByosProvider;
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  keyPrefix?: string;
  updatedAt?: string;
}

export interface PublicByosConfig {
  enabled: boolean;
  provider: ByosProvider;
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  hasSecretKey: boolean;
  keyPrefix: string;
  updatedAt?: string;
}

const BYOS_PREFIX = 'company_byos_storage_';

export function byosSettingKey(companyId: string) {
  return `${BYOS_PREFIX}${companyId}`;
}

export async function getCompanyByosConfig(companyId?: string | null): Promise<CompanyByosConfig | null> {
  if (!companyId) return null;
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: byosSettingKey(companyId) },
    });
    if (!setting?.value) return null;
    const raw = await decryptSetting(setting.value);
    const parsed = JSON.parse(raw) as Partial<CompanyByosConfig>;
    if (!parsed.endpoint || !parsed.bucket || !parsed.accessKeyId || !parsed.secretAccessKey) {
      return null;
    }
    return {
      enabled: Boolean(parsed.enabled),
      provider: parsed.provider || 's3',
      endpoint: parsed.endpoint.trim().replace(/\/+$/, ''),
      bucket: parsed.bucket.trim(),
      region: (parsed.region || 'auto').trim(),
      accessKeyId: parsed.accessKeyId.trim(),
      secretAccessKey: parsed.secretAccessKey.trim(),
      keyPrefix: (parsed.keyPrefix || 'trackmycursor').trim().replace(/^\/+|\/+$/g, ''),
      updatedAt: parsed.updatedAt,
    };
  } catch (err) {
    console.error('[BYOS] Failed to load company BYOS config:', err);
    return null;
  }
}

export async function saveCompanyByosConfig(
  companyId: string,
  config: CompanyByosConfig
): Promise<void> {
  const payload = JSON.stringify({
    ...config,
    endpoint: config.endpoint.trim().replace(/\/+$/, ''),
    bucket: config.bucket.trim(),
    region: (config.region || 'auto').trim(),
    accessKeyId: config.accessKeyId.trim(),
    secretAccessKey: config.secretAccessKey.trim(),
    keyPrefix: (config.keyPrefix || 'trackmycursor').trim().replace(/^\/+|\/+$/g, ''),
    updatedAt: new Date().toISOString(),
  });
  const encrypted = await encryptSetting(payload);
  await prisma.setting.upsert({
    where: { key: byosSettingKey(companyId) },
    update: { value: encrypted },
    create: { key: byosSettingKey(companyId), value: encrypted },
  });
}

export async function deleteCompanyByosConfig(companyId: string): Promise<void> {
  await prisma.setting.deleteMany({
    where: { key: byosSettingKey(companyId) },
  });
}

export function toPublicByosConfig(config: CompanyByosConfig | null): PublicByosConfig {
  if (!config) {
    return {
      enabled: false,
      provider: 's3',
      endpoint: '',
      bucket: '',
      region: 'auto',
      accessKeyId: '',
      hasSecretKey: false,
      keyPrefix: 'trackmycursor',
    };
  }
  return {
    enabled: config.enabled,
    provider: config.provider,
    endpoint: config.endpoint,
    bucket: config.bucket,
    region: config.region,
    accessKeyId: config.accessKeyId,
    hasSecretKey: Boolean(config.secretAccessKey),
    keyPrefix: config.keyPrefix || 'trackmycursor',
    updatedAt: config.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Zero-Dependency AWS Signature Version 4 (Web Crypto API — Workers + Node)
// ---------------------------------------------------------------------------

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hash = await crypto.subtle.digest('SHA-256', copy.buffer);
  return toHex(hash);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  const keyBytes = key instanceof Uint8Array ? key : new Uint8Array(key);
  const copy = new Uint8Array(keyBytes.byteLength);
  copy.set(keyBytes);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    copy.buffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
}

function encodeS3Path(path: string): string {
  return path
    .split('/')
    .map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/');
}

function buildObjectKey(config: CompanyByosConfig, relativeKey: string): string {
  const cleanRel = relativeKey.replace(/^\/+/, '');
  const prefix = (config.keyPrefix || 'trackmycursor').replace(/^\/+|\/+$/g, '');
  return prefix ? `${prefix}/${cleanRel}` : cleanRel;
}

async function signedS3Request(
  config: CompanyByosConfig,
  method: 'GET' | 'PUT' | 'DELETE',
  relativeKey: string,
  body?: Uint8Array,
  contentType?: string
): Promise<Response> {
  const baseUrl = new URL(config.endpoint);
  const objectKey = buildObjectKey(config, relativeKey);
  const canonicalUri = `/${encodeS3Path(config.bucket)}/${encodeS3Path(objectKey)}`;
  const targetUrl = `${baseUrl.origin}${canonicalUri}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = config.region || 'auto';
  const service = 's3';

  const payloadHash = body ? await sha256Hex(body) : await sha256Hex('');
  const headersMap: Record<string, string> = {
    host: baseUrl.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) {
    headersMap['content-type'] = contentType;
  }

  const sortedHeaderKeys = Object.keys(headersMap).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersMap[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = await hmacSha256(encoder.encode(`AWS4${config.secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders: Record<string, string> = {
    Authorization: authorization,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
  };
  if (contentType) {
    fetchHeaders['Content-Type'] = contentType;
  }

  let fetchBody: BodyInit | undefined;
  if (body) {
    const copy = new Uint8Array(body.byteLength);
    copy.set(body);
    fetchBody = copy.buffer;
  }

  return fetch(targetUrl, {
    method,
    headers: fetchHeaders,
    body: fetchBody,
  });
}

export async function byosPutObject(
  config: CompanyByosConfig,
  relativeKey: string,
  bytes: Uint8Array,
  contentType: string
): Promise<void> {
  const res = await signedS3Request(config, 'PUT', relativeKey, bytes, contentType);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`BYOS upload failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

export async function byosGetObject(
  config: CompanyByosConfig,
  relativeKey: string
): Promise<Response> {
  return signedS3Request(config, 'GET', relativeKey);
}

export async function byosDeleteObject(
  config: CompanyByosConfig,
  relativeKey: string
): Promise<void> {
  const res = await signedS3Request(config, 'DELETE', relativeKey);
  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => '');
    throw new Error(`BYOS delete failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

export async function testByosConnection(config: CompanyByosConfig): Promise<{ ok: boolean; error?: string }> {
  try {
    const testKey = `.tmc-connection-test-${Date.now()}.txt`;
    const payload = encoder.encode(`TrackMyCursor BYOS connection verified at ${new Date().toISOString()}`);
    await byosPutObject(config, testKey, payload, 'text/plain');
    await byosDeleteObject(config, testKey);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Connection test failed',
    };
  }
}
