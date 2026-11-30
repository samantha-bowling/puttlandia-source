// Only plain asset ids and helper file names become script URLs (src/game/polyfork.js).
import { describe, expect, it } from "vitest";
import { ASSET_ID, loadAssetModule, loadHelperModule } from "@/game/polyfork";

describe("the Polyfork loader", () => {
  it("turns away anything that is not a plain id, without fetching", async () => {
    for (const bad of ["../x", "a/b", "x.mjs", "x?y=1", "https://evil.example/x", "//evil.example/x", "", "A", "-x", null, 42]) {
      expect(await loadAssetModule(bad), String(bad)).toBeNull();
    }
    for (const bad of ["../kit.mjs", "kit.js", "a/kit.mjs", "https://evil.example/kit.mjs"]) expect(await loadHelperModule(bad), bad).toBeNull();
  });
  it("lets every id the game uses through", () => {
    for (const id of ["palm-tree-5d9b7a", "cow-base", "windmill-3aad49"]) expect(ASSET_ID.test(id)).toBe(true);
  });
});
