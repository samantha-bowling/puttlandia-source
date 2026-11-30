import { fishPositions } from "@/lib/fish-gen";
import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { CLAIM_SOURCES, DAILY_SOURCES, FISH_LOG } from "@/economy/sources";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { FACT_KINDS } from "@/lib/facts";
import { canHold } from "@/lib/conditions";
import { lineProblems } from "@/dialogue/voice";
import { PUTTINGTON, PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { districtFor } from "@/game/district-layout";
import {
  anglerDay,
  metFishing,
  CATCH_CLAIMS,
  COELACANTH_ONE_IN,
  FISH_LOG_IDS,
  FOUNDING_FISH,
  GEN_NOTES,
  JUNK,
  LOG_CLAIM,
  LOG_NEW_CLAIM,
  PAY,
  PITY_AFTER,
  PITY_HOLD,
  WINDOW,
  WAIT,
  biteFor,
  bitingToday,
  dealSix,
  fishOf,
  noHours,
  landCatch,
  landJunk,
  logCount,
  noteMiss,
  paidToday,
  strikeResult,
  strikeWindow,
  timeline,
  watersOpen,
  rhythmWords,
} from "@/rpg/pastimes/fishing";

const EN = TRANSLATIONS.en;
const POND = "puttington:duck-pond";
const LAGOON = "pink-beak-atoll:lagoon";
const MILL = "windmill-canton:millstream";
const MERE = "hazard:mere";
const DAY = "2026-11-20";
const PROVINCES = ["pink-beak-atoll", "fondant-hills", "windmill-canton", "lunar-dairy"];
const FROM = [{ place: PUTTINGTON, spots: PUTTINGTON_SPOTS }, ...PROVINCES.map((id) => ({ place: id, spots: spotsFor(districtFor(id)) }))];
const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 864e5).toISOString().slice(0, 10));
const tagsOf = (...tags) => new Set(tags);

describe("the waters and their fish", () => {
  it("are read from the places the player can reach, never a list of ponds", () => {
    const keys = watersOpen(FROM).map((w) => w.key);
    expect(keys).toContain(POND);
    expect(keys).toContain(LAGOON);
    expect(keys).toContain(MILL);
    expect(watersOpen(FROM.slice(0, 1)).map((w) => w.key)).toEqual([POND]);
    expect(watersOpen([], { hazard: [{ id: "mere-jetty", water: "mere" }] }).map((w) => w.key)).toEqual([MERE]);
  });

  it("has six fish at each founding water, ids unique and every one paying its first log entry", () => {
    for (const water of [POND, LAGOON, MILL, MERE, "hazard:duckway"]) expect(fishOf(water)).toHaveLength(6);
    const ids = FOUNDING_FISH.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(FISH_LOG)).toEqual(FISH_LOG_IDS);
    expect(CLAIM_SOURCES[LOG_CLAIM].ids).toBe(FISH_LOG);
    for (const source of [...CATCH_CLAIMS, LOG_NEW_CLAIM]) expect(DAILY_SOURCES[source]).toBeTruthy();
  });

  it("every fish can bite on some day of the year", () => {
    const year = days("2026-01-01", 365);
    for (const f of FOUNDING_FISH) expect(year.some((day) => canHold(f.when, { day })), f.id).toBe(true);
  });

  it("deals the same fish about for everyone, four or so, never fewer than two when two can", () => {
    for (const day of days("2026-11-16", 30)) {
      for (const water of [POND, LAGOON, MILL]) {
        const about = bitingToday(water, day);
        expect(about).toEqual(bitingToday(water, day));
        expect(about.length).toBeGreaterThanOrEqual(2);
        expect(about.length).toBeLessThanOrEqual(4);
        for (const f of about) expect(canHold(f.when, { day })).toBe(true);
        expect(about.some((f) => f.legendary)).toBe(false);
      }
    }
  });

  it("golden: the Duck Pond's fish about on fixed days (a deliberate content change says so)", () => {
    const golden = Object.fromEntries(["2026-11-20", "2026-12-25", "2027-03-01"].map((day) => [day, bitingToday(POND, day).map((f) => f.id)]));
    expect(golden).toEqual({
      // No fish waits for an hour (the owner, 2026-11-27): the Pondmaster bites on a fair day, the minnow in the fog.
      // 2026-11-20 is overcast, so only the two any-time fish.
      "2026-11-20": ["bandstand-bream", "spotted-scorecard"],
      "2026-12-25": ["pondmaster", "bandstand-bream", "spotted-scorecard"],
      // 2027-03-01 was showers until the weather's bands (owner, 2026-11-17); now fair, so the bream, not the perch.
      "2027-03-01": ["pondmaster", "spotted-scorecard", "bandstand-bream"],
    });
  });
});

