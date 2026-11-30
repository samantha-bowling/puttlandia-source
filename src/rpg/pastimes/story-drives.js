// Story drives and the marshal's drive (docs/design/m8-volume-two.md 3 and 4; milestone 8, PR 4): a chapter's ride or
// delivery, from one place to another, with its own people or cargo and its own lines, and the race along the Duckway
// from the car. PURE: a state (the layer's record, src/rpg/store.js) in, the next state out; the map and the slips are
// src/rpg/ui/StoryDrive.jsx, the car is driven by the map's own engine (src/game/overworld.js, `errands`).
//
// - A drive is set off from a slip at its start (`setOff`), only while nothing else is in the car: never with the
//   day's delivery round out or a fare aboard, and neither of those while a drive is aboard (`carFull`).
// - On the way: cargo carried level has the deliveries' level meter (src/rpg/pastimes/deliveries.js `levelOf`, the
//   same jostle from the same motion), and the worst so far decides how it travelled (`jostled`); passengers say each
//   `along` line once, spread by the distance gone (`alongDue`, `markSaid`).
// - Arriving ends it (`arrive`): the arrival line for its outcome, and one fact, `pastime.finished` with
//   { pastime: "drive:<id>", outcome, chapter: "<quest id>" }, which the chapter's drive step listens for. Nothing is
//   failed or lost; "Set it down for now" (`setDown`) puts it back at the start with nothing reported.
// - A drive pays nothing and claims no day: the chapter's coins are its pay. It is never a fare (the rides' log and
//   their Friendship feed never see it) and never a round (its classes are untouched).
// - The marshal's drive (`kind: "marshal"`): the pack of rubber ducks floats the Duckway from the lock to the lagoon
//   at a steady pace and waits in an eddy when the car is more than a checkpoint behind (`packStep`); someone at each
//   checkpoint says their line once as the car passes; the outcome is how the car kept them company.
//
// The record is `drives` (src/lib/ministry-record.js): { n, out: { id, quest, step, at, worst, said, pack? } | null }.
// `n` counts every change of what is in the car (set off, set down, arrived): two copies join to the higher.
// `at` the day it set off, `worst` the level meter's worst (0 level, 1 jostled, 2 rattled), `said` a bitmask of the
// lines already spoken (the passengers' `along`, or the marshal's roadside lines), and for the marshal only `pack`:
// { s (metres the ducks have floated), k (the last checkpoint they have passed), t: [alongside, ahead, behind] }.

import { isPlaying } from "@/rpg/runtime";
import { MAX_DRIVE_SERIAL, liveDrive } from "@/lib/ministry-record";
import { QUESTS } from "@/rpg/quests/data";
import { standingById } from "@/rpg/quests/volume-two";

const canton = (id) => `local:windmill-canton:${id}`;
const atoll = (id) => `local:pink-beak-atoll:${id}`;
const hills = (id) => `local:fondant-hills:${id}`;
const dairy = (id) => `local:lunar-dairy:${id}`;

