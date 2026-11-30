import { describe, expect, it } from "vitest";
import { kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { adopt, dealNames, openKinds } from "@/rpg/companions/care";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { warrantKinds, warrantLetters } from "@/rpg/companions/warrant";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10: the royal owl, the second Royal kind. With the hart, the Royal Warrant is a choice of two.

const DAY = "2026-11-16";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
const GRADE15 = { grade: 15 };
const take = (state, kind, coat, id) => {
  const offer = { kind, coat, line: kindOf(kind).lines[0] };
  return adopt(state, { offer, name: dealNames("s", offer, (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s", tier: "royal", progress: GRADE15 });
};

describe("the royal owl", () => {
  it("is the second Royal kind, on the owl model, in the pool and on the desk's list", () => {
    const owl = kindOf("royal-owl");
    expect(owl).toMatchObject({ tier: "royal", asset: "owl-base", class: "home" });
    expect(COMPANION_KINDS.find((k) => k.id === "royal-owl")).toMatchObject({ tier: "royal", asset: "owl-base" });
    expect(owl.coats.map((c) => c.id)).toEqual(["ermine", "gilt", "midnight", "tawny"]);
    expect(owl.size).toBeLessThan(kindOf("royal-hart").size);
  });

  it("adds the owl to the Royal Warrant at Grade 15", () => {
    expect(openKinds({ grade: 14 }, "royal").map((k) => k.id)).not.toContain("royal-owl");
    expect(warrantKinds(playing(), GRADE15).slice(0, 2)).toEqual(["royal-hart", "royal-owl"]);
    expect(warrantLetters(playing(), DAY, GRADE15).map((l) => l.id)[0]).toMatch(/^warrant\|royal-hart\+royal-owl/);
  });

  it("keeps a warrant waiting for the other kind, one of each per household, and neither once both are home", () => {
    const hart = take(playing(), "royal-hart", "white-hart", "c00000001");
    expect(warrantKinds(hart, GRADE15)).toContain("royal-owl");
    expect(warrantKinds(hart, GRADE15)).not.toContain("royal-hart");
    expect(warrantLetters(hart, DAY, GRADE15).map((l) => l.id)[0]).toMatch(/^warrant\|royal-owl/);
    const both = take(hart, "royal-owl", "ermine", "c00000002");
    expect(sanitizeMinistry(both).companions.list.map((c) => [c.kind, c.coat])).toEqual([["royal-hart", "white-hart"], ["royal-owl", "ermine"]]);
    expect(warrantKinds(both, GRADE15).filter((k) => k === "royal-hart" || k === "royal-owl")).toEqual([]);
    expect(take(both, "royal-owl", "gilt", "c00000003")).toBe(both);
  });

  it("speaks in the voice", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => k.includes("royal-owl") || ["compCoat_ermine", "compCoat_gilt", "compCoat_tawny", "compWarrantClerkTwo"].includes(k));
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});
