import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { PUTTINGTON, PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { districtFor } from "@/game/district-layout";
import { DAILY_SOURCES } from "@/economy/sources";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { FIRST_VIEW, FOUNDING, NEW_CLAIMS, WATERS, POUCH, dayView, frank, gillAsksFirst, identify, measure, meet, pouchAdd, pouchCards, rackOf, tierOf, viewByKey, viewsIn } from "@/rpg/pastimes/views";

// Postcards (docs/design/m5-pastimes.md 3): views, framing, the pouch, franking and pay.

const PROVINCES = ["pink-beak-atoll", "fondant-hills", "windmill-canton", "lunar-dairy"];
const FROM = [{ place: PUTTINGTON, spots: PUTTINGTON_SPOTS }, ...PROVINCES.map((id) => ({ place: id, spots: spotsFor(districtFor(id)) }))];
const FRAME = { width: 400, height: 800 };
const box = (x, y, width, height) => ({ x, y, width, height, inView: true });
const met = (extra = {}) => meet({ ...emptyMinistry(), optIn: "accepted", ...extra });

describe("the views", () => {
  it("are written for the founding places, with names, and subjects that exist", () => {
    for (const [place, views] of Object.entries(FOUNDING)) {
      // Hazard's Waters has no story places: its one view is the map's own landmark (checked below).
      if (place === WATERS) continue;
      const spots = place === PUTTINGTON ? PUTTINGTON_SPOTS : spotsFor(districtFor(place));
      const residents = place === PUTTINGTON ? [] : districtFor(place).residents.map((r) => `local:${place}:${r.id}`);
      for (const v of views) {
        expect(TRANSLATIONS.en[`view_${place}_${v.id}`], `${place} ${v.id}`).toBeTruthy();
        expect(TRANSLATIONS.en[`viewWhen_${place}_${v.id}`], `${place} ${v.id}`).toBeTruthy();
        const real = v.kind === "person" ? residents.includes(v.subject) || v.subject.startsWith("keeper:") : spots.some((s) => s.id === v.subject);
        expect(real, `${place} ${v.id} -> ${v.subject}`).toBe(true);
      }
    }
  });

  it("include the Far Rower's boat at the Mere, the map's own landmark, named, and never Gill's ask of the day", () => {
    const [boat] = viewsIn(WATERS);
    expect(boat).toMatchObject({ key: "hazards-waters:rowboat", kind: "landmark", subject: "landmark:mere-jetty:rowboat" });
    expect(TRANSLATIONS.en["view_hazards-waters_rowboat"]).toBeTruthy();
    expect(TRANSLATIONS.en["viewWhen_hazards-waters_rowboat"]).toBe("The Far Rower's boat, tied up where he left it.");
    expect(viewByKey(boat.key)).toMatchObject({ place: WATERS });
    // Gill deals from the places on the map: a year of days never asks for it.
    for (let d = 0; d < 365; d++) {
      const day = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10);
      expect(dayView(day, FROM)).not.toBe(boat.key);
    }
    expect(rackOf(met(), WATERS).map((v) => v.key)).toEqual([boat.key]);
  });

  it("come from the story places for any other province", () => {
    const views = viewsIn("cinder-parish");
    expect(views.map((v) => v.kind)).toContain("landmark");
    expect(views.length).toBeGreaterThanOrEqual(2);
    expect(viewByKey(views[0].key)).toMatchObject({ key: views[0].key });
  });
});

describe("the framing", () => {
  it("measures a box against the frame", () => {
    expect(measure(box(100, 300, 200, 200), FRAME)).toMatchObject({ inside: 1, area: 0.125, tall: 0.25, cx: 0.5, cy: 0.5 });
    expect(measure(box(-100, 0, 200, 200), FRAME).inside).toBeCloseTo(0.5);
  });

  it("judges the tiers (m5 3.3)", () => {
    expect(tierOf(measure(box(0, 0, 100, 100), FRAME))).toBe(-1); // too small
    expect(tierOf(measure(box(-150, 0, 300, 400), FRAME))).toBe(-1); // half out
    expect(tierOf(measure(box(20, 20, 160, 300), FRAME))).toBe(0); // off-centre
    expect(tierOf(measure(box(160, 206, 150, 260), FRAME))).toBe(1); // in the middle third, not on a line
    expect(tierOf(measure(box(100, 300, 200, 200), FRAME))).toBe(2); // centred
    expect(tierOf(measure(box(100, 300, 200, 200), FRAME), { person: true, facing: false })).toBe(1);
  });

  it("finds the view in the frame, a moment only while its condition holds", () => {
    const bounds = { duck: box(100, 300, 200, 200), rocket: box(110, 290, 190, 220) };
    const boundsOf = (subject) => bounds[subject] || null;
    expect(identify(PUTTINGTON, { boundsOf: (s) => (s === "duck" ? bounds.duck : null), frame: FRAME, tags: [] })).toMatchObject({ view: { key: "puttington:duck" }, tier: 2 });
    expect(identify(PUTTINGTON, { boundsOf, frame: FRAME, tags: ["time:night"] }).view.key).toBe("puttington:rocket-night");
    expect(identify(PUTTINGTON, { boundsOf: (s) => (s === "rocket" ? bounds.rocket : null), frame: FRAME, tags: ["time:morning"] })).toBe(null);
    expect(identify("windmill-canton", { boundsOf: (s) => (s === "landmark" ? bounds.duck : null), frame: FRAME, tags: ["time:morning"] }).view.key).toBe("windmill-canton:windmills");
    expect(identify("windmill-canton", { boundsOf: (s) => (s === "landmark" ? bounds.duck : null), frame: FRAME, tags: ["time:evening"] }).view.key).toBe("windmill-canton:windmills-dusk");
  });
});

