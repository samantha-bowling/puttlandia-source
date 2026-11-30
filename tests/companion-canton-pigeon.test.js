import { describe, expect, it } from "vitest";
import { COMPANION_POOL, kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { adopt, dealNames, openKinds } from "@/rpg/companions/care";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { packOf } from "@/rpg/provinces";
import { pedigreeLetters } from "@/rpg/companions/pedigree";
import { progressOf } from "@/rpg/progress";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10: Windmill Canton's pigeon, the last of the four founding provinces' Provincial kinds.

const DAY = "2026-11-16";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
// Star counts are as they were at 2 Standing points a star; a star is 1 since the six places (owner, 2026-11-23).
const canton = (stars) => [{ id: "windmill-canton", name: "Canton of Perpetual Windmills", provinceStars: stars * 2 }];
const FOUNDING = ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"];
const take = (state, coat, id) => {
  const progress = progressOf(state, { provinces: canton(40) });
  const offer = { kind: "canton-pigeon", coat, line: kindOf("canton-pigeon").lines[0] };
  return adopt(state, { offer, name: dealNames("s", offer, (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s", tier: "provincial", progress });
};

describe("the canton pigeon", () => {
  it("is Windmill Canton's Provincial kind, on the pigeon model, in the pool and on the desk's list", () => {
    const pigeon = kindOf("canton-pigeon");
    expect(pigeon).toMatchObject({ tier: "provincial", province: "windmill-canton", asset: "pigeon-base", class: "provincial" });
    expect(COMPANION_KINDS.find((k) => k.id === "canton-pigeon")).toMatchObject({ tier: "provincial", asset: "pigeon-base" });
    expect(pigeon.coats.map((c) => c.id)).toEqual(["canton-blue", "flour", "tulip", "town-grey"]);
    for (const coat of pigeon.coats) expect(coat.params).toMatchObject({ build: 0.6, neck: 0.6, tailLength: 0.55 });
    expect(COMPANION_POOL.some((k) => k.id === "canton-pigeon")).toBe(true);
  });

  it("gives each founding province one Provincial kind of its own", () => {
    const provincial = COMPANION_POOL.filter((k) => k.tier === "provincial");
    expect(FOUNDING.map((id) => provincial.filter((k) => k.province === id).map((k) => k.id))).toEqual([["lamb"], ["canton-pigeon"], ["atoll-gull"], ["moon-cow"]]);
  });

  it("opens at Freeholder of Windmill Canton, and comes by its delegate's letter", () => {
    expect(openKinds(progressOf(playing(), { provinces: canton(34) }), "provincial")).toEqual([]);
    expect(openKinds(progressOf(playing(), { provinces: canton(35) }), "provincial").map((k) => k.id)).toEqual(["canton-pigeon"]);
    const [letter] = pedigreeLetters(playing(), DAY, canton(40));
    expect(letter).toMatchObject({ id: "pedigree|canton-pigeon", from: packOf("windmill-canton").delegate });
    const held = take(playing(), "flour", "c00000001");
    expect(sanitizeMinistry(held).companions.list.map((c) => [c.kind, c.coat])).toEqual([["canton-pigeon", "flour"]]);
    expect(pedigreeLetters(held, DAY, canton(40))).toEqual([]);
    expect(take(held, "tulip", "c00000002")).toBe(held);
  });

  it("speaks in the voice", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => k.includes("canton-pigeon") || ["compCoat_canton-blue", "compCoat_flour", "compCoat_tulip", "compCoat_town-grey"].includes(k));
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});
