// Volume Two through the lens (docs/design/m8-volume-two.md 9): what the player's own copy of the world shows as they
// play the volume, worked out from their quests' progress each time, never stored. The world stays the same for
// everyone else. PURE: no three.js, no React.
//
//   courseStage(state)        how far the course on the Duckway has come (the table in 9)
//   coursePlaced(state, ...)  the course on the map: the lock, the bunting on the bridges, the buoys, the finish, the
//                             Long Table and its lanterns while the finale is open (source "rpg-v2-course")
//   bigLoopPlaced(state)      once the volume is done: the winner's ribbon pinned on the giant rubber duck, and the
//                             guest of honour nesting in the pond beside it (source "rpg-v2-bigloop")
//   kioskPlaced(state)        the East Miller at the Atoll's kiosk while v2-atoll's pineapple step is open, and the
//                             winning mallard at the lagoon while v2-race's finish is
//   afterwardsOffers(state)   the Angler's, the West Miller's and the Sandcastle Architect's lines once it is done
//
// The rivalry stays twinned: `rel:pink-beak-atoll|windmill-canton` is the town's shared web and is not changed here;
// the afterwards lines are the player's copy of a thaw.

import { hashString } from "@/game/rng";
import { t } from "@/lib/i18n";
import { hasStory } from "@/lib/ledger";
import { dayNumber, recentDays } from "@/rpg/ledger";
import { coolOnes } from "@/rpg/regard";
import { isPlaying } from "@/rpg/runtime";
import { BUNTING_COLOURS } from "@/rpg/keepsakes";
import { raceDayOf } from "@/rpg/lens/race-day";
import { LOCK_S } from "@/rpg/pastimes/story-drives";

export const COURSE_SOURCE = "rpg-v2-course";
export const BIGLOOP_SOURCE = "rpg-v2-bigloop";
export const KIOSK_SOURCE = "rpg-v2-kiosk";
export const RIVER = "duckway";
const RESUMED = "volume-two:resumed";

const done = (state, id) => Boolean(state?.quests?.[id]?.done);
const atStep = (state, id, step) => {
  const entry = state?.quests?.[id];
  return Boolean(entry && !entry.done && !entry.aside && entry.step === step);
};
// Whether a quest is past a step (it is on a later one, or done). `order`: its steps' ids, in order.
const pastStep = (state, id, step, order) => {
  const entry = state?.quests?.[id];
  if (!entry) return false;
  if (entry.done) return true;
  return order.indexOf(entry.step) > order.indexOf(step);
};
const COURSE_STEPS = ["plans", "parts", "inspect", "trade", "register"];

// The course's name, as the player registered it at the Tribunal (v2-atoll's `course`), as a string key, or null.
export const COURSE_NAMES = Object.freeze({ paddle: "vo2A20", mile: "vo2A21", one: "vo2A22" });
export function courseNameKey(state) {
  return COURSE_NAMES[state?.quests?.["v2-atoll"]?.c?.course] || null;
}

// How far the course has come (design 9):
//   lock     null before the Canton is done; "weathered" (the old start line, silted) until the course's parts are
//            delivered; "canton" (the new sluice gate) after
//   bunting  the chosen colours on the bridges once Fondant Hills is done, or null
//   buoys    the buoys at the lagoon, once the parts are delivered
//   named    the course's name on the lock's sign and the Sandcastle Architect's finish, once the course is done
//   table    the Long Table along the banks at the middle bridge, while the finale is open (it goes once it is done)
// On race day (design 5.1, `day` given), for everyone the volume is open for, the course is drawn whole whatever the
// player's own progress: the new sluice gate, the bunting (their colours, white until they have chosen) and the buoys,
// and coursePlaced adds the finish. The lock's sign carries a name only once they have registered one: the name is
// theirs (owner, 2026-11-23).
export function courseStage(state, { day = null } = {}) {
  if (!isPlaying(state)) return { lock: null, bunting: null, buoys: false, named: null, table: false };
  const parts = pastStep(state, "v2-course", "parts", COURSE_STEPS);
  const chose = state.quests?.["v2-fondant"]?.c?.bunting;
  const table = state.quests?.["v2-table"];
  const own = {
    lock: done(state, "v2-canton") ? (parts ? "canton" : "weathered") : null,
    bunting: done(state, "v2-fondant") ? BUNTING_COLOURS[chose] || BUNTING_COLOURS.white : null,
    buoys: parts,
    named: done(state, "v2-course") ? courseNameKey(state) || "vo2A22" : null,
    table: Boolean(table && !table.done),
  };
  if (!day || !raceDayOf(state, day).live) return own;
  return { ...own, lock: "canton", bunting: own.bunting || BUNTING_COLOURS[chose] || BUNTING_COLOURS.white, buoys: true, named: own.named || courseNameKey(state) };
}

// The course on the map (the waters' placing, src/game/overworld/waterside.js): `bridges` are the Duckway's bridge
// stops in order downstream ([{ id, s }], `s` metres along the river), `lang` for the lock's sign. Sizes are life
// metres; the map draws its props larger.
// The bank the Long Table is laid on at the middle bridge (1: right of the flow).
const TABLE_SIDE = 1;