describe("meeting postcards", () => {
  const prologue = { prologue: { s: 6, step: "done", n: 0, at: 1, done: "2026-11-10", cast: {}, c: {} } };
  it("happens after a round finished five days or more after the prologue", () => {
    const round = (day) => ({ day, n: 1, best: 0, round: null });
    const s = { ...emptyMinistry(), quests: prologue };
    expect(gillAsksFirst({ ...s, deliveries: round("2026-11-14") }, "2026-11-14")).toBe(false);
    expect(gillAsksFirst({ ...s, deliveries: round("2026-11-15") }, "2026-11-15")).toBe(true);
    expect(gillAsksFirst({ ...s, deliveries: { ...round("2026-11-15"), best: -1 } }, "2026-11-15")).toBe(false);
    expect(gillAsksFirst(meet({ ...s, deliveries: round("2026-11-15") }), "2026-11-15")).toBe(false);
  });
});

describe("the pouch", () => {
  it("keeps the better card of a view, and holds twelve", () => {
    let s = met();
    s = pouchAdd(s, { key: "puttington:duck", tier: 1, day: "2026-11-20", dev: "phone" }).state;
    expect(pouchAdd(s, { key: "puttington:duck", tier: 0, day: "2026-11-21" }).into).toBe("kept");
    const better = pouchAdd(s, { key: "puttington:duck", tier: 2, day: "2026-11-21" });
    expect(better.into).toBe("better");
    s = better.state;
    for (let i = 0; i < POUCH - 1; i += 1) s = pouchAdd(s, { key: `windmill-canton:v${i}`, tier: 0, day: "2026-11-21" }).state;
    const full = pouchAdd(s, { key: "lunar-dairy:rocket", tier: 0, day: "2026-11-22" });
    expect(full.into).toBe("full");
    const swapped = pouchAdd(s, { key: "lunar-dairy:rocket", tier: 0, day: "2026-11-22" }, "windmill-canton:v0");
    expect(swapped.into).toBe("added");
    expect(Object.keys(swapped.state.views.pouch)).toHaveLength(POUCH);
    expect(swapped.state.views.pouch).not.toHaveProperty("windmill-canton:v0");
  });

  it("tells the cards here from those on another device", () => {
    let s = met();
    s = pouchAdd(s, { key: "puttington:duck", tier: 1, day: "2026-11-20", dev: "phone" }).state;
    s = pouchAdd(s, { key: "puttington:gill", tier: 1, day: "2026-11-20", dev: "laptop" }).state;
    const { here, elsewhere } = pouchCards(s, "phone");
    expect(here.map((c) => c.key)).toEqual(["puttington:duck"]);
    expect(elsewhere.map((c) => c.key)).toEqual(["puttington:gill"]);
  });
});

