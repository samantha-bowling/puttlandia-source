import { describe, expect, it } from "vitest";
import { COMPANION_POOL, kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { openKinds } from "@/rpg/companions/care";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10, the catalogue: Eccentric A: the pig, penguin, crow, frog and snail. Each kind on its Polyfork model, in the pool and on the desk's list,
// open at its tier's unlock and not before, and every word of it in the voice.

const KINDS = [
  ["pig", "pig-base"],
  ["penguin", "penguin-base"],
  ["crow", "crow-base"],
  ["frog", "frog-base"],
  ["snail", "snail-base"],
];

describe("Eccentric A: the pig, penguin, crow, frog and snail", () => {
  it.each(KINDS)("%s is a eccentric kind on its own model, on the desk's list", (id, asset) => {
    const kind = kindOf(id);
    expect(kind).toMatchObject({ tier: "eccentric", asset });
    expect(COMPANION_KINDS.find((k) => k.id === id)).toMatchObject({ tier: "eccentric", asset });
    expect(kind.coats.length).toBeGreaterThanOrEqual(3);
    expect(kind.size).toBeGreaterThan(0.3);
    expect(kind.size).toBeLessThanOrEqual(1);
  });

  it("opens at its tier's unlock and not before", () => {
    const ids = KINDS.map(([id]) => id);
    expect(openKinds({ grade: 5 }, "eccentric").map((k) => k.id)).toEqual(expect.arrayContaining(ids));
    expect(openKinds({ grade: 4 }, "eccentric").map((k) => k.id).filter((id) => ids.includes(id))).toEqual([]);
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

  it("never hands a model a bill or beak colour as a string, which the bird models cannot build from", () => {
    for (const kind of COMPANION_POOL) for (const coat of kind.coats) for (const part of ["bill", "beak"]) if (part in coat.params) expect(typeof coat.params[part], `${kind.id}/${coat.id}`).toBe("number");
  });
});
