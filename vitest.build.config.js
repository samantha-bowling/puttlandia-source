import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Build steps that run the game's own code ahead of time: `npm run holes:book` (scripts/hole-book.build.js).
// Not part of `npm test`.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["scripts/**/*.build.js"], environment: "node", testTimeout: 7200000 },
});
