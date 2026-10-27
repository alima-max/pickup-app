import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // The app reads the design system's source, so edits hot-reload without a package build.
      // Exact match only: CSS subpaths like /tailwind.css resolve through the workspace link.
      {
        find: /^@figma-demos\/pickup-design-system$/,
        replacement: fileURLToPath(
          new URL("./packages/design-system/src/index.ts", import.meta.url),
        ),
      },
      { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
    ],
  },
  server: {
    port: 3000,
    host: "0.0.0.0",
    // Package builds rewrite dist/, which the app never reads; without this they reload the page.
    watch: { ignored: ["**/packages/*/dist/**"] },
  },
  preview: { port: 3000, host: "0.0.0.0" },
});
