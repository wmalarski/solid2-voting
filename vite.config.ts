import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { cloudflare } from "@cloudflare/vite-plugin";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import { lintConfig } from "./lint/config";

function appPlugins(ssr: boolean) {
  return [
    paraglideVitePlugin({ project: "./project.inlang" }),
    solid({ diagnostics: true, start: true, ssr }),
    tailwindcss(),
  ];
}

export default defineConfig(({ mode }) => ({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [".agents/**"],
  },
  lint: lintConfig,
  plugins:
    mode === "test" ? [] : [cloudflare({ viteEnvironment: { name: "ssr" } }), ...appPlugins(true)],
  build: {
    sourcemap: false,
    target: "esnext",
  },
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    projects: [
      {
        extends: false,
        resolve: {
          tsconfigPaths: true,
        },
        plugins: appPlugins(false),
        test: {
          name: "browser",
          include: ["**/*.browser.test.tsx"],
          browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
            headless: true,
          },
        },
      },
      {
        extends: false,
        resolve: {
          tsconfigPaths: true,
        },
        plugins: [
          cloudflareTest({
            config: true,
            main: "./src/worker/worker.ts",
            miniflare: {
              compatibilityFlags: ["enable_nodejs_inspector_module"],
              bindings: {
                SESSION_SECRET: "test-session-secret-that-is-long-enough-for-hmac",
              },
            },
          }),
          ...appPlugins(true),
        ],
        test: {
          name: "worker",
          include: ["**/*.worker.test.ts"],
        },
      },
    ],
  },
}));
