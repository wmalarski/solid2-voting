import { defineConfig } from "@inlang/paraglide-js";

export default defineConfig({
  outdir: "./src/paraglide",
  emitTsDeclarations: true,
  outputStructure: "message-modules",
  experimentalStaticLocale: '"en"',
  strategy: ["baseLocale"],
});
