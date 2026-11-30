import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GARDEN_SEASONS, HOME, HOME_PIECES, PLANTS, SEASON_LOOKS, seasonalParams } from "@/game/home-layout";
import { AMBIENCE_KINDS, ambienceFor } from "@/lib/ambience";
import { BUZZ } from "@/lib/haptics";
import { GARDEN_SOUND_KINDS, soundFX } from "@/lib/sound";
import { TRANSLATIONS } from "@/lib/strings";
import { dayKeyOf, dayNumber, emptyLedger, recordFact } from "@/lib/ledger";
import { KEPT_ITSELF_DAYS, cameHomeOn, daysAway, keptItself, warmthFor } from "@/rpg/homecoming";
import { trackOf } from "@/rpg/tracks";
import { VISIT_STEP, missedVisits, visitsOn } from "@/rpg/visits";
import { WHILE_OUT_LINES, whileOutLine } from "@/rpg/ui/WhileOut";

const { en } = TRANSLATIONS;

// The garden's polish pass (2026-11-28; docs/home.md 3, 6.2 to 6.4 and 9): the year in the garden, its sounds, the
// rain on the porch roof, coming home after time away, and the note for a friend who called while the player was out.

const at = (day) => Date.parse(`${day}T12:00:00Z`);
const shift = (day, n) => dayKeyOf(dayNumber(day) + n);
const note = (ledger, kind, data, day) => recordFact(ledger, { fact: { kind, data }, device: "d", day, at: at(day) });
const home = (ledger, day) => note(ledger, "town.visited", { building: "cottage" }, day);

describe("the year in the garden", () => {
  const outside = new Set(HOME.outside.map((item) => item.asset));
  const pieces = new Set(Object.values(HOME_PIECES).flatMap((p) => (p.asset ? [p.asset] : (p.parts || []).map((part) => part.asset))));
  const grown = new Set(Object.values(PLANTS).map((plant) => plant.asset));

  it("leaves every model as it was in summer, or with no season", () => {
    for (const id of Object.keys(SEASON_LOOKS)) {
      const params = { colorway: "x" };
      expect(seasonalParams(id, params, "summer")).toBe(params);
      expect(seasonalParams(id, params, null)).toBe(params);
      expect(seasonalParams(id, params, undefined)).toBe(params);
    }
  });

  it("sets each model's own knobs, and never changes the params it was given", () => {
    const apple = { colorway: "orchard-red", season: "summer" };
    expect(seasonalParams("apple-tree-ef0ba0", apple, "frost")).toEqual({ colorway: "orchard-red", season: "winter" });
    expect(seasonalParams("apple-tree-ef0ba0", apple, "harvest").season).toBe("autumn");
    expect(seasonalParams("apple-tree-ef0ba0", apple, "blossom").season).toBe("spring");
    // In the player's own garden a tree keeps its leaves through the frost: never bare, as if it had died.
    expect(seasonalParams("apple-tree-ef0ba0", apple, "frost", { inGarden: true }).season).toBe("autumn");
    expect(seasonalParams("lakeside-swing-tree-02c084", {}, "frost", { inGarden: true }).season).toBe("autumn");
    expect(seasonalParams("greenhouse-53ab6d", {}, "frost", { inGarden: true }).season).toBe("winter");
    expect(apple.season).toBe("summer");
    // The oak's own leaf colours make way for the season's colorway.
    expect(seasonalParams("oak-tree-50ee7c", { leaf: "#6FB55E", leafHi: "#9BD37A" }, "harvest")).toEqual({ colorway: "autumn-oak" });
    // A model the season does not reach is left alone.
    const bench = { colorway: "green" };
    expect(seasonalParams("park-bench-dc8b62", bench, "frost")).toBe(bench);
  });

  it("reaches only what stands in or round the garden, and never what the player grows", () => {
    for (const id of Object.keys(SEASON_LOOKS)) {
      expect(outside.has(id) || pieces.has(id), id).toBe(true);
      expect(grown.has(id), `${id} is grown in a bed`).toBe(false);
    }
    // The beds' soil and the flower beds keep their summer: nothing the player tends looks worse for the time of year.
    expect(SEASON_LOOKS[HOME_PIECES.bed.asset]).toBeUndefined();
    expect(SEASON_LOOKS[HOME_PIECES.flowers.asset]).toBeUndefined();
    for (const look of Object.values(SEASON_LOOKS)) {
      for (const season of Object.keys(look).filter((key) => key !== "inGarden")) expect(GARDEN_SEASONS).toContain(season);
      for (const season of Object.keys(look.inGarden || {})) expect(GARDEN_SEASONS).toContain(season);
    }
    // The oak's blighted colorway is never one of the year's.
    expect(JSON.stringify(SEASON_LOOKS)).not.toContain("dead-oak");
  });
});

