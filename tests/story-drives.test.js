import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { FACT_KINDS } from "@/lib/facts";
import { emptyMinistry, liveDrive, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { lineProblems } from "@/dialogue/voice";
import { TRACKS } from "@/rpg/tracks";
import { TOP_SPEED } from "@/game/overworld/car";
import { PACK_DUCKS } from "@/game/overworld/pack";
import { JOSTLE, jostleNext, levelOf, signFor } from "@/rpg/pastimes/deliveries";
import { take, outOf as fareOf } from "@/rpg/pastimes/rides";
import {
  DRIVES,
  DRIVE_IDS,
  DUCKS,
  LAGOON_LINE,
  MARSHAL,
  ROADSIDE,
  ROAD_CRUISE,
  alongDue,
  alongLine,
  arrivalLine,
  arrive,
  carFull,
  courseOf,
  fromLock,
  LOCK_S,
  drivesOf,
  jostled,
  markSaid,
  marshalDone,
  marshalOutcome,
  outOf,
  packStep,
  packed,
  registerDriveQuests,
  roadsideDue,
  setDown,
  setOff,
  unitsOf,
} from "@/rpg/pastimes/story-drives";

// Story drives and the marshal's drive (docs/design/m8-volume-two.md 3, 4 and 14).

const DAY = "2026-11-25";
const en = TRANSLATIONS.en;
// A chapter for each drive, `test-<id>`, whose step "carry" is that drive's step (PR 5's chapters are in QUESTS).
registerDriveQuests(DRIVE_IDS.map((id) => ({ id: `test-${id}`, steps: [{ id: "begin" }, { id: "carry", drive: id }, { id: "after" }] })));
const entry = (step = "carry", extra = {}) => ({ s: step === "carry" ? 1 : step === "after" ? 2 : 0, step, n: 0, at: DAY, done: "", cast: {}, c: {}, ...extra });
const chapters = (step) => Object.fromEntries(DRIVE_IDS.map((id) => [`test-${id}`, entry(step)]));
const playing = (extra = {}) => ({ ...emptyMinistry(), optIn: "accepted", quests: chapters("carry"), ...extra });
const off = (id, state = playing(), quest = `test-${id}`, step = "carry") => setOff(state, { id, quest, step, today: DAY });
const chapterOf = (state, id, step) => ({ ...state, quests: { ...state.quests, [`test-${id}`]: entry(step) } });

// The car's motion as the map hands it over, one frame at a time, run through the deliveries' own jostle: what level
// the cargo reaches. `frames` [{ dt, lateral, braking, offRoad, speed, auto, gentle }].
function worstOf(frames) {
  let jostle = 0;
  let worst = 0;
  for (const f of frames) {
    jostle = jostleNext(jostle, { dt: f.dt ?? 1 / 60, lateral: f.lateral || 0, braking: f.braking || 0, offRoad: f.offRoad, speed: f.speed ?? 20, auto: f.auto && f.gentle });
    worst = Math.max(worst, levelOf(jostle));
  }
  return worst;
}
const calm = Array.from({ length: 600 }, () => ({ speed: 20 }));
const rough = Array.from({ length: 240 }, () => ({ speed: 30, lateral: 70, braking: 60 }));
const driven = Array.from({ length: 600 }, () => ({ speed: 24, lateral: 90, auto: true, gentle: true }));

// Drive a state through its motion to the end, as the map does: the meter's worst, each along line as it comes due.
function drive(id, frames) {
  let state = off(id);
  const worst = worstOf(frames);
  state = jostled(state, worst);
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const i = alongDue(outOf(state), p);
    if (i >= 0) state = markSaid(state, i);
  }
  return arrive(state);
}

