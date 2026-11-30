import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { THEME_IDS } from "@/lib/province-kit";
import { BUILT_IN_FRONTIER, allProvinces } from "@/lib/world";
import { districtTheme } from "@/game/district-generate";
import {
  ALMANAC,
  BEAT_CARDS,
  BEATS,
  CHAMPION_TALES,
  CRESTS,
  FLAVOURS,
  NEW_CHARGES,
  PACKS,
  PEREGRINE_TRACES,
  POSTCARDS,
  RESOLUTIONS,
  TITLES,
  TROUBLES,
  WELCOME_CARDS,
  WELCOME_CHOICES,
  chapterMarks,
  cleanPack,
  dealChapter,
  provinceOfMark,
  seedOf,
  varietyProblems,
} from "@/lib/chapters/index";
import { dealInputsFor } from "@/lib/chapters/district";
import { PAPER_MARKS } from "@/lib/papers";
import { ASKS } from "@/rpg/asks";
import { CHARGES } from "@/rpg/provinces/index";
import { SPEAKERS } from "@/rpg/quests/data";
import { PART_ID } from "@/lib/ministry-record";

// Milestone 7, steps 6 and 7 (docs/design/m7-compendium.md 4 and 8, H): the dealer's lists, the dealer, the packs and
// the chapter marks, all on main's side.

const en = TRANSLATIONS.en;
const BANNED_WORDS = /\b(tip|tips|tipping|tipped|christmas|halloween|easter|thanksgiving|hanukkah|diwali|ramadan|midsommar|darling|sweetheart|date night|border|passport control|deport|illegal|alien|sacred|ritual|holy|shrine|temple)\b/i;
const GAZETTE_HARM = /\b(dead|death|died|kill|killed|weapon|gun|knife|blood|harm)\b/i;

function keysIn(value, out = []) {
  if (typeof value === "string" && /^chd[A-Za-z]/.test(value)) out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => keysIn(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => keysIn(v, out));
  return out;
}
const ALL_KEYS = [...new Set(keysIn([ALMANAC, BEAT_CARDS, RESOLUTIONS, TITLES, POSTCARDS, CHAMPION_TALES, PEREGRINE_TRACES, WELCOME_CARDS, WELCOME_CHOICES, FLAVOURS]))];

describe("the dealer's lists (6; E and F over every entry)", () => {
  it("has an almanac for every kit theme, with at least six customs", () => {
    for (const theme of THEME_IDS) {
      const a = ALMANAC[theme];
      expect(a, theme).toBeTruthy();
      expect(a.customs.length).toBeGreaterThanOrEqual(6);
      for (const c of a.customs) {
        expect(["gathering", "landmark", "shop"]).toContain(c.place);
        expect(["judge", "count", "name", "toast", "ring", "race"]).toContain(c.verb);
      }
      for (const list of ["oddities", "prides", "sayings", "keepsakes"]) expect(a[list].length, `${theme} ${list}`).toBeGreaterThan(0);
      expect(POSTCARDS[theme].length).toBeGreaterThan(0);
      expect(FLAVOURS[theme].length).toBeGreaterThanOrEqual(3);
      expect(CRESTS[theme].length).toBeGreaterThan(0);
    }
  });

  it("has every word in the strings, and every line passes the voice rules (E1, E3, E4)", () => {
    expect(ALL_KEYS.length).toBeGreaterThan(400);
    for (const key of ALL_KEYS) {
      expect(en[key], key).toBeTypeOf("string");
      expect(lineProblems(en[key]), `${key}: ${en[key]}`).toEqual([]);
    }
  });

  it("names no real holiday, no rite, no tipping, no romance and nothing of the Gazette's harm (F1 to F3, F5)", () => {
    for (const key of ALL_KEYS) {
      expect(en[key], key).not.toMatch(BANNED_WORDS);
      expect(en[key], key).not.toMatch(GAZETTE_HARM);
    }
  });

  it("keeps Peregrine's traces to P. and nothing more (F6)", () => {
    for (const key of PEREGRINE_TRACES) {
      expect(en[key]).not.toMatch(/peregrine/i);
      expect(en[key]).not.toMatch(/\brocket\b/i);
    }
  });

  it("has a card for every beat and a trouble card for every trouble", () => {
    for (const beat of BEATS) expect(BEAT_CARDS.some((c) => c.beat === beat), beat).toBe(true);
    for (const trouble of TROUBLES) expect(BEAT_CARDS.some((c) => c.beat === "trouble" && c.trouble === trouble), trouble).toBe(true);
    expect(BEAT_CARDS.filter((c) => c.beat === "custom" && c.fold).length).toBeGreaterThan(0);
    expect(BEAT_CARDS.filter((c) => c.beat === "custom" && !c.fold).length).toBeGreaterThan(1);
  });

  it("writes steps the quest engine can keep: plain step and choice ids, known slots, known speakers, no golf (C)", () => {
    const SLOTS = new Set(["{province}", "{greeter}", "{custodian}", "{troubled}", "{other}", "{customSpot}", "{troubleSpot}"]);
    const steps = [...BEAT_CARDS.flatMap((c) => c.steps), ...RESOLUTIONS.flatMap((r) => r.steps)];
    for (const step of steps) {
      expect(step.id).toMatch(PART_ID);
      for (const choice of step.choices || []) expect(choice.id).toMatch(PART_ID);
      for (const line of step.scene || []) {
        const who = line.who;
        expect(who === "narrator" || SLOTS.has(who) || Object.hasOwn(SPEAKERS, who), who).toBe(true);
      }
      if (step.at) expect(SLOTS.has(step.at), step.at).toBe(true);
      const facts = JSON.stringify([step.when, step.all]);
      expect(facts).not.toMatch(/round\.finished/);
      for (const slot of JSON.stringify(step).match(/\{[a-zA-Z]+\}/g) || []) expect(SLOTS.has(slot), slot).toBe(true);
    }
  });

  it("builds every resolution from asks the shared list knows (R9, H13)", () => {
    const kinds = new Set([...Object.keys(ASKS)]);
    for (const r of RESOLUTIONS) {
      for (const ask of r.asks) expect(kinds.has(ask), `${r.id}: ${ask}`).toBe(true);
      for (const trouble of r.allows) expect(TROUBLES).toContain(trouble);
    }
    for (const trouble of TROUBLES) expect(RESOLUTIONS.some((r) => r.allows.includes(trouble)), trouble).toBe(true);
  });

  it("names only crest charges the layer draws", () => {
    for (const charge of NEW_CHARGES) expect(CHARGES).toContain(charge);
    for (const theme of THEME_IDS) for (const charge of CRESTS[theme]) expect(CHARGES).toContain(charge);
  });

  it("names only flavour effects the hole already draws (drawing only, H12)", () => {
    const EFFECTS = ["iced-cup", "courtesy-bow", "standing-ovation", "moon-dust"];
    for (const theme of THEME_IDS) for (const f of FLAVOURS[theme]) expect(EFFECTS).toContain(f.effect);
  });
});

