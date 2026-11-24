# Office Server Deployment

This guide applies to the earlier SQLite release. The current release uses PostgreSQL. See the [Cloudflare Workers deployment guide](CLOUDFLARE_WORKERS_DEPLOYMENT.md).

## Required before first release

1. Install Node.js 20 LTS and create a dedicated non-administrator service account.
2. Copy the release to a stable directory, for example `/srv/trackmycursor/app`.
3. Copy `.env.example` to `.env`, set the real HTTPS URL, a new random `NEXTAUTH_SECRET`, and a SQLite database path outside the release directory.
4. Create persistent writable directories for the database and `storage/` screenshots. Back up both directories together.
5. Run `npm ci`. For a **new empty database**, run `npm run db:push`. For an **existing database**, take a verified backup, apply only the needed SQL files in `migrations/` (including `20261008_billing_hardening.sql`), then run `npm run db:push` to validate the final schema. Do not run an `ALTER TABLE` migration after `db:push` has already added the same column.
6. Run `npm run build`.
7. Run behind HTTPS reverse proxy (Nginx, Caddy, or IIS) and start with `npm run start` using a process manager such as systemd or PM2.
8. Configure Stripe webhook delivery to `https://your-domain/api/webhook` and verify it with a Stripe test event. Enable Stripe Billing Portal in the Stripe dashboard before offering card updates.
9. Monitor `GET /api/health`; a healthy response is HTTP 200 with `{ "status": "ok" }`.


## Operational safeguards

- Never run `npm run build` as the database migration step. Builds do not modify production data.
- Keep daily encrypted backups of the SQLite database and screenshot storage, and test restoration monthly.
- Run only one Next.js application process with SQLite. For multiple app instances or sustained high traffic, migrate to PostgreSQL before horizontal scaling.
- Keep SMTP, Stripe, and application secrets only in server environment variables or encrypted Super Admin settings. Do not place secrets in Git or client-side environment variables.
- Configure the reverse proxy to overwrite `X-Forwarded-For` with the real client IP. The public signup, login, checkout, and password-reset endpoints apply per-IP abuse limits.
- Terminate TLS at the reverse proxy and set `X-Forwarded-Proto: https`; production session cookies are Secure-only. Use a 32+ character `NEXTAUTH_SECRET`.
- Keep Stripe webhook signing enabled. TrackMyCursor rejects unsigned, stale (over five minutes), malformed, and unpaid checkout events.
