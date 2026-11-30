import { describe, expect, it } from "vitest";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { handleFact } from "@/rpg/runtime";
import { CHAPTER_STAMPS, movesOf, stampsOf, whileOut } from "@/rpg/moments";
import { defsFor } from "@/rpg/quests/index";
import { finish } from "@/rpg/pastimes/deliveries";
import { TRANSLATIONS } from "@/lib/strings";

// Progress made felt (step 2.9, src/rpg/moments.js): what a fact moved, the layer's stamps, and the While You Were
// Out slip. Pure: the screens are src/rpg/ui/Moments.jsx.

const DAY = "2026-12-01";
const nextDay = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, ...over });
const talk = (state, person, day) => handleFact(state, { kind: "town.talked", data: { person } }, { device: "a", now: Date.parse(`${day}T10:00:00Z`) });

describe("what a fact moved", () => {
  it("is nothing for an ordinary hello, and a heart the day a friendship reaches its next step", () => {
    let state = playing();
    const moved = [];
    for (let d = 0; d < 3; d++) {
      const next = talk(state, "keeper:post", nextDay(DAY, d));
      moved.push(movesOf(state, next).filter((m) => m.track === "friendship"));
      state = next;
    }
    // Days one and two: met, said hello. Day three: Acquaintance (three days of talking).
    expect(moved[0]).toEqual([]);
    expect(moved[1]).toEqual([]);
    expect(moved[2]).toEqual([{ track: "friendship", key: "keeper:post", from: 0, to: 1 }]);
    // A second hello the same day moves nothing (talking is counted by days).
    expect(movesOf(state, talk(state, "keeper:post", nextDay(DAY, 2)))).toEqual([]);
  });

  it("names a knack when it grows, and nothing when the state did not change", () => {
    let state = playing();
    let knack = null;
    for (let d = 0; d < 12 && !knack; d++) {
      const next = handleFact(state, { kind: "car.drove", data: {} }, { device: "a", now: Date.parse(`${nextDay(DAY, d)}T10:00:00Z`) });
      knack = movesOf(state, next).find((m) => m.track === "knack") || null;
      state = next;
    }
    expect(knack).toEqual({ track: "knack", key: "driving", from: 0, to: 1 });
    expect(movesOf(state, state)).toEqual([]);
    expect(movesOf(null, state)).toEqual([]);
  });
});

describe("the layer's stamps", () => {
  const defs = defsFor({}, DAY);

  it("are earned from the record only: a chapter's mark, the first First class, a kindred companion", () => {
    expect(stampsOf(playing(), { defs })).toEqual([]);
    const appointed = playing({ quests: { prologue: { s: 99, step: "done", done: DAY, at: DAY } } });
    const [stamp] = stampsOf(appointed, { defs });
    expect(stamp).toMatchObject({ id: "mark:volume-one:prologue", words: "stampAppointed", day: DAY });
    // A quest with no chapter mark is not a stamp.
    expect(stampsOf(playing({ quests: { word: { s: 9, done: DAY, at: DAY } } }), { defs })).toEqual([]);
  });

  it("dates the Post Office's stamp from the first First class, kept through cleaning and joining", () => {
    const round = { day: DAY, no: 1, stops: [{ n: "01", target: { kind: "town" }, who: "captain", fragile: false }], done: ["01"], secs: 10, target: 60, worst: 0, finished: false };
    const state = playing({ deliveries: { day: DAY, n: 1, best: -1, round } });
    const out = finish(state, { today: DAY });
    expect(out.cls).toBe(2);
    expect(out.state.deliveries.firstClass).toBe(DAY);
    expect(stampsOf(out.state, { defs }).map((s) => s.id)).toEqual(["first-class"]);
    // A later First class does not move the date.
    const later = finish({ ...out.state, deliveries: { ...out.state.deliveries, day: nextDay(DAY, 1), best: -1, round: { ...round, day: nextDay(DAY, 1) } } }, { today: nextDay(DAY, 1) });
    expect(later.state.deliveries.firstClass).toBe(DAY);
    // Cleaning keeps a day and drops anything else; joining keeps the earlier, whichever day's record wins.
    expect(sanitizeMinistry(out.state).deliveries.firstClass).toBe(DAY);
    expect(sanitizeMinistry({ ...out.state, deliveries: { ...out.state.deliveries, firstClass: "soon" } }).deliveries.firstClass).toBeUndefined();
    const other = playing({ deliveries: { day: nextDay(DAY, 3), n: 1, best: 2, round: null, firstClass: nextDay(DAY, 3) } });
    expect(mergeMinistry(out.state, other).deliveries.firstClass).toBe(DAY);
    expect(mergeMinistry(other, out.state).deliveries.firstClass).toBe(DAY);
  });

  it("has words for every stamp and its line", () => {
    for (const look of Object.values(CHAPTER_STAMPS)) {
      expect(TRANSLATIONS.en[look.words]).toBeTruthy();
      if (look.sub) expect(TRANSLATIONS.en[look.sub]).toBeTruthy();
    }
    for (const mark of Object.keys(CHAPTER_STAMPS)) expect(TRANSLATIONS.en[`stampLine_${mark.replace(/[^a-z0-9]+/gi, "_")}`]).toBeTruthy();
    for (const key of ["stampChapter", "stampFirstClass", "stampPostOffice", "stampKindred", "stampLine_first_class", "stampLine_kindred"]) expect(TRANSLATIONS.en[key]).toBeTruthy();
  });
});

