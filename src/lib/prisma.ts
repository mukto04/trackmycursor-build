import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getWorkerRequest } from '@/lib/worker-request';

const globalForPrisma: typeof globalThis & { trackerPrisma?: PrismaClient } = globalThis;

function getPrisma(): PrismaClient {
  const worker = getWorkerRequest();
  if (worker?.databaseUrl) {
    if (!worker.prisma) {
      worker.prisma = new (PrismaClient as any)({
        adapter: new PrismaPg({ connectionString: worker.databaseUrl, max: 4 }),
      });
    }
    return worker.prisma!;
  }

  const connectionString = (globalThis as any).__trackerDatabaseUrl || process.env.DATABASE_URL;
  if (!globalForPrisma.trackerPrisma) {
    if (connectionString && !connectionString.startsWith('file:')) {
      globalForPrisma.trackerPrisma = new (PrismaClient as any)({
        adapter: new PrismaPg({ connectionString, max: 4 }),
      });
    } else {
      globalForPrisma.trackerPrisma = new PrismaClient();
    }
  }
  return globalForPrisma.trackerPrisma!;
}

// Keep existing callers while opening a separate database client for each Worker request.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property: keyof PrismaClient) {
    const client = getPrisma();
    const value = client[property];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
