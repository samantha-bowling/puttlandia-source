import { CARSTAT_ITEMS } from "@/economy/ministry-items";
import { priceOf } from "@/economy/prices";
import { ownsPurchase } from "@/economy/wallet";
import { heldCount } from "@/lib/save";

// The car's three stats (docs/rpg-design.md 8, docs/design/m3a-ground.md 3; milestone 3, step 3.5). PURE.
//
// Engine, Tyres and Boot, each at three levels. Level 1 is every car today; levels 2 and 3 are bought at the Garage's
// parts bench with coins and spare parts, one purchase a level (`carstat-<stat>-<level>`). Upgrades belong to the
// player, not the car: whichever car is driven, it drives with them. The map engine takes them as one tune
// (`setTune`), set by the layer each time the map loads, never stored: worked out from the purchases.

export const STATS = Object.freeze(["engine", "tyres", "boot"]);
export const TOP_LEVEL = 3;
export const PART = "part-spare";

// What each level does. Level 1 is today's numbers exactly (src/game/overworld/car.js, src/rpg/pastimes/deliveries.js).
export const ENGINE = Object.freeze([null, Object.freeze({ top: 40, accel: 34 }), Object.freeze({ top: 44, accel: 38 }), Object.freeze({ top: 48, accel: 42 })]);
export const TYRES = Object.freeze([null, Object.freeze({ grass: 0.72, jostle: 0.9 }), Object.freeze({ grass: 0.82, jostle: 0.6 }), Object.freeze({ grass: 0.92, jostle: 0.3 })]);
export const BOOT = Object.freeze([null, 3, 4, 5]);

// Each car's trait (m3a-ground 3.2): what it does, where it is live in milestone 3. The kei van carries one parcel
// more; the rover never slows on rough ground; the wedge is a little quicker on a long straight.
export const TRAITS = Object.freeze({
  "kei-van": Object.freeze({ parcels: 1 }),
  rover: Object.freeze({ grass: 1 }),
  wedge: Object.freeze({ straight: 2 }),
  // Live with milestone 5's rides and pulling over (2026-11-17): passengers warm one more in the hatchback, the school
  // bus brings the return fare's friend, and a quiet moment pulled over in the camper counts as the day's care. None
  // changes how the car drives.
  hatchback: Object.freeze({ friendly: 1 }),
  "school-bus": Object.freeze({ group: 1 }),
  camper: Object.freeze({ quiet: 1 }),
});
// Every car's nickname, always shown (string key `carNick_<id>`); a trait's effect line (`carTrait_<id>`) only for
// the cars above, whose systems exist.
export const NICKNAMED = Object.freeze(["hatchback", "kei-van", "camper", "rover", "school-bus", "convertible", "wedge", "golf-cart"]);

export const itemOf = (stat, level) => CARSTAT_ITEMS.find((row) => row.stat === stat && row.level === level) || null;
export const keyOf = (stat, level) => `carstat-${stat}-${level}`;

// The player's level in each stat, from what they have bought: a level counts only with the one below it (a level 3
// bought without its level 2, from a crafted save, reads as level 1 until the 2 is there).
export function levelsOf(save) {
  const out = {};
  for (const stat of STATS) {
    let level = 1;
    while (level < TOP_LEVEL && ownsPurchase(save || {}, keyOf(stat, level + 1))) level += 1;
    out[stat] = level;
  }
  return out;
}

// The tune the map engine drives with, for the car being driven: top speed and acceleration from the Engine, the
// grass factor from the Tyres (the rover's 1 whatever its tyres), and the wedge's bonus on a long straight.
export function tuneFor(levels, carId) {
  const engine = ENGINE[clampLevel(levels?.engine)];
  const tyres = TYRES[clampLevel(levels?.tyres)];
  const trait = TRAITS[carId] || {};
  // What the map draws on the car (m3a-ground 3.1, "You see it"): the roof rack with the Boot's load (empty at 1, a
  // parcel at 2, two and a suitcase at 3), the bonnet scoop at Engine 3, chunkier tyres from Tyres 2.
  const kit = Object.freeze({ rack: clampLevel(levels?.boot), scoop: clampLevel(levels?.engine) >= 3, tyres: clampLevel(levels?.tyres) });
  return Object.freeze({ top: engine.top, accel: engine.accel, grass: trait.grass ?? tyres.grass, straight: trait.straight || 0, kit });
}

// Today's tune: what every car drives with when the layer is off.
export const PLAIN_TUNE = Object.freeze({ top: ENGINE[1].top, accel: ENGINE[1].accel, grass: TYRES[1].grass, straight: 0 });

// The fragile thing's jostle on grass, from the Tyres (src/rpg/pastimes/deliveries.js JOSTLE.grass at level 1).
export const grassJostle = (levels) => TYRES[clampLevel(levels?.tyres)].jostle;

// The parcels on a round: the Boot's, and one more in the kei van.
export function parcelsFor(levels, carId) {
  return BOOT[clampLevel(levels?.boot)] + (TRAITS[carId]?.parcels || 0);
}

function clampLevel(level) {
  const n = Math.floor(Number(level) || 1);
  return Math.max(1, Math.min(TOP_LEVEL, n));
}

// Spare parts held: every device's gained, less what the levels bought took (worked out from the purchases, so two
// devices fitting the same level offline spend its parts once, as they pay its coins once; review, 3.5), less any a
// device has used otherwise.
export function partsHeld(save) {
  const fitted = CARSTAT_ITEMS.reduce((sum, item) => sum + (ownsPurchase(save || {}, item.id) ? item.parts : 0), 0);
  return Math.max(0, heldCount(save, PART) - fitted);
}

// What fitting the next level of `stat` takes, and whether it can be fitted now:
//   { level, coins, parts, item, why } where `why` is null (it can), "top" (all done), "grade" (level 3 not open yet),
//   "parts" (too few parts) or "coins" (too few coins). `open(level)` says whether a level is open (the Unlocks table).
export function nextFit({ save, stat, balance, open = () => true }) {
  if (!STATS.includes(stat)) return null;
  const level = levelsOf(save)[stat];
  if (level >= TOP_LEVEL) return { level, coins: 0, parts: 0, item: null, why: "top" };
  const item = itemOf(stat, level + 1);
  const coins = priceOf("carstat", item.tier);
  const out = { level: level + 1, coins, parts: item.parts, item, have: partsHeld(save) };
  if (!open(level + 1)) return { ...out, why: "grade" };
  if (out.have < item.parts) return { ...out, why: "parts" };
  if (!(Number(balance) >= coins)) return { ...out, why: "coins" };
  return { ...out, why: null };
}