describe("a cast", () => {
  it("turns a rhythm into nibbles and a pull", () => {
    const t = timeline("N · N · P", 2);
    expect(t.map((e) => e.kind)).toEqual(["nibble", "nibble", "pull"]);
    expect(t[0].at).toBe(2);
    expect(t[1].at).toBeCloseTo(2 + 0.35 + 0.6);
    expect(t[2].at).toBeCloseTo(2 + 2 * 0.35 + 2 * 0.6);
    expect(timeline("— N P").map((e) => e.kind)).toEqual(["nibble", "pull"]);
    expect(rhythmWords("N · N · P")).toEqual(["nibble", "nibble", "pull"]);
    for (const f of FOUNDING_FISH) expect(timeline(f.rhythm).at(-1).kind, f.id).toBe("pull");
  });

  it("is the player's own, the same cast twice the same bite", () => {
    const one = biteFor({ seed: "abc", day: DAY, water: POND, n: 1, tags: tagsOf("weather:fair") });
    expect(biteFor({ seed: "abc", day: DAY, water: POND, n: 1, tags: tagsOf("weather:fair") })).toEqual(one);
  });

  it("bites only with fish whose condition holds now", () => {
    for (let n = 0; n < 200; n++) {
      const bite = biteFor({ seed: "s", day: DAY, water: POND, n, tags: tagsOf("weather:overcast") });
      if (bite.kind === "fish") {
        expect(["moonlit-minnow", "pondmaster", "drizzle-perch", "ducks-shadow"]).not.toContain(bite.fish.id);
        expect(bite.wait).toBeGreaterThanOrEqual(WAIT[0]);
        expect(bite.wait).toBeLessThanOrEqual(WAIT[1]);
        expect(bite.mm).toBeGreaterThanOrEqual(bite.fish.size[0] * 10);
        expect(bite.mm).toBeLessThanOrEqual(bite.fish.size[1] * 10);
      }
    }
  });

  it("brings up junk about one cast in twelve", () => {
    let junk = 0;
    for (let n = 0; n < 2400; n++) if (biteFor({ seed: "j", day: DAY, water: POND, n, tags: tagsOf() }).kind === "junk") junk++;
    expect(junk / 2400).toBeGreaterThan(0.05);
    expect(junk / 2400).toBeLessThan(0.13);
    expect(JUNK).toEqual(["ball", "duckling", "boot"]);
  });

  it("the first cast is the Pondmaster, taking pity at once", () => {
    const bite = biteFor({ seed: "x", day: DAY, water: POND, n: 0, tags: tagsOf(), first: true });
    expect(bite.fish.id).toBe("pondmaster");
    expect(bite.window).toBe(PITY_HOLD);
  });

  it("times the strike on the pull; the window widens with Angling", () => {
    expect(strikeWindow(0)).toBe(WINDOW);
    expect(strikeWindow(3)).toBeCloseTo(1.4);
    const bite = { pull: 5, window: 0.8 };
    expect(strikeResult(bite, 4.9)).toBe("keen");
    expect(strikeResult(bite, 5.3)).toBe("caught");
    expect(strikeResult(bite, 5.9)).toBe("late");
    expect(strikeResult(bite, null)).toBe("late");
  });

  it("takes pity after three misses in a row today, and forgets them tomorrow", () => {
    let state = { ...emptyMinistry(), fishing: { log: {}, junk: {}, pity: { day: "" } } };
    const tags = tagsOf("weather:fair");
    let n = 0;
    let bite = biteFor({ seed: "p", day: DAY, water: POND, n, tags, state });
    while (bite.kind !== "fish") bite = biteFor({ seed: "p", day: DAY, water: POND, n: ++n, tags, state });
    for (let i = 0; i < PITY_AFTER; i++) state = noteMiss(state, bite.fish.id, DAY);
    const again = (day) => {
      for (let k = 0; k < 400; k++) {
        const b = biteFor({ seed: "p", day, water: POND, n: 1000 + k, tags, state });
        if (b.kind === "fish" && b.fish.id === bite.fish.id) return b;
      }
      return null;
    };
    expect(again(DAY).window).toBe(PITY_HOLD);
    expect(again("2026-11-21").window).toBe(WINDOW);
  });

  it("the coelacanth: only at the Mere, only in the fog, rarely, and always taking pity", () => {
    let found = 0;
    for (let n = 0; n < 3000; n++) {
      const bite = biteFor({ seed: "c", day: DAY, water: MERE, n, tags: tagsOf("weather:fog") });
      if (bite.kind === "fish" && bite.fish.legendary) {
        found++;
        expect(bite.window).toBe(PITY_HOLD);
      }
    }
    expect(found / 3000).toBeGreaterThan(1 / (COELACANTH_ONE_IN[0] * 2.2));
    expect(found / 3000).toBeLessThan(1 / (COELACANTH_ONE_IN[0] / 2.2));
    for (let n = 0; n < 500; n++) {
      const bite = biteFor({ seed: "c", day: DAY, water: MERE, n, tags: tagsOf("weather:fair") });
      expect(Boolean(bite.kind === "fish" && bite.fish.legendary)).toBe(false);
    }
  });
});