// --- The dealer ---

const district = {
  spots: [{ id: "landmark", kind: "landmark" }, { id: "kiosk", kind: "shop" }, { id: "green", kind: "gathering" }],
  residents: [
    { id: "keeper-kiosk", role: "keeper" },
    { id: "greeter", role: "greeter" },
    { id: "custodian", role: "custodian" },
    { id: "local-1", role: "local" },
    { id: "local-2", role: "local" },
    { id: "local-3", role: "local" },
  ],
};
const temperaments = { "keeper-kiosk": "sunny", greeter: "sunny", custodian: "proper", "local-1": "shy", "local-2": "prickly", "local-3": "mischief" };
const BUILT = ["deliveries"];
const deal = (over = {}) => dealChapter({ province: "x-kettle-lakes", theme: "woodland", approved: "2026-11-14", district, temperaments, before: [], built: BUILT, ...over });

// A run of packs dealt one after another, as the desk would, each seeing every pack before it.
function run(n, themes = THEME_IDS) {
  const packs = [];
  for (let i = 0; i < n; i += 1) {
    const { pack } = dealChapter({ province: `x-run-${i}`, theme: themes[i % themes.length], approved: "2026-11-14", district, temperaments, before: packs, built: BUILT });
    packs.push(pack);
  }
  return packs;
}

