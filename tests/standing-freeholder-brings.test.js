import { describe, expect, it } from "vitest";
import { freeholderBrings } from "@/rpg/standing";
import { COMPANION_POOL } from "@/rpg/companions/pool";
import { PACKS } from "@/lib/chapters/packs";
import { TRANSLATIONS } from "@/lib/strings";

// Freeholder promises a companion only where the province has one (the gap review, 2026-11-23): a founding province's
// moment names its companion; a dealt province with no Provincial kind in the pool is promised its permit alone.
describe("what Freeholder brings", () => {
  it("promises the companion where the pool has the province's Provincial kind", () => {
    for (const id of ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"]) expect(freeholderBrings(id), id).toBe("provBrings_freeholder");
  });

  it("promises the permit alone in a dealt province with no kind of its own", () => {
    const withKind = new Set(COMPANION_POOL.filter((k) => k.tier === "provincial").map((k) => k.province));
    const without = PACKS.map((p) => p.province).filter((id) => !withKind.has(id));
    for (const id of without) expect(freeholderBrings(id), id).toBe("provBrings_freeholderPermit");
    expect(freeholderBrings("no-such-province")).toBe("provBrings_freeholderPermit");
  });

  it("says no more than the permit", () => {
    expect(TRANSLATIONS.en.provBrings_freeholderPermit).toBe("A permit in the province's own spirit.");
    expect(TRANSLATIONS.en.provBrings_freeholderPermit).not.toMatch(/companion/i);
  });
});