describe("the drives' registry", () => {
  it("is design 3.1's, in its order, append only", () => {
    expect(DRIVE_IDS).toEqual(["v2-delegation", "v2-cake", "v2-bell", "v2-sluice", "v2-buoys", "v2-chili", "v2-angler", "v2-marshal"]);
    expect(DRIVES["v2-delegation"].kind).toBe("passengers");
    expect(DRIVES["v2-cake"]).toMatchObject({ kind: "cargo", cargo: "trophy-cake", level: true, to: { district: "pink-beak-atoll", spot: "lagoon" }, outcomes: ["level", "tilted"] });
    expect(DRIVES["v2-chili"]).toMatchObject({ via: { district: "fondant-hills" }, to: { water: "duckway", stop: "middle" } });
    expect(DRIVES["v2-marshal"]).toMatchObject({ kind: "marshal", route: { water: "duckway", from: "lock", to: "lagoon" }, outcomes: ["alongside", "ahead", "behind"] });
  });

  it("names lines that are in the strings, pass the voice rules, and have a speaker", () => {
    const keys = new Set();
    for (const d of Object.values(DRIVES)) {
      const { start, along = [], arrive: end } = d.lines;
      for (const key of [start, ...along, ...(typeof end === "string" ? [end] : Object.values(end || {}))].filter(Boolean)) {
        keys.add(key);
        expect(d.by[key], key).toMatch(/^(local:[a-z-]+:[a-z-]+|walker:[a-z-]+)$/);
      }
      if (typeof d.lines.arrive === "object") expect(Object.keys(d.lines.arrive).sort()).toEqual([...d.outcomes].sort());
    }
    for (const r of [...ROADSIDE, LAGOON_LINE]) keys.add(r.line);
    for (const cargo of Object.values(DRIVES).map((d) => d.cargo).filter(Boolean)) keys.add(`drvCargo_${cargo}`);
    for (const key of [...keys, "drvLeaveRace", "drvMarshalName", "drvSetOff", "drvSetDown", "drvDropBack", "drvLevelNote", "drvMarshal", "drvLockKeeperNote", "drvWestMillerNote", "drvCarFull"]) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key]), key).toEqual([]);
    }
    for (const cargo of ["trophy-cake", "cow-bell", "sluice-gate", "buoys", "chili-pots"]) keys.delete(`drvCargo_${cargo}`);
    // Every drive line the lines doc lists is here: the delegation, the cake, the bell, the course's cargo, the table's.
    expect([...keys].sort()).toEqual(["vo2C6", "vo2C7", "vo2F15", "vo2F16", "vo2F17", "vo2L14", "vo2R10", "vo2R11", "vo2R13", "vo2R14", "vo2R28", "vo2T12", "vo2T13", "vo2T14", "vo2T15", "vo2T16", "vo2W19", "vo2W20", "vo2W21", "vo2W22"]);
  });

  it("reports a fact kind the layer knows, with a subject no pastime feed counts", () => {
    expect(FACT_KINDS.some((k) => k.id === "pastime.finished")).toBe(true);
    // Pays nothing, and never a ride or a round: no track's feed of pastime.finished reads a drive (RIDE_FEEDS count
    // ride.given, which a drive never reports).
    const feeds = Object.values(TRACKS).flatMap((track) => track.feeds || []);
    for (const f of feeds.filter((f) => f.kind === "pastime.finished")) {
      expect(f.subject, JSON.stringify(f)).toBeTruthy();
      expect(String(f.subject).startsWith("drive:")).toBe(false);
    }
    const done = drive("v2-delegation", calm);
    expect(done.fact.kind).toBe("pastime.finished");
    expect(Object.keys(done)).not.toContain("claims");
  });
});

