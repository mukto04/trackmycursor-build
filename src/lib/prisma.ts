import { PrismaClient } from '@/generated/prisma/client';
import { PrismaD1 } from '@prisma/adapter-d1';
import { getWorkerRequest } from '@/lib/worker-request';

const globalForPrisma: typeof globalThis & { trackerPrisma?: PrismaClient } = globalThis;

function getPrisma(): PrismaClient {
  const worker = getWorkerRequest();
  if (worker?.d1) {
    if (!worker.prisma) {
      worker.prisma = new (PrismaClient as any)({
        adapter: new PrismaD1(worker.d1),
      });
    }
    return worker.prisma!;
  }

  if (!globalForPrisma.trackerPrisma) {
    const localUrl =
      process.env.DATABASE_URL === 'file:./dev.db' && typeof process !== 'undefined' && typeof process.cwd === 'function'
        ? `file:${process.cwd().replace(/\\/g, '/')}/prisma/dev.db`
        : undefined;
    globalForPrisma.trackerPrisma = localUrl
      ? new PrismaClient({ datasourceUrl: localUrl })
      : new PrismaClient();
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
