import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests for the framework-free game logic (seeded generation, physics). Deliberately separate from
// vite.config.js: these tests need none of the Base44, Cloudflare or TanStack plugins.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Making a hole means the robot plays it dozens of times, so a test that makes many holes takes a while.
  test: { include: ["tests/**/*.test.js"], environment: "node", testTimeout: 60000 },
});
