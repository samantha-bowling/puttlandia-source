import { describe, expect, it } from "vitest";
import { COMPANION_POOL, kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { adopt, dealNames, dealOffer, openKinds, registerOf } from "@/rpg/companions/care";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { patentKinds } from "@/rpg/companions/patent";
import { warrantKinds } from "@/rpg/companions/warrant";
import { companionSpec } from "@/rpg/ui/Companion";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10: the crystal dragonling, the first fantasy kind, and its way in: Letters Patent rolled up at
// the Post Office, and the teacup on the shelf by the cottage door (owner, 2026-11-16).

const DAY = "2026-11-16";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
const EARNED = { volumes: 1 };
const take = (state, id, progress = EARNED) => {
  const offer = { kind: "crystal-dragonling", coat: "crystal", line: kindOf("crystal-dragonling").lines[0] };
  return adopt(state, { offer, name: dealNames("s", offer, (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s", tier: "fantasy", progress });
};

describe("the crystal dragonling", () => {
  it("is the first fantasy kind: a fantasy creature on the fantasy schedule, one coat of its own, small", () => {
    const dragon = kindOf("crystal-dragonling");
    expect(dragon).toMatchObject({ class: "fantasy", tier: "fantasy", asset: "crystal-dragonling-base" });
    expect(COMPANION_KINDS.find((k) => k.id === "crystal-dragonling")).toMatchObject({ class: "fantasy", tier: "fantasy" });
    expect(dragon.coats.map((c) => c.id)).toEqual(["crystal"]);
    expect(dragon.size).toBeLessThanOrEqual(0.5);
  });

  it("is earned by deep engagement only: a volume finished or Freedom of a Province, never a grade", () => {
    expect(openKinds({ grade: 30 }, "fantasy").map((k) => k.id)).not.toContain("crystal-dragonling");
    expect(openKinds({ volumes: 1 }, "fantasy").map((k) => k.id)).toContain("crystal-dragonling");
    expect(openKinds({ freedoms: 1 }, "fantasy").map((k) => k.id)).toContain("crystal-dragonling");
    // Never on the Royal Warrant, and never dealt in the garden.
    expect(warrantKinds(playing(), { grade: 30, volumes: 1 })).not.toContain("crystal-dragonling");
    expect(dealOffer("s", 0, { grade: 30, volumes: 1 }, "common").map((o) => o.kind)).not.toContain("crystal-dragonling");
  });

  it("is never shown on the register before it is earned", () => {
    const before = registerOf(playing(), { grade: 30 }, {}).find((s) => s.id === "F");
    expect(before?.plates || []).toEqual([]);
    const after = registerOf(playing(), EARNED, {}).find((s) => s.id === "F");
    expect(after.plates.map((p) => p.kind)).toContain("crystal-dragonling");
  });

  it("waits rolled up at the Post Office until it is in the household, one per household", () => {
    expect(patentKinds(playing(), { grade: 30 })).toEqual([]);
    expect(patentKinds(playing(), EARNED)).toContain("crystal-dragonling");
    const held = take(playing(), "c00000001");
    expect(sanitizeMinistry(held).companions.list.map((c) => [c.kind, c.coat])).toEqual([["crystal-dragonling", "crystal"]]);
    expect(patentKinds(held, EARNED)).not.toContain("crystal-dragonling");
    expect(take(held, "c00000002")).toBe(held);
    expect(take(playing(), "c00000003", { grade: 30 }).companions?.list || []).toEqual([]);
    expect(patentKinds({ ...playing(), quests: {} }, EARNED)).toEqual([]);
  });

  it("is perched in its own teacup in the garden, when the screen gives it a cup", () => {
    expect(companionSpec({ id: "c00000001", kind: "crystal-dragonling", coat: "crystal" }, { perch: 0 })).toMatchObject({ asset: "crystal-dragonling-base", perch: 0, size: 0.4 });
  });

  it("speaks in the voice, and so do its Letters Patent", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => k.includes("crystal-dragonling") || /^compPatent/.test(k) || k === "compCoat_crystal");
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});