describe("the dealer (4.3 to 4.5, H)", () => {
  it("gives the same pack for the same inputs, every time (H1)", () => {
    expect(deal()).toEqual(deal());
    expect(seedOf("x-kettle-lakes", "woodland", "trouble", 2)).toBe("CHAPTER|x-kettle-lakes|woodland|trouble|2");
  });

  it("deals one part again without touching the others (4.3)", () => {
    const a = deal().pack;
    const b = deal({ rounds: { postcard: 1, champion: 3 } }).pack;
    expect(b.almanac).toEqual(a.almanac);
    expect(b.chapter).toEqual(a.chapter);
    const c = deal({ rounds: { meet: 1 } }).pack;
    expect(c.chapter.cards.arrive).toBe(a.chapter.cards.arrive);
    expect(c.chapter.trouble).toBe(a.chapter.trouble);
  });

  it("casts the troubled one by temperament, never the greeter as champion", () => {
    for (let r = 0; r < 20; r += 1) {
      const { pack, problems } = deal({ rounds: { trouble: r, champion: r } });
      expect(problems).toEqual([]);
      const trouble = TROUBLES[pack.chapter.trouble];
      const want = { lost: "local-1", dispute: "local-2", misunderstanding: "local-3" }[trouble];
      if (want) expect(pack.chapter.cast.troubled).toBe(want);
      expect(pack.champion.resident).not.toBe("greeter");
      expect(pack.champion.resident).not.toBe(pack.chapter.cast.troubled);
      expect(pack.chapter.places.trouble).not.toBe(pack.chapter.places.custom);
      expect(RESOLUTIONS[pack.chapter.resolution].allows).toContain(trouble);
    }
  });

  it("never deals a resolution whose pastime is not built", () => {
    for (let r = 0; r < 30; r += 1) expect(RESOLUTIONS[deal({ built: [], rounds: { trouble: r } }).pack.chapter.resolution].id).not.toBe("deliver");
  });

  it("keeps V1 to V6 over a long run of packs (H5)", () => {
    const packs = run(60);
    expect(varietyProblems(packs)).toEqual([]);
    expect(packs.filter((p) => p.chapter.fold).length).toBeGreaterThan(10);
  });

  it("says so when a theme has run out of customs, rather than repeating one", () => {
    const packs = run(7, ["woodland"]);
    const { problems } = dealChapter({ province: "x-more", theme: "woodland", district, temperaments, before: packs, built: BUILT });
    expect(problems.some((p) => /V2/.test(p.text))).toBe(true);
  });

  it("reads every dealt pack back unchanged, and anything out of range as null (H2)", () => {
    for (const pack of run(30)) expect(cleanPack(pack)).toEqual(pack);
    const bad = cleanPack({ ...deal().pack, almanac: [99, 0, 0, 0, 0], postcard: -1 });
    expect(bad.almanac[0]).toBeNull();
    expect(bad.postcard).toBeNull();
    expect(cleanPack({ province: "Not An Id" })).toBeNull();
    expect(cleanPack(null)).toBeNull();
  });

  it("deals a clean pack for every built-in frontier province from its own district", () => {
    const packs = [];
    const frontier = allProvinces({ now: new Date("2026-11-15T12:00:00Z") }).filter((p) => p.kind === "frontier").slice(0, BUILT_IN_FRONTIER);
    expect(frontier.length).toBe(11);
    for (const province of frontier) {
      const id = province.id;
      const inputs = dealInputsFor(id);
      expect(inputs.district.spots.length, id).toBeGreaterThanOrEqual(3);
      const { pack, problems } = dealChapter({ province: id, theme: districtTheme(province), district: inputs.district, temperaments: inputs.temperaments, before: packs, built: BUILT });
      expect(problems, id).toEqual([]);
      packs.push(pack);
    }
    expect(varietyProblems(packs)).toEqual([]);
  });
});

describe("the packs and the chapter marks (H8, I1)", () => {
  it("starts empty, and every pack in it reads back unchanged", () => {
    for (const pack of PACKS) expect(cleanPack(pack)).toEqual(pack);
    expect(varietyProblems(PACKS)).toEqual([]);
  });

  it("counts Volume One's four, then a dealt chapter's mark for each pack, in order", () => {
    expect(chapterMarks([])).toEqual(["volume-one:atoll", "volume-one:fondant", "volume-one:canton", "volume-one:dairy"]);
    expect(chapterMarks([{ province: "cinder-parish" }])[4]).toBe("chapter:cinder-parish");
    expect(provinceOfMark("chapter:cinder-parish")).toBe("cinder-parish");
    expect(provinceOfMark("volume-one:dairy")).toBe("lunar-dairy");
    expect(PAPER_MARKS).toEqual(chapterMarks());
  });
});

describe("the layer reads a dealt pack as it reads the founding four's", () => {
  it("gives the almanac's keys, the greeter as delegate, the flavour's effect and the crest's charge", async () => {
    const { readDealtPack, packOf } = await import("@/rpg/provinces/index");
    const packs = run(3);
    const p = readDealtPack(packs, packs[1].province);
    expect(p.part).toBe(2);
    expect(p.delegate).toBe(`local:${packs[1].province}:greeter`);
    for (const key of Object.values(p.almanac)) expect(TRANSLATIONS.en[key]).toBeTypeOf("string");
    expect(["iced-cup", "courtesy-bow", "standing-ovation", "moon-dust"]).toContain(p.flavour);
    expect(CHARGES).toContain(p.charge);
    const withHero = readDealtPack([{ ...packs[0], hero: { custom: true, lines: [], beat: null } }], packs[0].province);
    expect(withHero.almanac.custom).toBe("ch1Custom");
    expect(readDealtPack(packs, "nowhere")).toBeNull();
    expect(packOf("fondant-hills").delegate).toBe("local:fondant-hills:village-crier");
  });
});

describe("the delegate's postcard (9.1)", () => {
  it("comes from the 24th of the month before a province arrives, until it does", async () => {
    const { postcardsOn } = await import("@/rpg/delegate-postcards");
    const packs = run(2).map((p, i) => ({ ...p, province: `x-terrain-${i}` }));
    const terrain = [{ assetId: "terrain-0", releases: "2027-01" }, { assetId: "terrain-1", releases: "2027-02" }];
    expect(postcardsOn("2026-12-23", { packs, terrain })).toEqual([]);
    const cards = postcardsOn("2026-12-24", { packs, terrain });
    expect(cards.map((c) => c.province)).toEqual(["x-terrain-0"]);
    expect(cards[0].lines).toHaveLength(3);
    for (const key of cards[0].lines) expect(TRANSLATIONS.en[key]).toBeTypeOf("string");
    expect(postcardsOn("2027-01-24", { packs, terrain }).map((c) => c.province)).toEqual(["x-terrain-1"]);
  });
});
