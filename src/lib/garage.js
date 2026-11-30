import { useSyncExternalStore } from "react";
import { finishIsOpen, shopIsOpen, stageOn } from "@/economy/config";
import { finishLook, lookKey } from "@/economy/finish";
import { playerStats } from "@/lib/player-stats";
import { ruleKind, ruleStatus } from "@/lib/unlocks";
import { t, tf } from "@/lib/i18n";
import { POIS_PER_PROVINCE, provinceShortName } from "@/lib/world";

// The Crown's motor pool: the cars a player can drive round the map.
//
// A car is a Polyfork vehicle (`asset`, with the knobs it is built with) and a rule for when it is issued.
// Everyone starts with the hatchback. The others are earned by playing: stars, rounds played, holes in one,
// three-star holes, finishing a province, returning lost balls found on the map. Nothing here is bought.
//
// To add a car: append an entry. Any Polyfork vehicle with `wheel-*` and `steer-*` parts will drive (find
// them with GET https://polyfork.dev/api/assets?class=vehicle). `standIn` is the box drawn until the model
// arrives; give it the model's size and main colour. Ids are stored on players' devices: do not rename one.
//
//   unlock   a rule (src/lib/unlocks.js) over the player's numbers (src/lib/player-stats.js), or null to issue
//            it to everyone: { balls: n } (lost balls returned; a golden one counts five), { stars: n },
//            { plays: n } (rounds on the map, replays count), { acedHoles: n } (holes in one on n different
//            holes), { perfect: n } (three stars on n holes), { finished: "<province id>" } (every hole in it), { parred: [...] }
//            (every hole in each at par or better)
export const CARS = [
  { id: "hatchback", asset: "compact-hatchback-386417", params: { body: "#F7F5EF" }, name: "carHatchback", note: "carHatchbackNote", standIn: { color: "#F7F5EF", length: 4, width: 1.95, height: 1.6 }, unlock: null },
  { id: "kei-van", asset: "kei-van-211ed5", params: { colorway: "sakura-cream" }, name: "carKeiVan", note: "carKeiVanNote", standIn: { color: "#F1DFCB", length: 3.2, width: 1.8, height: 1.9 }, unlock: { balls: 250 } },
  { id: "camper", asset: "pop-top-camper-van-62a322", params: { colorway: "turquoise" }, name: "carCamper", note: "carCamperNote", standIn: { color: "#49B9B2", length: 4.3, width: 2, height: 2.4 }, unlock: { plays: 75 } },
  { id: "convertible", asset: "convertible-60s-b76f89", params: { colorway: "blush-cream" }, name: "carConvertible", note: "carConvertibleNote", standIn: { color: "#F2A9A6", length: 5.3, width: 2.2, height: 1.3 }, unlock: { acedHoles: 5 } },
  { id: "wedge", asset: "wedge-coupe-80s-9f8b5e", params: { colorway: "aqua-silver" }, name: "carWedge", note: "carWedgeNote", standIn: { color: "#5CC7C1", length: 4.5, width: 2, height: 1.2 }, unlock: { perfect: 20 } },
  { id: "rover", asset: "exploration-rover-7afd91", params: { colorway: "ceramic-white" }, name: "carRover", note: "carRoverNote", standIn: { color: "#ECE9E2", length: 4.5, width: 2.7, height: 2.4 }, unlock: { provinceStars: ["lunar-dairy", 24] } },
  { id: "school-bus", asset: "yellow-school-bus-0fd3b6", params: {}, name: "carBus", note: "carBusNote", standIn: { color: "#F5B82E", length: 8.1, width: 2.5, height: 2.8 }, unlock: { stars: 150 } },
  // The owner's own model (models/props/golf-cart.mjs; owner 2026-11-20): every hole in the four founding provinces, at
  // par or better (owner 2026-11-23).
  { id: "golf-cart", asset: "own-golf-cart", params: { colorway: "clubhouse" }, name: "carGolfCart", note: "carGolfCartParNote", standIn: { color: "#F9F5EC", length: 2.4, width: 1.25, height: 1.8 }, unlock: { parred: ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"] } },
];
export const DEFAULT_CAR = CARS[0].id;

// Re-pricing never takes a car away (owner, 2026-11-22). A player's numbers only ever go up (stars are bests, the lost
// balls a running total), so a car once issued stays issued until its rule changes; when one does, the old rule is
// written here with the first day of the new price, and anyone who played before that day is still issued the car on
// the old rule. APPEND ONLY: a row is never edited or removed.
//   2026-11-22: the kei van went from 40 lost balls (half of one day's sweep) to 250, and the rover from finishing
//   Lunar Dairy's holes at any score to 12 of its stars (docs/economy.md, "Lost balls and the motor pool").
//   2026-11-23: the camper went from 25 rounds to 75, the convertible from aces on 3 holes to 5, the wedge from three
//   stars on 10 holes to 20, the school bus from 60 stars to 120, and the golf cart from finishing every founding hole to
//   making par or better on each (docs/economy.md, section 16).
//   2026-11-27: the rover went from 12 of Lunar Dairy's stars to 24 of its 54, with six places a province, and the
//   school bus from 120 stars to 150, so it comes after the second frontier gate (120) rather than with it.
// `note`: the car's words for the old rule, where its own note would not fit it (another kind of rule).
// `holes`: for a rule over a province's holes, how many it had when the row was written (3, before six places a
// province on 2026-11-25), so a row means what it meant. The two rows before then gained it with six places, which is
// the one change the rows have had: it keeps them as they were, not new prices.
export const PRICED_BEFORE = Object.freeze([
  Object.freeze({ car: "kei-van", until: "2026-11-24", unlock: Object.freeze({ balls: 40 }) }),
  Object.freeze({ car: "rover", until: "2026-11-24", unlock: Object.freeze({ finished: "lunar-dairy" }), holes: 3 }),
  Object.freeze({ car: "camper", until: "2026-11-24", unlock: Object.freeze({ plays: 25 }) }),
  Object.freeze({ car: "convertible", until: "2026-11-24", unlock: Object.freeze({ acedHoles: 3 }) }),
  Object.freeze({ car: "wedge", until: "2026-11-24", unlock: Object.freeze({ perfect: 10 }) }),
  Object.freeze({ car: "school-bus", until: "2026-11-24", unlock: Object.freeze({ stars: 60 }) }),
  Object.freeze({ car: "golf-cart", until: "2026-11-24", unlock: Object.freeze({ finished: Object.freeze(["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"]) }), note: "carGolfCartNote", holes: 3 }),
  // 2026-11-25: six places a province (owner, 2026-11-24) made the golf cart's par on every founding hole 24 holes,
  // not 12. Anyone who played before then keeps the twelve: par on three holes in each founding province.
  Object.freeze({ car: "golf-cart", until: "2026-11-25", unlock: Object.freeze({ parred: Object.freeze(["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"]) }), holes: 3 }),
  // 2026-11-26: six places a province made Lunar Dairy's stars 54, not 27, so the rover went from 12 of them to 24
  // (owner, 2026-11-26). Anyone who played before 2026-11-27, the day it shipped, keeps the twelve. No `holes`: a rule
  // over a province's stars does not count its holes.
  Object.freeze({ car: "rover", until: "2026-11-27", unlock: Object.freeze({ provinceStars: Object.freeze(["lunar-dairy", 12]) }) }),
  // 2026-11-26: the frontier gates doubled to 60, 120 and 180 (owner, 2026-11-22), which put the school bus's 120 on
  // the second gate. It went to 150, between the second and third (owner, 2026-11-26). Anyone who played before
  // 2026-11-27 keeps 120.
  Object.freeze({ car: "school-bus", until: "2026-11-27", unlock: Object.freeze({ stars: 120 }) }),
]);

// The first day a save has play on ("" for none): who played before a change of price.
export function firstDayOf(save) {
  const days = Array.isArray(save?.days) ? save.days.filter((day) => typeof day === "string") : [];
  return days.length ? days.reduce((a, b) => (b < a ? b : a)) : "";
}

// Each car's body-paint setting on Polyfork (docs/economy.md, section 15.4; read from each car's published settings on
// 2026-11-10): the colour a paint is put on. A car missing here is never offered paint.
export const PAINT_KNOB = Object.freeze({
  hatchback: "body",
  "kei-van": "body",
  convertible: "body",
  "school-bus": "body",
  camper: "paint",
  wedge: "upper",
  rover: "hull",
  "golf-cart": "body",
});

// The height of each car's side a decal may use, [low, high] in the model's metres, from the top of the wheels' arches to
// the belt line where the windows begin: measured on the Polyfork models on 2026-11-14 (src/game/car-finish.js). A car
// missing here is measured by rays when it is dressed.
export const FINISH_BAND = Object.freeze({
  hatchback: [0.35, 1.0],
  "kei-van": [0.32, 1.0],
  camper: [0.45, 1.2],
  convertible: [0.32, 1.05],
  wedge: [0.3, 0.85],
  rover: [1.1, 1.92],
  "school-bus": [0.52, 1.5],
  // The golf cart's flat side panel, measured on its own model on 2026-11-20.
  "golf-cart": [0.32, 0.62],
});

// Whether the Garage's Finish tab, and paint on the driven car, are open on `day`: stage 2 (which never comes before the
// shop opens), and a car that takes paint.
export function garageFinishOpen(day, car, { stage = stageOn(day), shopOpen = shopIsOpen(day) } = {}) {
  return shopOpen && stage >= 2 && Boolean(paintKnob(car));
}

// Whether decals and trims are on sale at the Garage on `day` (from FINISH_OPENS, with the shop): every car takes them.
export function garagePartsOpen(day, { shopOpen = shopIsOpen(day), finish = finishIsOpen(day) } = {}) {
  return shopOpen && finish;
}

export function paintKnob(car) {
  return (car && PAINT_KNOB[car.id]) || null;
}

// The paint to put back on after a paint traded in at this visit is undone (`undone`, a trade with the paint that was on
// before it, `before`): that one if still held, else the one before that, back through this visit's trades (`made`);
// otherwise "" (factory colours). `held`: the paint ids still held after the undo.
export function paintAfterUndo(undone, made, held) {
  const chain = new Map(made.map((row) => [row.key, row.before]));
  const seen = new Set();
  let previous = undone?.before || "";
  while (previous && !held.has(previous) && !seen.has(previous)) {
    seen.add(previous);
    previous = chain.get(previous) || "";
  }
  return previous && held.has(previous) ? previous : "";
}

const HEX = /^#[0-9a-fA-F]{6}$/;

// A car as it is driven with a paint on (`paint`: a paint piece, or null for the car's own colours): the paint's colour
// on the car's own knob, and on the box drawn until the model arrives. `paint` on the result says which, so an engine
// can tell two coats of the same car apart.
export function paintedCar(car, paint) {
  const knob = paintKnob(car);
  if (!car || !knob || !paint || !HEX.test(String(paint.color))) return car;
  return { ...car, paint: paint.id, params: { ...car.params, [knob]: paint.color }, standIn: { ...car.standIn, color: paint.color } };
}

// A car as it is driven with its whole Finish on: the paint (as `paintedCar`), and the decal's and the trim's looks with
// the car's measured band (src/game/car-finish.js draws them). `decal` and `trim` are shop pieces or null. `finish` on
// the result names all three, so an engine can tell two finishes of the same car apart.
export function finishedCar(car, { paint = null, decal = null, trim = null } = {}) {
  const painted = paintedCar(car, paint);
  if (!painted) return painted;
  const decalLook = decal ? finishLook(decal) : null;
  const trimLook = trim ? finishLook(trim) : null;
  if (!decalLook && !trimLook) return painted;
  return { ...painted, decal: decalLook, trim: trimLook, band: FINISH_BAND[car.id] || null, finish: `${painted.paint || ""}|${lookKey(decalLook)}|${lookKey(trimLook)}` };
}

// What a ticket's numbers count, in words ("rounds played", "Lunar Dairy stars"), from carStatus's `kind` and `rule`; ""
// for a kind with no words of its own (the ticket then says how many to go).
export function unitWords(kind, rule, lang) {
  if (!kind) return "";
  const key = `garageUnit_${kind}`;
  const words = t(key, lang);
  if (!words || words === key) return "";
  return kind === "provinceStars" ? tf(key, lang, { province: provinceShortName(rule?.provinceStars?.[0]) || "" }) : words;
}

export function carById(id) {
  return CARS.find((car) => car.id === id) || null;
}

// What a player has done, counted for the motor pool (src/lib/player-stats.js): from their world progress, and
// the lost balls they have returned. `aces` here is the holes aced, as the motor pool has always counted them.
// `issued`: the car ids an optional layer's second key has issued (Ministry Permits, step 3.5: `ministryCarKeys`).
export function garageStats(progress, { balls = 0, issued = [] } = {}) {
  const { stars, plays, acedHoles, perfect, finished, balls: returned } = playerStats({ world: progress, balls });
  return { stars, plays, aces: acedHoles, acedHoles, perfect, balls: returned, finished, issued: Array.isArray(issued) ? issued : [] };
}

// What the motor pool reads (owner, 2026-11-22): garageStats, with each province's stars (the rover's rule), its holes
// made at par or better (the golf cart's, owner 2026-11-23) and the first
// day the player played (`firstDay`, from firstDayOf), for the cars' old prices (PRICED_BEFORE).
export function motorPoolStats(progress, { balls = 0, issued = [], firstDay = "" } = {}) {
  const { provinceStars, parred } = playerStats({ world: progress });
  return { ...garageStats(progress, { balls, issued }), provinceStars, parred, firstDay: typeof firstDay === "string" ? firstDay : "" };
}

// Where a player stands on a car: every rule that could issue it to them (its own, and for a player who played before a
// change of price the old ones), and the one to show while it is not issued (the one with the least to go, of those with
// words that fit it).
function carRules(car, stats, holesPerProvince) {
  const current = { ...ruleStatus(car.unlock, stats, { holesPerProvince }), kind: ruleKind(car.unlock), note: car.note, rule: car.unlock };
  // Issued on an old price: a player who played before the change, who meets the rule as it was.
  const first = stats?.firstDay || "";
  const old = first
    ? PRICED_BEFORE.filter((row) => row.car === car.id && first < row.until).map((row) => ({ ...ruleStatus(row.unlock, stats, { holesPerProvince: row.holes || holesPerProvince }), kind: ruleKind(row.unlock), note: row.note || car.note, rule: row.unlock, words: Boolean(row.note) || ruleKind(row.unlock) === current.kind }))
    : [];
  const open = current.open || old.some((row) => row.open);
  const shown = open ? current : [current, ...old.filter((row) => row.words)].reduce((best, row) => (row.need - row.have < best.need - best.have ? row : best));
  return { open, current, shown };
}

// Whether a car has been issued, and how far along the player is: { unlocked, have, need, ministry }. `ministry`: issued
// by the layer's second key and not (yet) by golf's. While it is not issued, `have` and `need` are the nearer price for
// a player who played before a change (the one they will be issued on).
export function carStatus(car, stats, holesPerProvince = POIS_PER_PROVINCE) {
  const { open, shown } = carRules(car, stats, holesPerProvince);
  const ministry = !open && Boolean(stats?.issued?.includes(car.id));
  return { unlocked: open || ministry, have: open ? shown.need : shown.have, need: shown.need, ministry };
}

// The words for the price carStatus shows: { kind, note, rule } (ruleKind; a strings key with {have} and {need}; the rule).
export function carPrice(car, stats, holesPerProvince = POIS_PER_PROVINCE) {
  const { shown } = carRules(car, stats, holesPerProvince);
  return { kind: shown.kind, note: shown.note, rule: shown.rule };
}

// The car a player has chosen, kept on this device. One they have not earned is never handed over: the
// caller checks with carStatus and falls back to the hatchback.
const STORAGE_KEY = "puttlandia_car_v1";
const listeners = new Set();
let cached;

export function getChosenCar() {
  if (cached === undefined) {
    cached = DEFAULT_CAR;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && carById(saved)) cached = saved;
    } catch {
      // Private mode, or storage turned off: the hatchback it is.
    }
  }
  return cached;
}

export function chooseCar(id) {
  if (!carById(id)) return;
  cached = id;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Not saved; still chosen for this visit.
  }
  for (const listener of listeners) listener();
}

// Forget the choice held for this visit, after "Delete my data" has cleared what was saved.
export function forgetChosenCar() {
  cached = undefined;
  for (const listener of listeners) listener();
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useChosenCar() {
  return useSyncExternalStore(subscribe, getChosenCar, () => DEFAULT_CAR);
}