describe("franking", () => {
  const dayViewIs = (key) => () => key;

  it("files the view, pays the day's view for the day taken, and a new view's 20", () => {
    let s = pouchAdd(met(), { key: FIRST_VIEW, tier: 2, day: "2026-11-20" }).state;
    const out = frank(s, FIRST_VIEW, { dayView: dayViewIs(FIRST_VIEW) });
    expect(out.claims).toEqual([
      ["view", "2026-11-20", 30],
      ["view_new_1", "2026-11-20", 20],
    ]);
    expect(out.facts).toEqual([{ kind: "pastime.finished", data: { pastime: "postcards" } }]);
    expect(out.state.views.rack[FIRST_VIEW]).toEqual({ tier: 2, first: "2026-11-20", day: "2026-11-20" });
    expect(out.state.views.pouch).toEqual({});
    s = out.state;
    expect(frank(s, FIRST_VIEW)).toBe(null);
  });

  it("pays a new view only for the first three taken that day, and nothing twice", () => {
    let s = met();
    const keys = ["puttington:duck", "puttington:gill", "puttington:square", "windmill-canton:windmills"];
    for (const key of keys) s = pouchAdd(s, { key, tier: 0, day: "2026-11-20" }).state;
    const claimed = new Set();
    const pays = [];
    for (const key of keys) {
      const out = frank(s, key, { claimed: (source, day) => claimed.has(`${source}|${day}`) });
      for (const [source, day] of out.claims) claimed.add(`${source}|${day}`);
      pays.push(out.claims.map((c) => c[0]));
      s = out.state;
    }
    expect(pays).toEqual([[NEW_CLAIMS[0]], [NEW_CLAIMS[1]], [NEW_CLAIMS[2]], []]);
  });

  it("keeps the best card of a view in the rack, and says when it is better", () => {
    let s = pouchAdd(met(), { key: FIRST_VIEW, tier: 0, day: "2026-11-20" }).state;
    s = frank(s, FIRST_VIEW).state;
    s = pouchAdd(s, { key: FIRST_VIEW, tier: 2, day: "2026-11-25" }).state;
    const out = frank(s, FIRST_VIEW, { claimed: () => true });
    expect(out).toMatchObject({ better: true, fresh: false, claims: [] });
    expect(out.state.views.rack[FIRST_VIEW]).toEqual({ tier: 2, first: "2026-11-20", day: "2026-11-25" });
    const worse = frank(pouchAdd(out.state, { key: FIRST_VIEW, tier: 0, day: "2026-11-26" }).state, FIRST_VIEW);
    expect(worse.state.views.rack[FIRST_VIEW].tier).toBe(2);
  });

  it("keeps what it records through the save's cleaning and a join", () => {
    let s = pouchAdd(met(), { key: FIRST_VIEW, tier: 2, day: "2026-11-20" }).state;
    s = pouchAdd(s, { key: "puttington:gill", tier: 1, day: "2026-11-21", dev: "phone" }).state;
    s = frank(s, FIRST_VIEW).state;
    expect(sanitizeMinistry(s).views).toEqual(s.views);
    expect(mergeMinistry(s, met()).views).toEqual(s.views);
    expect(rackOf(s, PUTTINGTON).find((v) => v.id === "gill").pouched).toBe(true);
  });
});

describe("the day's view", () => {
  it("is the duck the first time, then dealt among views whose condition can hold that day", () => {
    expect(dayView("2026-11-20", FROM, { first: true })).toBe(FIRST_VIEW);
    const seen = new Set();
    for (let d = 1; d <= 28; d += 1) {
      const day = `2026-12-${String(d).padStart(2, "0")}`;
      const key = dayView(day, FROM);
      expect(viewByKey(key), day).toBeTruthy();
      expect(dayView(day, FROM)).toBe(key);
      seen.add(key);
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it("pays through the economy's own rows", () => {
    expect(DAILY_SOURCES.view.most).toBe(30);
    for (const source of NEW_CLAIMS) expect(DAILY_SOURCES[source].most).toBe(20);
  });
});

// M5-05: whether a card was the day's view is kept when it is taken, not worked out again at franking.
describe("the day's view on the card", () => {
  it("pays from what was asked when the card was taken", () => {
    const asked = pouchAdd(met(), { key: FIRST_VIEW, tier: 1, day: "2026-11-20", ask: true }).state;
    expect(asked.views.pouch[FIRST_VIEW].ask).toBe(1);
    // A province opened since: the day's view is now another; the card still pays.
    expect(frank(asked, FIRST_VIEW, { dayView: () => "pink-beak-atoll:lagoon" }).claims.map(([s]) => s)).toContain("view");
    const not = pouchAdd(met(), { key: FIRST_VIEW, tier: 1, day: "2026-11-20", ask: false }).state;
    expect(frank(not, FIRST_VIEW, { dayView: () => FIRST_VIEW }).claims.map(([s]) => s)).not.toContain("view");
  });

  it("keeps the mark through cleaning, and asks again for a card from before it", () => {
    const asked = pouchAdd(met(), { key: FIRST_VIEW, tier: 1, day: "2026-11-20", ask: true }).state;
    expect(sanitizeMinistry(asked).views.pouch[FIRST_VIEW].ask).toBe(1);
    const old = pouchAdd(met(), { key: FIRST_VIEW, tier: 1, day: "2026-11-20" }).state;
    expect(old.views.pouch[FIRST_VIEW]).not.toHaveProperty("ask");
    expect(frank(old, FIRST_VIEW, { dayView: () => FIRST_VIEW }).claims.map(([s]) => s)).toContain("view");
  });
});