// The drives, as design 3.1. Ids are stored (a quest step names one, the fact carries one): APPEND ONLY.
//   kind      "passengers" (who rides), "cargo" (what is carried; `level` for the level meter), or "marshal"
//   from, to  places in the story's terms: { district, spot? }, { building } (Puttington's), { water, stop }
//   lines     string keys: `start` said as the car sets off, `along` once each on the way, `arrive` at the end (one
//             key, or one per outcome)
//   by        who says each line (a person key), for the voices and the bubbles; a line with no one is the narrator's
//   outcomes  what `arrive` can report, the first the plain one
// `arrive` and `by` are this build's additions to the design's registry (section 3.1 had no arrival lines for cargo
// and no speakers); the keys are the lines doc's (docs/volumes/volume-two-lines.md).
export const DRIVES = Object.freeze({
  "v2-delegation": Object.freeze({
    kind: "passengers",
    who: [canton("west-miller"), canton("lock-keeper")],
    from: { district: "windmill-canton" },
    to: { district: "pink-beak-atoll" },
    lines: { start: "vo2W19", along: ["vo2W20", "vo2W21"], arrive: "vo2W22" },
    by: { vo2W19: canton("west-miller"), vo2W20: canton("lock-keeper"), vo2W21: canton("west-miller"), vo2W22: canton("lock-keeper") },
    // The delegation card's notes under each name.
    notes: { [canton("west-miller")]: "drvWestMillerNote", [canton("lock-keeper")]: "drvLockKeeperNote" },
    outcomes: ["arrived"],
  }),
  "v2-cake": Object.freeze({
    kind: "cargo",
    cargo: "trophy-cake",
    level: true,
    from: { district: "fondant-hills", spot: "bandstand" },
    to: { district: "pink-beak-atoll", spot: "lagoon" },
    lines: { start: "vo2F15", arrive: { level: "vo2F16", tilted: "vo2F17" } },
    by: { vo2F15: hills("head-judge"), vo2F16: atoll("sandcastle-architect"), vo2F17: atoll("sandcastle-architect") },
    outcomes: ["level", "tilted"],
  }),
  "v2-bell": Object.freeze({
    kind: "cargo",
    cargo: "cow-bell",
    level: false,
    from: { district: "lunar-dairy" },
    to: { district: "windmill-canton", spot: "millstream" },
    lines: { arrive: "vo2L14" },
    by: { vo2L14: canton("lock-keeper") },
    outcomes: ["arrived"],
  }),
  "v2-sluice": Object.freeze({
    kind: "cargo",
    cargo: "sluice-gate",
    level: false,
    from: { building: "post" },
    to: { district: "windmill-canton", spot: "millstream" },
    lines: { arrive: "vo2C6" },
    by: { vo2C6: canton("lock-keeper") },
    outcomes: ["arrived"],
  }),
  "v2-buoys": Object.freeze({
    kind: "cargo",
    cargo: "buoys",
    level: false,
    from: { building: "post" },
    to: { district: "pink-beak-atoll", spot: "lagoon" },
    lines: { arrive: "vo2C7" },
    by: { vo2C7: atoll("sandcastle-architect") },
    outcomes: ["arrived"],
  }),
  "v2-chili": Object.freeze({
    kind: "cargo",
    cargo: "chili-pots",
    level: true,
    from: { district: "windmill-canton" },
    via: { district: "fondant-hills" },
    to: { water: "duckway", stop: "middle" },
    lines: { start: "vo2T12", arrive: { level: "vo2T13", tilted: "vo2T14" } },
    by: { vo2T12: canton("west-miller"), vo2T13: canton("west-miller"), vo2T14: canton("west-miller") },
    outcomes: ["level", "tilted"],
  }),
  "v2-angler": Object.freeze({
    kind: "passengers",
    who: ["walker:angler"],
    from: { district: "puttington", spot: "duck" },
    to: { water: "duckway", stop: "middle" },
    lines: { start: "vo2T15", arrive: "vo2T16" },
    by: { vo2T15: "walker:angler", vo2T16: "walker:angler" },
    outcomes: ["arrived"],
  }),
  "v2-marshal": Object.freeze({
    kind: "marshal",
    route: { water: "duckway", from: "lock", to: "lagoon" },
    from: { district: "windmill-canton", spot: "millstream" },
    to: { district: "pink-beak-atoll", spot: "lagoon" },
    // The Kiosk Keeper at the lagoon, the ice cream she kept (vo2R14) come good (the owner, 2026-11-28: the card had
    // only Close).
    lines: { arrive: "vo2R28" },
    by: { vo2R28: atoll("kiosk-keeper") },
    outcomes: ["alongside", "ahead", "behind"],
  }),
});
export const DRIVE_IDS = Object.freeze(Object.keys(DRIVES));
export const driveOf = (id) => (Object.hasOwn(DRIVES, id) ? DRIVES[id] : null);

// The models each cargo is drawn with on its card (docs/models/brief-volume-two.md). The sluice gate is the owner's
// canal lock (public/models/canal-lock.mjs), "this lock with its gates new".
export const CARGO_MODELS = Object.freeze({
  "trophy-cake": Object.freeze({ asset: "layer-cake-45d142" }),
  "cow-bell": Object.freeze({ asset: "hand-bell-cc0a37" }),
  "sluice-gate": Object.freeze({ asset: "own-canal-lock" }),
  buoys: Object.freeze({ asset: "dive-marker-buoy-21beb7" }),
  "chili-pots": Object.freeze({ asset: "own-fete-kit", params: { kind: "chili-pot" } }),
});

