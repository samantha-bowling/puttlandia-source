import { describe, expect, it } from "vitest";
import { COMPANION_POOL, kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { adopt, dealNames, openKinds } from "@/rpg/companions/care";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { packOf } from "@/rpg/provinces";
import { pedigreeLetters } from "@/rpg/companions/pedigree";
import { lettersFor, setLetterSource } from "@/rpg/letters";
import { progressOf } from "@/rpg/progress";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10: Fondant Hills' lamb, the second Provincial kind, through the way in the moon cow built (the
// delegate's letter and the crate at the gate).

const DAY = "2026-11-16";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
// Star counts are as they were at 2 Standing points a star; a star is 1 since the six places (owner, 2026-11-23).
const hills = (stars) => [{ id: "fondant-hills", name: "Fondant Hills", provinceStars: stars * 2 }];
const both = (hillStars, dairyStars) => [...hills(hillStars), { id: "lunar-dairy", name: "Lunar Dairy", provinceStars: dairyStars * 2 }];
const take = (state, kind, coat, id, provinces) => {
  const progress = progressOf(state, { provinces });
  const offer = { kind, coat, line: kindOf(kind).lines[0] };
  return adopt(state, { offer, name: dealNames("s", offer, (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s", tier: "provincial", progress });
};

describe("the lamb", () => {
  it("is Fondant Hills' Provincial kind, on the sheep model, in the pool and on the desk's list", () => {
    const lamb = kindOf("lamb");
    expect(lamb).toMatchObject({ tier: "provincial", province: "fondant-hills", asset: "sheep-base", class: "provincial" });
    expect(COMPANION_KINDS.find((k) => k.id === "lamb")).toMatchObject({ tier: "provincial", asset: "sheep-base" });
    expect(lamb.coats.map((c) => c.id)).toEqual(["candyfloss", "meringue", "toffee", "spring"]);
    // Every coat is a lamb: the same proportions on the sheep's model.
    for (const coat of lamb.coats) expect(coat.params).toMatchObject({ head: 1.1, legs: 1.1, build: 0.45 });
    expect(lamb.size).toBeLessThan(kindOf("moon-cow").size);
    expect(COMPANION_POOL.some((k) => k.id === "lamb")).toBe(true);
  });

  it("opens at Freeholder of Fondant Hills, and only there", () => {
    expect(openKinds(progressOf(playing(), { provinces: hills(34) }), "provincial")).toEqual([]);
    expect(openKinds(progressOf(playing(), { provinces: hills(35) }), "provincial").map((k) => k.id)).toEqual(["lamb"]);
    expect(openKinds(progressOf(playing(), { provinces: both(35, 35) }), "provincial").map((k) => k.id)).toEqual(["moon-cow", "lamb"]);
  });

  it("comes by its delegate's letter, and can be held alongside the moon cow, one of each", () => {
    const [letter] = pedigreeLetters(playing(), DAY, hills(40));
    expect(letter).toMatchObject({ id: "pedigree|lamb", from: packOf("fondant-hills").delegate, province: "Fondant Hills" });
    expect(pedigreeLetters(playing(), DAY, both(40, 40)).map((l) => l.id)).toEqual(["pedigree|moon-cow", "pedigree|lamb"]);
    const cow = take(playing(), "moon-cow", "silver", "c00000001", both(40, 40));
    const lamb = take(cow, "lamb", "candyfloss", "c00000002", both(40, 40));
    expect(sanitizeMinistry(lamb).companions.list.map((c) => [c.kind, c.coat])).toEqual([["moon-cow", "silver"], ["lamb", "candyfloss"]]);
    expect(pedigreeLetters(lamb, DAY, both(40, 40))).toEqual([]);
    expect(take(lamb, "lamb", "toffee", "c00000003", both(40, 40))).toBe(lamb);
    const stop = setLetterSource("pedigree", (state, today) => pedigreeLetters(state, today, hills(40)));
    expect(lettersFor(playing(), { today: DAY }).find((l) => l.id === "pedigree|lamb").text).toContain("Fondant Hills");
    stop();
  });

  it("speaks in the voice", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => /(^|_)lamb(_|$)/.test(k) || ["compCoat_candyfloss", "compCoat_meringue", "compCoat_toffee", "compCoat_spring"].includes(k));
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});
