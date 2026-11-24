import { bindings, defineConfig, defineWorker } from "cf/config";

const hyperdriveId = process.env.TRACKMYCURSOR_HYPERDRIVE_ID;

export default defineConfig({
  worker: defineWorker({
    name: "trackmycursor",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-11-24",
    workersDev: true,
    previewUrls: false,
    observability: { enabled: true, headSamplingRate: 0.1 },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
    },
    env: {
      ASSETS: bindings.assets(),
      NEXTAUTH_SECRET: bindings.secret(),
      NEXTAUTH_URL: bindings.text("https://trackmycursor.appdevsx.workers.dev"),
      SCREENSHOTS: bindings.r2({ name: "trackmycursor-production-screenshots" }),
      ...(hyperdriveId && { DATABASE: bindings.hyperdrive({ id: hyperdriveId }) }),
    },
  }),
});
