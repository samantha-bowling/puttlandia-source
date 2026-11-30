import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

// Milestone 6, steps 6.9 and 6.14: the pool's new tiers, Form C's register, and a second Form C. The pool has only
// Common kinds until step 6.10, so these run on a pool with one test kind of each tier added at the end.
vi.mock("@/rpg/companions/pool", async (importOriginal) => {
  const real = await importOriginal();
  const dog = real.COMPANION_POOL.find((k) => k.id === "dog");
  const like = (id, tier, extra = {}) => Object.freeze({ ...dog, id, tier, class: tier === "fantasy" ? "fantasy" : tier === "provincial" ? "provincial" : "home", ...extra });
  const pool = Object.freeze([
    ...real.COMPANION_POOL,
    like("test-tortoise", "eccentric"),
    like("test-flamingo", "provincial", { province: "pink-beak-atoll" }),
    like("test-cow", "provincial", { province: "lunar-dairy" }),
    like("test-peacock", "royal"),
    like("test-swan", "royal"),
    like("test-dragon", "fantasy", { coats: [dog.coats[0]] }),
  ]);
  return { ...real, COMPANION_POOL: pool, kindOf: (id) => pool.find((k) => k.id === id) || null };
});

const { ONE_EACH, adopt, dealNames, dealOffer, mayAdopt, MAX_COMPANIONS, openKinds, registerOf } = await import("@/rpg/companions/care");
const { emptyMinistry, mergeMinistry, sanitizeMinistry } = await import("@/lib/ministry-record");
const { opensLine } = await import("@/rpg/ui/Register");
const { TRANSLATIONS } = await import("@/lib/strings");
const { kindOf } = await import("@/rpg/companions/pool");
const { lineProblems } = await import("@/dialogue/voice");

