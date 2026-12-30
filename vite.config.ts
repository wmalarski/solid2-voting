import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite-plus";
import { lintConfig } from "./lint/config";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [".agents/**"],
  },
  lint: lintConfig,
  plugins: [solid({ diagnostics: true }), tailwindcss(), cloudflare()],
  build: {
    sourcemap: false,
    target: "esnext",
  },
  resolve: {
    tsconfigPaths: true,
  },
});
