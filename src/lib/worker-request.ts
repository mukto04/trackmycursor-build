import { AsyncLocalStorage } from 'node:async_hooks';
import type { PrismaClient } from '@prisma/client';

interface WorkerRequest {
  databaseUrl: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  screenshots: any;
  waitUntil: (task: Promise<unknown>) => void;
  prisma?: PrismaClient;
}

const requests = new AsyncLocalStorage<WorkerRequest>();

export function getWorkerRequest() {
  return requests.getStore();
}

export function withWorkerRequest<T>(request: WorkerRequest, handle: () => T): T {
  return requests.run(request, handle);
}

export function runInBackground(task: Promise<unknown>) {
  const request = getWorkerRequest();
  if (request) request.waitUntil(task);
  else void task;
}
