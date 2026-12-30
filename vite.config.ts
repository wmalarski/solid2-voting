import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { lintConfig } from "./lint/config";
import { defineConfig } from "vite-plus";
import solid from "vite-plugin-solid";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: lintConfig,
  plugins: [solid(), tailwindcss(), cloudflare()],
  build: {
    sourcemap: false,
    target: "esnext",
  },
  resolve: {
    tsconfigPaths: true,
  },
});
