import { describe, expect, it } from "vitest";
import { kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { openKinds } from "@/rpg/companions/care";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10, the catalogue: The royal menagerie: the elephant and the giraffe. Each kind on its Polyfork model, in the pool and on the desk's list,
// open at its tier's unlock and not before, and every word of it in the voice.

const KINDS = [
  ["royal-elephant", "elephant-base"],
  ["royal-giraffe", "giraffe-base"],
];

describe("The royal menagerie: the elephant and the giraffe", () => {
  it.each(KINDS)("%s is a royal kind on its own model, on the desk's list", (id, asset) => {
    const kind = kindOf(id);
    expect(kind).toMatchObject({ tier: "royal", asset });
    expect(COMPANION_KINDS.find((k) => k.id === id)).toMatchObject({ tier: "royal", asset });
    expect(kind.coats.length).toBeGreaterThanOrEqual(3);
    expect(kind.size).toBeGreaterThan(0.3);
    expect(kind.size).toBeLessThanOrEqual(1);
  });

  it("opens at its tier's unlock and not before", () => {
    const ids = KINDS.map(([id]) => id);
    expect(openKinds({ grade: 15 }, "royal").map((k) => k.id)).toEqual(expect.arrayContaining(ids));
    expect(openKinds({ grade: 14 }, "royal").map((k) => k.id).filter((id) => ids.includes(id))).toEqual([]);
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

describe("the Royal Warrant with the menagerie", () => {
  it("offers all four Royal kinds, and the Clerk counts them", async () => {
    const { warrantKinds } = await import("@/rpg/companions/warrant");
    const { emptyMinistry } = await import("@/lib/ministry-record");
    const playing = { ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: "2026-11-16", c: { companion: "yes" } } } };
    expect(warrantKinds(playing, { grade: 15 })).toEqual(["royal-hart", "royal-owl", "royal-elephant", "royal-giraffe"]);
    expect(lineProblems(TRANSLATIONS.en.compWarrantClerkMany)).toEqual([]);
  });
});

describe("the menagerie once the hart and owl are home", () => {
  it("keeps the warrant open for the elephant and giraffe, then closes it", async () => {
    const { warrantKinds, warrantLetters } = await import("@/rpg/companions/warrant");
    const { adopt, dealNames } = await import("@/rpg/companions/care");
    const { emptyMinistry } = await import("@/lib/ministry-record");
    const G = { grade: 15 };
    let m = { ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: "2026-11-16", c: { companion: "yes" } } } };
    const pairs = [["royal-hart", "white-hart"], ["royal-owl", "ermine"]];
    const { kindOf } = await import("@/rpg/companions/pool");
    pairs.forEach(([kind, coat], i) => {
      const offer = { kind, coat, line: kindOf(kind).lines[0] };
      m = adopt(m, { offer, name: dealNames("s", offer, (m.companions?.list || []).map((c) => c.name))[0], id: `c0000000${i + 1}`, today: "2026-11-16", seed: "s", tier: "royal", progress: G });
    });
    expect(m.companions?.list.length).toBe(2);
    expect(warrantKinds(m, G)).toEqual(["royal-elephant", "royal-giraffe"]);
    expect(warrantLetters(m, "2026-11-16", G).map((l) => l.id)).toEqual(["warrant|royal-elephant+royal-giraffe"]);
  });
});
