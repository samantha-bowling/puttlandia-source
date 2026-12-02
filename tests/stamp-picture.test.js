import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The visa page's stamping moment shows the owner's rubber stamp (owner, 2026-12-01), pictured by
// `npm run model:pictures -- stamp`; the drawn blocks stand in only if the picture cannot load.
describe("the stamping moment's rubber stamp", () => {
  it("has its picture, small enough for the moment", () => {
    const file = new URL("../public/ministry/rubber-stamp.png", import.meta.url);
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(40 * 1024);
  });
  it("is the picture the moment asks for, and the script makes", () => {
    const moments = readFileSync(new URL("../src/rpg/ui/Moments.jsx", import.meta.url), "utf8");
    const script = readFileSync(new URL("../scripts/model-pictures.mjs", import.meta.url), "utf8");
    expect(moments).toContain('"/ministry/rubber-stamp.png"');
    expect(script).toContain('out: "public/ministry/rubber-stamp.png"');
  });
});
