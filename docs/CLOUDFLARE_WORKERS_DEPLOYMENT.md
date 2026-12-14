# Cloudflare Workers deployment

TrackMyCursor runs through vinext on Cloudflare Workers. **Cloudflare D1** (SQLite) stores application data natively inside Cloudflare via `@prisma/adapter-d1`, and a private R2 bucket serves screenshots through the existing authenticated API. Local development uses SQLite (`file:./dev.db`).

## Prepare the D1 database and build

Use Node.js 24.22 or newer in the 24.x LTS line. Create a Cloudflare D1 database named `trackmycursor-production` and initialize its schema using `migrations/d1_init.sql`:

```sh
npx cf d1 create trackmycursor-production
npx cf d1 execute trackmycursor-production --remote --file=./migrations/d1_init.sql
```

Then set `TRACKMYCURSOR_D1_ID` in Cloudflare Workers Builds environment variables (using the UUID returned by `d1 create`).

To build locally:

```sh
npm ci
npm run build:vinext
```

## Deploy a Worker

Cloudflare Workers Builds deploys pushes to `main` in `appdevsx/track-my-cursor` to `trackmycursor.com` and `trackmycursor.appdevsx.workers.dev`. The build command is `npx prisma generate && npx cf build` and the deploy command is `npx cf deploy --prebuilt`. Preview builds are disabled. The Worker binds the `trackmycursor-production` D1 database as `DB` and the private `trackmycursor-production-screenshots` R2 bucket as `SCREENSHOTS`. Set `TRACKMYCURSOR_D1_ID` in the build settings to target a specific D1 database UUID. Apply D1 SQL migrations before pushing code that requires a new schema.

Use the Cloudflare dashboard or a private secrets file outside the repository to set `NEXTAUTH_SECRET` to a value of at least 32 characters. Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and the `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` values for the environment when enabling billing and email.

```sh
npx cf deploy --secrets-file /path/to/private/worker-secrets.json
```

For later code-only deploys, use `npm run deploy:vinext` after setting the same environment values.

To create the first superadmin, set `SUPERADMIN_EMAIL` and a unique `SUPERADMIN_PASSWORD` in your local environment and run `node create-superadmin.js` with the direct PostgreSQL connection configured.

## Publish a macOS desktop release

Prepare the new desktop version on `main`, including the updated Rust lockfile. In GitHub Actions, open **Build Cross-Platform Tracker**, select `main` under **Run workflow**, and enable **Build, notarize, and publish macOS installers to the production website**. The run needs active GitHub-hosted runners and the repository secrets `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_TEAM_ID`, `APPLE_ID`, and `APPLE_PASSWORD`.

The two macOS jobs sign, notarize, and verify their installers. The publication job checks the artifact hashes, commits both DMGs to `public/` on `main`, and verifies that Cloudflare serves those same bytes before publishing a new GitHub Release. Use **Re-run failed jobs** to retry an interrupted publication from the same build. The **macOS artifacts only** input remains available for a build without production publication.

## Verify before cutover

- Confirm `/api/health` returns `200`. Test login, dashboard access, and the desktop tracker with separate employee and administrator accounts.
- Verify screenshot upload, authorized retrieval, deletion, and rejection of requests from another company. Confirm the image response includes `Cache-Control: private, no-store`.
- Verify password reset email and deliver a signed Stripe test-mode webhook to `/api/webhook`. Switch Stripe to the production URL and live credentials at cutover.
- Verify the Windows installer and updater from a separate machine. Build and sign new desktop installers when changing the embedded production URL.
- Verify HTTPS and `/api/health` at `https://trackmycursor.com` after deploying the production Worker.