describe("the log and pay", () => {
  const pondmaster = FOUNDING_FISH.find((f) => f.id === "pondmaster");
  const fresh = () => ({ ...emptyMinistry(), fishing: { log: {}, junk: {}, pity: { day: "" } } });

  it("pays the day's first three catches and a species' first entry once", () => {
    const out = landCatch(fresh(), { fish: pondmaster, water: POND, mm: 500, day: DAY });
    expect(out.isNew).toBe(true);
    expect(out.claims.day).toEqual([["fish_1", DAY, PAY.catch]]);
    expect(out.claims.once).toEqual([["fishlog:pondmaster", PAY.log]]);
    expect(out.facts).toEqual([{ kind: "item.found", data: { item: "fish:pondmaster" } }, { kind: "pastime.finished", data: { pastime: "fishing" } }]);
    expect(out.state.fishing.log.pondmaster).toEqual({ first: DAY, best: 500, at: POND, n: 1 });
    const again = landCatch(out.state, { fish: pondmaster, water: LAGOON, mm: 400, day: DAY, claimed: (s) => s === "fish_1" });
    expect(again.isNew).toBe(false);
    expect(again.claims.day).toEqual([["fish_2", DAY, PAY.catch]]);
    expect(again.claims.once).toEqual([]);
    expect(again.state.fishing.log.pondmaster).toEqual({ first: DAY, best: 500, at: POND, n: 2 });
    const bigger = landCatch(again.state, { fish: pondmaster, water: LAGOON, mm: 650, day: DAY, claimed: () => true });
    expect(bigger.best).toBe(true);
    expect(bigger.claims.day).toEqual([]);
    expect(bigger.facts).toEqual([{ kind: "item.found", data: { item: "fish:pondmaster" } }]); // found every time; paid only three a day
    expect(bigger.state.fishing.log.pondmaster).toMatchObject({ best: 650, at: LAGOON, n: 3 });
    expect(paidToday((s) => ["fish_1", "fish_2"].includes(s))).toBe(2);
  });

  it("a generated fish's first entry pays through the daily slot, once a day", () => {
    const [gen] = dealSix("brambleford", { palette: ["#7A8C6E"], weather: ["showers"] });
    const out = landCatch(fresh(), { fish: gen, water: "brambleford:pond", mm: 200, day: DAY });
    expect(out.claims.day).toEqual([["fish_1", DAY, PAY.catch], [LOG_NEW_CLAIM, DAY, PAY.log]]);
    expect(out.claims.once).toEqual([]);
    expect(landCatch(fresh(), { fish: gen, water: "brambleford:pond", mm: 200, day: DAY, claimed: (s) => s === LOG_NEW_CLAIM }).claims.day).toEqual([["fish_1", DAY, PAY.catch]]);
  });

  it("the coelacanth's first catch proves Hazard right, once", () => {
    const coel = FOUNDING_FISH.find((f) => f.id === "coelacanth");
    const out = landCatch(fresh(), { fish: coel, water: MERE, mm: 1500, day: DAY });
    expect(out.proved).toBe(true);
    expect(out.state.fishing.proved).toBe(DAY);
    expect(landCatch(out.state, { fish: coel, water: MERE, mm: 1600, day: "2026-12-01" }).proved).toBe(false);
  });

  it("logs junk on the last page and never pays it", () => {
    const out = landJunk(fresh(), "boot");
    expect(out.state.fishing.junk).toEqual({ boot: 1 });
    expect(out.facts).toEqual([{ kind: "item.found", data: { item: "junk:boot" } }]);
    expect(FACT_KINDS.some((k) => k.id === "item.found")).toBe(true);
  });

  it("counts a water's log", () => {
    const out = landCatch(fresh(), { fish: pondmaster, water: POND, mm: 500, day: DAY });
    expect(logCount(out.state, POND)).toEqual({ n: 1, total: 6 });
  });

  it("joins: never counts twice, keeps the best, the earlier first day, the earlier proof", () => {
    const a = sanitizeMinistry({ ...fresh(), fishing: { log: { pondmaster: { first: "2026-11-10", best: 400, at: POND, n: 3 } }, junk: { boot: 1 }, pity: { day: DAY, pondmaster: 2 } } });
    const b = sanitizeMinistry({ ...fresh(), fishing: { log: { pondmaster: { first: "2026-11-12", best: 600, at: LAGOON, n: 2 } }, junk: { boot: 2 }, pity: { day: DAY, pondmaster: 1 }, proved: "2026-11-15" } });
    const j = mergeMinistry(a, b).fishing;
    expect(j.log.pondmaster).toEqual({ first: "2026-11-10", best: 600, at: LAGOON, n: 3 });
    expect(j.junk).toEqual({ boot: 2 });
    expect(j.proved).toBe("2026-11-15");
    expect(mergeMinistry(b, a).fishing).toEqual(j);
  });
});

