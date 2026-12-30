import { paraglideVitePlugin } from "@inlang/paraglide-js";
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
  plugins: [
    paraglideVitePlugin({ project: "./project.inlang" }),
    solid({ diagnostics: true }),
    tailwindcss(),
    cloudflare(),
  ],
  build: {
    sourcemap: false,
    target: "esnext",
  },
  resolve: {
    tsconfigPaths: true,
  },
});