describe("While You Were Out", () => {
  it("says nothing on the same day, or when nothing changed", () => {
    expect(whileOut(playing(), { since: DAY, today: DAY })).toBeNull();
    expect(whileOut(playing(), { since: DAY, today: nextDay(DAY, 2) })).toBeNull();
    expect(whileOut(playing(), { since: "", today: DAY })).toBeNull();
  });

  it("names what ripened while away (not what was already ripe), a companion who waited, and how long", () => {
    const garden = {
      spots: { "bed-a:0": { plant: "turnip", day: nextDay(DAY, -1) }, "bed-a:1": { plant: "tomato", day: nextDay(DAY, -10) } },
      sown: {},
      basket: {},
    };
    const state = playing({ garden, companions: { list: [{ id: "c00000001", kind: "dog", name: "Biscuit" }] } });
    const out = whileOut(state, { since: DAY, today: nextDay(DAY, 2) });
    expect(out.away).toBe(2);
    // The turnip (two days to grow) ripened while away; the tomato was ripe before they left.
    expect(out.lines).toEqual([
      { tick: "ripe", key: "slipRipe", args: { plant: "turnip" } },
      { tick: "waited", key: "slipWaited", args: { name: "Biscuit" } },
    ]);
    for (const line of out.lines) expect(TRANSLATIONS.en[line.key]).toBeTruthy();
  });
});

describe("the Census Book", async () => {
  const { PUTTINGTON, censusOf, placeOf } = await import("@/rpg/census");
  const defs = defsFor({}, DAY);

  it("counts people where they belong, and nobody it does not know", () => {
    expect(placeOf("local:pink-beak-atoll:kiosk")).toBe("pink-beak-atoll");
    expect(placeOf("keeper:post")).toBe(PUTTINGTON);
    expect(placeOf("walker:hiker")).toBe(PUTTINGTON);
    expect(placeOf("stranger:x")).toBeNull();
    expect(placeOf("")).toBeNull();
  });

  it("opens with Puttington, then each place with its people (the warmest first) and the day it counted the player", () => {
    expect(censusOf(emptyMinistry(), { defs })).toBeNull();
    let state = playing({ quests: { prologue: { s: 99, step: "done", done: DAY, at: DAY } } });
    state = talk(state, "local:pink-beak-atoll:kiosk", DAY);
    for (let d = 0; d < 3; d++) state = talk(state, "keeper:post", nextDay(DAY, d));
    state = talk(state, "walker:hiker", DAY);
    const book = censusOf(state, { defs });
    // Every founding province has its page once the prologue is done (milestone 4; owner, 2026-11-17), blank until
    // counted, naming whom to ask: the Atoll first, someone there being known.
    expect(book.folios.map((f) => f.place)).toEqual([PUTTINGTON, "pink-beak-atoll", "fondant-hills", "windmill-canton", "lunar-dairy"]);
    expect(book.folios[0]).toEqual({ place: PUTTINGTON, counted: DAY, people: [{ key: "keeper:post", step: 1 }, { key: "walker:hiker", step: 0 }] });
    expect(book.folios[1]).toEqual({ place: "pink-beak-atoll", counted: "", people: [{ key: "local:pink-beak-atoll:kiosk", step: 0 }], founding: true, ask: "local:pink-beak-atoll:beach-warden", chose: [] });
    expect(book.folios[2]).toMatchObject({ place: "fondant-hills", counted: "", people: [], ask: "local:fondant-hills:village-crier" });
    expect(book.leads).toEqual([]);
    expect(book.knacks).toEqual([]);
    for (let s = 0; s < 4; s++) expect(TRANSLATIONS.en[`censusStep_${s}`]).toBeTruthy();
  });

  it("gives a founding province its page once its custom is played (step 3.8), and not before", () => {
    const state = playing({ customs: { "fondant-hills": { seen: ["ages"], day: DAY, n: 1, extra: 0 }, "lunar-dairy": { seen: [], day: "", n: 0, extra: 0 } } });
    expect(censusOf(state, { defs }).folios.map((f) => f.place)).toEqual(["fondant-hills"]);
    for (const place of ["fondant_hills", "windmill_canton", "lunar_dairy"]) expect(TRANSLATIONS.en[`censusCustom_${place}`]).toBeTruthy();
  });
});

