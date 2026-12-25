import handler from 'vinext/server/fetch-handler';
import type { ExecutionContext, ScheduledController } from '@cloudflare/workers-types';
import { withWorkerRequest } from '../src/lib/worker-request';
import { ensureD1Schema } from './d1-bootstrap';
import { processDailyTargetAlerts } from '../src/lib/target-alerts';
import { ensureDailyDemoReset } from '../src/lib/demo-workspace';
import { retryPendingMetaPurchases } from '../src/lib/meta-purchase';
import { retryCheckoutAccessEmails } from '../src/lib/checkout-access-email';
import { pruneGlobalRetentionBatch } from '../src/lib/tracker-api';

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

  async scheduled(_controller: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (!env.DB || !env.SCREENSHOTS) return;
    await ensureD1Schema(env.DB);

    ctx.waitUntil(
      withWorkerRequest(
        {
          d1: env.DB,
          screenshots: env.SCREENSHOTS,
          waitUntil: (task) => ctx.waitUntil(task),
        },
        async () => {
          await Promise.allSettled([
            processDailyTargetAlerts({ scheduledOnly: true }),
            ensureDailyDemoReset(),
            retryPendingMetaPurchases(),
            retryCheckoutAccessEmails(),
            pruneGlobalRetentionBatch(250),
          ]);
        }
      )
    );
  },
};
