import type { D1Database } from '@cloudflare/workers-types';

const SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS "Company" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "plan" TEXT NOT NULL DEFAULT 'FREE',
    "paidSeats" INTEGER NOT NULL DEFAULT 0,
    "idleTimeoutMinutes" INTEGER NOT NULL DEFAULT 10,
    "dailyTargetHours" REAL NOT NULL DEFAULT 8.0,
    "targetAlertsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "subscriptionStatus" TEXT NOT NULL DEFAULT 'Active',
    "whatsappNumber" TEXT,
    "purchaseDate" DATETIME,
    "trialEndsAt" DATETIME,
    "renewalDate" DATETIME,
    "endDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "avatarUrl" TEXT,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "whatsappNumber" TEXT,
    "screenshotsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "companyId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "companyId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Project_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "TimeEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startTime" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endTime" DATETIME,
    "duration" INTEGER,
    "description" TEXT,
    "userId" TEXT NOT NULL,
    "projectId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TimeEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TimeEntry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Screenshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "imageUrl" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activityScore" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Screenshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "ActivityLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "productivityScore" INTEGER NOT NULL,
    "activeApps" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Setting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "MetaAdConsent" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "revokedAt" DATETIME
  )`,
  `CREATE TABLE IF NOT EXISTS "MetaPurchase" (
      "eventId" TEXT NOT NULL PRIMARY KEY,
      "stripeEventId" TEXT NOT NULL,
      "stripePaymentId" TEXT NOT NULL,
      "checkoutKey" TEXT NOT NULL,
      "amountMinor" INTEGER NOT NULL,
      "currency" TEXT NOT NULL,
      "eventTime" INTEGER NOT NULL,
      "testMode" BOOLEAN NOT NULL,
      "status" TEXT NOT NULL DEFAULT 'pending',
      "attempts" INTEGER NOT NULL DEFAULT 0,
      "nextAttemptAt" DATETIME NOT NULL,
      "deliveredAt" DATETIME,
      "httpStatus" INTEGER,
      "eventsReceived" INTEGER,
      "fbtraceId" TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS "MetaPurchase_status_nextAttemptAt_idx" ON "MetaPurchase"("status", "nextAttemptAt")`,
  `CREATE TABLE IF NOT EXISTS "CheckoutAccessEmail" (
    "checkoutSessionId" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "workspaceSetup" BOOLEAN NOT NULL,
    "origin" TEXT NOT NULL,
    "seatCount" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" DATETIME NOT NULL,
    "deliveredAt" DATETIME
  )`,
  `CREATE INDEX IF NOT EXISTS "CheckoutAccessEmail_status_nextAttemptAt_idx" ON "CheckoutAccessEmail"("status", "nextAttemptAt")`,
  `CREATE TABLE IF NOT EXISTS "PasswordResetToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" BIGINT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Subscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "seatCount" INTEGER NOT NULL,
    "unitAmount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'usd',
    "interval" TEXT NOT NULL DEFAULT 'month',
    "status" TEXT NOT NULL,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "paymentMethodLabel" TEXT,
    "startedAt" DATETIME,
    "trialEndsAt" DATETIME,
    "currentPeriodEnd" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Subscription_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'usd',
    "status" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" TEXT,
    "dueAt" DATETIME,
    "paidAt" DATETIME,
    "stripeCheckoutSessionId" TEXT,
    "stripeInvoiceId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Payment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "RedemptionCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "tier" INTEGER NOT NULL,
    "planName" TEXT NOT NULL,
    "priceUsd" INTEGER NOT NULL,
    "seatCount" INTEGER NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "isRedeemed" BOOLEAN NOT NULL DEFAULT false,
    "redeemedAt" DATETIME,
    "redeemedByEmail" TEXT,
    "redeemedByWhatsapp" TEXT,
    "companyId" TEXT,
    "companyName" TEXT,
    "source" TEXT NOT NULL DEFAULT 'DealMirror',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "TrialRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyName" TEXT NOT NULL,
    "adminEmail" TEXT NOT NULL,
    "whatsappNumber" TEXT NOT NULL,
    "seatCount" INTEGER NOT NULL DEFAULT 10,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedAt" DATETIME,
    "rejectedAt" DATETIME,
    "companyId" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email")`,
  `CREATE INDEX IF NOT EXISTS "User_companyId_role_idx" ON "User"("companyId", "role")`,
  `CREATE INDEX IF NOT EXISTS "Project_companyId_idx" ON "Project"("companyId")`,
  `CREATE INDEX IF NOT EXISTS "TimeEntry_userId_startTime_idx" ON "TimeEntry"("userId", "startTime")`,
  `CREATE INDEX IF NOT EXISTS "TimeEntry_projectId_idx" ON "TimeEntry"("projectId")`,
  `CREATE INDEX IF NOT EXISTS "Screenshot_userId_createdAt_idx" ON "Screenshot"("userId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "Screenshot_createdAt_userId_idx" ON "Screenshot"("createdAt", "userId")`,
  `CREATE INDEX IF NOT EXISTS "ActivityLog_userId_createdAt_idx" ON "ActivityLog"("userId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "ActivityLog_createdAt_userId_idx" ON "ActivityLog"("createdAt", "userId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash")`,
  `CREATE INDEX IF NOT EXISTS "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_stripeCustomerId_key" ON "Subscription"("stripeCustomerId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_stripeSubscriptionId_key" ON "Subscription"("stripeSubscriptionId")`,
  `CREATE INDEX IF NOT EXISTS "Subscription_companyId_status_idx" ON "Subscription"("companyId", "status")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripeCheckoutSessionId_key" ON "Payment"("stripeCheckoutSessionId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripeInvoiceId_key" ON "Payment"("stripeInvoiceId")`,
  `CREATE INDEX IF NOT EXISTS "Payment_companyId_status_createdAt_idx" ON "Payment"("companyId", "status", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "Payment_subscriptionId_createdAt_idx" ON "Payment"("subscriptionId", "createdAt")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "RedemptionCode_code_key" ON "RedemptionCode"("code")`,
  `CREATE INDEX IF NOT EXISTS "RedemptionCode_code_isRedeemed_idx" ON "RedemptionCode"("code", "isRedeemed")`,
  `CREATE INDEX IF NOT EXISTS "RedemptionCode_tier_isRedeemed_idx" ON "RedemptionCode"("tier", "isRedeemed")`,
  `CREATE INDEX IF NOT EXISTS "TrialRequest_status_createdAt_idx" ON "TrialRequest"("status", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "TrialRequest_adminEmail_idx" ON "TrialRequest"("adminEmail")`,
];

let schemaReadyPromise: Promise<void> | null = null;

export function ensureD1Schema(db: D1Database): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = db
      .batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)))
      .then(() => undefined)
      .catch((error) => {
        schemaReadyPromise = null;
        throw error;
      });
  }
  return schemaReadyPromise;
}