const DAY = "2026-11-15";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
const ids = ["c00000001", "c00000002", "c00000003", "c00000004", "c00000005"];
const take = (state, offer, id, progress, tier) => adopt(state, { offer, name: dealNames("s", offer, (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s", tier, progress });
const offerOf = (kind) => ({ kind, coat: "golden", line: "compLine_dog_1" });

describe("the pool's new tiers", () => {
  // The fixture is today's Common deal. Re-recorded on purpose when Common grows (step 6.10 added the xolo and the
  // village hen); the tiers themselves never change it.
  it("deals today's Common offers exactly as before there were tiers", () => {
    const pinned = JSON.parse(readFileSync("tests/fixtures/form-c-common-offers.json", "utf8"));
    for (const [key, offers] of Object.entries(pinned)) {
      const [seed, n] = key.split("|");
      expect(dealOffer(seed, Number(n)), key).toEqual(offers);
      expect(dealOffer(seed, Number(n), { grade: 30 }, "common"), key).toEqual(offers);
    }
  });

  it("never deals or adopts from a shut tier", () => {
    expect(dealOffer("s", 0, { grade: 4 }, "eccentric")).toEqual([]);
    expect(dealOffer("s", 0, { grade: 5 }, "eccentric").every((o) => kindOf(o.kind)?.tier === "eccentric")).toBe(true);
    expect(take(playing(), offerOf("test-tortoise"), ids[0], { grade: 4 }).companions?.list || []).toEqual([]);
    expect(take(playing(), offerOf("test-tortoise"), ids[0], { grade: 5 }, "eccentric").companions.list).toHaveLength(1);
    // Not of the schedule asked for.
    expect(take(playing(), offerOf("test-tortoise"), ids[0], { grade: 5 }, "common").companions?.list || []).toEqual([]);
    expect(openKinds({ grade: 30 }, "royal").map((k) => k.id).filter((id) => id.startsWith("test-"))).toEqual(["test-peacock", "test-swan"]);
    expect(openKinds({ grade: 30 }, "provincial")).toEqual([]);
    // The real kinds of a province open alongside; these check the test ones.
    expect(openKinds({ standing: { "pink-beak-atoll": 3 } }, "provincial").map((k) => k.id).filter((id) => id.startsWith("test-"))).toEqual(["test-flamingo"]);
    // Fantasy: any one of a volume finished or a Freedom (champions stay 0 until milestone 7).
    expect(openKinds({ grade: 30 }, "fantasy")).toEqual([]);
    expect(openKinds({ freedoms: 1 }, "fantasy").map((k) => k.id).filter((id) => id.startsWith("test-"))).toEqual(["test-dragon"]);
    expect(openKinds({ volumes: 1 }, "fantasy").map((k) => k.id).filter((id) => id.startsWith("test-"))).toEqual(["test-dragon"]);
  });

  it("keeps one of each Provincial, Royal and fantasy kind per household; Common and Eccentric as often as liked", () => {
    expect(ONE_EACH).toEqual(["provincial", "royal", "fantasy"]);
    const progress = { grade: 30, freedoms: 1, standing: { "pink-beak-atoll": 3 } };
    let state = take(playing(), offerOf("test-flamingo"), ids[0], progress, "provincial");
    expect(state.companions.list).toHaveLength(1);
    expect(take(state, offerOf("test-flamingo"), ids[1], progress, "provincial")).toBe(state);
    state = take(state, offerOf("test-peacock"), ids[1], progress, "royal");
    state = take(state, offerOf("test-swan"), ids[2], progress, "royal");
    expect(take(state, offerOf("test-swan"), ids[3], progress, "royal")).toBe(state);
    state = take(state, offerOf("test-dragon"), ids[3], progress, "fantasy");
    expect(take(state, offerOf("test-dragon"), ids[4], progress, "fantasy")).toBe(state);
    const again = take(take(state, offerOf("test-tortoise"), ids[4], progress, "eccentric"), offerOf("test-tortoise"), "c00000006", progress, "eccentric");
    expect(again.companions.list.filter((c) => c.kind === "test-tortoise")).toHaveLength(2);
  });

  it("keeps a hyphenated kind's id in the record, and drops a malformed one", () => {
    const state = take(playing(), offerOf("test-flamingo"), ids[0], { standing: { "pink-beak-atoll": 3 } }, "provincial");
    expect(sanitizeMinistry(state).companions.list[0].kind).toBe("test-flamingo");
    for (const kind of ["-flamingo", "test-", "test--x", "test_x", "x"]) {
      const bad = { ...state, companions: { ...state.companions, list: [{ ...state.companions.list[0], kind }] } };
      expect(sanitizeMinistry(bad).companions.list, kind).toEqual([]);
    }
  });

  it("keeps both when two devices adopt the same Provincial kind at once", () => {
    const progress = { standing: { "pink-beak-atoll": 3 } };
    const a = sanitizeMinistry(take(playing(), offerOf("test-flamingo"), ids[0], progress, "provincial"));
    const b = sanitizeMinistry(take(playing(), offerOf("test-flamingo"), ids[1], progress, "provincial"));
    const joined = mergeMinistry(a, b);
    expect(joined.companions.list.map((c) => c.id).sort()).toEqual([ids[0], ids[1]]);
    // The register then says "In your household" for it.
    const plate = registerOf(joined, progress, { visited: ["pink-beak-atoll"] }).find((s) => s.id === "P").plates.find((p) => p.held);
    expect(plate.held?.kind).toBe("test-flamingo");
  });

  it("lists schedules on the register: unvisited provinces left off, fantasy only once earned, labels from the Unlocks table", () => {
    const start = registerOf(playing(), { grade: 1 }, { visited: [] });
    expect(start.map((s) => s.id)).toEqual(["A", "E", "R"]);
    // Every Eccentric kind has a plate, the real ones first and the test one last.
    expect(start.find((s) => s.id === "E").plates.map((p) => p.kind)).toEqual(expect.arrayContaining(["goat", "test-tortoise"]));
    expect(start.find((s) => s.id === "E").plates.at(-1).kind).toBe("test-tortoise");
    expect(start.find((s) => s.id === "E").plates[0]).toMatchObject({ kind: "goat", open: false, opensAt: "companions:eccentric" });
    const visited = registerOf(playing(), { grade: 1 }, { visited: ["lunar-dairy"] });
    expect(visited.find((s) => s.id === "P").plates.map((p) => p.kind)).toEqual(["moon-cow", "test-cow"]);
    expect(registerOf(playing(), { volumes: 1 }, {}).find((s) => s.id === "F").plates[0].open).toBe(true);
    expect(opensLine("companions:eccentric", { lang: "en" })).toBe("Opens at Grade 5");
    // Milestone 7 gives Royal's second way its words (R7: the label waited for championsOf).
    expect(opensLine("companions:royal", { lang: "en" })).toBe("Opens at Grade 15, or with a champion beaten");
    expect(opensLine("companion:provincial:lunar-dairy", { provinces: [{ id: "lunar-dairy", name: "Lunar Dairy" }], lang: "en" })).toBe("Freeholder of Lunar Dairy");
  });
});

describe("a second Form C (6.14)", () => {
  it("stays open with animals in the household, up to the limit", () => {
    let state = playing();
    for (let n = 0; n < MAX_COMPANIONS; n++) {
      expect(mayAdopt(state)).toBe(true);
      const id = `c${String(n).padStart(8, "0")}`;
      state = adopt(state, { offer: dealOffer("s", n)[0], name: dealNames("s", dealOffer("s", n)[0], (state.companions?.list || []).map((c) => c.name))[0], id, today: DAY, seed: "s" });
    }
    expect(state.companions.list).toHaveLength(MAX_COMPANIONS);
    expect(mayAdopt(state)).toBe(false);
  });

  it("has every new word in the voice", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((k) => /^comp(Register|Sched|Opens|InHousehold|Aov|Promo|Pedigree|Paper|Crate|Warrant|Patent|FormKey|AdoptAnother)/.test(k));
    expect(keys.length).toBeGreaterThan(25);
    for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});

describe("a newly open tier (step 6.10)", () => {
  it("lights the gate until the register has shown it, never for Common", async () => {
    const { newTiers, seenMark } = await import("@/rpg/companions/care");
    const { markStory } = await import("@/lib/ledger");
    expect(newTiers(playing(), { grade: 4 })).toEqual([]);
    expect(newTiers(playing(), { grade: 5 })).toEqual(["eccentric"]);
    const seen = { ...playing(), ledger: markStory(playing().ledger, seenMark("eccentric")) };
    expect(newTiers(seen, { grade: 5 })).toEqual([]);
    expect(newTiers(seen, { grade: 15 })).toEqual(["royal"]);
    // Not before Form C can be filled in at all.
    expect(newTiers({ ...emptyMinistry() }, { grade: 30 })).toEqual([]);
  });
});

// Track D of the mobile sweep (owner, 2026-11-19): a tap on a Common or Eccentric kind on the register picks that kind,
// as Provincial and Royal already do. Form C asks only its coat and its name; nothing is dealt.
describe("a tap on the register picks the kind (owner, 2026-11-19)", () => {
  it("offers the kind tapped, in the coat ticked, with the same line each time", async () => {
    const { offerFor } = await import("@/rpg/companions/care");
    const rabbit = kindOf("rabbit");
    expect(offerFor("s", "rabbit")).toMatchObject({ kind: "rabbit", coat: rabbit.coats[0].id });
    expect(offerFor("s", "rabbit", "white").coat).toBe("white");
    // A coat it does not come in falls back to its first, never another kind's.
    expect(offerFor("s", "rabbit", "golden").coat).toBe(rabbit.coats[0].id);
    expect(rabbit.lines).toContain(offerFor("s", "rabbit").line);
    expect(offerFor("s", "rabbit", "grey").line).toBe(offerFor("s", "rabbit", "white").line);
    expect(offerFor("s", "rabbit")).toEqual(offerFor("s", "rabbit"));
    // Every Common kind can be picked from the start; none is swapped for another.
    for (const kind of openKinds({ grade: 1 }, "common")) expect(offerFor("s", kind.id, null, { grade: 1 }).kind).toBe(kind.id);
  });

  it("offers nothing for a shut or unknown kind, and adopts what it offers", async () => {
    const { offerFor } = await import("@/rpg/companions/care");
    expect(offerFor("s", "test-tortoise", null, { grade: 4 })).toBeNull();
    expect(offerFor("s", "no-such-kind")).toBeNull();
    const offer = offerFor("s", "test-tortoise", null, { grade: 5 });
    expect(offer.kind).toBe("test-tortoise");
    const state = take(playing(), offer, ids[0], { grade: 5 }, "eccentric");
    expect(state.companions.list.map((c) => c.kind)).toEqual(["test-tortoise"]);
  });

  it("says who is home on a Common or Eccentric plate and leaves it open to adopt again", async () => {
    const { householdLine } = await import("@/rpg/ui/Register");
    const progress = { grade: 5, standing: { "pink-beak-atoll": 3 } };
    let state = take(playing(), offerFor0("rabbit"), ids[0], progress, "common");
    let plate = registerOf(state, progress, {}).find((s) => s.id === "A").plates.find((p) => p.kind === "rabbit");
    expect(plate.held).toBeNull();
    expect(plate.household.map((c) => c.id)).toEqual([ids[0]]);
    expect(householdLine(plate, "en")).toBe("In your household");
    expect(householdLine(plate, "en", { full: true })).toMatch(/^In your household: \S/);
    state = take(state, offerFor0("rabbit"), ids[1], progress, "common");
    plate = registerOf(state, progress, {}).find((s) => s.id === "A").plates.find((p) => p.kind === "rabbit");
    expect(householdLine(plate, "en")).toBe("In your household: 2");
    expect(registerOf(state, progress, {}).find((s) => s.id === "A").plates.find((p) => p.kind === "cat").household).toEqual([]);
    // A one-per-household kind still stops at one.
    state = take(state, offerOf("test-flamingo"), ids[2], progress, "provincial");
    const flamingo = registerOf(state, progress, { visited: ["pink-beak-atoll"] }).find((s) => s.id === "P").plates.find((p) => p.kind === "test-flamingo");
    expect(flamingo.held?.id).toBe(ids[2]);
    expect(householdLine(flamingo, "en")).toBe("In your household");
  });

  it("deals nowhere on screen: Form C has no dealt three and no \"three others\"", () => {
    const form = readFileSync("src/rpg/ui/Companion.jsx", "utf8");
    const home = readFileSync("src/rpg/ui/Home.jsx", "utf8");
    for (const source of [form, home]) {
      expect(source).not.toMatch(/\bdealOffer\b|\bdealAgain\b/);
      expect(source).not.toMatch(/compFormOthers|compFormHint/);
    }
    expect(TRANSLATIONS.en.compFormOthers).toBeUndefined();
    // The register hands Form C the kind tapped.
    expect(readFileSync("src/rpg/ui/Register.jsx", "utf8")).toMatch(/onPick\(schedule\.tier, plate\.kind\)/);
  });
});

describe("Form C for a picked kind (rendered)", () => {
  it("opens on that kind's coats, its first ticked, with Back to the register and no dealt list", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { FormC } = await import("@/rpg/ui/Companion");
    const html = renderToStaticMarkup(createElement(FormC, { state: playing(), seed: "s", kind: "rabbit", tier: "common", progress: { grade: 1 }, onBack: () => {}, onLater: () => {}, lang: "en" }));
    const coats = kindOf("rabbit").coats;
    expect(html.match(/role="radio"/g)).toHaveLength(coats.length);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain(`The ${TRANSLATIONS.en[coats[0].word].toLowerCase()} rabbit`);
    expect(html).toContain("Back to the register");
    expect(html).toContain("Not just now");
    for (const kind of ["cat", "collie", "duck", "hen"]) expect(html.toLowerCase()).not.toContain(` ${kind}<`);
    // A shut kind shows no form at all.
    expect(renderToStaticMarkup(createElement(FormC, { state: playing(), seed: "s", kind: "test-tortoise", tier: "eccentric", progress: { grade: 4 }, lang: "en" }))).toBe("");
  });
});

function offerFor0(kind) {
  const entry = kindOf(kind);
  return { kind, coat: entry.coats[0].id, line: entry.lines[0] };
}
