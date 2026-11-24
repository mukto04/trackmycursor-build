import { PrismaClient } from '@prisma/client';
import { getWorkerRequest } from '@/lib/worker-request';

const globalForPrisma: typeof globalThis & { trackerPrisma?: PrismaClient } = globalThis;

function getPrisma(): PrismaClient {
  const worker = getWorkerRequest();
  if (worker) {
    if (!worker.prisma) {
      try {
        const { PrismaPg } = require('@prisma/adapter-pg');
        worker.prisma = new (PrismaClient as any)({
          adapter: new PrismaPg({ connectionString: worker.databaseUrl, max: 4 }),
        });
      } catch {
        worker.prisma = new PrismaClient();
      }
    }
    return worker.prisma!;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!globalForPrisma.trackerPrisma) {
    if (connectionString && !connectionString.startsWith('file:')) {
      try {
        const { PrismaPg } = require('@prisma/adapter-pg');
        globalForPrisma.trackerPrisma = new (PrismaClient as any)({
          adapter: new PrismaPg({ connectionString }),
        });
      } catch {
        globalForPrisma.trackerPrisma = new PrismaClient();
      }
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
