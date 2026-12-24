import { bindings, defineConfig, defineWorker, triggers } from "cf/config";

const d1DatabaseId = process.env.TRACKMYCURSOR_D1_ID?.trim();

export default defineConfig({
  worker: defineWorker({
    name: "trackmycursor",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-11-24",
    compatibilityFlags: ["nodejs_compat"],
    workersDev: true,
    previewUrls: false,
    observability: { enabled: true, headSamplingRate: 0.1 },
    triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
    },
    env: {
      ASSETS: bindings.assets(),
      NEXTAUTH_SECRET: bindings.secret(),
      NEXTAUTH_URL: bindings.text("https://trackmycursor.com"),
      META_PIXEL_ID: bindings.text("2456399524897305"),
      META_CAPI_LIVE_ENABLED: bindings.text("false"),
      DB: bindings.d1(
        d1DatabaseId
          ? { id: d1DatabaseId, name: "trackmycursor-production" }
          : { name: "trackmycursor-production" },
      ),
      SCREENSHOTS: bindings.r2({ name: "trackmycursor-production-screenshots" }),
    },
  }),
});
