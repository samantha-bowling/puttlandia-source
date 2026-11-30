import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// After the daily hole, Continue goes on to Puttington rather than back to the menu (owner, 2026-11-16).
describe("the daily's Continue", () => {
  it("goes to Puttington", () => {
    const play = readFileSync(new URL("../src/routes/play.jsx", import.meta.url), "utf8");
    const home = play.match(/^const HOME = (\{[^}]*\});/m);
    expect(home, "HOME in src/routes/play.jsx").toBeTruthy();
    expect(home[1]).toMatch(/\bdaily: "\/town"/);
  });
});