describe("a generated province's six", () => {
  it("are dealt once from the province, the same forever, six different names and notes", () => {
    const six = dealSix("brambleford", { palette: ["#7A8C6E", "#C9A04A"], weather: ["fog"] });
    expect(dealSix("brambleford", { palette: ["#7A8C6E", "#C9A04A"], weather: ["fog"] })).toEqual(six);
    expect(six).toHaveLength(6);
    expect(new Set(six.map((f) => `${f.generated.adj} ${f.generated.noun}`)).size).toBe(6);
    expect(new Set(six.map((f) => f.generated.note)).size).toBe(6);
    for (const f of six) {
      expect(f.id).toMatch(/^brambleford:[1-6]$/);
      expect(timeline(f.rhythm).at(-1).kind).toBe("pull");
      expect(EN[`fishGenNote_${f.generated.note}`]).toBeTruthy();
    }
    expect(six[5].when).toEqual(["weather:fog"]);
    // Stored in a pack as positions (milestone 7 R10, src/lib/fish-gen.js) and read back as the same six.
    const pack = { province: "brambleford", fish: fishPositions(six) };
    expect(fishOf("brambleford:pond", { pack }).map(({ water: _w, tint: _t, ...f }) => f)).toEqual(six.map(noHours).map(({ water: _w, tint: _t, ...f }) => f));
    expect(fishOf("brambleford:pond")).toEqual([]);
  });
});

describe("the words", () => {
  it("every fish has a name and Hazard's note, and every line keeps to the voice", () => {
    for (const f of FOUNDING_FISH) {
      expect(EN[`fish_${f.id}`], f.id).toBeTruthy();
      expect(EN[`fishNote_${f.id}`], f.id).toBeTruthy();
    }
    for (let n = 1; n <= GEN_NOTES; n++) expect(EN[`fishGenNote_${n}`]).toBeTruthy();
    for (const [key, text] of Object.entries(EN)) if (key.startsWith("fish")) expect(lineProblems(text), key).toEqual([]);
  });
});