// The marshal's tuning (design 4.2). The hatchback's cruising speed on a road is the car's top speed
// (src/game/overworld/car.js TOP_SPEED, not imported: it would bring the map's engine in; tests/story-drives.test.js
// keeps the two equal). The pack floats at about two-thirds of it, so a player keeps up easily and slows now and then.
//   pace       metres a second the ducks float
//   eddy       how many checkpoints behind the car may fall before the pack waits for it
//   alongside  how near the pack (in checkpoints) the car must be at a checkpoint to count as alongside: the eddy keeps
//              a car within one checkpoint, so "within a checkpoint" (4.4) is read as within half of one
//   finish     metres short of the lagoon the car counts as there
//   passing    metres of the course before a checkpoint at which its roadside line is said
export const ROAD_CRUISE = 40;
export const MARSHAL = Object.freeze({ pace: (ROAD_CRUISE * 2) / 3, eddy: 1, alongside: 0.5, finish: 40, passing: 20 });
// The roadside (design 4.3): the bridges' speakers in order, and the lagoon's, whose line is always the last.
export const ROADSIDE = Object.freeze([
  Object.freeze({ line: "vo2R10", who: canton("east-miller") }),
  Object.freeze({ line: "vo2R11", who: hills("village-crier") }),
  Object.freeze({ line: "vo2R13", who: dairy("herd-singer") }),
]);
export const LAGOON_LINE = Object.freeze({ line: "vo2R14", who: atoll("kiosk-keeper") });
// The ducks on the water (design 4.2): one model, instanced.
export const DUCKS = 24;
export const DUCK_MODEL = "rubber-duck-e41831";
export const FLAG_MODEL = "checkered-flag-81784a";

// --- The record ---

// The drive step a chapter's step is, from the quests' data: the drive id it names, or null. A drive is aboard only for
// the step that names it (PR 5's chapters are in QUESTS). `registerDriveQuests` adds quests of the same shape, for the
// development console and the tests only: nothing in the game calls it.
const EXTRA = new Map();
export function registerDriveQuests(list) {
  for (const quest of list || []) if (quest?.id) EXTRA.set(quest.id, quest);
}
// A quest by id: a hand-written one, or a standing quest's year (the yearly race, `v2-yearly:2028`; m8 2.8).
const questOf = (questId) => EXTRA.get(questId) || QUESTS.find((q) => q.id === questId) || standingById(questId, QUESTS);
export function driveStepOf(questId, stepId) {
  return stepDrives(questId, stepId)[0] || null;
}
// Every drive a chapter's step can carry: a drive step's one, or (PR 5) an `all` step's drives, written as plain
// conditions on `pastime.finished` with `pastime: "drive:<id>"` and this chapter (the course's sluice gate and buoys,
// the Long Table's chili and the Angler), in order. [] for a step with none.
export function stepDrives(questId, stepId) {
  const quest = questOf(questId);
  const step = quest?.steps?.find((s) => s.id === stepId);
  if (typeof step?.drive === "string") return [step.drive];
  if (!Array.isArray(step?.all)) return [];
  return step.all.filter((cond) => cond?.fact === "pastime.finished" && cond.chapter === questId && /^drive:/.test(String(cond.pastime))).map((cond) => String(cond.pastime).slice(6)).filter((id) => driveOf(id));
}
// The drives a chapter's step still waits for: an `all` step's parts not yet met (`n`'s bits), a drive step's own.
export function drivesDue(state, questId) {
  const entry = state?.quests?.[questId];
  if (!entry || entry.done || entry.aside) return [];
  const quest = questOf(questId);
  const step = quest?.steps?.find((s) => s.id === entry.step);
  if (!step) return [];
  if (typeof step.drive === "string") return driveOf(step.drive) ? [step.drive] : [];
  if (!Array.isArray(step.all)) return [];
  const due = [];
  step.all.forEach((cond, i) => {
    const id = cond?.fact === "pastime.finished" && cond.chapter === questId ? String(cond.pastime || "").replace(/^drive:/, "") : null;
    if (id && driveOf(id) && !(Number(entry.n) & (1 << i))) due.push(id);
  });
  return due;
}

export const drivesOf = (state) => {
  const d = state?.drives && typeof state.drives === "object" ? state.drives : null;
  return { n: Number.isInteger(d?.n) ? d.n : 0, out: d?.out || null };
};
const withOut = (state, out, bump = false) => {
  const { n } = drivesOf(state);
  return { ...state, drives: { n: bump ? Math.min(MAX_DRIVE_SERIAL, n + 1) : n, out } };
};
// The drive aboard, or null: only one this copy knows, whose chapter is still at the step that names it (one finished
// or moved on elsewhere, or a step that is no drive step, is not aboard).
export function outOf(state) {
  const out = drivesOf(state).out;
  return out && driveOf(out.id) && liveDrive(state) && stepDrives(out.quest, out.step).includes(out.id) ? out : null;
}
// The drive aboard, as its registry entry, or null.
export const aboardOf = (state) => {
  const out = outOf(state);
  return out ? driveOf(out.id) : null;
};

