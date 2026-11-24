import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';
import { getWorkerRequest } from '@/lib/worker-request';

const globalForPrisma: typeof globalThis & { trackerPrisma?: PrismaClient } = globalThis;

function getPrisma(): PrismaClient {
  const worker = getWorkerRequest();
  if (worker) {
    worker.prisma ??= new PrismaClient({
      adapter: new PrismaPg({ connectionString: worker.databaseUrl, max: 4 }),
    });
    return worker.prisma;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');
  globalForPrisma.trackerPrisma ??= connectionString.startsWith('file:')
    ? new PrismaClient()
    : new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  return globalForPrisma.trackerPrisma;
}

// Keep existing callers while opening a separate database client for each Worker request.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property: keyof PrismaClient) {
    const client = getPrisma();
    const value = client[property];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
