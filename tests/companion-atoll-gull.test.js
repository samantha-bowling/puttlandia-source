import { describe, expect, it } from "vitest";
import { COMPANION_POOL, kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { adopt, dealNames, openKinds } from "@/rpg/companions/care";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { packOf } from "@/rpg/provinces";
import { pedigreeLetters } from "@/rpg/companions/pedigree";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { progressOf } from "@/rpg/progress";

// Milestone 6, step 6.10: Pink-Beak Atoll's gull, a Provincial kind, through the way in the moon cow built.

const DAY = "2026-11-16";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
// Star counts are as they were at 2 Standing points a star; a star is 1 since the six places (owner, 2026-11-23).
const atoll = (stars) => [{ id: "pink-beak-atoll", name: "Autonomous Atoll of Pink Beaks", provinceStars: stars * 2 }];
const take = (state, coat, id) => {
  const progress = progressOf(state, { provinces: atoll(40) });
  const offer = { kind: "atoll-gull", coat, line: kindOf("atoll-gull").lines[0] };
  return adopt(state, { offer, name: dealNames("s", offer, (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s", tier: "provincial", progress });
};
describe("the atoll gull", () => {
  it("is Pink-Beak Atoll's Provincial kind, on the herring gull model, in the pool and on the desk's list", () => {
    const gull = kindOf("atoll-gull");
    expect(gull).toMatchObject({ tier: "provincial", province: "pink-beak-atoll", asset: "herring-gull-base", class: "provincial" });
    expect(COMPANION_KINDS.find((k) => k.id === "atoll-gull")).toMatchObject({ tier: "provincial", asset: "herring-gull-base" });
    expect(gull.coats.map((c) => c.id)).toEqual(["pink-beak", "sunburn", "storm", "regulation"]);
    expect(COMPANION_POOL.some((k) => k.id === "atoll-gull")).toBe(true);
  });

  it("never hands the model its bill as a string, which this model cannot build from", () => {
    for (const coat of kindOf("atoll-gull").coats) if ("bill" in coat.params) expect(typeof coat.params.bill, coat.id).toBe("number");
    // The pink beak is the point: three of the four coats wear it, and the fourth is the plain gull's yellow.
    expect(kindOf("atoll-gull").coats.filter((c) => c.params.bill === 0xe8608a).length).toBe(3);
  });

  it("opens at Freeholder of Pink-Beak Atoll, and comes by its delegate's letter", () => {
    expect(openKinds(progressOf(playing(), { provinces: atoll(34) }), "provincial")).toEqual([]);
    expect(openKinds(progressOf(playing(), { provinces: atoll(35) }), "provincial").map((k) => k.id)).toEqual(["atoll-gull"]);
    const [letter] = pedigreeLetters(playing(), DAY, atoll(40));
    expect(letter).toMatchObject({ id: "pedigree|atoll-gull", from: packOf("pink-beak-atoll").delegate });
    const held = take(playing(), "pink-beak", "c00000001");
    expect(sanitizeMinistry(held).companions.list.map((c) => [c.kind, c.coat])).toEqual([["atoll-gull", "pink-beak"]]);
    expect(pedigreeLetters(held, DAY, atoll(40))).toEqual([]);
    expect(take(held, "storm", "c00000002")).toBe(held);
  });

  it("speaks in the voice", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => k.includes("atoll-gull") || ["compCoat_sunburn", "compCoat_storm", "compCoat_regulation"].includes(k));
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});
