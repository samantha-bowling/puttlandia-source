import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The slow, thorough inspection of the hole generator: `npm run qa:holes`. Not part of `npm test`.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["qa/**/*.qa.js"], environment: "node", testTimeout: 600000 },
});
