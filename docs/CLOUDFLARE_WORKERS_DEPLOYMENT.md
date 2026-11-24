# Cloudflare Workers deployment

TrackMyCursor runs through vinext. Hyperdrive connects to PostgreSQL, and a private R2 bucket serves screenshots through the existing authenticated API. Next.js can also run directly against PostgreSQL for local development.

## Prepare the database and build

Use Node.js 24.22 or newer in the 24.x LTS line. Give each environment its own PostgreSQL database, Hyperdrive config, and private R2 bucket. Disable Hyperdrive query caching so reads immediately reflect tracking and billing updates. Set `DATABASE_URL` to the direct PostgreSQL connection string in an ignored `.env` file before running the migration.

```sh
npm ci
npm run db:migrate
npm run build:vinext
```

The migration creates the PostgreSQL schema. For an existing SQLite deployment, take a consistent backup of the database and screenshot directory. Transfer the rows into PostgreSQL while preserving IDs, timestamps, relations, and password hashes. Copy existing screenshot files into R2 using their `screenshots/<user-id>/<filename>` keys. Verify representative records and screenshots before switching traffic. Preserve `NEXTAUTH_SECRET` to keep existing sessions and encrypted settings readable.

## Deploy a Worker

Cloudflare Workers Builds deploys pushes to `main` in `appdevsx/track-my-cursor` to `trackmycursor.com` and `trackmycursor.appdevsx.workers.dev`. The build command is `npx prisma generate && npx cf build` and the deploy command is `npx cf deploy --prebuilt`. Preview builds are disabled. The Worker uses the `trackmycursor-production` Hyperdrive config and the private `trackmycursor-production-screenshots` bucket. Set `TRACKMYCURSOR_HYPERDRIVE_ID` in the build settings when changing the Hyperdrive config. Apply production migrations before pushing code that requires a new schema.

Use the Cloudflare dashboard or a private secrets file outside the repository to set `NEXTAUTH_SECRET` to a value of at least 32 characters. Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and the `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` values for the environment when enabling billing and email.

```sh
npx cf deploy --secrets-file /path/to/private/worker-secrets.json
```

For later code-only deploys, use `npm run deploy:vinext` after setting the same environment values.

To create the first superadmin, set `SUPERADMIN_EMAIL` and a unique `SUPERADMIN_PASSWORD` in your local environment and run `node create-superadmin.js` with the direct PostgreSQL connection configured.

## Verify before cutover

- Confirm `/api/health` returns `200`. Test login, dashboard access, and the desktop tracker with separate employee and administrator accounts.
- Verify screenshot upload, authorized retrieval, deletion, and rejection of requests from another company. Confirm the image response includes `Cache-Control: private, no-store`.
- Verify password reset email and deliver a signed Stripe test-mode webhook to `/api/webhook`. Switch Stripe to the production URL and live credentials at cutover.
- Verify the Windows installer and updater from a separate machine. Build and sign new desktop installers when changing the embedded production URL.
- Verify HTTPS and `/api/health` at `https://trackmycursor.com` after deploying the production Worker.
