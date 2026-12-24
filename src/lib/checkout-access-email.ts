import { sendPurchaseAccessEmail } from '@/lib/email';
import { createPasswordSetupUrl } from '@/lib/password-setup';
import { prisma } from '@/lib/prisma';
import { runInBackground } from '@/lib/worker-request';

interface CheckoutAccessEmailInput {
  checkoutSessionId: string;
  userId: string;
  workspaceSetup: boolean;
  origin: string;
  seatCount: number;
  amountCents: number;
  currency: string;
}

const MAX_ATTEMPTS = 8;
const LEASE_MS = 5 * 60_000;

async function deliverCheckoutAccessEmail(checkoutSessionId: string) {
  const now = new Date();
  const claimed = await prisma.checkoutAccessEmail.updateMany({
    where: { checkoutSessionId, status: 'pending', nextAttemptAt: { lte: now } },
    data: { attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + LEASE_MS) },
  });
  if (!claimed.count) return;

  const job = await prisma.checkoutAccessEmail.findUniqueOrThrow({ where: { checkoutSessionId } });
  const recipient = await prisma.user.findUnique({
    where: { id: job.userId },
    select: { id: true, email: true, company: { select: { name: true } } },
  });
  let delivered = false;
  if (recipient) {
    try {
      const setupUrl = job.workspaceSetup
        ? await createPasswordSetupUrl(recipient.id, job.origin, { preserveExistingTokens: true })
        : undefined;
      const result = await sendPurchaseAccessEmail({
        to: recipient.email,
        companyName: recipient.company.name,
        seatCount: job.seatCount,
        amountCents: job.amountCents,
        currency: job.currency,
        setupUrl,
      });
      delivered = result.success;
    } catch {
      console.warn('Checkout access email attempt failed');
    }
  }
  const status = delivered ? 'delivered' : recipient && job.attempts < MAX_ATTEMPTS ? 'pending' : 'failed';
  await prisma.checkoutAccessEmail.updateMany({
    where: { checkoutSessionId, status: 'pending', attempts: job.attempts },
    data: {
      status,
      deliveredAt: delivered ? new Date() : null,
      nextAttemptAt: new Date(Date.now() + Math.min(60, 2 ** job.attempts) * 60_000),
    },
  });
  if (status === 'failed') console.warn('Checkout access email stopped retrying');
}

export async function queueCheckoutAccessEmail(input: CheckoutAccessEmailInput) {
  await prisma.checkoutAccessEmail.upsert({
    where: { checkoutSessionId: input.checkoutSessionId },
    create: { ...input, nextAttemptAt: new Date() },
    update: { checkoutSessionId: input.checkoutSessionId },
  });
  runInBackground(deliverCheckoutAccessEmail(input.checkoutSessionId).catch(() => {
    // A scheduled run can recover the pending job when its lease expires.
    console.warn('Checkout access email delivery deferred');
  }));
}

export async function retryCheckoutAccessEmails() {
  const due = await prisma.checkoutAccessEmail.findMany({
    where: { status: 'pending', nextAttemptAt: { lte: new Date() } },
    select: { checkoutSessionId: true },
    orderBy: { nextAttemptAt: 'asc' },
    take: 20,
  });
  await Promise.allSettled(due.map(({ checkoutSessionId }) => deliverCheckoutAccessEmail(checkoutSessionId)));
}