describe("the passport booklet", async () => {
  const { titleOf, GRADE_TITLES } = await import("@/rpg/titles");
  const { machineLines, wearOf } = await import("@/rpg/ui/Passport");

  it("gives the Ministry's title for a grade, the lower one between titles, and terms past thirty", () => {
    expect(titleOf(1)).toEqual({ key: "gradeTitle1", term: 0 });
    expect(titleOf(4)).toEqual({ key: "gradeTitle3", term: 0 });
    expect(titleOf(5)).toEqual({ key: "gradeTitle5", term: 0 });
    expect(titleOf(30)).toEqual({ key: "gradeTitle30", term: 0 });
    expect(titleOf(39)).toEqual({ key: "gradeTitle30", term: 0 });
    expect(titleOf(40)).toEqual({ key: "gradeTitle30", term: 2 });
    expect(titleOf(51)).toEqual({ key: "gradeTitle30", term: 3 });
    expect(titleOf("nonsense")).toEqual({ key: "gradeTitle1", term: 0 });
    for (const [, key] of GRADE_TITLES) expect(TRANSLATIONS.en[key]).toBeTruthy();
  });

  it("wears with days played, and writes a machine-readable line of the right width", () => {
    expect(wearOf(0)).toEqual({ corner: false, ring: false });
    expect(wearOf(7)).toEqual({ corner: true, ring: false });
    expect(wearOf(21)).toEqual({ corner: true, ring: true });
    const [one, two] = machineLines("Appointed Pergola", "PT0510", 5);
    expect(one).toBe("P<PTLAPPOINTED<<PERGOLA<<<<<<<<");
    expect(two).toBe("PT0510<PTL<<GRADE<05<<<<<<<<<<<");
    expect(machineLines("<script>", "PT1", 1)[0]).not.toContain("<script>");
  });
});

describe("the Appeals Desk stamp (step 3.4)", () => {
  const finished = (state, result, day) => handleFact(state, { kind: "round.finished", data: { result, mode: "daily" } }, { device: "a", now: Date.parse(`${day}T10:00:00Z`) });
  it("shows once an Ace on Appeal has been won, with the count, and never for an ace", () => {
    let state = finished(playing(), "Ace", "2026-12-01");
    expect(stampsOf(state).some((stamp) => stamp.id === "appeals-desk")).toBe(false);
    state = finished(state, "Appeal", "2026-12-02");
    state = finished(state, "Appeal", "2026-12-04");
    const stamp = stampsOf(state).find((one) => one.id === "appeals-desk");
    expect(stamp).toMatchObject({ words: "stampAppeals", sub: "stampAppealCount", n: 2, shape: "circle", day: "2026-12-02" });
    expect(TRANSLATIONS.en.stampAppealCount.replace("{n}", 2)).toBe("Upheld on appeal: 2");
  });
});