describe("each drive's outcomes from given motion", () => {
  it("the meter is the deliveries': the same jostle, the same levels", () => {
    expect(worstOf(calm)).toBe(0);
    expect(worstOf(rough)).toBe(2);
    // "Drive me there", gently: never jostles, as for the fragile parcel.
    expect(worstOf(driven)).toBe(0);
    expect(levelOf(JOSTLE.jostled)).toBe(1);
  });

  it("cargo carried level arrives level, or tilted", () => {
    for (const id of ["v2-cake", "v2-chili"]) {
      const level = drive(id, calm);
      expect(level.outcome).toBe("level");
      expect(level.fact.data).toEqual({ pastime: `drive:${id}`, outcome: "level", chapter: `test-${id}` });
      const tilted = drive(id, rough);
      expect(tilted.outcome).toBe("tilted");
      expect(tilted.say.line).toBe(id === "v2-cake" ? "vo2F17" : "vo2T14");
      expect(drive(id, driven).outcome).toBe("level");
    }
    expect(arrivalLine("v2-cake", "level")).toEqual({ line: "vo2F16", who: "local:pink-beak-atoll:sandcastle-architect" });
  });

  it("a plain cargo and passengers arrive, whatever the motion", () => {
    for (const id of ["v2-bell", "v2-sluice", "v2-buoys", "v2-delegation", "v2-angler"]) {
      expect(drive(id, rough).outcome).toBe("arrived");
      expect(drive(id, calm).fact.data.pastime).toBe(`drive:${id}`);
    }
    // A plain cargo has no meter: its worst stays level however it is driven.
    expect(outOf(jostled(off("v2-bell"), 2)).worst).toBe(0);
  });

  it("passengers say each along line once, spread by distance, in order", () => {
    let state = off("v2-delegation");
    expect(alongDue(outOf(state), 0.2)).toBe(-1);
    expect(alongDue(outOf(state), 0.34)).toBe(0);
    state = markSaid(state, 0);
    expect(alongDue(outOf(state), 0.5)).toBe(-1);
    expect(alongDue(outOf(state), 0.67)).toBe(1);
    state = markSaid(state, 1);
    expect(alongDue(outOf(state), 1)).toBe(-1);
    expect(markSaid(state, 1)).toBe(state);
    expect(drive("v2-delegation", calm).say.line).toBe("vo2W22");
  });

  it("nothing is lost: setting down reports nothing and empties the car", () => {
    const state = off("v2-cake");
    const down = setDown(state);
    expect(drivesOf(down).out).toBeNull();
    expect(arrive(down)).toBeNull();
  });
});

describe("one thing in the car", () => {
  const round = { no: 1, day: DAY, stops: [{ n: "01", target: { kind: "town" }, who: "miller", fragile: false }] };
  const fare = { n: 1, who: "walker:angler", from: "puttington", to: "pink-beak-atoll" };

  it("a drive aboard refuses the round and the fares", () => {
    const state = off("v2-cake");
    expect(carFull(state, DAY)).toBe("drive");
    expect(liveDrive(state)).toBe(true);
    expect(signFor(state, { today: DAY, round, target: 60 })).toBeNull();
    expect(take(state, { today: DAY, fare })).toBeNull();
    // Set down, they are open again.
    expect(signFor(setDown(state), { today: DAY, round, target: 60 })).not.toBeNull();
    expect(take(setDown(state), { today: DAY, fare })).not.toBeNull();
  });

  it("a round or a fare aboard refuses a drive", () => {
    const withRound = signFor(playing(), { today: DAY, round, target: 60 });
    expect(carFull(withRound, DAY)).toBe("round");
    expect(off("v2-cake", withRound)).toBeNull();
    const withFare = take(playing(), { today: DAY, fare });
    expect(fareOf(withFare)).toBeTruthy();
    expect(carFull(withFare, DAY)).toBe("fare");
    expect(off("v2-angler", withFare)).toBeNull();
    // Nor a second drive over the first.
    expect(off("v2-bell", off("v2-cake"))).toBeNull();
  });

  it("a drive this copy does not know (a later volume's) is kept, but never fills the car", () => {
    const later = sanitizeMinistry({ ...playing(), drives: { out: { id: "v3-parade", quest: "v3-opening", step: "float", at: DAY, worst: 0, said: 0 } } });
    expect(later.drives.out.id).toBe("v3-parade");
    expect(outOf(later)).toBeNull();
    expect(carFull(later, DAY)).toBeNull();
    expect(take(later, { today: DAY, fare })).not.toBeNull();
    expect(signFor(later, { today: DAY, round, target: 60 })).not.toBeNull();
  });

  it("refuses an unknown drive, a step not named, and a player who does not play the layer", () => {
    expect(off("v2-nothing")).toBeNull();
    expect(setOff(playing(), { id: "v2-cake", quest: "test-v2-cake", step: "", today: DAY })).toBeNull();
    expect(off("v2-cake", { ...emptyMinistry(), optIn: "declined", quests: chapters("carry") })).toBeNull();
  });

  it("sets off only for a chapter at the step that names the drive", () => {
    // A chapter never begun, one at another step, or a step that names another drive (review 2026-11-23, finding 3).
    expect(off("v2-cake", playing({ quests: {} }))).toBeNull();
    expect(off("v2-cake", chapterOf(playing(), "v2-cake", "begin"))).toBeNull();
    expect(setOff(playing(), { id: "v2-cake", quest: "test-v2-bell", step: "carry", today: DAY })).toBeNull();
    expect(off("v2-cake")).not.toBeNull();
  });

  it("a drive for a chapter never begun is not aboard (a crafted passport cannot lock the car)", () => {
    const crafted = sanitizeMinistry({ ...playing(), drives: { n: 5, out: { id: "v2-cake", quest: "zz", step: "carry", at: "2026-12-31", worst: 0, said: 0 } } });
    expect(liveDrive(crafted)).toBe(false);
    expect(outOf(crafted)).toBeNull();
    expect(carFull(crafted, DAY)).toBeNull();
    expect(take(crafted, { today: DAY, fare })).not.toBeNull();
    expect(signFor(crafted, { today: DAY, round, target: 60 })).not.toBeNull();
    // Nor one whose chapter is at a step that is no drive step.
    const notADrive = { ...off("v2-cake"), quests: { ...playing().quests, "test-v2-cake": entry("begin") } };
    expect(outOf({ ...notADrive, drives: { n: 1, out: { ...off("v2-cake").drives.out, step: "begin" } } })).toBeNull();
  });

  it("a drive whose chapter has moved on is not aboard", () => {
    const state = off("v2-cake");
    expect(outOf(state)).toBeTruthy();
    const moved = chapterOf(state, "v2-cake", "after");
    expect(outOf(moved)).toBeNull();
    expect(liveDrive(moved)).toBe(false);
    expect(carFull(moved, DAY)).toBeNull();
    expect(take(moved, { today: DAY, fare })).not.toBeNull();
  });
});

