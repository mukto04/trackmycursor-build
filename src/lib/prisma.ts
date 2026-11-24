import { PrismaClient } from '@prisma/client';
import { getWorkerRequest } from '@/lib/worker-request';

const globalForPrisma: typeof globalThis & { trackerPrisma?: PrismaClient } = globalThis;

function getPrisma(): PrismaClient {
  const worker = getWorkerRequest();
  if (worker) {
    if (!worker.prisma) {
      try {
        const adapterPkg = '@prisma/adapter-pg';
        // eslint-disable-next-line @typescript-eslint/no-implied-eval
        const dynamicRequire = eval('require');
        const { PrismaPg } = dynamicRequire(adapterPkg);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        worker.prisma = new (PrismaClient as any)({
          adapter: new PrismaPg({ connectionString: worker.databaseUrl, max: 4 }),
        });
      } catch {
        worker.prisma = new PrismaClient();
      }
    }
    return worker.prisma!;
  }

  if (!globalForPrisma.trackerPrisma) {
    globalForPrisma.trackerPrisma = new PrismaClient();
  }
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
