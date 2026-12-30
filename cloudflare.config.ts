import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "solid2-voting",
    compatibilityDate: "2025-04-03",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "virtual:solid-ssr-handler",
  },
});
