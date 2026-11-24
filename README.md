This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Set `DATABASE_URL` to a local PostgreSQL connection string and `NEXTAUTH_SECRET` to a development secret in `.env`. Install dependencies, apply migrations, and start Next.js.

```bash
npm ci
npm run db:migrate
npm run dev
```

For local SQLite, set `DATABASE_URL="file:./dev.db"` and run `npm run db:push` in place of `npm run db:migrate`. Both options use the same models. Cloudflare Workers uses PostgreSQL.

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy to Cloudflare Workers

TrackMyCursor runs on Cloudflare Workers with Hyperdrive, PostgreSQL, and a private R2 bucket. Follow the [deployment guide](docs/CLOUDFLARE_WORKERS_DEPLOYMENT.md) to build the Worker, configure credentials, and verify the release.