// What is in the car, or null: "drive" (a story drive), "round" (today's delivery round), "fare" (a passenger). One
// thing at a time (design 3.2, 5): the Post Office and the taxi rank say so while a drive is aboard, and a drive is
// not set off while a round or a fare is out.
// (The round and the fare are read from the record as deliveries.js `roundOf` and rides.js `outOf` read them: those
// two import this file, so it imports neither.)
export function carFull(state, today) {
  if (outOf(state)) return "drive";
  const round = state?.deliveries?.round;
  if (today && round && round.day === today && !round.finished) return "round";
  if (state?.rides?.out) return "fare";
  return null;
}

const emptyPack = () => ({ s: 0, k: 0, t: [0, 0, 0] });

// Set off: the drive in the car, for that chapter's step. Refused (null) for an unknown drive, a player who does not
// play the layer, a step not named, or a car that already has something in it.
// Refused too unless the chapter is at that step and the step names this drive.
export function setOff(state, { id, quest, step, today }) {
  const drive = driveOf(id);
  if (!drive || !isPlaying(state) || typeof quest !== "string" || !quest || typeof step !== "string" || !step) return null;
  if (carFull(state, today)) return null;
  // One of an `all` step's drives is set off only while that part is still to do (PR 5).
  if (stepDrives(quest, step).length > 1 && !drivesDue(state, quest).includes(id)) return null;
  const out = { id, quest, step, at: today, worst: 0, said: 0, ...(drive.kind === "marshal" ? { pack: emptyPack() } : {}) };
  const next = withOut(state, out, true);
  return outOf(next) ? next : null;
}

// "Set it down for now" (design 3.2, 4): the cargo or the passengers back at the start, nothing reported. Also drops
// a drive whose chapter has moved on.
export function setDown(state) {
  if (!drivesOf(state).out) return state;
  return withOut(state, null, true);
}

// The level meter's worst so far, for cargo carried level (0 level, 1 jostled, 2 rattled). Anything else unchanged.
export function jostled(state, level) {
  const out = outOf(state);
  const drive = out && driveOf(out.id);
  if (!drive || drive.kind !== "cargo" || !drive.level) return state;
  const worst = Math.max(out.worst, Math.min(2, Math.max(0, Math.floor(Number(level) || 0))));
  return worst === out.worst ? state : withOut(state, { ...out, worst });
}

// The along line due at `progress` (0 at the start, 1 at the end): its index, or -1. The lines are spread by
// distance: of n lines, line i is due from (i + 1) / (n + 1) of the way, each once, in order.
export function alongDue(out, progress) {
  const drive = out && driveOf(out.id);
  const along = drive?.lines?.along || [];
  for (let i = 0; i < along.length; i++) {
    if (out.said & (1 << i)) continue;
    return progress >= (i + 1) / (along.length + 1) ? i : -1;
  }
  return -1;
}
// A line said: its bit set in `said`.
export function markSaid(state, i) {
  const out = outOf(state);
  if (!out || !Number.isInteger(i) || i < 0 || i > 15 || out.said & (1 << i)) return state;
  return withOut(state, { ...out, said: out.said | (1 << i) });
}

// How it travelled: a level cargo "level" or "tilted", the marshal from the tally, anything else "arrived".
export function outcomeOf(out) {
  const drive = out && driveOf(out.id);
  if (!drive) return null;
  if (drive.kind === "marshal") return marshalOutcome(out.pack?.t);
  if (drive.kind === "cargo" && drive.level) return out.worst === 0 ? "level" : "tilted";
  return "arrived";
}
// The arrival line for an outcome, and who says it: { line, who } or null.
export function arrivalLine(id, outcome) {
  const drive = driveOf(id);
  const arrive = drive?.lines?.arrive;
  const line = typeof arrive === "string" ? arrive : arrive?.[outcome] || null;
  return line ? { line, who: drive.by?.[line] || null } : null;
}
// The start line, and who says it, or null.
export function startLine(id) {
  const drive = driveOf(id);
  const line = drive?.lines?.start || null;
  return line ? { line, who: drive.by?.[line] || null } : null;
}

