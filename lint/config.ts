import { configs as sonarjsConfigs } from "eslint-plugin-sonarjs";
import solidV2Strict from "eslint-plugin-solid/configs/v2-strict";
import type { OxlintConfig } from "vite-plus/lint";

export const lintConfig = {
  jsPlugins: [
    { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
    "eslint-plugin-solid",
    { name: "e18e", specifier: "@e18e/eslint-plugin" },
    { name: "paraglide", specifier: "@inlang/paraglide-js/eslint" },
    { name: "sonarjs", specifier: "eslint-plugin-sonarjs" },
  ],
  plugins: ["unicorn", "typescript", "oxc", "import", "jsx-a11y", "vitest", "node"],
  categories: { correctness: "error" },
  settings: solidV2Strict.settings,
  rules: {
    "vite-plus/prefer-vite-plus-imports": "error",
    ...solidV2Strict.rules,
    // Keep the Solid checks as errors so `vp check` gates on them.
    "solid/action-yield-after-await": "error",
    "solid/components-return-once": "error",
    "solid/imports": "error",
    "solid/prefer-onSettled-for-side-effects": "error",
    "solid/reactivity": "error",
    "solid/self-closing-comp": "error",
    "solid/style-prop": "error",
    "import/no-duplicates": "error",
    "no-shadow": "error",
    "typescript/array-type": ["error", { default: "array" }],
    "typescript/consistent-type-definitions": ["error", "type"],
    "typescript/consistent-type-imports": [
      "error",
      { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    "typescript/no-deprecated": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-import-type-side-effects": "error",
    "typescript/prefer-includes": "error",
    "typescript/switch-exhaustiveness-check": "error",
    "oxc/no-accumulating-spread": "error",
    "oxc/no-map-spread": "error",
    "unicorn/no-array-sort": "error",
    "unicorn/prefer-array-find": "error",
    "unicorn/prefer-array-flat-map": "error",
    "unicorn/prefer-set-has": "error",
    "node/no-process-env": "error",
    "paraglide/no-dynamic-message-access": ["error", { messageModuleDirectories: ["paraglide"] }],
    // `eslint-plugin-sonarjs` recommended config.
    ...sonarjsConfigs.recommended.rules,
    // `@e18e/eslint-plugin` recommended config. Oxlint does not expose the
    // plugin's ESLint configs, so the rules are listed explicitly.
    "e18e/prefer-array-at": "error",
    "e18e/prefer-array-fill": "error",
    "e18e/prefer-includes": "error",
    "e18e/prefer-array-to-reversed": "error",
    "e18e/prefer-array-to-sorted": "error",
    "e18e/prefer-array-to-spliced": "error",
    "e18e/prefer-nullish-coalescing": "error",
    "e18e/prefer-object-has-own": "error",
    "e18e/prefer-spread-syntax": "error",
    "e18e/prefer-url-canparse": "error",
    "e18e/ban-dependencies": "error",
    "e18e/prefer-array-from-map": "error",
    "e18e/prefer-timer-args": "error",
    "e18e/prefer-date-now": "error",
    "e18e/prefer-regex-test": "error",
    "e18e/prefer-array-some": "error",
    "e18e/prefer-static-regex": "error",
    "e18e/prefer-string-fromcharcode": "error",
    // Additional performance rules beyond the e18e recommended set.
    "e18e/no-delete-property": "error",
    "e18e/no-spread-in-reduce": "error",
    "e18e/prefer-flatmap-over-map-flat": "error",
    "e18e/prefer-includes-over-regex-test": "error",
    "e18e/prefer-inline-equality": "error",
    "e18e/prefer-static-collator": "error",
  },
  options: { typeAware: true, typeCheck: true },
  ignorePatterns: [
    "worker-configuration.d.ts",
    "src/integrations/jazz/jazz.generated.ts",
    "src/paraglide/**",
    ".agents/**",
  ],
  overrides: [
    {
      files: ["vite.config.ts", "cloudflare.config.ts"],
      rules: {
        "node/no-process-env": "off",
      },
    },
  ],
} satisfies OxlintConfig;
