import { describe, expect, it } from "vitest";
import { kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { adopt, dealNames, openKinds, registerOf } from "@/rpg/companions/care";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { WARRANT_FROM, arrivalMark, warrantKinds, warrantLetters } from "@/rpg/companions/warrant";
import { personName } from "@/rpg/quests";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10: the royal hart, the first Royal kind, and its way in: a letter by special messenger, the
// Clerk's reading at the Records Office, the Royal Warrant, and the animal waiting at home.

const DAY = "2026-11-16";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
const GRADE15 = { grade: 15 };
const take = (state, coat, id, progress = GRADE15) => {
  const offer = { kind: "royal-hart", coat, line: kindOf("royal-hart").lines[0] };
  return adopt(state, { offer, name: dealNames("s", offer, (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s", tier: "royal", progress });
};

describe("the royal hart", () => {
  it("is the first Royal kind, on the deer model, in the pool and on the desk's list", () => {
    const hart = kindOf("royal-hart");
    expect(hart).toMatchObject({ tier: "royal", asset: "deer-base", class: "home" });
    expect(hart.province).toBeUndefined();
    expect(COMPANION_KINDS.find((k) => k.id === "royal-hart")).toMatchObject({ tier: "royal", asset: "deer-base" });
    expect(hart.coats.map((c) => c.id)).toEqual(["white-hart", "red-hart", "dappled", "park-fallow"]);
    // A young hart: the antlers at the model's least, and the hart smaller than the stag.
    for (const coat of hart.coats) expect(coat.params).toMatchObject({ antlers: 0.8, withers: 0.85 });
  });

  it("opens at Grade 15 and not before", () => {
    expect(openKinds({ grade: 14 }, "royal").map((k) => k.id)).not.toContain("royal-hart");
    expect(openKinds(GRADE15, "royal").map((k) => k.id)).toContain("royal-hart");
  });

  it("waits on a warrant, by special messenger from the Clerk, until it is in the household", () => {
    expect(warrantKinds(playing(), { grade: 14 })).toEqual([]);
    expect(warrantKinds(playing(), GRADE15)).toContain("royal-hart");
    const [letter] = warrantLetters(playing(), DAY, GRADE15);
    expect(letter).toMatchObject({ from: WARRANT_FROM, key: "compWarrantLetter" });
    expect(letter.id).toMatch(/^warrant\|.*royal-hart/);
    expect(personName(WARRANT_FROM)).not.toBe("");
    expect(warrantLetters(playing(), DAY, { grade: 14 })).toEqual([]);
    // Not before the Clerk's question about a companion has been answered.
    expect(warrantKinds({ ...playing(), quests: {} }, GRADE15)).toEqual([]);
  });

  it("is issued once per household, and then the warrant and its letter go", () => {
    const held = take(playing(), "white-hart", "c00000001");
    expect(sanitizeMinistry(held).companions.list.map((c) => [c.kind, c.coat])).toEqual([["royal-hart", "white-hart"]]);
    expect(warrantKinds(held, GRADE15)).not.toContain("royal-hart");
    expect(warrantLetters(held, DAY, GRADE15).map((l) => l.id).join()).not.toContain("royal-hart");
    expect(take(held, "red-hart", "c00000002")).toBe(held);
    expect(take(playing(), "white-hart", "c00000003", { grade: 14 }).companions?.list || []).toEqual([]);
    // The register's Schedule R says it is in the household.
    const plate = registerOf(held, GRADE15, {}).find((s) => s.id === "R").plates.find((p) => p.kind === "royal-hart");
    expect(plate.held?.kind).toBe("royal-hart");
  });

  it("is greeted at home once, by a story mark of its own", () => {
    expect(arrivalMark("c00000001")).toBe("arrived:c00000001");
  });

  it("speaks in the voice, and the Clerk names the kind", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => k.includes("royal-hart") || /^compWarrant/.test(k) || ["compCoat_white-hart", "compCoat_red-hart", "compCoat_dappled", "compCoat_park-fallow"].includes(k));
    expect(keys.length).toBeGreaterThan(40);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
    expect(en.compWarrantClerk).toContain("{kind}");
    expect(en.compWarrantClerk).not.toContain("peacock");
    expect(en.compWarrantClerkTwo).toContain("{a}");
  });
});