// Arriving: the drive out of the car, its outcome and its arrival line, and the fact to report. Null when nothing is
// aboard. Pays nothing: no claims, no parts.
export function arrive(state) {
  const out = outOf(state);
  if (!out) return null;
  const outcome = outcomeOf(out);
  return {
    state: withOut(state, null, true),
    id: out.id,
    outcome,
    say: arrivalLine(out.id, outcome),
    fact: { kind: "pastime.finished", data: { pastime: `drive:${out.id}`, outcome, chapter: out.quest } },
  };
}

// --- The marshal's course (design 4.1 to 4.4) ---

// Metres along a line ([{ x, z }]) of the point on it nearest (x, z), and the line's whole length.
export function alongLine(points, x, z) {
  let best = Infinity;
  let at = 0;
  let walked = 0;
  for (let i = 1; i < (points?.length || 0); i++) {
    const p = points[i - 1];
    const q = points[i];
    const ex = q.x - p.x;
    const ez = q.z - p.z;
    const len = Math.hypot(ex, ez);
    const t = len ? Math.max(0, Math.min(1, ((x - p.x) * ex + (z - p.z) * ez) / (len * len))) : 0;
    const d = Math.hypot(p.x + ex * t - x, p.z + ez * t - z);
    if (d < best) {
      best = d;
      at = walked + len * t;
    }
    walked += len;
  }
  return { s: at, d: best, length: walked };
}
// The point `s` metres along a line, with the way it runs there (`ux`, `uz`).
export function pointAlong(points, s) {
  let walked = 0;
  for (let i = 1; i < (points?.length || 0); i++) {
    const p = points[i - 1];
    const q = points[i];
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (walked + len >= s || i === points.length - 1) {
      const t = len ? Math.max(0, Math.min(1, (s - walked) / len)) : 0;
      return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, ux: len ? (q.x - p.x) / len : 1, uz: len ? (q.z - p.z) / len : 0 };
    }
    walked += len;
  }
  return points?.length ? { x: points[0].x, z: points[0].z, ux: 1, uz: 0 } : null;
}

// Where the canal lock stands on the Duckway, in map metres from where it rises (the owner, 2026-11-24): on the first
// straight reach wide enough to hold it, clear of the lanes. It had stood 4 m from the spring, on the trickle under the
// lane from Windmill Canton's first hole, wider than the water and on dry ground. The course starts there: `fromLock`
// gives the river's line from the lock on, the line the marshal's course and the pack are reckoned along.
// At 12 (the owner, 2026-11-27: "a nudge to the left and up", away from where the Sound Channel meets the Duckway):
// on a straight reach above the bend, banks near all four of its wing walls, its chamber a little smaller; at 28 its downstream wings stood in the
// junction's open water.
export const LOCK_S = 12;
export function fromLock(points) {
  if (!points || points.length < 2) return points || null;
  const { length } = alongLine(points, points[0].x, points[0].z);
  const s = Math.min(LOCK_S, length / 4);
  const at = pointAlong(points, s);
  let walked = 0;
  const rest = [];
  for (let i = 1; i < points.length; i++) {
    walked += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    if (walked > s + 1e-6) rest.push(points[i]);
  }
  return [{ x: at.x, z: at.z }, ...rest];
}

// The course: the lock (the line's start: give it `fromLock`'s line), each of the river's bridges in order downstream,
// and the lagoon (its end), each { id, kind, s (metres along), x, z, line, who }. `points` the Duckway's line from the lock, `bridges` its
// bridge stops ({ id, x, z }, any order). The bridges take the roadside lines in order; extra bridges have none; the
// lagoon's is always the last line (4.3).
export function courseOf({ points, bridges = [] }) {
  if (!points || points.length < 2) return [];
  const { length } = alongLine(points, points[0].x, points[0].z);
  const placed = bridges
    .filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.z))
    .map((b) => ({ id: b.id, kind: "bridge", s: alongLine(points, b.x, b.z).s, x: b.x, z: b.z }))
    .filter((b) => b.s > 1 && b.s < length - 1)
    .sort((a, b) => a.s - b.s || (a.id < b.id ? -1 : 1))
    .map((b, i) => ({ ...b, line: ROADSIDE[i]?.line || null, who: ROADSIDE[i]?.who || null }));
  const start = points[0];
  const end = points[points.length - 1];
  return [{ id: "lock", kind: "lock", s: 0, x: start.x, z: start.z, line: null, who: null }, ...placed, { id: "lagoon", kind: "lagoon", s: length, x: end.x, z: end.z, line: LAGOON_LINE.line, who: LAGOON_LINE.who }];
}

