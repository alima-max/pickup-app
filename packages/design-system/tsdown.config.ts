import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "neutral",
  dts: true,
  // Bundling drops per-file directives; every export is interactive, so mark the whole bundle.
  banner: { js: '"use client";' },
  checks: { moduleLevelDirective: false },
});