export function coursePlaced(state, { bridges = [], lang = "en", day = null } = {}) {
  const stage = courseStage(state, { day });
  // The Sandcastle Architect's finish: once the course is named, and on race day for everyone the volume is open for.
  const finish = Boolean(stage.named) || Boolean(day && raceDayOf(state, day).live);
  const out = [];
  if (stage.lock) {
    // The lock across the channel, its upstream end (the model's +z) to the spring, its gates across the flow, at
    // LOCK_S (src/rpg/pastimes/story-drives.js), drawn to fit the river bank to bank (`spanAcross`, the model's 3.6 m).
    // It had stood turned a quarter, its walls across the water, and then too narrow for it.
    out.push({ id: "v2-lock", spot: RIVER, asset: "own-canal-lock", height: 1.6, params: { at: "river", s: LOCK_S, water: true, across: 0, face: Math.PI, spanAcross: 3.6, color: "#c9c1b4", cap: "#2a3f8f", model: { colorway: stage.lock }, ...(stage.named ? { sign: t(stage.named, lang) } : {}) } });
  }
  if (stage.bunting) {
    const [a, b = a, c = a, d = b] = stage.bunting;
    // Strung along the parapet the citizen fishes from, as the towns string theirs: between two of the square's globe
    // lamps on the parapet's end blocks, a bridge's size, tied on under the globes (waterside's `along: "parapet"`).
    for (const bridge of bridges) {
      for (const end of [-1, 1]) out.push({ id: `v2-bunting-lamp:${bridge.id}:${end}`, spot: bridge.id, asset: "globe-lamp-346cb6", height: 2.8, params: { along: "parapet", end, shape: "post", color: "#2a3f8f", cap: "#FFF8E7", model: { colorway: "harbor-blue" } } });
      out.push({ id: `v2-bunting:${bridge.id}`, spot: bridge.id, asset: "bunting-run-2ac207", height: 0.6, params: { along: "parapet", between: "posts", hung: { at: 2.1, reach: 0.2, sag: 0.6 }, color: a, cap: b, model: { piece: "straight", length: 6, flagA: a, flagB: b, flagC: c, flagD: d } } });
    }
  }
  if (stage.buoys) {
    [-14, -24, -34].forEach((s, i) => out.push({ id: `v2-buoy-${i}`, spot: RIVER, asset: "dive-marker-buoy-21beb7", height: 0.9, params: { at: "river", s, water: true, across: i % 2 ? -0.6 : 0.6, color: "#f2765c", cap: "#faf6ed", model: { colorway: "dive-orange", lineLength: 0.95 } } }));
  }
  if (finish) {
    // The finish's beach (the owner, 2026-11-28: a lone sandcastle at the end of the bridge "looks weird"): on the
    // Mere's south shore across the Duckway's mouth, where the ground draws its sand wide (BEACHES in
    // src/game/overworld-ground.js): the sandcastle and its bucket, facing the water. The parasols, chairs and huts
    // are the summer's, for everyone (BEACH_THINGS, the owner, 2026-11-28).
    const beach = (id, asset, height, x, z, extra = {}) => out.push({ id, spot: RIVER, asset, height, params: { at: "point", x, z, face: Math.PI, ...extra } });
    beach("v2-finish", "sandcastle-ddc562", 0.9, -132, -72, { color: "#C3AE86", cap: "#C63A2E", model: { colorway: "golden-beach", build: 1 } });
    beach("v2-beach:bucket", "beach-bucket-dc52dd", 0.3, -129.5, -73, { turn: 0.4, color: "#E9A23B", cap: "#2a3f8f" });
  }
  if (stage.table && bridges.length) {
    const middle = bridges[Math.floor((bridges.length - 1) / 2)];
    // One long table on one bank (the owner, 2026-11-25: twelve tables on both banks, at the water's edge and over the
    // road, was too many; then "one long table versus a lot of tables next to each other"): four tables at their full
    // 2.4 m laid end to end in one straight line (waterside's `line`), downstream of the bridge, set back from the
    // water and clear of the road over it, two lanterns behind them, away from the road's signs.
    for (const [i, d] of [15, 18, 21, 24].entries()) {
      out.push({ id: `v2-table:${i}`, spot: RIVER, asset: "heavy-timber-picnic-table-1ac060", height: 0.76, params: { at: "river", s: middle.s + d, side: TABLE_SIDE, bank: 3.2, clear: 1.5, row: "long-table", line: 2.4, turn: Math.PI / 2, color: "#8c6a47", cap: "#c2a479", model: { length: 2.4 } } });
    }
    for (const [i, along] of [-2.4, 2.4].entries()) {
      out.push({ id: `v2-lantern:${i}`, spot: RIVER, asset: "lantern-post-f47665", height: 2.4, params: { at: "river", s: middle.s + 19.5, side: TABLE_SIDE, bank: 5.6, clear: 1.5, row: "long-table", lineOf: "long-table", by: [along, 2.2], color: "#8c6a47", cap: "#ffd9a0", model: { colorway: "oak-lantern" } } });
    }
  }
  return out;
}

