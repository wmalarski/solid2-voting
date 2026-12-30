import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "solid2-voting",
    compatibilityDate: "2025-04-03",
    entrypoint: "./src/worker/index.ts",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: true,
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
