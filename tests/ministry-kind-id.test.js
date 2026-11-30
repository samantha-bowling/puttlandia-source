import { describe, expect, it } from "vitest";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";

// A companion's kind and coat ids may carry one hyphen between letters ("moon-cow", the Lunar Dairy pack's), so a
// hyphenated kind survives a reload and a join; a malformed id is still dropped.

const entry = (over = {}) => ({ id: "c00000001", kind: "moon-cow", coat: "silver-moon", name: "biscuit", since: "2026-11-15", ...over });
const withList = (list) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, companions: { list, deal: 0 } });

describe("a companion's kind and coat ids", () => {
  it("keep one hyphen between letters, in the kind and the coat", () => {
    const kept = sanitizeMinistry(withList([entry(), entry({ id: "c00000002", kind: "teacup-dragon", coat: "golden" }), entry({ id: "c00000003", kind: "dog", coat: "merle" })]));
    expect(kept.companions.list.map((c) => [c.kind, c.coat])).toEqual([
      ["moon-cow", "silver-moon"],
      ["teacup-dragon", "golden"],
      ["dog", "merle"],
    ]);
  });

  it("survive a join between two copies", () => {
    const a = sanitizeMinistry(withList([entry()]));
    const b = sanitizeMinistry(withList([entry({ id: "c00000002", kind: "teacup-dragon" })]));
    const joined = mergeMinistry(a, b);
    expect(joined.companions.list.map((c) => c.kind).sort()).toEqual(["moon-cow", "teacup-dragon"]);
    expect(mergeMinistry(b, a).companions.list.map((c) => c.kind).sort()).toEqual(["moon-cow", "teacup-dragon"]);
  });

  it("refuse a leading, trailing or doubled hyphen, and anything else malformed, in the kind or the coat", () => {
    for (const bad of ["-moon", "moon-", "moon--cow", "-", "moon_cow", "moon cow", "Moon-cow", "m", "moon-cow-", "x".repeat(30)]) {
      expect(sanitizeMinistry(withList([entry({ kind: bad })])).companions?.list || [], `kind ${bad}`).toEqual([]);
      expect(sanitizeMinistry(withList([entry({ coat: bad })])).companions?.list || [], `coat ${bad}`).toEqual([]);
    }
  });
});
