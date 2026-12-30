import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "solid2-voting",
    compatibilityDate: "2025-04-03",
    compatibilityFlags: ["nodejs_compat", "enable_ctx_exports"],
    entrypoint,
    exports: {
      Board: exports.durableObject({ storage: "sqlite" }),
      Directory: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
