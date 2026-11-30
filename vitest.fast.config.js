import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// `npm run test:fast`: everything except the files that make and rate hundreds of holes, for quick checks while
// working. It does not replace `npm test`, which runs all of it and is what "done" means (AGENTS.md).
const MAKES_MANY_HOLES = [
  "tests/championships.test.js",
  "tests/golden-holes.test.js",
  "tests/hole-book-drift.test.js",
  "tests/holes.test.js",
  "tests/modes.test.js",
  "tests/signatures.test.js",
  "tests/world-championships.test.js",
  "tests/world-holes.test.js",
];

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/**/*.test.js"], exclude: MAKES_MANY_HOLES, environment: "node", testTimeout: 60000 },
});