describe("the garden's sounds", () => {
  it("has a sound and a buzz for every moment the screens play", () => {
    for (const kind of ["lift", "plonk", "turn", "store", "latch", "plant", "water", "pick", "sit"]) expect(GARDEN_SOUND_KINDS).toContain(kind);
    expect(BUZZ.plonk).toBeGreaterThan(0);
    expect(BUZZ.lift).toBeGreaterThan(0);
    // Taps, not alarms.
    expect(BUZZ.plonk).toBeLessThanOrEqual(30);
  });

  const saved = { ctx: soundFX.ctx, init: soundFX.init, muted: soundFX.muted };
  afterEach(() => Object.assign(soundFX, saved));
  it("makes each one a real sound, and nothing with the effects off", () => {
    const made = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
    const node = (kind) => {
      const n = { kind, connect() {}, start() {}, stop() {}, gain: param(), frequency: param(), Q: param() };
      made.push(n);
      return n;
    };
    soundFX.ctx = { currentTime: 0, sampleRate: 8000, destination: {}, state: "running", resume() {}, createBuffer: (_c, length) => ({ getChannelData: () => new Float32Array(length) }), createBufferSource: () => node("noise"), createBiquadFilter: () => node("filter"), createGain: () => node("gain"), createOscillator: () => node("tone") };
    soundFX.init = () => {};
    soundFX.muted = false;
    for (const kind of GARDEN_SOUND_KINDS) {
      made.length = 0;
      soundFX.playGarden(kind);
      expect(made.filter((n) => n.kind === "tone" || n.kind === "noise").length, kind).toBeGreaterThan(0);
    }
    made.length = 0;
    soundFX.playGarden("no-such-sound");
    soundFX.muted = true;
    soundFX.playGarden("plonk");
    expect(made).toEqual([]);
  });

  it("plays them from the cottage's screens", () => {
    const home = readFileSync("src/rpg/ui/Home.jsx", "utf8");
    for (const kind of ["latch", "lift", "plonk", "sit"]) expect(home).toContain(`playGarden("${kind}")`);
    for (const [clip, kind] of [["Planting", "plant"], ["Watering", "water"], ["Harvesting", "pick"]]) expect(home).toContain(`${clip}: "${kind}"`);
    const arrange = readFileSync("src/rpg/ui/Arrange.jsx", "utf8");
    for (const kind of ["turn", "store"]) expect(arrange).toContain(`playGarden("${kind}")`);
    expect(arrange).toContain('playPaper("brush")');
  });
});

describe("rain on the porch roof", () => {
  const rain = { look: { fall: "rain" } };
  it("is the cottage's on a rainy day, by day and by night", () => {
    expect(AMBIENCE_KINDS).toContain("rain");
    expect(ambienceFor("/home", 14, rain)).toBe("rain");
    expect(ambienceFor("/home", 23, rain)).toBe("rain");
  });
  it("is nowhere else, and never on a dry or snowy day", () => {
    expect(ambienceFor("/town", 14, rain)).toBe("square");
    expect(ambienceFor("/play", 14, rain)).toBe("meadow");
    expect(ambienceFor("/home", 14, { look: { fall: "snow" } })).toBe("meadow");
    expect(ambienceFor("/home", 14, null)).toBe("meadow");
    expect(ambienceFor("/home", 22)).toBe("evening");
  });
});

