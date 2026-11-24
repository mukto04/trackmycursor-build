import { bindings, defineConfig, defineWorker } from "cf/config";

const hyperdriveId = process.env.TRACKMYCURSOR_HYPERDRIVE_ID ?? "6e37376c2a714a24904673131f212259";

export default defineConfig({
  worker: defineWorker({
    name: "trackmycursor",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-11-24",
    compatibilityFlags: ["nodejs_compat"],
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
      NEXTAUTH_URL: bindings.text("https://trackmycursor.com"),
      DATABASE: bindings.hyperdrive({ id: hyperdriveId }),
      SCREENSHOTS: bindings.r2({ name: "trackmycursor-production-screenshots" }),
    },
  }),
});
