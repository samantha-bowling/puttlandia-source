import { describe, expect, it } from "vitest";
import { kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { openKinds } from "@/rpg/companions/care";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10, the catalogue: Fantasy: the red fire, purple flame and green gas dragonlings. Each kind on its Polyfork model, in the pool and on the desk's list,
// open at its tier's unlock and not before, and every word of it in the voice.

const KINDS = [
  ["red-fire-dragonling", "red-fire-dragonling-base"],
  ["purple-flame-dragonling", "purple-flame-dragonling-base"],
  ["green-gas-dragonling", "green-gas-dragonling-base"],
];

describe("Fantasy: the red fire, purple flame and green gas dragonlings", () => {
  it.each(KINDS)("%s is a fantasy kind on its own model, on the desk's list", (id, asset) => {
    const kind = kindOf(id);
    expect(kind).toMatchObject({ tier: "fantasy", asset });
    expect(COMPANION_KINDS.find((k) => k.id === id)).toMatchObject({ tier: "fantasy", asset });
    expect(kind.coats.length).toBeGreaterThanOrEqual(1);
    expect(kind.size).toBeGreaterThan(0.3);
    expect(kind.size).toBeLessThanOrEqual(1);
  });

  it("opens at its tier's unlock and not before", () => {
    const ids = KINDS.map(([id]) => id);
    expect(openKinds({ volumes: 1 }, "fantasy").map((k) => k.id)).toEqual(expect.arrayContaining(ids));
    expect(openKinds({ grade: 30 }, "fantasy").map((k) => k.id).filter((id) => ids.includes(id))).toEqual([]);
  });

  it.each(KINDS)("%s speaks in the voice, with every word it needs", (id) => {
    const en = TRANSLATIONS.en;
    const kind = kindOf(id);
    const keys = [
      `compKind_${id}`,
      ...kind.coats.map((c) => c.word),
      ...kind.lines,
      ...Object.values(kind.voice),
      ...(kind.steward ? [kind.steward] : []),
      `compGreet_${id}`,
      ...["feed", "brush", "play"].flatMap((act) => [`compLoved_${id}_${act}`, `compPolite_${id}_${act}`]),
      ...Object.values(kind.care).flatMap((list) => list.flatMap((c) => [c.label, c.thing])),
    ];
    for (const key of keys) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
    }
  });
});

describe("the dragonlings' shelf", () => {
  it("is a handful: the four dragonlings, each a teacup on the shelf, and the stag in its ring", async () => {
    const { COMPANION_POOL } = await import("@/rpg/companions/pool");
    const { companionSpec } = await import("@/rpg/ui/Companion");
    const fantasy = COMPANION_POOL.filter((k) => k.tier === "fantasy").map((k) => k.id);
    expect(fantasy).toEqual(["crystal-dragonling", "red-fire-dragonling", "purple-flame-dragonling", "green-gas-dragonling", "spectral-stag"]);
    expect(fantasy.filter((id) => !kindOf(id).home)).toHaveLength(4);
    expect(fantasy.every((id) => kindOf(id).class === "fantasy" && kindOf(id).coats.length === 1)).toBe(true);
    expect(companionSpec({ id: "c00000004", kind: "green-gas-dragonling", coat: "dewy" }, { perch: 3 })).toMatchObject({ perch: 3, size: 0.4 });
  });
});
