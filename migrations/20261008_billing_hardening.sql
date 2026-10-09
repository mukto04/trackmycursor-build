-- Apply once before deploying the billing hardening release.
-- Stores non-sensitive JSON metadata for a pending entitlement change.
ALTER TABLE "Payment" ADD COLUMN "metadata" TEXT;