describe("the Angler and the notes (1.5, 2.4)", async () => {
  const { anglerOffers, meetFishing } = await import("@/rpg/ui/Fishing");
  const { dayIndex, dayKeyOf } = await import("@/lib/clock");
  const done = "2026-11-10";
  const playing = (extra = {}) => ({ optIn: "accepted", quests: { prologue: { done } }, ...extra });
  const after = (n) => dayKeyOf(dayIndex(done) + n);

  it("offers from his day, 4 to 7 after the prologue, until the notes are handed over", () => {
    const first = anglerDay(done);
    expect(first).toBeGreaterThanOrEqual(4);
    expect(first).toBeLessThanOrEqual(7);
    expect(anglerOffers(playing(), after(first - 1))).toEqual([]);
    expect(anglerOffers(playing(), after(first)).map((o) => [o.id, o.to, o.key])).toEqual([["fish-angler", "walker:angler", "fishAnglerOffer"]]);
    const met = meetFishing(playing());
    expect(metFishing(met)).toBe(true);
    expect(anglerOffers(met, after(first + 3))).toEqual([]);
    expect(anglerOffers({ optIn: "declined", quests: { prologue: { done } } }, after(first))).toEqual([]);
  });

  it("the notes begin empty, and meeting twice changes nothing", () => {
    const met = meetFishing(playing());
    expect(met.fishing).toEqual({ log: {}, junk: {}, pity: { day: "" } });
    expect(sanitizeMinistry({ ...emptyMinistry(), fishing: met.fishing }).fishing).toEqual(met.fishing);
    const caught = { ...met, fishing: { ...met.fishing, log: { pondmaster: { first: done, best: 500, n: 1 } } } };
    expect(meetFishing(caught)).toBe(caught);
  });
});

describe("playing the fish (option B)", async () => {
  const { fights, fightFor, fightStart, fightStep, fightPhase, FOUNDING_FISH: ALL } = await import("@/rpg/pastimes/fishing");
  const play = (fight, how, seconds = 120) => {
    let st = fightStart(fight);
    const dt = 1 / 30;
    let tightSeen = false;
    while (st.t < seconds && !st.landed) {
      const phase = fightPhase(fight, st.t);
      st = fightStep(fight, st, how(phase, st), dt);
      tightSeen ||= st.tight;
    }
    return { ...st, tightSeen };
  };
  const good = (phase) => (phase.kind === "run" ? { pull: -phase.dir, hold: false } : { pull: 0, hold: true });

  it("rare fish always fight; common ones only in the top tenth of their size", () => {
    const bream = ALL.find((f) => f.id === "bandstand-bream");
    const [lo, hi] = bream.size;
    expect(fights(bream, lo * 10)).toBe(false);
    expect(fights(bream, hi * 10)).toBe(true);
    for (const f of ALL.filter((x) => x.rare || x.legendary)) expect(fights(f, f.size[0] * 10), f.id).toBe(true);
  });

  it("is dealt the same from the same cast", () => {
    const f = ALL.find((x) => x.rare);
    expect(fightFor({ seed: "dev", fish: f, mm: 500 })).toEqual(fightFor({ seed: "dev", fish: f, mm: 500 }));
  });

  it("a player who reads the fish lands every fighter in good time; one who does nothing never does", () => {
    for (const f of ALL.filter((x) => fights(x, x.size[1] * 10))) {
      for (const seed of ["a", "b", "c"]) {
        const fight = fightFor({ seed, fish: f, mm: f.size[1] * 10 });
        const done = play(fight, good);
        expect(done.landed, `${f.id}/${seed}`).toBe(true);
        expect(done.t, `${f.id}/${seed}`).toBeLessThan(f.legendary ? 50 : 30);
        expect(done.tightSeen).toBe(false);
        expect(play(fight, () => ({ pull: 0, hold: false }), 60).landed).toBe(false);
      }
    }
  });

  it("reeling into a run draws the line tight, it slips, and it eases once let go; nothing snaps", () => {
    const f = ALL.find((x) => x.legendary) || ALL.find((x) => x.rare);
    const fight = fightFor({ seed: "x", fish: f, mm: f.size[1] * 10 });
    const greedy = play(fight, () => ({ pull: 0, hold: true }), 200);
    expect(greedy.tightSeen).toBe(true);
    expect(greedy.line).toBeGreaterThanOrEqual(0);
    const run = fight.script.findIndex((p) => p.kind === "run");
    let st = { ...fightStart(fight), tension: 1, tight: true, t: fight.script.slice(0, run).reduce((n, p) => n + p.dur, 0) };
    for (let i = 0; i < 20; i++) st = fightStep(fight, st, { pull: 0, hold: false }, 1 / 30);
    expect(st.tight).toBe(false);
    expect(st.line).toBeLessThanOrEqual(fight.line + 4);
  });
});

