import { AsyncLocalStorage } from 'node:async_hooks';
import type { D1Database } from '@cloudflare/workers-types';
import type { PrismaClient } from '@/generated/prisma/client';

interface WorkerRequest {
  d1?: D1Database;
  screenshots?: any;
  waitUntil: (task: Promise<unknown>) => void;
  prisma?: PrismaClient;
}

const globalForRequests = globalThis as typeof globalThis & {
  __trackerWorkerRequests?: AsyncLocalStorage<WorkerRequest>;
  __trackerD1?: D1Database;
  __trackerScreenshots?: any;
};

const requests: AsyncLocalStorage<WorkerRequest> =
  globalForRequests.__trackerWorkerRequests ??= new AsyncLocalStorage<WorkerRequest>();

export function getWorkerRequest(): WorkerRequest | undefined {
  const store = requests.getStore();
  if (store) return store;
  if (globalForRequests.__trackerD1) {
    return {
      d1: globalForRequests.__trackerD1,
      screenshots: globalForRequests.__trackerScreenshots,
      waitUntil: (task) => void task,
    };
  }
  return undefined;
}

export function withWorkerRequest<T>(request: WorkerRequest, handle: () => T): T {
  globalForRequests.__trackerD1 = request.d1;
  globalForRequests.__trackerScreenshots = request.screenshots;
  return requests.run(request, handle);
}

export function runInBackground(task: Promise<unknown>) {
  const request = getWorkerRequest();
  if (request) request.waitUntil(task);
  else void task;
}