// A distance along the course in checkpoints: 0 at the lock, 1 at the first bridge, ... the last index at the lagoon,
// with the fraction of the stretch between.
export function unitsOf(s, course) {
  if (!course?.length) return 0;
  const last = course.length - 1;
  if (s <= 0) return 0;
  if (s >= course[last].s) return last;
  for (let k = 1; k <= last; k++) {
    if (s < course[k].s) return k - 1 + (s - course[k - 1].s) / Math.max(1e-6, course[k].s - course[k - 1].s);
  }
  return last;
}

// One step of the pack: `dt` seconds, the car `carS` metres along the course. It floats at MARSHAL.pace unless the
// car is more than MARSHAL.eddy checkpoints behind, when it waits in an eddy. Each checkpoint it passes is a sample of
// where the car was (alongside, ahead or behind). Returns { pack, waiting, passed } (`passed` the checkpoints it
// went past this step).
export function packStep(pack, { dt, carS, course }) {
  const now = pack || emptyPack();
  if (!course?.length) return { pack: now, waiting: false, passed: [] };
  const length = course[course.length - 1].s;
  const car = unitsOf(carS, course);
  const waiting = unitsOf(now.s, course) - car > MARSHAL.eddy;
  const s = waiting ? now.s : Math.min(length, now.s + MARSHAL.pace * Math.max(0, Math.min(1, Number(dt) || 0)));
  const t = [...now.t];
  const passed = [];
  let k = now.k;
  while (k + 1 < course.length && course[k + 1].s <= s) {
    k += 1;
    passed.push(k);
    const d = car - k;
    t[Math.abs(d) <= MARSHAL.alongside ? 0 : d > 0 ? 1 : 2] += 1;
  }
  return { pack: { s, k, t }, waiting, passed };
}

// How the car kept them company (4.4): alongside at most checkpoints, else ahead if more often in front than behind,
// else behind. No checkpoint yet counts as alongside.
export function marshalOutcome(tally) {
  const [along = 0, ahead = 0, behind = 0] = Array.isArray(tally) ? tally : [];
  const n = along + ahead + behind;
  if (!n || along * 2 >= n) return "alongside";
  return ahead >= behind ? "ahead" : "behind";
}

// Whether the marshal's drive is over: the ducks at the lagoon, and the car there too. "There" is the drives' own
// arrival rule for the lagoon (`arrived`: the screen's, as for the cake and the buoys, src/rpg/ui/StoryDrive.jsx
// `atPlace`), and the car's nearest point on the river within MARSHAL.finish metres of the end: a car past the
// lagoon's end anywhere else in the country is not there.
export function marshalDone(pack, { carS, course, arrived = false }) {
  if (!course?.length) return false;
  const length = course[course.length - 1].s;
  return (pack?.s || 0) >= length && arrived === true && carS >= length - MARSHAL.finish;
}

// The roadside line due as the car comes to a checkpoint: the index into the course of the first checkpoint with a
// line, not yet said, that the car has come within MARSHAL.passing metres of (along the course), or -1. `said` is the
// record's bitmask, one bit per checkpoint index.
export function roadsideDue(course, { carS, said = 0 }) {
  for (let k = 1; k < (course?.length || 0); k++) {
    if (!course[k].line || said & (1 << k)) continue;
    if (carS >= course[k].s - MARSHAL.passing) return k;
  }
  return -1;
}

// The marshal's pack and its tally saved: the record's `pack`, cleaned to its shape.
export function packed(state, pack) {
  const out = outOf(state);
  if (!out || driveOf(out.id)?.kind !== "marshal" || !pack) return state;
  return withOut(state, { ...out, pack: { s: Math.max(0, Number(pack.s) || 0), k: Math.max(0, Math.floor(pack.k) || 0), t: [0, 1, 2].map((i) => Math.max(0, Math.floor(pack.t?.[i]) || 0)) } });
}

// How far along a passenger or cargo drive is, 0 to 1, from where it started and where it is going (as the rides').
export function progressOf({ start, at, end }) {
  if (!start || !at || !end) return 0;
  const total = Math.hypot(end.x - start.x, end.z - start.z);
  if (!total) return 1;
  return Math.max(0, Math.min(1, 1 - Math.hypot(end.x - at.x, end.z - at.z) / total));
}