// The Big Loop once the volume is done (Puttington's placing, src/lib/placed.js): the winner's ribbon, gold and pink,
// pinned on the giant rubber duck's chest (its front, 2.1 m out from the landmark's middle and 1.9 m up: the 4.2 m duck's
// breast as measured), and the guest of honour nesting in the pond beside it (duck-base at a mallard's colours, a
// metre long: larger than life, so she reads beside a landmark). Both mallards are Puttington's now (owner, 2026-11-23); the duckling is at home.
export function bigLoopPlaced(state) {
  if (!isPlaying(state) || !state?.ledger || !hasStory(state.ledger, RESUMED)) return [];
  return [
    { id: "v2-ribbon", place: "puttington", spot: "duck", asset: "own-prize-rosette", height: 1.2, params: { offset: [0, 1.5], lift: 1.9, color: "#FFC533", cap: "#e98aa6", model: { form: "pinned", colorway: "first", ring: "#FFC533", outer: "#e98aa6", button: "#FFC533", tails: "#e98aa6" } } },
    { id: "v2-mallard", place: "puttington", spot: "duck", asset: "duck-base", height: 1.0, params: { offset: [2.2, 1.4], turn: 2.4, color: "#8A6A48", cap: "#E7741B", model: { plumage: "#8A6A48", wing: "#6E5236", featherTips: "#4E3A26" } } },
  ];
}

// The East Miller at the Atoll's kiosk, beside the Kiosk Keeper, while v2-atoll's pineapple step is open (design 9).
const EAST_MILLER_BODY = "waiter-73dab1";
export function kioskPlaced(state) {
  if (!isPlaying(state)) return [];
  if (atStep(state, "v2-atoll", "pineapple")) return [{ id: "v2-east-miller", place: "pink-beak-atoll", spot: "kiosk", nudge: 3, height: 1.75, figure: { id: EAST_MILLER_BODY, params: {} } }];
  // The race's winner, come out of the reeds at the lagoon while the finish is read there (the read-through, 2026-11-24:
  // the lines bring her out, and nothing stood there). The Big Loop's mallard's look, at the water's edge.
  if (atStep(state, "v2-race", "finish")) return [{ id: "v2-lagoon-mallard", place: "pink-beak-atoll", spot: "lagoon", nudge: 2, asset: "duck-base", height: 0.7, params: { bank: true, turn: 2.4, color: "#8A6A48", cap: "#E7741B", model: { plumage: "#8A6A48", wing: "#6E5236", featherTips: "#4E3A26" } } }];
  return [];
}

// --- Afterwards (design 9): a person's topical line once the volume is done, through the town's offers ---

// Who says what, and where: the Angler by the duck pond, the West Miller in the Canton, the Sandcastle Architect at
// the Atoll; on race day the Angler's is vo2Z2 instead (RACE_DAY_LINES).
export const AFTERWARDS = Object.freeze([
  Object.freeze({ to: "walker:angler", key: "vo2Z1" }),
  Object.freeze({ to: "local:windmill-canton:west-miller", key: "vo2Z3" }),
  Object.freeze({ to: "local:pink-beak-atoll:sandcastle-architect", key: "vo2Z4" }),
]);
// One day in this many a person has their afterwards line, and only as the first thing they say that day.
export const AFTERWARDS_EVERY = 4;
// On race day (design 9, milestone 8 PR 6) the Angler's line is his race-day one, every year, and not left to the day's
// seed: the first thing he says that day.
export const RACE_DAY_LINES = Object.freeze([Object.freeze({ to: "walker:angler", key: "vo2Z2" })]);

// The offers (src/dialogue/offers.js's shape): `low`, so nothing else they have to say gives way to them; never to
// someone cool with the player; on one day in four, seeded by the person and the day; only the first talk that day.
export function afterwardsOffers(state, day, lang = "en") {
  if (!isPlaying(state) || !state?.ledger || !hasStory(state.ledger, RESUMED)) return [];
  let today;
  try {
    today = dayNumber(day);
  } catch {
    return [];
  }
  const cool = new Set(coolOnes(state.ledger, { day }).map((entry) => entry.person));
  const out = [];
  const raceDay = raceDayOf(state, day).live;
  const lines = raceDay ? [...RACE_DAY_LINES, ...AFTERWARDS.filter((line) => !RACE_DAY_LINES.some((race) => race.to === line.to))] : AFTERWARDS;
  for (const { to, key } of lines) {
    if (cool.has(to)) continue;
    const race = raceDay && RACE_DAY_LINES.some((line) => line.key === key);
    if (!race && hashString(`v2|after|${to}|${day}`) % AFTERWARDS_EVERY !== 0) continue;
    if (recentDays(state.ledger, "town.talked", to).some((entry) => entry.day === today && entry.count > 0)) continue;
    out.push({ id: `v2-after:${key}:${day}`, to, key, low: true, text: t(key, lang) });
  }
  return out;
}