describe("coming home", () => {
  const DAY = "2026-12-10";
  it("knows how long the player has been away, before today's arrival", () => {
    expect(daysAway(emptyLedger(), DAY)).toBe(null);
    let ledger = home(emptyLedger(), shift(DAY, -3));
    expect(daysAway(ledger, DAY)).toBe(3);
    ledger = home(ledger, shift(DAY, -1));
    expect(daysAway(ledger, DAY)).toBe(1);
    // Today's own arrival does not count as the last time.
    ledger = home(ledger, DAY);
    expect(daysAway(ledger, DAY)).toBe(1);
    expect(daysAway(home(emptyLedger(), DAY), DAY)).toBe(null);
    expect(cameHomeOn(ledger, shift(DAY, -1))).toBe(true);
    expect(cameHomeOn(ledger, shift(DAY, -2))).toBe(false);
  });

  it("is a gladder welcome the longer away, never a smaller one", () => {
    let last = -1;
    for (let days = 0; days < 40; days += 1) {
      const warmth = warmthFor(days);
      expect(warmth).toBeGreaterThanOrEqual(last);
      last = warmth;
    }
    expect(warmthFor(null)).toBe(0);
    expect(warmthFor(1)).toBe(0);
    expect(warmthFor(3)).toBe(1);
    expect(warmthFor(KEPT_ITSELF_DAYS)).toBe(2);
  });

  it("hears from the Ministry after a week or more away", () => {
    expect(keptItself(null)).toBe(false);
    expect(keptItself(KEPT_ITSELF_DAYS - 1)).toBe(false);
    expect(keptItself(KEPT_ITSELF_DAYS)).toBe(true);
    expect(en.homeKeptItself).toBe("The garden kept itself.");
  });
});

describe("while you were out", () => {
  const DAY = "2026-12-10";
  const FRIEND = "walker:angler";
  function befriend(ledger, person) {
    let out = ledger;
    for (let n = 0; n < 60 && trackOf(out, "friendship", person).step < VISIT_STEP; n += 1) out = note(out, "town.talked", { person }, shift(DAY, -40 + n));
    return out;
  }
  const friendly = befriend(emptyLedger(), FRIEND);
  // A day the friend calls, and the hour after their visit.
  const callDay = (() => {
    for (let n = 0; n < 60; n += 1) {
      const day = shift(DAY, n);
      if (visitsOn(day, [FRIEND], "dev").length) return day;
    }
    return null;
  })();
  const visit = visitsOn(callDay, [FRIEND], "dev")[0];
  const asked = (ledger, extra = {}) => missedVisits({ ledger, day: callDay, hour: visit.to, seed: "dev", homeYesterday: true, homeToday: false, ...extra });

  it("names a friend whose visit is over", () => {
    expect(callDay).toBeTruthy();
    expect(asked(friendly)).toEqual([{ key: FRIEND, from: visit.from, to: visit.to, day: callDay }]);
  });

  it("says nothing while they are still here or before they come, nor of a friend already talked to today", () => {
    expect(asked(friendly, { hour: visit.from })).toEqual([]);
    expect(asked(note(friendly, "town.talked", { person: FRIEND }, callDay))).toEqual([]);
    expect(missedVisits({ ledger: emptyLedger(), day: callDay, hour: 23 })).toEqual([]);
  });

  it("remembers yesterday's caller only for a player who did not come home since", () => {
    const next = shift(callDay, 1);
    const yesterday = (extra) => missedVisits({ ledger: friendly, day: next, hour: 0, seed: "dev", ...extra });
    expect(yesterday({ homeYesterday: false, homeToday: false }).map((v) => v.day)).toContain(callDay);
    expect(yesterday({ homeYesterday: true, homeToday: false })).toEqual([]);
    expect(yesterday({ homeYesterday: false, homeToday: true })).toEqual([]);
  });

  it("never names a friend who is in the garden at this very hour", () => {
    // A day the friend calls after calling the day before: yesterday's call is not news while they are here again.
    let day = null;
    for (let n = 1; n < 120 && !day; n += 1) if (visitsOn(shift(DAY, n), [FRIEND], "dev").length && visitsOn(shift(DAY, n - 1), [FRIEND], "dev").length) day = shift(DAY, n);
    expect(day).toBeTruthy();
    const now = visitsOn(day, [FRIEND], "dev")[0];
    expect(missedVisits({ ledger: friendly, day, hour: now.from, seed: "dev" }).map((v) => v.key)).not.toContain(FRIEND);
    expect(missedVisits({ ledger: friendly, day, hour: now.from - 1, seed: "dev" }).map((v) => v.key)).toContain(FRIEND);
  });

  it("is a note with a message dealt from the call, the same on every device", () => {
    const line = whileOutLine({ key: FRIEND, day: callDay, from: visit.from });
    expect(line).toBe(whileOutLine({ key: FRIEND, day: callDay, from: visit.from }));
    for (let n = 1; n <= WHILE_OUT_LINES; n += 1) expect(typeof en[`whileOutLine_${n}`]).toBe("string");
    for (const key of ["whileOutTitle", "whileOutFrom", "whileOutCalled", "whileOutTwo", "whileOutCalledBy", "whileOutAgain", "whileOutPutAway"]) expect(typeof en[key]).toBe("string");
  });
});
