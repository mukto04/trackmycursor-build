import { AsyncLocalStorage } from 'node:async_hooks';
import type { PrismaClient } from '@/generated/prisma/client';

interface WorkerRequest {
  databaseUrl: string;
  screenshots?: any;
  waitUntil: (task: Promise<unknown>) => void;
  prisma?: PrismaClient;
}

const globalForRequests = globalThis as typeof globalThis & {
  __trackerWorkerRequests?: AsyncLocalStorage<WorkerRequest>;
  __trackerDatabaseUrl?: string;
  __trackerScreenshots?: any;
};

const requests: AsyncLocalStorage<WorkerRequest> =
  globalForRequests.__trackerWorkerRequests ??= new AsyncLocalStorage<WorkerRequest>();

export function getWorkerRequest(): WorkerRequest | undefined {
  const store = requests.getStore();
  if (store) return store;
  if (globalForRequests.__trackerDatabaseUrl) {
    return {
      databaseUrl: globalForRequests.__trackerDatabaseUrl,
      screenshots: globalForRequests.__trackerScreenshots,
      waitUntil: (task) => void task,
    };
  }
  return undefined;
}

export function withWorkerRequest<T>(request: WorkerRequest, handle: () => T): T {
  globalForRequests.__trackerDatabaseUrl = request.databaseUrl;
  globalForRequests.__trackerScreenshots = request.screenshots;
  return requests.run(request, handle);
}

export function runInBackground(task: Promise<unknown>) {
  const request = getWorkerRequest();
  if (request) request.waitUntil(task);
  else void task;
}
