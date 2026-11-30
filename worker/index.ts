import handler from 'vinext/server/fetch-handler';
import type { ExecutionContext } from '@cloudflare/workers-types';
import { withWorkerRequest } from '../src/lib/worker-request';
import { ensureD1Schema } from './d1-bootstrap';

export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (!env.DB || !env.SCREENSHOTS || (env.NEXTAUTH_SECRET?.trim().length ?? 0) < 32) {
      return new Response('Service unavailable', {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    await ensureD1Schema(env.DB);

    return withWorkerRequest({
      d1: env.DB,
      screenshots: env.SCREENSHOTS,
      waitUntil: (task) => ctx.waitUntil(task),
    }, () => handler.fetch(request, env, ctx));
  },
};
