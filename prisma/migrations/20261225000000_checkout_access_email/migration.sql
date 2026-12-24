CREATE TABLE IF NOT EXISTS "CheckoutAccessEmail" (
  "checkoutSessionId" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "workspaceSetup" BOOLEAN NOT NULL,
  "origin" TEXT NOT NULL,
  "seatCount" INTEGER NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL,
  "deliveredAt" TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS "CheckoutAccessEmail_status_nextAttemptAt_idx" ON "CheckoutAccessEmail"("status", "nextAttemptAt");
