import handler from 'vinext/server/fetch-handler';
import type { ExecutionContext } from '@cloudflare/workers-types';
import { withWorkerRequest } from '../src/lib/worker-request';

export default {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (!env.DATABASE || !env.SCREENSHOTS || (env.NEXTAUTH_SECRET?.trim().length ?? 0) < 32) {
      return new Response('Service unavailable', {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    return withWorkerRequest({
      databaseUrl: env.DATABASE.connectionString,
      screenshots: env.SCREENSHOTS,
      waitUntil: (task) => ctx.waitUntil(task),
    }, () => handler.fetch(request, env, ctx));
  },
};