describe("the record", () => {
  it("is read with defaults: an older save reads out: null", () => {
    const older = sanitizeMinistry({ ...emptyMinistry(), optIn: "accepted" });
    expect(older.drives).toBeUndefined();
    expect(drivesOf(older)).toEqual({ n: 0, out: null });
    expect(outOf(older)).toBeNull();
    expect(sanitizeMinistry({ ...emptyMinistry(), drives: { out: { id: "v2-cake" } } }).drives).toEqual({ n: 0, out: null });
    expect(sanitizeMinistry({ ...emptyMinistry(), drives: "nonsense" }).drives).toBeUndefined();
  });

  it("keeps a drive through the save and back, cleaned to its shape", () => {
    const state = markSaid(jostled(off("v2-cake"), 1), 0);
    const read = sanitizeMinistry(JSON.parse(JSON.stringify(state)));
    expect(read.drives).toEqual({ n: 1, out: { id: "v2-cake", quest: "test-v2-cake", step: "carry", at: DAY, worst: 1, said: 1 } });
    const dirty = sanitizeMinistry({ ...emptyMinistry(), drives: { n: 1e15, out: { id: "v2-cake", quest: "test-v2-cake", step: "carry", at: DAY, worst: 9, said: -4, extra: "<script>", pack: { s: 1e12, k: 900, t: [1, "x", -3, 5] } } } });
    expect(dirty.drives).toEqual({ n: 1e9, out: { id: "v2-cake", quest: "test-v2-cake", step: "carry", at: DAY, worst: 2, said: 0, pack: { s: 1e6, k: 64, t: [1, 0, 0] } } });
    // `at` must be a day on the calendar (review 2026-11-23, finding 4).
    const days = ["tomorrow", "9999-99-99", "2026-02-30", "2026-13-01", "2026-00-10"];
    for (const bad of [{ id: "V2 cake" }, { id: "v2-cake", quest: "a b" }, { id: "v2-cake", quest: "q", step: "1x" }, ...days.map((at) => ({ id: "v2-cake", quest: "q", step: "s", at }))]) {
      expect(sanitizeMinistry({ ...emptyMinistry(), drives: { out: { quest: "q", step: "s", at: DAY, ...bad } } }).drives.out).toBeNull();
    }
  });

  it("resumes after leaving the map: the worst, the lines said and the ducks are kept", () => {
    let state = markSaid(jostled(off("v2-cake"), 1), 0);
    state = sanitizeMinistry(JSON.parse(JSON.stringify(state)));
    expect(outOf(state)).toMatchObject({ worst: 1, said: 1 });
    // On the next day too: leaving the map, or the day turning, keeps it.
    expect(carFull(state, "2026-11-26")).toBe("drive");
    expect(arrive(state).outcome).toBe("tilted");
    let marshal = packed(off("v2-marshal"), { s: 812.5, k: 2, t: [2, 0, 0] });
    marshal = sanitizeMinistry(JSON.parse(JSON.stringify(marshal)));
    expect(outOf(marshal).pack).toEqual({ s: 812.5, k: 2, t: [2, 0, 0] });
  });

  // Two copies join as the account sync does (src/lib/player-session.js mergeSaves: both ways, every sync).
  const join = (x, y) => mergeMinistry(sanitizeMinistry(x), sanitizeMinistry(y)).drives;

  it("joins two copies: a drive set down or finished never comes back from an older copy (finding 1)", () => {
    const cloud = markSaid(off("v2-delegation"), 0);
    const here = setDown(cloud);
    expect(drivesOf(here)).toEqual({ n: 2, out: null });
    expect(join(here, cloud)).toEqual({ n: 2, out: null });
    expect(join(cloud, here)).toEqual({ n: 2, out: null });
    // Finished: the chapter's step moves on with the arrival, and the serial with it.
    const finished = arrive(markSaid(off("v2-cake"), 0)).state;
    expect(join(finished, off("v2-cake")).out).toBeNull();
  });

  it("joins two copies: a fresh drive is never lost to an older one, set off the same day (finding 2)", () => {
    // Device one carried the cake and finished it (n 2); device two, synced at that, set off the bell (n 3) the same day.
    const older = markSaid(markSaid(off("v2-cake"), 0), 1);
    const finishedThere = { ...arrive(older).state };
    const fresh = off("v2-bell", finishedThere);
    expect(drivesOf(fresh).n).toBe(3);
    expect(join(older, fresh).out.id).toBe("v2-bell");
    expect(join(fresh, older).out.id).toBe("v2-bell");
    // A drive not live against the joined quests is dropped before choosing, whatever its serial.
    const movedOn = chapterOf(playing(), "v2-cake", "after");
    const stale = { ...off("v2-cake"), drives: { n: 9, out: off("v2-cake").drives.out } };
    expect(join(stale, { ...movedOn, drives: { n: 0, out: null } })).toEqual({ n: 9, out: null });
  });

  it("joins two copies on the same serial: the one further along, the same whichever comes first", () => {
    const a = markSaid(off("v2-delegation"), 0);
    const b = off("v2-delegation");
    expect(join(a, b)).toEqual(join(b, a));
    expect(join(a, b).out.said).toBe(1);
  });

  it("never joins a fare or a round and a drive in one car: the drive goes back to its start (finding 5)", () => {
    const fare = { n: 1, who: "walker:angler", from: "puttington", to: "pink-beak-atoll" };
    const round = { no: 1, day: DAY, stops: [{ n: "01", target: { kind: "town" }, who: "miller", fragile: false }] };
    const drive = off("v2-cake");
    const withFare = take(playing(), { today: DAY, fare });
    const withRound = signFor(playing(), { today: DAY, round, target: 60 });
    for (const other of [withFare, withRound]) {
      for (const [x, y] of [[drive, other], [other, drive]]) {
        const merged = mergeMinistry(sanitizeMinistry(x), sanitizeMinistry(y));
        expect(merged.drives).toEqual({ n: 2, out: null });
        expect(merged.rides?.out || merged.deliveries?.round).toBeTruthy();
      }
    }
  });

  it("keeps a drive set off today beside a stale round from an earlier day, as carFull does (m8 14b, 2)", () => {
    const YESTERDAY = "2026-11-24";
    const round = { no: 1, day: YESTERDAY, stops: [{ n: "01", target: { kind: "town" }, who: "miller", fragile: false }] };
    const stale = signFor(playing(), { today: YESTERDAY, round, target: 60 });
    expect(stale.deliveries.round.finished).toBe(false);
    // The car is not full today: yesterday's unfinished round does not block a drive.
    expect(carFull(stale, DAY)).toBeNull();
    const drive = off("v2-cake", stale);
    expect(outOf(drive)?.id).toBe("v2-cake");
    for (const [x, y] of [[drive, stale], [stale, drive], [drive, drive]]) {
      const merged = mergeMinistry(sanitizeMinistry(x), sanitizeMinistry(y));
      expect(merged.drives.out?.id).toBe("v2-cake");
      expect(merged.deliveries.round.day).toBe(YESTERDAY);
    }
    // A round dated on or after the drive's own day still sends the drive back.
    const later = { ...drive, deliveries: { ...drive.deliveries, day: DAY, round: { ...drive.deliveries.round, day: DAY } } };
    expect(mergeMinistry(sanitizeMinistry(later), sanitizeMinistry(drive)).drives.out).toBeNull();
  });

  it("raised the save's format for the new field", async () => {
    const { SAVE_FORMAT } = await import("@/lib/save");
    expect(SAVE_FORMAT).toBeGreaterThanOrEqual(10);
    expect(readFileSync("src/lib/save.js", "utf8")).toMatch(/10 {2}Ministry Permits' story drives/);
  });
});

describe("the marshal's drive", () => {
  // A straight river 1000 m long with bridges at 250, 500 and 750, and one more at 875 (an extra bridge).
  const points = Array.from({ length: 11 }, (_, i) => ({ x: i * 100, z: 0 }));
  const bridges = [{ id: "b3", x: 750, z: 8 }, { id: "b1", x: 250, z: -8 }, { id: "b2", x: 500, z: 8 }, { id: "b4", x: 875, z: 0 }];
  const course = courseOf({ points, bridges });

  it("the pace is about two-thirds of the hatchback's cruising speed on a road", () => {
    expect(ROAD_CRUISE).toBe(TOP_SPEED);
    expect(MARSHAL.pace).toBeCloseTo((TOP_SPEED * 2) / 3, 5);
    expect(DUCKS).toBe(24);
    expect(PACK_DUCKS).toBe(DUCKS);
  });

  it("runs from the lock past each bridge in order to the lagoon, the lines given in order and the last the lagoon's", () => {
    expect(course.map((c) => c.id)).toEqual(["lock", "b1", "b2", "b3", "b4", "lagoon"]);
    expect(course.map((c) => Math.round(c.s))).toEqual([0, 250, 500, 750, 875, 1000]);
    expect(course.map((c) => c.line)).toEqual([null, "vo2R10", "vo2R11", "vo2R13", null, "vo2R14"]);
    // Fewer bridges than speakers: the lines go to the bridges in order, and the lagoon still has its own.
    expect(courseOf({ points, bridges: bridges.slice(1, 2) }).map((c) => c.line)).toEqual([null, "vo2R10", "vo2R14"]);
    expect(unitsOf(375, course)).toBeCloseTo(1.5, 5);
    expect(alongLine(points, 420, 30).s).toBeCloseTo(420, 5);
  });

  // The lock stands LOCK_S along from where the river rises (the owner, 2026-11-24), and the course starts there.
  it("starts at the canal lock, LOCK_S along the river, not at its spring", () => {
    const line = fromLock(points);
    expect(line[0].x).toBeCloseTo(LOCK_S, 5);
    expect(alongLine(line, line[0].x, line[0].z).length).toBeCloseTo(1000 - LOCK_S, 5);
    const from = courseOf({ points: line, bridges });
    expect(from[0]).toMatchObject({ id: "lock", s: 0 });
    expect(Math.round(from[1].s)).toBe(250 - LOCK_S);
    // A short line keeps three quarters of itself.
    expect(fromLock([{ x: 0, z: 0 }, { x: 40, z: 0 }])[0].x).toBeCloseTo(10, 5);
  });

  // Float the pack for `secs` with the car at `car(t)` metres along.
  function run(car, secs = 120, dt = 0.1) {
    let pack = { s: 0, k: 0, t: [0, 0, 0] };
    let waited = 0;
    for (let t = 0; t < secs; t += dt) {
      const step = packStep(pack, { dt, carS: car(t, pack), course });
      if (step.waiting) waited += dt;
      pack = step.pack;
      if (marshalDone(pack, { carS: car(t, pack), course })) break;
    }
    return { pack, waited };
  }

  it("waits in an eddy when the car is more than a checkpoint behind, and keeps its pace when the car is ahead", () => {
    // The car parked at the lock: the pack floats past the first bridge and waits before it is two ahead.
    const parked = run(() => 0, 60);
    expect(parked.waited).toBeGreaterThan(20);
    expect(unitsOf(parked.pack.s, course)).toBeLessThanOrEqual(1 + MARSHAL.eddy + 0.01);
    expect(parked.pack.s).toBeLessThan(course[2].s);
    // The car racing ahead to the lagoon: the pack never waits.
    const ahead = run(() => 1000, 60);
    expect(ahead.waited).toBe(0);
    expect(ahead.pack.s).toBeCloseTo(1000, 5);
  });

  it("decides alongside, ahead or behind by the checkpoints, and ends with both at the lagoon", () => {
    const with_ = run((t, pack) => pack.s);
    expect(with_.pack.t).toEqual([5, 0, 0]);
    expect(marshalOutcome(with_.pack.t)).toBe("alongside");
    expect(marshalDone(with_.pack, { carS: 1000, course, arrived: true })).toBe(true);
    expect(marshalDone(with_.pack, { carS: 500, course, arrived: true })).toBe(false);
    // A car whose nearest point on the river is the end, but which is not at the lagoon by the drives' arrival rule
    // (anywhere past the end of the river in the country), has not finished (finding 6).
    expect(alongLine(points, 5000, 900).s).toBeCloseTo(1000, 5);
    expect(marshalDone(with_.pack, { carS: alongLine(points, 5000, 900).s, course, arrived: false })).toBe(false);
    expect(marshalDone(with_.pack, { carS: 1000, course })).toBe(false);
    const front = run(() => 1000);
    expect(marshalOutcome(front.pack.t)).toBe("ahead");
    // Mostly most of a stretch behind (the eddy keeps the car within one checkpoint).
    const behind = run((t, pack) => Math.max(0, pack.s - 220));
    expect(marshalOutcome(behind.pack.t)).toBe("behind");
    expect(marshalOutcome([0, 0, 0])).toBe("alongside");
    expect(marshalOutcome([2, 1, 1])).toBe("alongside");
    expect(marshalOutcome([1, 2, 2])).toBe("ahead");
  });

  it("says each roadside line once, as the car comes to its checkpoint", () => {
    expect(roadsideDue(course, { carS: 100 })).toBe(-1);
    expect(roadsideDue(course, { carS: 240 })).toBe(1);
    expect(roadsideDue(course, { carS: 240, said: 1 << 1 })).toBe(-1);
    expect(roadsideDue(course, { carS: 990, said: (1 << 1) | (1 << 2) | (1 << 3) })).toBe(5);
    // The marshal's arrival reports its outcome, and pays nothing.
    const done = arrive(packed(off("v2-marshal"), { s: 1000, k: 5, t: [1, 3, 0] }));
    expect(done.fact.data).toEqual({ pastime: "drive:v2-marshal", outcome: "ahead", chapter: "test-v2-marshal" });
    // The Kiosk Keeper's arrival line, whatever the outcome (the owner, 2026-11-28).
    expect(done.say).toEqual({ line: "vo2R28", who: "local:pink-beak-atoll:kiosk-keeper" });
  });
});

describe("the screens", () => {
  it("start a drive only from a slip no chapter opens yet: nothing a player sees changes", () => {
    const ui = readFileSync("src/rpg/ui/StoryDrive.jsx", "utf8");
    const callers = ["src/rpg/quests/data.js", "src/rpg/quests/runtime.js", "src/rpg/mount.js"].map((path) => readFileSync(path, "utf8"));
    expect(ui).toMatch(/export function openStartSlip/);
    for (const text of callers) expect(text).not.toMatch(/openStartSlip|setOff\(/);
  });
});