// M5-01: a generated province's fish ("<province>:<n>") lived only until the save was next cleaned.
describe("a generated fish through the save", () => {
  const DAY = "2026-11-20";
  const fresh = () => ({ ...emptyMinistry(), fishing: { log: {}, junk: {}, pity: { day: "" } } });
  const [gen] = dealSix("brambleford", { palette: ["#7A8C6E"], weather: ["showers"] });

  it("keeps its log entry, so its first entry pays once", () => {
    expect(gen.id).toContain(":");
    const out = landCatch(fresh(), { fish: gen, water: "brambleford:pond", mm: 200, day: DAY });
    const kept = sanitizeMinistry(out.state);
    expect(kept.fishing.log[gen.id]).toEqual(out.state.fishing.log[gen.id]);
    expect(mergeMinistry(kept, fresh()).fishing.log[gen.id]).toEqual(out.state.fishing.log[gen.id]);
    const again = landCatch(kept, { fish: gen, water: "brambleford:pond", mm: 210, day: "2026-11-21" });
    expect(again.isNew).toBe(false);
    expect(again.claims.day.map(([source]) => source)).not.toContain(LOG_NEW_CLAIM);
  });

  it("keeps its misses toward the pity", () => {
    let state = fresh();
    for (let i = 0; i < PITY_AFTER; i++) state = sanitizeMinistry(noteMiss(state, gen.id, DAY));
    expect(state.fishing.pity[gen.id]).toBe(PITY_AFTER);
  });

  it("still drops ids that are neither", () => {
    const kept = sanitizeMinistry({ ...fresh(), fishing: { log: { "Bad Id": { first: DAY, best: 1, at: "x", n: 1 }, "a:b:c": { first: DAY, best: 1, at: "x", n: 1 } }, junk: {}, pity: { day: DAY, "no way": 3 } } });
    expect(kept.fishing.log).toEqual({});
    expect(kept.fishing.pity).toEqual({ day: DAY });
  });
});

// The shadow before the bite (the owner, 2026-11-28: planning doc fishing-fun-review-2026-11-28, item 4).
describe("the shadow before the bite", async () => {
  const { shadowOf, shadowAt, SHADOW_SIZES, SHADOW_FROM, SHADOW_LEAD, FOUNDING_FISH: ALL } = await import("@/rpg/pastimes/fishing");
  it("is sized by the catch, huge for a legendary", () => {
    const f = { id: "x", size: [5, 80] };
    expect(shadowOf(f, 120)).toBe("small");
    expect(shadowOf(f, 250)).toBe("medium");
    expect(shadowOf(f, 600)).toBe("big");
    expect(shadowOf({ ...f, legendary: true }, 120)).toBe("huge");
    expect(shadowOf(null, 0)).toBe("small");
    for (const g of ALL) expect(SHADOW_SIZES).toContain(shadowOf(g, g.size[1] * 10));
  });
  it("every bite has one, coming in before the first nibble and after the float lands", () => {
    for (let n = 0; n < 300; n++) {
      const bite = biteFor({ seed: "sh", day: "2026-11-20", water: POND, n, tags: tagsOf("weather:fair") });
      expect(SHADOW_SIZES).toContain(bite.shadow);
      const at = shadowAt(bite);
      expect(at).toBeGreaterThanOrEqual(SHADOW_FROM);
      expect(at).toBeLessThanOrEqual(Math.max(SHADOW_FROM, bite.wait - SHADOW_LEAD) + 1e-9);
      if (bite.kind === "fish") expect(at).toBeLessThan(bite.events[0].at + 1e-9);
    }
  });
  it("the wait is two to six seconds", () => {
    expect(WAIT).toEqual([2, 6]);
  });
});
