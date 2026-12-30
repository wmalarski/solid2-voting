import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker/worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "solid2-voting",
    compatibilityDate: "2025-04-03",
    compatibilityFlags: ["nodejs_compat", "enable_ctx_exports"],
    entrypoint,
    env: {
      SESSION_SECRET: bindings.secret(),
    },
    exports: {
      Board: exports.durableObject({ storage: "sqlite" }),
      Directory: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
