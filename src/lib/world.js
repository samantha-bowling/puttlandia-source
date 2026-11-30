// The world of Puttlandia: Puttington in the middle, provinces around it, a hole at every point of interest.
//
// Everything here is worked out from data and the player's progress; nothing is random at call time, so
// every player sees the same provinces in the same places with the same holes.
//
//   - A PROVINCE is one block of the map, BLOCK metres on a side, with a Polyfork kit's own composed place
//     (its village, its harbour, its moon base) standing in the middle of it, on ground shared with its
//     neighbours. A road runs round that place,
//     and the province's holes stand beside the road.
//   - The four FOUNDING provinces and the SEASONAL one (it changes with the calendar) are open from the
//     start. FRONTIER provinces open as the player earns stars, in a fixed order.
//   - Each province has three POINTS OF INTEREST (POIs). A POI is a hole. Making par opens a harder hole
//     on the same spot (a tier), up to three; finishing a POI opens the next one in its province.
//   - The frontier NEVER REARRANGES. Built-in provinces come first, in the order below; a terrain approved
//     later (src/routes/surveyor.jsx) is appended after them, in the order it was approved. Do not reorder
//     or remove an entry: a player's stars are filed under these ids.
import { shownTitle } from "@/lib/hole-titles";
import { LAYOUTS_FOR_PAR, LAYOUT_IDS, MIN_CLUB_AVERAGE, generateHole } from "@/game/generator";
import { BAND_FOR_PAR } from "@/game/composer";
import { heroFor } from "@/game/hero-holes";
import { HEROES, LAUNCH, heroesOn } from "@/game/heroes";
import { LANDMARKS } from "@/lib/game-data/landmarks";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { createSeededRng, hashString } from "@/game/rng";
import { EXTRA_PALETTES, cleanKit, cleanMonth, hasArrived, kitChampionshipName, nextMonth } from "@/lib/province-kit";

import { SEASONAL_THEMES } from "@/lib/game-data/calendar";
import { FAIR_LOOKS, FRONTIER_LOOKS } from "@/lib/game-data/province-looks";
import { BOSS_PAR, FINISH_RANK, MAX_TIER, STARS_TO_PROMOTE, bossFinish, encoreTier, poiStars, recordEncore, recordResult, tierRecord, totalStars, unlockedTier, withWelcomed } from "@/lib/world-progress";
import { monthEnd, monthKey, seasonFor as seasonOf } from "@/lib/clock";
import { playerStats } from "@/lib/player-stats";
import { ruleStatus } from "@/lib/unlocks";
import { GREENS_PER_PROVINCE, atSameGreen, greenIdOf, greenOf } from "@/lib/green-ids";

// Polyfork's terrain grid: a hole is played on one chunk of its province's terrain.
export const CHUNK = 64;
// How much larger than life the map's scenery is drawn: places, trees, props, the town, landmarks and the
// roadside, and so the room they stand in. The car and the lanes are not scaled (the car is already drawn
// larger than life, CAR_SCALE in src/game/overworld.js), so at 2 a province's village is about the car's
// scale, not a toy box beside it. Every distance on the map below is in metres at this scale.
export const MAP_SCALE = 2;
// Metres from the middle of one province to the middle of the next (176 until 2026-11-10, when the map was drawn
// a fifth smaller so the provinces sit closer together).
export const BLOCK = 140 * MAP_SCALE;
// The map the holes were laid out on: a hole is played on the terrain under where it stood then, whatever the
// map looks like now (`chunkAt`, `terrainAt`). FROZEN: never edit, or every player's holes change.
const HOLE_BLOCK = 176 * MAP_SCALE;
// The seed every terrain chunk is generated with.
export const WORLD_SEED = 1;
// Six since version 4 (owner, 2026-11-22): 18 holes and the championship, "a full round". Places `:0` to `:2` keep
// their ids and the ground their holes are played on; `:3` to `:5` are new, a back place at each green (`greenOf`).
export const POIS_PER_PROVINCE = 6;
// Greens a province has on the map: three, each holding two places (`greenOf`, `greenIdOf`: src/lib/green-ids.js).
export { GREENS_PER_PROVINCE, atSameGreen, greenIdOf, greenOf };
// A road runs round each province's place this far outside it; a hole stands this far outside the road.
export const RING_GAP = 8 * MAP_SCALE;
export const POI_GAP = 7.5 * MAP_SCALE;
// How much further out than the holes the championship's green stands.
export const BOSS_GAP = 2 * MAP_SCALE;
// The most room a place may keep (before MAP_SCALE): its road, its greens and its championship (a green is 6 m
// across the middle) must stay inside its block, with a few metres to spare for the lanes between. A kit bigger
// than this is drawn a little smaller to fit (src/game/overworld/places.js).
export const MAX_PLACE_REACH = (BLOCK / 2 - RING_GAP - POI_GAP - BOSS_GAP - 6 - 7) / MAP_SCALE;

// --- Championships (boss holes) ---------------------------------------------------------------------------
// Every province has one championship: a long par 5 (the "championship" blueprint in src/game/generator.js)
// on its own green, opened by stars earned in that province. Its id is "<province>:boss"; it has one tier,
// and its result is filed like any hole's (src/lib/world-progress.js), so its best round says the finish.
// Stars in the province (of its 54, tiers 1 to 3 of six places) that open its championship: par on every hole (18 of
// 27 until the six places, 2026-11-24).
export const BOSS_STARS = 36;
export const bossIdOf = (provinceId) => `${provinceId}:boss`;
export const isBossId = (poiId) => /:boss$/.test(String(poiId || ""));
// Each province's championship is written for it. A province without one yet gets a general name.
const BOSS_NAMES = {
  "fondant-hills": "The Sugar Tax Audit",
  "windmill-canton": "The Annual Spin Cycle",
  "pink-beak-atoll": "The Flamingo Tribunal",
  "lunar-dairy": "The Full Moon Milk Run",
  "cinder-parish": "The Hot Coals Inquiry",
  "marshmallow-lakes": "The Campfire Licensing Board",
  "soggy-bottom": "The Damp Paperwork Review",
  "tumbleweed-territory": "The Dry Spell Assessment",
  "far-shore": "The Outer Edge Inspection",
  "midnight-shire": "The Midnight Recount",
  "blossom-prefecture": "The Petal Count",
  "tall-timbers": "The Timber Permit Hearing",
  "upper-air": "The Hot Air Hearing",
  "grand-bleachers": "The Season Ticket Appeal",
  "chrome-commons": "The Timetable Revision",
};
// A season's festival keeps its championship from year to year: filed by the season, not the year.
const SEASON_BOSS_NAMES = {
  harvest: "The Prize Marrow Judging",
  frost: "The Icicle Inspection",
  blossom: "The Best in Bloom Panel",
  summer: "The Sandcastle Planning Appeal",
};
const GENERAL_BOSS_NAMES = ["The Grand Hearing", "The Final Audit", "The Full Inquiry", "The Long Session", "The Closing Arguments"];
export function bossNameOf(provinceId) {
  const season = /^([a-z]+)-fair-\d{4}$/.exec(String(provinceId || ""));
  if (season && SEASON_BOSS_NAMES[season[1]]) return SEASON_BOSS_NAMES[season[1]];
  return BOSS_NAMES[provinceId] || GENERAL_BOSS_NAMES[hashString(`${provinceId}|boss`) % GENERAL_BOSS_NAMES.length];
}

// A slot is a block's place on the map: sx east, sz south, Puttington at 0, 0.
export function slotCentre(slot) {
  return { x: slot.sx * BLOCK, z: slot.sz * BLOCK };
}

export const HUB = {
  id: "puttington",
  name: "Puttington",
  // The terrain Puttington's holes would be played on; listed so the surveyor's office never offers it.
  terrain: "neighborhood-pathways-terrain-3dfd16",
  slot: { sx: 0, sz: 0 },
  setting: "lawn",
  // Metres from the fountain to the backs of the buildings, and to the road round the town.
  reach: 25 * MAP_SCALE,
  ring: 25 * MAP_SCALE + RING_GAP,
  color: "#8FCB6B",
};

// What stands in the middle of a province: the Polyfork kit its terrain belongs to, built as the place the
// kit was composed as (src/game/overworld.js asks Polyfork's own kit builder for it).
//   setting   "lawn": the kit stands on a slab of its own grass.
//             "lagoon": the kit comes with its own ground and water (it was composed as an island or a shore).
//             Either way the place stands on the map's shared ground: a lagoon kit's ground is taken into the
//             map and its sea is taken out, so no province is an island (src/game/overworld.js).
//   reach     metres from the middle of the province that are kept clear for it. A place bigger than that is
//             scaled down to fit, so a wrong number here costs a little size, never an overlap.
//   skip      parts of the kit's composition to leave out (its own sheet of sea, where ours does the job).
// Measured from the kits as published; a terrain that is not listed gets DEFAULT_PLACE.
const DEFAULT_PLACE = { setting: "lagoon", reach: 64 };
const PLACES = {
  "medieval-village-terrain-60051b": { kit: "medieval-village-kit-ca0b43", setting: "lawn", reach: 26 },
  "countryside-railway-terrain-421c5b": { kit: "countryside-railway-9b4c57", setting: "lagoon", reach: 64 },
  "pirate-cove-terrain-de4636": { kit: "pirate-cove-2ebea4", setting: "lagoon", reach: 42, skip: ["water-blob"] },
  "space-base-terrain-9fab7d": { kit: "space-base-kit-cf65de", setting: "lagoon", reach: 64 },
  "dragons-lair-terrain-26fac6": { kit: "dragons-lair-dark-dragon-782570", setting: "lagoon", reach: 64 },
  "campground-lake-terrain-b5f899": { kit: "campground-lake-ad32b0", setting: "lagoon", reach: 64 },
  "coral-reef-terrain-282969": { kit: "coral-reef-a7128a", setting: "lagoon", reach: 40 },
  "frontier-town-terrain-3fdd03": { kit: "frontier-town-a0085b", setting: "lagoon", reach: 64 },
  "easter-island-rapa-nui-584f21": { kit: "easter-island-rapa-nui-368e86", setting: "lagoon", reach: 64 },
  "halloween-night-terrain-e0482b": { kit: "halloween-night-46ade4", setting: "lagoon", reach: 64 },
  "medieval-japan-terrain-1e0bee": { kit: "medieval-japan-cb01ad", setting: "lagoon", reach: 64 },
  "nature-forest-terrain-0e61f0": { kit: "nature-forest-kit-f29d6a", setting: "lagoon", reach: 40 },
  "steampunk-farm-terrain-98cb8a": { kit: "salvage-commons-d0be9f", setting: "lagoon", reach: 64 },
  "stadium-terrain-a09f73": { kit: "stadium-5db167", setting: "lagoon", reach: 64 },
  "chrome-arcology-transit-terrain-6425be": { kit: "chrome-arcology-transit-kit-87a0e1", setting: "lagoon", reach: 64 },
};
// The season's fair is Polyfork's farm, dressed for the time of year.
const FAIR_PLACE = { kit: "cozy-farm-cc979f", setting: "lawn", reach: 33 };

// LANDMARKS are given in metres at the old, smaller map scale; the map draws them MAP_SCALE larger.
// How much larger than its spec each landmark is drawn on the map (owner, 2026-11-11: "a bit more exaggerated, so
// they can be seen more prominently on the world map"), and how much more ground it keeps for it. The map only:
// a hole's set piece is the spec's own size (src/game/hole/models.js).
export const LANDMARK_BOOST = 1.4;
const LANDMARK_ROOM = 1.25;
function scaledLandmark(spec) {
  if (!spec) return null;
  const k = MAP_SCALE * LANDMARK_BOOST;
  const out = { ...spec, radius: (spec.radius || 6) * MAP_SCALE * LANDMARK_ROOM };
  for (const key of ["height", "width", "pond", "lift"]) if (spec[key]) out[key] = spec[key] * k;
  if (spec.pedestal) out.pedestal = { h: spec.pedestal.h * k, r: spec.pedestal.r * k };
  if (spec.bob) out.bob = { ...spec.bob, amp: spec.bob.amp * k };
  return out;
}

const themeById = (id) => SEASONAL_THEMES.find((theme) => theme.id === id);

// The four provinces the nation was founded with. Their looks are the game's original four themes.
// Each founding province is drawn on the map as its own district (`onMap`), so it keeps its own room there:
//   mapReach   metres (before MAP_SCALE) kept clear for the district: its coast and a little sand, as
//              src/game/district-map.js works it out. Written here so this module (on almost every page) does not
//              load the districts' data; tests/district-map.test.js fails if it ever differs from the district.
//   holeReach  the room its kit had, which is where its holes stood: they are still played on the terrain
//              under there (`chunkAt`), so a player's holes never change. FROZEN: never edit.
const FOUNDING = [
  { id: "fondant-hills", ground: "#9CC76A", themeId: "candyland-duchy", terrain: "medieval-village-terrain-60051b", slot: { sx: -1, sz: -1 }, mapReach: 33, holeReach: 26 },
  { id: "windmill-canton", ground: "#B4C768", themeId: "clockwork-windmills", terrain: "countryside-railway-terrain-421c5b", slot: { sx: 1, sz: -1 }, mapReach: 33, holeReach: 64 },
  { id: "pink-beak-atoll", ground: "#E9D49A", themeId: "flamingo-lagoon", terrain: "pirate-cove-terrain-de4636", terrainParams: { colorway: "turquoise-bay" }, slot: { sx: -1, sz: 0 }, mapReach: 35, holeReach: 42 },
  { id: "lunar-dairy", ground: "#C9A58A", themeId: "moon-cheese-links", terrain: "space-base-terrain-9fab7d", slot: { sx: 1, sz: 0 }, mapReach: 32, holeReach: 64 },
];
// Approved terrain drawn on the map as its own district (owner, 2026-11-23: a hand-made district for every province
// to come): its room there (`mapReach`, as FRONTIER's below) and the colour of its country, by province id. The
// terrain lines themselves (src/lib/approved-terrain.js) are never edited; a terrain not listed here keeps its kit's
// room and the default country. Its holes keep the ground they were laid out on (`holeSlot`), whatever is here.
export const APPROVED_MAPS = Object.freeze({
  "x-airport-terrain-0871f3": { mapReach: 40, ground: "#9DC66A" },
  "x-chronos-hearth-terrain-764465": { mapReach: 36, ground: "#A89A6A" },
  "x-christmas-village-terrain-662c58": { mapReach: 36, ground: "#EAF0F3" },
  "x-countryside-railway-terrain-421c5b": { mapReach: 37, ground: "#9BB36A" },
  "x-medieval-village-terrain-60051b": { mapReach: 32, ground: "#D9B25F" },
});

// The room a province keeps on the map, in metres before MAP_SCALE: its own (`mapReach`), or its place's.
export const mapReachOf = (provinceId) => {
  const fair = /^([a-z]+)-fair-\d{4}$/.exec(String(provinceId || ""));
  if (fair) return SEASONS.find((season) => season.key === fair[1])?.mapReach ?? null;
  if (Object.hasOwn(APPROVED_MAPS, String(provinceId || ""))) return APPROVED_MAPS[provinceId].mapReach;
  return [...FOUNDING, ...FRONTIER].find((spec) => spec.id === provinceId)?.mapReach ?? null;
};

// The frontier. APPEND ONLY: a province's place in this list is what its holes are made from (the ground under them,
// `frontierSlot(k)` at the old HOLE_BLOCK, and the par they are asked for, `depth` k + 1), so it never changes. A
// province drawn on the map as its own district carries its `mapReach` (as FOUNDING's do, above); its holes keep its
// kit's room (`holeReach` is never needed: it was never moved).
//
// The province calendar (owner, 2026-11-20; docs/monthly-provinces.md): three built-ins are open at launch, by stars
// or papers (`arrives` absent), and the other eight arrive one a month at the Border Crossing (`arrives`, "YYYY-MM",
// from 00:00 UTC on the 1st). Where a province stands on the map and what it costs come from the order the frontier
// fills in (`frontierRanks`: launch provinces first, then by month), not from this list. Months are never moved once
// a province has arrived; one not yet arrived may be moved by editing its month.
const FRONTIER = [
  { id: "cinder-parish", mapReach: 33, ground: "#B7A08C", terrain: "dragons-lair-terrain-26fac6", ...FRONTIER_LOOKS["cinder-parish"] },
  { id: "marshmallow-lakes", arrives: "2027-06", mapReach: 32, ground: "#9FC27A", terrain: "campground-lake-terrain-b5f899", ...FRONTIER_LOOKS["marshmallow-lakes"] },
  { id: "soggy-bottom", arrives: "2027-07", mapReach: 32, ground: "#E3D3A4", terrain: "coral-reef-terrain-282969", ...FRONTIER_LOOKS["soggy-bottom"] },
  { id: "tumbleweed-territory", mapReach: 32, ground: "#D9BE8C", terrain: "frontier-town-terrain-3fdd03", ...FRONTIER_LOOKS["tumbleweed-territory"] },
  { id: "far-shore", arrives: "2027-03", mapReach: 32, ground: "#A9B86A", terrain: "easter-island-rapa-nui-584f21", ...FRONTIER_LOOKS["far-shore"] },
  { id: "midnight-shire", arrives: "2027-10", mapReach: 32, ground: "#8FA066", terrain: "halloween-night-terrain-e0482b", ...FRONTIER_LOOKS["midnight-shire"] },
  { id: "blossom-prefecture", arrives: "2027-04", mapReach: 32, ground: "#A9C98A", terrain: "medieval-japan-terrain-1e0bee", ...FRONTIER_LOOKS["blossom-prefecture"] },
  { id: "tall-timbers", arrives: "2026-12", mapReach: 32, ground: "#7FB56A", terrain: "nature-forest-terrain-0e61f0", ...FRONTIER_LOOKS["tall-timbers"] },
  { id: "upper-air", mapReach: 32, ground: "#A6CF8C", terrain: "steampunk-farm-terrain-98cb8a", ...FRONTIER_LOOKS["upper-air"] },
  { id: "grand-bleachers", arrives: "2027-02", mapReach: 32, ground: "#8CC873", terrain: "stadium-terrain-a09f73", ...FRONTIER_LOOKS["grand-bleachers"] },
  { id: "chrome-commons", arrives: "2027-01", mapReach: 32, ground: "#C9D3DC", terrain: "chrome-arcology-transit-terrain-6425be", ...FRONTIER_LOOKS["chrome-commons"] },
];

// Terrain the Crown has looked at and turned down. The surveyor's office never offers these again.
export const DECLINED_TERRAINS = ["world-war-ii-terrain-df5f03", "d-a-de-muertos-a1cedd"];

// The seasonal province: one block north of Puttington whose fair changes with the calendar. On the map it
// is the farm in that season's colours, or the season's own fair drawn as itself once it has one (`mapReach`, as
// FOUNDING's; src/game/district-layout.js FAIRS); its holes are played on the terrain named here, are new every
// year, and their stars are kept. Its holes keep the farm's room (`holeReach` is never needed: never moved).
const SEASONS = [
  { key: "harvest", mapReach: 33, ground: "#C8B25A", farm: "autumn", months: [9, 10, 11], terrain: "nature-forest-terrain-0e61f0", ...FAIR_LOOKS.harvest },
  { key: "frost", mapReach: 33, ground: "#E6EDF1", farm: "winter", months: [12, 1, 2], terrain: "campground-lake-terrain-b5f899", ...FAIR_LOOKS.frost },
  { key: "blossom", mapReach: 33, ground: "#A8D48A", farm: "spring", months: [3, 4, 5], terrain: "medieval-village-terrain-60051b", ...FAIR_LOOKS.blossom },
  { key: "summer", mapReach: 33, ground: "#B8D46A", farm: "summer", months: [6, 7, 8], terrain: "pirate-cove-terrain-de4636", terrainParams: { colorway: "sun-bleached" }, ...FAIR_LOOKS.summer },
];
const SEASON_SLOT = { sx: 0, sz: -1 };

// Looks for provinces made from terrain approved after launch, dealt in turn.

export const BUILT_IN_FRONTIER = FRONTIER.length;

// Every terrain the game already uses or has declined: what a newly published one is compared against.
export function knownTerrainIds() {
  return [HUB.terrain, ...FOUNDING.map((p) => p.terrain), ...FRONTIER.map((p) => p.terrain), ...SEASONS.map((s) => s.terrain), ...DECLINED_TERRAINS];
}

// Stars needed to open the r-th frontier province in the order the frontier fills in (0 is the first). The three
// launch provinces ask for replays (owner, 2026-11-20): 60 is about par on every founding and fair hole, 120 means
// second tiers and some birdies, 180 is three in five of every star there (the founding four and the fair hold 300).
// Each after them asks STAR_STEP more. Doubled with the six places (owner, 2026-11-22; 30, 60, 90 and 12 before), so
// each still means what it meant.
const LAUNCH_STARS = [60, 120, 180];
const STAR_STEP = 24;
export function unlockStars(r) {
  const rank = Math.max(0, Math.floor(Number(r)) || 0);
  return rank < LAUNCH_STARS.length ? LAUNCH_STARS[rank] : LAUNCH_STARS[LAUNCH_STARS.length - 1] + STAR_STEP * (rank - LAUNCH_STARS.length + 1);
}

// The month a built-in frontier province arrives ("YYYY-MM"), or null for one open from the start (and for anything
// else). An approved terrain's month is on its own line (`releases`); `extras` are those lines.
export function provinceArrival(provinceId, extras = []) {
  const id = String(provinceId || "");
  const spec = FRONTIER.find((entry) => entry.id === id);
  if (spec) return cleanMonth(spec.arrives);
  const line = (Array.isArray(extras) ? extras : []).find((entry) => entry && `x-${entry.assetId}` === id);
  return line ? cleanMonth(line.releases) : null;
}

// Whether a player may be in a province at all on `now`: no for a built-in frontier province whose month has not
// come, unless it is already theirs (kept from the beta: `kept`), and no for any fair but the season's. A link straight to its district (or
// anything else that names it) must not let them in before then: its lake, its people and its hero lines arrive with
// it. Approved terrain is not in the world before its month at all, but a hand-made district of its own exists from
// the day it is written (owner, 2026-11-23), so its month is held the same way. Anything else (a founding province,
// the fair, one already arrived) is up to its own gates.
export function provinceHereFor(provinceId, progress, now = new Date()) {
  const id = String(provinceId || "");
  // A season's fair is there only in its own season: the fair on now, not last year's or the next one's (a link to
  // any other season's or year's field would open it, since every season's is hand-made).
  if (/^[a-z]+-fair-\d{4}$/.test(id)) {
    const season = seasonFor(now);
    return id === `${season.key}-fair-${season.year}`;
  }
  const spec = FRONTIER.find((entry) => entry.id === id);
  const line = spec ? null : APPROVED_TERRAIN.find((entry) => `x-${entry.assetId}` === id);
  const month = cleanMonth(spec ? spec.arrives : line?.releases);
  if (!month || hasArrived(month, now)) return true;
  return Boolean(progress?.kept?.ids?.includes(id));
}

// The months built-in provinces arrive in, for the surveyor's office and the desk's calendar: [{ id, name, month }].
export function builtInArrivals() {
  return FRONTIER.filter((spec) => cleanMonth(spec.arrives)).map((spec) => ({ id: spec.id, name: spec.name, month: cleanMonth(spec.arrives) }));
}

// Every province that arrives at the Border Crossing in a month of its own, built-in or approved, by month (ties: the
// built-in first, then the list's order): [{ id, key, name, month, championship, builtIn }]. `key` is what a record
// kept on the device names it by (an approved line's asset id, as before; a built-in's own id). ONE list for
// everything that tells of an arrival: the Gazette, the town's talk, the Legation, the arrival stamps.
export function arrivalLines(extras = []) {
  const out = FRONTIER.map((spec, k) => ({ spec, k }))
    .filter(({ spec }) => cleanMonth(spec.arrives))
    .map(({ spec, k }) => ({ id: spec.id, key: spec.id, name: spec.name, month: cleanMonth(spec.arrives), championship: bossNameOf(spec.id), builtIn: true, order: k }));
  cleanExtras(extras).forEach((entry, i) => {
    const month = cleanMonth(entry.releases);
    if (!month) return;
    const name = String(entry.name || entry.title || "").replace(/\s+terrain$/i, "").slice(0, 40);
    out.push({ id: `x-${entry.assetId}`, key: entry.assetId, name, month, championship: kitChampionshipName(cleanKit(entry.deal)) || bossNameOf(`x-${entry.assetId}`), builtIn: false, order: BUILT_IN_FRONTIER + i });
  });
  return out.sort((a, b) => a.month.localeCompare(b.month) || a.order - b.order).map(({ order, ...line }) => line);
}

// The order the frontier fills in: the launch provinces first, in the list's order, then everything with a month, by
// month (ties: the list's order), then approved terrain with no month (a line from before months: none exist, and
// the surveyor's office always gives one now; such a line would move back one block for each line with a month after
// it). Returns Map(id -> rank). A province's rank can change only while it has not arrived, because a month is only
// ever given that has not come yet (src/lib/province-kit.js `nextFreeMonth`) and the desk will not hand out a line
// whose month has passed without it (src/lib/desk.js `deskDecisions`): such a line would rank ahead of provinces
// already settled and move them.
// How many approved lines the frontier had when the beta's kept provinces last had their blocks drawn (Gate Seven,
// Last Tuesday and Mistletoe Flats, 2026-11-23). FROZEN: see `keptRanks` in allProvinces.
export const KEPT_MAP_LINES = 3;

export function frontierRanks(extras = []) {
  const rows = FRONTIER.map((spec, k) => ({ id: spec.id, k, month: cleanMonth(spec.arrives), group: cleanMonth(spec.arrives) ? 2 : 0 }));
  cleanExtras(extras).forEach((entry, i) => {
    const month = cleanMonth(entry.releases);
    rows.push({ id: `x-${entry.assetId}`, k: BUILT_IN_FRONTIER + i, month, group: month ? 2 : 3 });
  });
  rows.sort((a, b) => a.group - b.group || (a.month && b.month ? a.month.localeCompare(b.month) : 0) || a.k - b.k);
  return new Map(rows.map((row, rank) => [row.id, rank]));
}

// Where the k-th frontier province goes: the three free blocks south of Puttington first, then outward ring
// by ring. Each ring starts due north and goes round clockwise, so every block is next door to one that
// opened before it: there is always somewhere for its road to come from.
export function frontierSlot(k) {
  // The Border Crossing's block is never the frontier's: every slot from there on moves one along.
  const raw = rawFrontierSlot(k);
  const border = BORDER_INDEX ?? (BORDER_INDEX = findBorderIndex());
  return k >= border ? rawFrontierSlot(k + 1) : raw;
}

// The Border Crossing: the block west of Pink-Beak Atoll where each month's new province arrives and spends
// its first month (docs/monthly-provinces.md). Open to everyone, never a toll gate, never the frontier's.
export const BORDER_SLOT = Object.freeze({ sx: -2, sz: 0 });
let BORDER_INDEX = null;
function findBorderIndex() {
  for (let k = 0; k < 400; k++) {
    const slot = rawFrontierSlot(k);
    if (slot.sx === BORDER_SLOT.sx && slot.sz === BORDER_SLOT.sz) return k;
  }
  return Infinity;
}

function rawFrontierSlot(k) {
  const first = [
    { sx: -1, sz: 1 },
    { sx: 0, sz: 1 },
    { sx: 1, sz: 1 },
  ];
  if (k < first.length) return first[k];
  let index = k - first.length;
  for (let ring = 2; ring < 40; ring++) {
    const side = ring * 2;
    if (index >= side * 4) {
      index -= side * 4;
      continue;
    }
    // Along the top from due north to the north-east corner, down the east side, back along the bottom, up
    // the west side, and along the top again to the block before the one it started on.
    if (index <= ring) return { sx: index, sz: -ring };
    index -= ring;
    if (index <= side) return { sx: ring, sz: -ring + index };
    index -= side;
    if (index <= side) return { sx: ring - index, sz: ring };
    index -= side;
    if (index <= side) return { sx: -ring, sz: ring - index };
    index -= side;
    return { sx: -ring + index, sz: -ring };
  }
  return { sx: 40, sz: 40 };
}

// Which fair is on, for a date. Winter belongs to the year its December is in.
export function seasonFor(now = new Date()) {
  const { key, year, ends } = seasonOf(now);
  return { ...SEASONS.find((entry) => entry.key === key), year, ends };
}

// Where a province's three holes stand: beside the road round its place, on three of the four diagonals
// (the roads to the neighbours leave north, south, east and west, so a diagonal is never in a road's way).
const DIAGONALS = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
function poiSpots(provinceId, centre, ring) {
  const h = hashString(`${provinceId}|spots`);
  const skip = h % 4;
  const order = DIAGONALS.filter((_, i) => i !== skip);
  // Start from a different corner in different provinces.
  const turn = (h >>> 3) % 3;
  const radius = ring + POI_GAP;
  return [0, 1, 2].map((i) => {
    const bearing = order[(i + turn) % 3];
    return { x: centre.x + Math.cos(bearing) * radius, z: centre.z + Math.sin(bearing) * radius, bearing };
  });
}

// A province's six places (version 4, owner 2026-11-24: "two holes per green"). The map keeps its three greens where
// they have always stood (`poiSpots`), and each holds two places, a front and a back: place i and place i + 3, as a
// course's front nine and back nine share its greens. So no green, road, lane, water, bridge or stop on the map moves
// (the waters review: "the nation's waters stay where they are"). A back place's hole is played on ground of its own,
// a little beyond its green on the map the holes were laid out on (`backGround`), so the two holes at one green do not
// share a backdrop. FROZEN once released: the ground a hole is played on never moves.
const BACK_STEP = 11 * MAP_SCALE;
function backGround(provinceId, centre, ring) {
  const radius = ring + POI_GAP + BACK_STEP;
  return poiSpots(provinceId, centre, ring).map((spot) => ({ x: centre.x + Math.cos(spot.bearing) * radius, z: centre.z + Math.sin(spot.bearing) * radius }));
}
// The green a place stands at: its own for the front three, the one it shares for the back three (`greenOf`, in
// src/lib/green-ids.js with `greenIdOf`, the map's id for a place's green).
const sixOf = (three) => [...three, ...three];

// The championship stands on the fourth diagonal, the one the three holes leave free, a little further out.
function bossSpot(provinceId, centre, ring) {
  const bearing = DIAGONALS[hashString(`${provinceId}|spots`) % 4];
  const radius = ring + POI_GAP + BOSS_GAP;
  return { x: centre.x + Math.cos(bearing) * radius, z: centre.z + Math.sin(bearing) * radius, bearing };
}

function buildProvince(spec) {
  const centre = slotCentre(spec.slot);
  const theme = {
    id: spec.themeId || spec.id,
    name: spec.name,
    shortName: spec.shortName,
    icon: spec.icon,
    turfColor: spec.turfColor,
    wallColor: spec.wallColor,
    floorColor: spec.floorColor,
    accentColor: spec.accentColor,
    ...(spec.flagColor ? { flagColor: spec.flagColor } : {}),
  };
  const place = spec.place || { ...DEFAULT_PLACE, ...(PLACES[spec.terrain] || (spec.kit ? { kit: spec.kit } : {})) };
  // `reach` in PLACES is measured at the kit's own size; the map draws it MAP_SCALE times larger.
  const reach = Math.min(spec.mapReach ?? place.reach, MAX_PLACE_REACH) * MAP_SCALE;
  const ring = reach + RING_GAP;
  // Where its holes stood when they were laid out (HOLE_BLOCK, and its kit's room or the frozen `holeReach`; a
  // visiting province's where it will settle): they are played on the terrain under there, always.
  // A frontier province's is its place in the frontier list (`holeSlot`), wherever the calendar puts it on the map.
  const holeSlot = spec.holeSlot || spec.homeSlot || spec.slot;
  const holeCentre = { x: holeSlot.sx * HOLE_BLOCK, z: holeSlot.sz * HOLE_BLOCK };
  const holeRing = (spec.holeReach ?? place.reach) * MAP_SCALE + RING_GAP;
  // The front three places' ground is FROZEN where it was (poiSpots); the back three's is its own (backGround).
  const chunkSpots = [...poiSpots(spec.id, holeCentre, holeRing), ...backGround(spec.id, holeCentre, holeRing)];
  const chunkBoss = bossSpot(spec.id, holeCentre, holeRing);
  // A province visiting the Border Crossing: where its holes will stand once it settles.
  const homeCentre = spec.homeSlot ? slotCentre(spec.homeSlot) : null;
  const homeSpots = homeCentre ? sixOf(poiSpots(spec.id, homeCentre, ring)) : null;
  const homeBoss = homeCentre ? bossSpot(spec.id, homeCentre, ring) : undefined;
  return {
    id: spec.id,
    kind: spec.kind,
    name: spec.name,
    shortName: spec.shortName,
    icon: spec.icon,
    // The terrain its holes are played on, and the place that stands on the map.
    terrain: spec.terrain,
    terrainParams: spec.terrainParams || {},
    // The colour of its country on the map.
    ground: spec.ground || "#A3CC78",
    kit: place.kit || null,
    kitParams: place.params || {},
    kitSkip: place.skip || [],
    setting: place.setting,
    reach,
    ring,
    slot: spec.slot,
    centre,
    theme,
    unlockStars: spec.unlockStars || 0,
    // A frontier province: where it comes in the order the frontier fills in, how deep its holes are (from its place
    // in the frontier list, so they never change), the month it arrives ("YYYY-MM", or null when it was there from
    // the start) and whether that month has come.
    ...(spec.kind === "frontier" ? { rank: spec.rank, depth: spec.depth, arrives: spec.arrives || null, arrived: spec.arrived !== false } : {}),
    ends: spec.ends || null,
    landmark: scaledLandmark(LANDMARKS[spec.id] || LANDMARKS[spec.themeId] || null),
    visiting: Boolean(spec.visiting),
    pois: sixOf(poiSpots(spec.id, centre, ring)).map((spot, index) => ({ id: `${spec.id}:${index}`, provinceId: spec.id, index, x: spot.x, z: spot.z, bearing: spot.bearing, home: homeSpots?.[index], chunkAt: { x: chunkSpots[index].x, z: chunkSpots[index].z }, ...(index >= 3 ? { sharesGreen: `${spec.id}:${greenOf(index)}` } : {}) })),
    boss: { id: bossIdOf(spec.id), provinceId: spec.id, index: POIS_PER_PROVINCE, boss: true, name: shownTitle(spec.bossName || bossNameOf(spec.id)), bookName: spec.bossName || bossNameOf(spec.id), ...bossSpot(spec.id, centre, ring), home: homeBoss, chunkAt: { x: chunkBoss.x, z: chunkBoss.z } },
  };
}

// Terrain approved after launch, as the server stores it: [{ assetId, kit?, title, name?, slotIndex }].
// A line's retune: plain knob values only (numbers, booleans, short words), or null.
function retuneOf(entry) {
  const raw = entry && entry.retune;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const [key, value] of Object.entries(raw).slice(0, 20)) {
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,30}$/.test(key)) continue;
    if ((typeof value === "number" && Number.isFinite(value)) || typeof value === "boolean" || (typeof value === "string" && /^[a-z0-9-]{1,40}$/.test(value))) out[key] = value;
  }
  return Object.keys(out).length ? out : null;
}

function cleanExtras(extras) {
  if (!Array.isArray(extras)) return [];
  const known = new Set(knownTerrainIds());
  const seen = new Set();
  return extras
    // A terrain already in the world is taken again only retuned (`retune`: its knobs, set once), so it reads as
    // somewhere else (The Lost Property and Sweater Weather, owner 2026-11-24).
    .filter((entry) => entry && typeof entry.assetId === "string" && /^[a-z0-9-]{3,80}$/.test(entry.assetId) && (!known.has(entry.assetId) || retuneOf(entry)))
    .filter((entry) => (seen.has(entry.assetId) ? false : seen.add(entry.assetId)))
    .sort((a, b) => (Number(a.slotIndex) || 0) - (Number(b.slotIndex) || 0) || a.assetId.localeCompare(b.assetId))
    .slice(0, 200);
}

// Every province there is, in a fixed order: founding, the season's fair, then the frontier.
export function allProvinces({ now = new Date(), extras = [] } = {}) {
  const list = [];
  for (const spec of FOUNDING) {
    const theme = themeById(spec.themeId);
    list.push(buildProvince({ ...spec, kind: "founding", name: theme.name, shortName: theme.shortName, icon: theme.icon, turfColor: theme.turfColor, wallColor: theme.wallColor, floorColor: theme.floorColor, accentColor: theme.accentColor, flagColor: theme.flagColor }));
  }
  const season = seasonFor(now);
  list.push(
    buildProvince({
      ...season,
      id: `${season.key}-fair-${season.year}`,
      themeId: `${season.key}-fair`,
      kind: "season",
      slot: SEASON_SLOT,
      ends: season.ends,
      place: { ...FAIR_PLACE, params: { season: season.farm } },
    })
  );
  // The frontier, in the list's order (things that count provinces in order, such as the chapters' part numbers, read
  // it so). Each one's block on the map and its price come from its rank, the order the frontier fills in; its holes
  // from its place in the list (`holeSlot`, `depth`), so the calendar never changes a hole.
  const ranks = frontierRanks(extras);
  // A built-in not yet arrived is on the map only for a beta player who kept it, and stays on the block it had when
  // the beta ended (owner, 2026-11-24): the frontier as it stood with the first approved lines, so a line approved
  // later for an earlier month never moves it. From its month it goes by its rank like everyone's.
  const keptRanks = frontierRanks(cleanExtras(extras).slice(0, KEPT_MAP_LINES));
  // The Border Crossing holds one province a month. The surveyor's office never gives a month twice
  // (`nextFreeMonth`), and a test holds the calendar to it; should two ever share one, the built-in (then the earlier
  // in the list) visits and the other settles straight onto the frontier.
  const atBorder = new Set();
  FRONTIER.forEach((spec, k) => {
    const rank = ranks.get(spec.id);
    const month = cleanMonth(spec.arrives);
    // A built-in province not yet arrived stays in the list, so anything can still find it by id (its district, its
    // holes, the hole book), but it is nowhere on the map and nobody can open it (worldState).
    const arrived = hasArrived(month, now);
    const visiting = Boolean(month) && arrived && !hasArrived(nextMonth(month), now) && !atBorder.has(month);
    if (visiting) atBorder.add(month);
    list.push(
      buildProvince({
        ...spec,
        kind: "frontier",
        rank,
        depth: k + 1,
        arrives: month,
        arrived,
        slot: visiting ? BORDER_SLOT : frontierSlot(arrived ? rank : keptRanks.get(spec.id)),
        holeSlot: frontierSlot(k),
        ...(visiting ? { homeSlot: frontierSlot(rank), visiting, ends: monthEnd(month) } : {}),
        unlockStars: unlockStars(rank),
      })
    );
  });
  cleanExtras(extras).forEach((entry, i) => {
    // A province queued for a later month is not in the world yet. Its holes are fixed by its place in the list all
    // the same (the queue only ever grows at the end), so nothing changes when it arrives.
    if (!hasArrived(entry.releases, now)) return;
    const k = BUILT_IN_FRONTIER + i;
    const rank = ranks.get(`x-${entry.assetId}`);
    // Its first month, it stands at the Border Crossing, open to everyone; then it settles in its own block.
    const month = cleanMonth(entry.releases);
    const visiting = Boolean(month) && !hasArrived(nextMonth(month), now) && !atBorder.has(month);
    if (visiting) atBorder.add(month);
    const deal = cleanKit(entry.deal);
    const title = String(entry.name || entry.title || "New Province").replace(/\s+terrain$/i, "").slice(0, 40);
    list.push(
      buildProvince({
        id: `x-${entry.assetId}`,
        kind: "frontier",
        name: title,
        shortName: title.length > 18 ? `${title.slice(0, 17)}.` : title,
        icon: "flag",
        terrain: entry.assetId,
        // A retuned terrain's knobs: its holes and its map are played on them from the day it arrives.
        ...(retuneOf(entry) ? { terrainParams: retuneOf(entry) } : {}),
        kit: typeof entry.kit === "string" && /^[a-z0-9-]{3,80}$/.test(entry.kit) ? entry.kit : null,
        rank,
        depth: k + 1,
        arrives: month,
        arrived: true,
        slot: visiting ? BORDER_SLOT : frontierSlot(rank),
        // Where it settles on the map, and the ground its holes are played on from the day it arrives (its place in
        // the list), so they never change when it moves.
        homeSlot: frontierSlot(rank),
        holeSlot: frontierSlot(k),
        visiting,
        ends: visiting ? monthEnd(month) : null, // "Here until 30 November"
        unlockStars: unlockStars(rank),
        // Its championship's name, from the kit dealt at approval (src/lib/province-kit.js).
        bossName: kitChampionshipName(deal) || undefined,
        ...EXTRA_PALETTES[i % EXTRA_PALETTES.length],
        // Drawn on the map as its own district: its room and its country's colour.
        ...(Object.hasOwn(APPROVED_MAPS, `x-${entry.assetId}`) ? APPROVED_MAPS[`x-${entry.assetId}`] : {}),
      })
    );
  });
  linkRoads(list);
  return list;
}

// Every province's road comes from a neighbour that is open whenever it is: Puttington, a founding province,
// the fair, or a frontier province that opens before it. `parent` is that neighbour's id.
function linkRoads(list) {
  const at = new Map(list.map((province, index) => [`${province.slot.sx},${province.slot.sz}`, { province, index }]));
  list.forEach((province, index) => {
    const { sx, sz } = province.slot;
    let best = null;
    for (const [dx, dz] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const nx = sx + dx;
      const nz = sz + dz;
      const distance = Math.abs(nx) + Math.abs(nz);
      if (distance === 0) {
        best = { id: HUB.id, distance, index: -1 };
        break;
      }
      const neighbour = at.get(`${nx},${nz}`);
      // (A neighbour not yet arrived still counts: the frontier arrives in rank order, so one that fills in before
      // this province is there by the time it is.)
      if (!neighbour || neighbour.province.visiting) continue;
      const alwaysOpen = neighbour.province.kind !== "frontier";
      // A visitor's road comes only from a neighbour that is always open (Pink-Beak Atoll).
      if (province.visiting && !alwaysOpen) continue;
      // A frontier province's road comes from one that fills in before it (its rank; the list's order is not the
      // map's since the province calendar).
      const order = (p, i) => (p.kind === "frontier" && Number.isInteger(p.rank) ? 1000 + p.rank : i);
      if (!alwaysOpen && !(province.kind === "frontier" && order(neighbour.province, neighbour.index) < order(province, index))) continue;
      const rank = order(neighbour.province, neighbour.index);
      if (!best || distance < best.distance || (distance === best.distance && rank < best.index)) best = { id: neighbour.province.id, distance, index: rank };
    }
    province.parent = best ? best.id : HUB.id;
  });
}

// The founding province whose colours a theme is (the daily, weekly and remix holes are dressed as this
// week's province), or null. A hole in one there counts as one in that province.
export function provinceForTheme(themeId) {
  return FOUNDING.find((spec) => spec.themeId === themeId)?.id || null;
}

// A province's short name from its id alone, for a record kept long after the season or the session that
// made it: founding and frontier provinces by their spec, any year's fair by its season. Null if unknown.
export function provinceShortName(provinceId) {
  const id = String(provinceId || "");
  const founding = FOUNDING.find((spec) => spec.id === id);
  if (founding) return themeById(founding.themeId)?.shortName || null;
  const frontier = FRONTIER.find((spec) => spec.id === id);
  if (frontier) return frontier.shortName;
  const fair = /^([a-z]+)-fair-\d{4}$/.exec(id);
  if (fair) return SEASONS.find((season) => season.key === fair[1])?.shortName || null;
  // An approved terrain's province, by its line's name, as allProvinces shortens it (whether or not it has arrived).
  const line = APPROVED_TERRAIN.find((entry) => `x-${entry.assetId}` === id);
  if (line) {
    const title = String(line.name || line.title || "").replace(/\s+terrain$/i, "").slice(0, 40);
    return title ? (title.length > 18 ? `${title.slice(0, 17)}.` : title) : null;
  }
  return null;
}

export function findPoi(poiId, options) {
  const provinceId = String(poiId || "").split(":")[0];
  const province = allProvinces(options).find((entry) => entry.id === provinceId);
  const poi = isBossId(poiId) ? province?.boss : province?.pois.find((entry) => entry.id === poiId);
  return poi ? { province, poi } : null;
}

// The world as one player sees it: which provinces and holes are open, and what each has earned.
//   province.state   "open" | "locked"   (locked: needs `starsNeeded` more stars)
//   poi.state        "open" | "locked"   (locked: finish the one before it; a hole finished stays open)
//   poi.tier         the highest tier open there; poi.stars its stars at that tier; poi.allStars across tiers
// `options.papers`: the sets of survey papers held (src/lib/papers.js `papersOf`; Ministry Permits, rpg-design 11.3).
// Each opens the next frontier gate the stars have not, in the frontier's order; with none, the gates are exactly as
// before. A province papers opened says so (`openedBy: "papers"`), for the gate's ribbon; any province a set was
// spent on says which (`paperSet`, 1 for the first set), for the passport's endorsement page.
export function worldState(progress, options) {
  const stats = playerStats({ world: progress });
  const provinces = allProvinces(options);
  const papersHeld = Math.max(0, Math.min(50, Math.floor(Number(options?.papers) || 0)));
  // Places opened whatever the one before them: the first round's acts while it is under way (owner, 2026-11-28).
  const opens = new Set(Array.isArray(options?.opens) ? options.opens.map(String) : []);
  // The frontier's gates, worked out in the order the frontier fills in (its rank): enough stars, and the one before
  // it already open. A province a beta player had open at the old prices (`kept`, owner 2026-11-20;
  // src/lib/world-progress.js `withBetaKept`) stays open for them wherever it is in the order. Welcoming a province in
  // its first month no longer keeps it (owner, 2026-11-23: "free taste, then earn"; the arrival stamp is still the
  // keepsake). Past the gates the stars open, each set of survey papers opens the next one. A province not yet arrived
  // is no gate at all: papers never open it, and it waits for its month (unless it is kept open, as above).
  const gates = new Map();
  let frontierOpen = true;
  let papersLeft = papersHeld;
  const frontier = provinces.filter((province) => province.kind === "frontier" && !province.visiting).sort((a, b) => a.rank - b.rank);
  for (const province of frontier) {
    const kept = Boolean(progress?.kept?.ids?.includes(province.id));
    if (province.arrived === false) {
      gates.set(province.id, { state: kept ? "open" : "locked" });
      continue;
    }
    const gate = ruleStatus({ stars: province.unlockStars }, stats);
    let openedBy = null;
    let paperSet = 0;
    if (frontierOpen && !gate.open && papersLeft > 0) {
      // A province kept open already: with papers in hand it carries the frontier's order on past it, and no set is
      // spent on it (papers are never lost). Otherwise the next set opens it.
      if (!kept) {
        papersLeft -= 1;
        openedBy = "papers";
        paperSet = papersHeld - papersLeft;
      }
    } else {
      frontierOpen = frontierOpen && gate.open;
    }
    gates.set(province.id, { state: frontierOpen || kept ? "open" : "locked", openedBy, paperSet });
  }
  // A province visiting the Border Crossing in its first month (owner, 2026-11-23: "free taste, then earn"): everyone
  // may play its first hole; the rest of it, and its championship, are for a player who has its stars (or kept it
  // from the beta). Papers do not reach it while it visits: they open the frontier's gates in order, and it has none yet.
  const earned = new Map(
    provinces
      .filter((province) => province.kind === "frontier" && province.visiting)
      .map((province) => [province.id, Boolean(progress?.kept?.ids?.includes(province.id)) || ruleStatus({ stars: province.unlockStars }, stats).open])
  );
  // The frontier in the order it fills in (allProvinces keeps the list's order; the world as a player sees it is the
  // map's): founding provinces and the fair first, as listed, then the frontier by rank.
  const ordered = provinces.map((province, index) => ({ province, key: province.kind === "frontier" ? 1000 + province.rank : index })).sort((a, b) => a.key - b.key).map((entry) => entry.province);
  const out = ordered.map((province) => {
    const gate = ruleStatus({ stars: province.unlockStars }, stats);
    const { state = "open", openedBy = null, paperSet = 0 } = gates.get(province.id) || {};
    let previousCleared = true;
    // A visiting province not yet earned: its first hole is the taste; the others wait for its stars.
    const taste = earned.has(province.id) && !earned.get(province.id);
    const pois = province.pois.map((poi, index) => {
      const tier = unlockedTier(progress, poi.id);
      const record = tierRecord(progress, poi.id, tier);
      // A hole is open once the one before it is finished; one the player has finished stays open, and the first
      // round opens its acts' places while it is under way (`options.opens`, src/lib/first-round.js).
      const own = Boolean(tierRecord(progress, poi.id, 1));
      const open = state === "open" && (previousCleared || own || opens.has(poi.id)) && (!taste || index === 0);
      previousCleared = own;
      return {
        ...poi,
        state: open ? "open" : "locked",
        tier,
        stars: record?.stars || 0,
        aced: [1, 2, 3].some((t) => tierRecord(progress, poi.id, t)?.aced),
        allStars: poiStars(progress, poi.id),
        // The Encore tier open here (0 for none yet): src/lib/world-progress.js `encoreTier`.
        encore: open ? encoreTier(progress, poi.id) : 0,
      };
    });
    // The championship: open once the province's own holes have earned BOSS_STARS.
    const provinceStars = pois.reduce((sum, poi) => sum + poi.allStars, 0);
    const bossGate = ruleStatus({ provinceStars: [province.id, BOSS_STARS] }, { provinceStars: { [province.id]: provinceStars } });
    const bossRecord = tierRecord(progress, province.boss.id, 1);
    const boss = {
      ...province.boss,
      state: state === "open" && bossGate.open && !taste ? "open" : "locked",
      starsNeeded: bossGate.need - bossGate.have,
      tier: 1,
      stars: bossRecord?.stars || 0,
      allStars: bossRecord?.stars || 0,
      best: bossRecord?.best || null,
      plays: bossRecord?.plays || 0,
      aced: Boolean(bossRecord?.aced),
      finish: bossFinish(bossRecord?.best),
    };
    return { ...province, state, ...(openedBy ? { openedBy } : {}), ...(paperSet ? { paperSet } : {}), ...(taste ? { taste: true } : {}), starsNeeded: gate.need - gate.have, provinceStars, pois, boss };
  });
  // Only the next two unopened provinces are shown, in the order the frontier fills in; the rest of the frontier is
  // still off the map, and a province not yet arrived is nowhere on it.
  const shown = new Set(
    out
      .filter((province) => province.state !== "open" && province.arrived !== false)
      .sort((a, b) => (a.rank ?? -1) - (b.rank ?? -1))
      .slice(0, 2)
      .map((province) => province.id)
  );
  const visible = out.filter((province) => province.state === "open" || shown.has(province.id));
  // The next province to arrive, for the Border Crossing's sign: { name, month }. Built-in or approved, the earliest.
  const now = options?.now || new Date();
  const upcoming = [
    ...FRONTIER.filter((spec) => cleanMonth(spec.arrives) && !hasArrived(spec.arrives, now)).map((spec, i) => ({ name: spec.name, month: cleanMonth(spec.arrives), order: i })),
    ...cleanExtras(options?.extras)
      .filter((entry) => cleanMonth(entry.releases) && !hasArrived(entry.releases, now))
      .map((entry, i) => ({ name: String(entry.name || entry.title || "").replace(/\s+terrain$/i, "").slice(0, 40), month: cleanMonth(entry.releases), order: BUILT_IN_FRONTIER + i })),
  ].sort((a, b) => a.month.localeCompare(b.month) || a.order - b.order);
  const nextArrival = upcoming.length ? { name: upcoming[0].name, month: upcoming[0].month } : null;
  // (`month`: the month this is the world of, for what arrives by month on the map: the nation's waters.)
  return { stars: stats.stars, provinces: visible, all: out, nextArrival, month: monthKey(now) };
}

// Whether a world hole may be played and counted now: its place open on the map (its province arrived and open, the
// place before it cleared, a championship's stars earned) and the tier no higher than the place has opened. An Encore
// is `playableTier`'s (src/lib/world-progress.js). Practice may also replay any tier this player has already played
// at the place (a Hall of Aces plaque). Review of 2026-11-25 (G2): a link alone could play, and star, Midnight Shire a
// year before it arrives, a locked province, or tier III before tier II.
export function worldHoleOpen(state, poiId, tier, { practice = false, progress = null } = {}) {
  const id = String(poiId || "");
  const want = Math.floor(Number(tier)) || 1;
  const poi = (state?.all || []).flatMap((province) => [...province.pois, province.boss]).find((entry) => entry && entry.id === id);
  if (!poi) return false;
  if (practice && progress && tierRecord(progress, id, Math.min(want, MAX_TIER))) return true;
  if (poi.state !== "open") return false;
  if (poi.boss) return want === 1;
  return want > MAX_TIER || want <= Math.max(1, poi.tier || 1);
}

// The Border Crossing as the map draws it: where it is, who is visiting, and who is next.
export function borderOf(state, extras = state.extras || []) {
  const centre = slotCentre(BORDER_SLOT);
  const visitor = (state.all || state.provinces || []).find((province) => province.visiting) || null;
  return {
    x: centre.x,
    z: centre.z,
    visitorId: visitor ? visitor.id : null,
    visitorName: visitor ? visitor.shortName : null,
    next: state.nextArrival || null,
  };
}
const BORDER_LAWN = (border) => ({
  id: "border-crossing",
  state: "open",
  x: border.x,
  z: border.z,
  reach: 18 * MAP_SCALE,
  ring: 18 * MAP_SCALE + RING_GAP,
  setting: "lawn",
  parent: "pink-beak-atoll",
  color: "#D9CB9A",
  kit: null,
  kitParams: {},
  kitSkip: [],
  colors: { turf: "#84cc16", wall: "#1F1B4D", accent: "#FFC533", floor: "#FFF8E7" },
  landmark: null,
  pois: [],
});

// How the player can get to each province: "road" when its lanes join up with Puttington's through open
// provinces (lanes cross every border between two open provinces, and Puttington's gate), "coach" when it is
// open but cut off by locked ones (a province kept from the beta, beyond the frontier's order), or
// null when it is not open. ONE function for everything that picks a destination: the map's buttons, and
// the RPG layer's errands, storylets, rides, gnomes and postcards (docs/monthly-provinces.md).
export function reachOf(state) {
  const all = state.all || state.provinces || [];
  const open = new Map(all.filter((p) => p.state === "open").map((p) => [`${p.slot.sx},${p.slot.sz}`, p]));
  // Between arrivals the Border Crossing is a lawn of its own, with lanes like any open block.
  const borderKey = `${BORDER_SLOT.sx},${BORDER_SLOT.sz}`;
  if (!open.has(borderKey)) open.set(borderKey, { id: "border-crossing", slot: BORDER_SLOT, lawn: true });
  const reach = new Map();
  const queue = [];
  for (const [dx, dz] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]) {
    const next = open.get(`${HUB.slot.sx + dx},${HUB.slot.sz + dz}`);
    if (next && !reach.has(next.id)) {
      reach.set(next.id, "road");
      queue.push(next);
    }
  }
  while (queue.length) {
    const province = queue.shift();
    for (const [dx, dz] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const next = open.get(`${province.slot.sx + dx},${province.slot.sz + dz}`);
      if (next && !reach.has(next.id)) {
        reach.set(next.id, "road");
        queue.push(next);
      }
    }
  }
  for (const p of open.values()) if (!reach.has(p.id)) reach.set(p.id, "coach");
  reach.delete("border-crossing");
  return reach;
}

// The world as the map engine (src/game/overworld.js) takes it: where everything is, and what is open.
// The season's fair as the map's roads and the nation's waters see it: one frozen fair, whichever is on. Each season's
// fair has its own id and its greens on its own diagonals, so lanes crossing into its block, the crossings on its
// borders and Hazard's Mere (whose corner it shares) would otherwise be re-laid every season, moving the water stops
// and Hazard's jetty, plaque and rowboat with them (the provinces and waters review, 2026-11-23). The key and greens
// are the autumn 2026 fair's, the one the map was first laid out with, so nothing moved when this came in. FROZEN.
const GROUND_FAIR = "harvest-fair-2026";
// A province's greens on the map: one for each front place, open (and starred) if either of its two places is.
function greensOfProvince(province) {
  const front = province.pois.filter((poi) => !poi.sharesGreen);
  return front.map((poi) => {
    const back = province.pois.find((other) => other.sharesGreen === poi.id);
    if (!back) return poi;
    const state = poi.state === "open" || back.state === "open" ? "open" : poi.state;
    return { ...poi, state, allStars: (poi.allStars || 0) + (back.allStars || 0) };
  });
}

function groundOfFair(province) {
  const greens = [...poiSpots(GROUND_FAIR, province.centre, province.ring), bossSpot(GROUND_FAIR, province.centre, province.ring)];
  return { groundKey: GROUND_FAIR, groundGreens: greens.map((spot) => ({ x: spot.x, z: spot.z })) };
}

export function mapOf(state) {
  const centre = slotCentre(HUB.slot);
  const border = borderOf(state);
  return {
    // The Border Crossing: its customs booth and the Legation always stand there; its block is this month's
    // arrival, or, between arrivals, a lawn of its own with a road from Pink-Beak Atoll.
    border,
    // The month the map is of (the waters that arrive with their provinces are drawn from theirs).
    month: state.month || null,
    block: BLOCK,
    scale: MAP_SCALE,
    hub: { id: HUB.id, x: centre.x, z: centre.z, reach: HUB.reach, ring: HUB.ring, color: HUB.color },
    provinces: state.provinces.map((province) => ({
      id: province.id,
      state: province.state,
      x: province.centre.x,
      z: province.centre.z,
      reach: province.reach,
      ring: province.ring,
      setting: province.setting,
      parent: province.parent,
      color: province.ground,
      kit: province.kit,
      kitParams: province.kitParams,
      kitSkip: province.kitSkip,
      colors: { turf: province.theme.turfColor, wall: province.theme.wallColor, accent: province.theme.accentColor, floor: province.theme.floorColor },
      landmark: province.landmark,
      pois: [...greensOfProvince(province), province.boss].map((poi) => ({ id: poi.id, x: poi.x, z: poi.z, bearing: poi.bearing, state: poi.state, stars: poi.allStars, ...(poi.boss ? { boss: true, finish: poi.finish } : {}) })),
      ...(province.kind === "season" ? groundOfFair(province) : {}),
    })).concat(border.visitorId ? [] : [BORDER_LAWN(border)]),
    // Every place there will ever be, drawn or not (each province where it stands, the Border Crossing's block), for
    // what must keep clear of all of them whatever a player has open: the nation's waters (src/game/overworld-ground.js).
    reserved: [
      ...state.all.map((province) => ({
        x: province.centre.x,
        z: province.centre.z,
        reach: province.reach,
        greens: province.kind === "season" ? groundOfFair(province).groundGreens : [...greensOfProvince(province), province.boss].map((poi) => ({ x: poi.x, z: poi.z })),
      })),
      { ...slotCentre(BORDER_SLOT), reach: BORDER_LAWN(border).reach || 0, greens: [] },
    ],
  };
}

// The hole a player should be pointed at: the first open one they have not finished, founding provinces
// first; failing that, the first with stars still to earn.
export function nextPoi(state) {
  const open = state.provinces.filter((province) => province.state === "open").flatMap((province) => province.pois.filter((poi) => poi.state === "open"));
  return open.find((poi) => poi.allStars === 0) || open.find((poi) => poi.stars < 3) || open[0] || null;
}

// --- Holes -------------------------------------------------------------------------------------------

// The difficulty curve. Tier 1 is gentle, tier 3 is the province's hardest, and the further out a province
// is on the frontier the harder its tiers start: the par each hole is asked for.
//
//   frontier depth      tier 1   tier 2   tier 3
//   0 (founding, fair)     2        3        4
//   1 to 3                 2        3        4
//   4 to 6                 2        4        4
//   7 and beyond           3        4        5
// A frontier province's depth is its place in the frontier list plus one (`depth`, set by allProvinces), which is what
// its stars used to say before the province calendar gave prices of their own: the k-th asked for 9 + 7k. A province
// with no `depth` (built by hand, in a test) is still read from its price that way.
export function frontierDepth(province) {
  if (province?.kind !== "frontier") return 0;
  if (Number.isInteger(province.depth) && province.depth > 0) return province.depth;
  return Math.max(1, Math.round(((province.unlockStars || 9) - 9) / 7) + 1);
}

export function targetParFor(province, tier) {
  const depth = frontierDepth(province);
  if (tier <= 1) return depth >= 7 ? 3 : 2;
  if (tier === 2) return depth >= 4 ? 4 : 3;
  return depth >= 7 ? 5 : 4;
}

// Encore (version 4, owner 2026-11-22; src/lib/world-progress.js `recordEncore`): tiers past MAX_TIER at a hole, a new
// hole each, made on the device when first asked for (they are endless, so never in the hole book). Their pars
// alternate between the province's tier 3 par and one more, at most 5; a few seeds are tried, not WORLD_SHAPED_TRIES,
// since a phone makes them, and the dealt hero (`dealEncore`) is kept whatever comes.
export const MAX_ENCORE_TIER = 9999;
const ENCORE_SHAPED_TRIES = 3;
export function encoreParFor(province, tier) {
  const base = targetParFor(province, MAX_TIER);
  return Math.min(5, base + (Math.floor(Number(tier)) % 2));
}

const holeCache = new Map();
// How many more times a world hole that misses the par it was asked for is made (see getWorldHole).
export const WORLD_RETRIES = 3;
const WORLD_FALLBACK_MISS = 99;
const WORLD_STAND_IN_MISS = 50;
// How many other heroes a world hole that cannot make its par with its dealt hero tries (version 4).
const WORLD_HERO_STAND_INS = 3;
// A shaped hole gets as many seeds as a championship does: a hard signature (the tier 3 holes carry the province's)
// needs them.
const WORLD_SHAPED_TRIES = 8;
// How many seeds a province's signature championship is tried from before the straight lane stands in. A hard
// signature needs several: the Grand Bleachers' Mexican Wave first makes a fair one, two under par in reach, from
// its sixth.
export const CHAMPIONSHIP_SEEDS = 8;

// Which world holes are shaped (src/game/composer.js: grown routes, dealt beats; docs/course-pieces.md): every
// tier 2 and 3 hole that can be (a par of 3 to 5), and one in three tier 1 holes once a province's tier 1 asks
// for a par 3. The rest keep the straight layouts, so a province still opens on a friendly lane.
export function worldHoleShaped(poiIndex, tier, targetPar) {
  if (!BAND_FOR_PAR[targetPar]) return false;
  return tier >= 2 || poiIndex % 3 === 2;
}

// The hole at a POI, at a tier. Made by the same generator and play-tested by the same robot as every other
// hole, asked for the par the curve gives (`targetParFor`), on a layout that can carry it. The same for
// everyone.
export function getWorldHole(poiId, tier = 1, options) {
  const found = findPoi(poiId, options);
  const level = Math.max(1, Math.min(MAX_ENCORE_TIER, Math.floor(Number(tier)) || 1));
  if (!found) return null;
  const { province, poi } = found;
  // A province's course block (src/lib/province-courses.js), handed in by the caller as data: this module never
  // reads the registry (tests/provinces.test.js). Its signature goes in the championship and the tier 3 holes.
  const course = options?.courseOf?.(province) || null;
  const signed = course?.signature ? course : null;
  if (poi.boss) return championshipHole(province, poi, signed);
  const key = `${poi.id}|${level}|${province.terrain}|${signed && level === MAX_TIER ? `v${signed.version}` : ""}`;
  if (!holeCache.has(key)) {
    if (holeCache.size > 80) holeCache.clear();
    // Each province deals the layouts in its own order, so its nine holes are nine different layouts.
    const rng = createSeededRng(`WORLD|${province.id}|layouts`);
    const order = [...LAYOUT_IDS];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const encore = level > MAX_TIER;
    const targetPar = encore ? encoreParFor(province, level) : targetParFor(province, level);
    const seed = `WORLD-${poi.id}-T${level}`;
    const shaped = worldHoleShaped(poi.index, level, targetPar);
    const own = shaped && signed && level === MAX_TIER ? { course: signed } : {};
    // The province's layouts that can carry that par, in its own order from this hole's place in it.
    const suits = LAYOUTS_FOR_PAR[targetPar];
    const start = poi.index * MAX_TIER + (level - 1);
    const suited = [];
    for (let step = 0; step < order.length; step++) {
      const candidate = order[(start + step) % order.length];
      if (suits.includes(candidate) && !suited.includes(candidate)) suited.push(candidate);
    }
    if (!suited.length) suited.push(order[start % order.length]);
    // The hole is asked for the par the curve gives, and the generator keeps the nearest when it cannot make it
    // (a par 2 needs a lane a perfect round can ace, and not every layout has one from every seed). So a hole that
    // misses its par is made again: a straight hole up to WORLD_RETRIES times, on the province's next layout that
    // suits; a shaped one from the next seed, up to WORLD_SHAPED_TRIES seeds in all (filed under the hole's own seed
    // all the same). The first that makes
    // the par is the hole; failing that, the nearest, the earliest of equals. A hole that makes its par first time,
    // as nearly all do, is the hole it always was.
    const tryAll = (cast, best) => {
      for (let n = 0; shaped ? n < (encore ? ENCORE_SHAPED_TRIES : WORLD_SHAPED_TRIES) : n <= WORLD_RETRIES && n < suited.length; n++) {
        const made = shaped
          ? generateHole(n ? `${seed}~${n + 1}` : seed, { theme: province.theme, targetPar, layout: "route", band: BAND_FOR_PAR[targetPar], ...own, ...cast, ...(n ? { seedLabel: seed } : {}) })
          : generateHole(seed, { theme: province.theme, targetPar, layout: suited[n], ...cast });
        // The emergency lane (when nothing on a layout could be kept) is never the hole while another try remains,
        // whatever its par.
        // Nor is a straight lane standing in for a shaped hole the composer could not make (it comes back when a
        // route fails): the next seed is tried, and among stand-ins the one nearest the par is kept.
        const off = made.par > targetPar ? made.par - targetPar : targetPar - made.par;
        // A hole a club player all but aces (under MIN_CLUB_AVERAGE) counts half a stroke off, so another try or another
        // hero is looked for first (version 4).
        const easy = (made.rating?.average ?? 2) < MIN_CLUB_AVERAGE ? 0.5 : 0;
        const miss = made.rating?.fallback ? WORLD_FALLBACK_MISS : shaped && made.layout !== "route" ? WORLD_STAND_IN_MISS + off + easy : off + easy;
        if (!best || miss < best.miss) best = { made, miss };
        if (miss === 0) break;
      }
      return best;
    };
    let best = tryAll({}, null);
    // Version 4: a place whose dealt hero cannot make its par (or its shaped hole, or makes only a hole a club player
    // all but aces) on any try gives way to another
    // hero, up to WORLD_HERO_STAND_INS of them, in an order of its own (book build, 2026-11-23). A hole that made its
    // par with its own hero is the hole it always was.
    if (best.miss !== 0 && !encore) {
      const dealt = heroFor(seed)?.hero;
      const pool = heroesOn(LAUNCH, HEROES).filter((entry) => entry.id !== dealt);
      const from = hashString(`${seed}|stand-in hero`) % pool.length;
      for (let k = 0; k < WORLD_HERO_STAND_INS && best.miss !== 0; k++) {
        const stand = pool[(from + k) % pool.length];
        best = tryAll({ hero: { hero: stand.id, variant: stand.variants[0].id } }, best);
      }
    }
    holeCache.set(key, best.made);
  }
  const hole = holeCache.get(key);
  return {
    ...hole,
    theme: province.theme,
    world: { poiId: poi.id, provinceId: province.id, provinceName: province.name, tier: level, number: poi.index + 1, ...(level > MAX_TIER ? { encore: level } : {}) },
    terrain: terrainAt(province, poi),
  };
}

// The hole is played on the chunk of its province's terrain that its POI stands on. In the terrain's own
// metres: the map is drawn MAP_SCALE larger, the terrain is not, so a POI keeps the chunk it was always
// played on.
export function terrainAt(province, poi) {
  // Where the hole stood when it was laid out (a visiting province's: where it will settle), not where it is
  // drawn now: the map has moved, the ground under a hole never does.
  const at = poi.chunkAt || poi;
  const cx = Math.floor(at.x / MAP_SCALE / CHUNK);
  const cz = Math.floor(at.z / MAP_SCALE / CHUNK);
  return { asset: province.terrain, params: province.terrainParams, cx, cz, seed: WORLD_SEED };
}

// A province's championship: the long par 5, named for the province, the same for everyone. One tier. A three-leg
// shaped route round the province's landmark with its signature in it (docs/course-pieces.md, section 9, agreed
// 2026-11-08), when the province has a signature and the composer finds a fair one; otherwise the straight
// three-section lane it always was.
function championshipHole(province, poi, course) {
  const key = `${poi.id}|${province.terrain}|${course ? `v${course.version}` : ""}`;
  if (!holeCache.has(key)) {
    let made = null;
    // A hard signature (the Mexican Wave) may not make a fair championship from the first seed: try a few.
    for (let attempt = 0; course && !made && attempt < CHAMPIONSHIP_SEEDS; attempt++) {
      const seed = attempt ? `WORLD-${poi.id}-${attempt + 1}` : `WORLD-${poi.id}`;
      const shaped = generateHole(seed, { theme: province.theme, layout: "route", band: "championship", course, targetPar: BOSS_PAR, customName: poi.bookName || poi.name });
      // A route, and at the championship's par: the composer keeps the nearest when it misses its band.
      if (shaped.layout === "route" && shaped.par === BOSS_PAR) made = shaped;
    }
    holeCache.set(key, made || generateHole(`WORLD-${poi.id}`, { theme: province.theme, layout: "championship", targetPar: BOSS_PAR, customName: poi.bookName || poi.name }));
  }
  const hole = holeCache.get(key);
  return {
    ...hole,
    theme: province.theme,
    world: { poiId: poi.id, provinceId: province.id, provinceName: province.name, tier: 1, number: 0, boss: true },
    terrain: terrainAt(province, poi),
    // A shaped championship's legs are its own sections (src/game/composer.js); the straight lane's are cut here.
    sections: hole.layout === "route" ? hole.sections : championshipSections(hole),
  };
}

// A championship's three sections, tee to cup: the Moat (the pond), the Mill (the wall and its windmill) and
// the Guard (the bumper at the green). Each runs from `start` down the lane (-z) to `end`; the camera's
// section chips look at `centre`, and the retry sheet counts the strokes played from each.
export const SECTION_KEYS = ["moat", "mill", "guard"];
export function championshipSections(hole) {
  const half = hole.length / 2;
  const pond = hole.water?.[0]?.z ?? half / 2;
  const wall = hole.walls?.[0]?.z1 ?? 0;
  const guard = [...(hole.obstacles || [])].reverse().find((obs) => obs.type === "bumper")?.z ?? -half / 2;
  const cuts = [half, (pond + wall) / 2, (wall + guard) / 2, -half];
  return SECTION_KEYS.map((key, i) => ({ key, start: cuts[i], end: cuts[i + 1], centre: (cuts[i] + cuts[i + 1]) / 2 }));
}

// Which section a spot on a championship lane is in.
export function sectionAt(sections, z) {
  if (!sections?.length) return -1;
  const i = sections.findIndex((section) => z >= section.end);
  return i < 0 ? sections.length - 1 : i;
}

// What a finished round changes: the stars it earned, and anything it opened.
export function applyWorldResult(progress, poiId, tier, strokes, par, options) {
  // An Encore round: coins, never stars, so nothing on the map opens; only the next Encore, at par.
  if (Math.floor(Number(tier)) > MAX_TIER) {
    const encore = recordEncore(progress, poiId, Math.floor(Number(tier)), strokes, par);
    const ace = typeof options?.ace === "boolean" ? options.ace : strokes === 1;
    return {
      progress: encore.progress,
      stars: 0,
      gained: 0,
      aced: ace,
      firstClear: false,
      totalStars: totalStars(encore.progress),
      news: { tierOpened: null, holeOpened: false, provincesOpened: [], bossOpened: null, bossFinish: null, encoreOpened: encore.opened },
    };
  }
  const before = worldState(progress, options);
  // A place not open counts nothing (`worldHoleOpen`) when the caller asks (`gate`, the play screen's rounds): the play
  // screen refuses such a hole, and this is the second lock. Without it (a round settled for a test or a replayed
  // record) the result is as it always was.
  // A place this reading of the map does not know at all (its province's register not loaded yet) is not refused here:
  // without the register no hole is made for it, and a round played before it arrived must not lose its stars.
  const known = before.all.some((province) => [...province.pois, province.boss].some((poi) => poi && poi.id === String(poiId)));
  if (options?.gate && known && !worldHoleOpen(before, poiId, tier))
    return {
      progress,
      stars: 0,
      gained: 0,
      aced: false,
      firstClear: false,
      closed: true,
      totalStars: totalStars(progress),
      news: { tierOpened: null, holeOpened: false, provincesOpened: [], bossOpened: null, bossFinish: null, encoreOpened: null },
    };
  const result = recordResult(progress, poiId, tier, strokes, par, typeof options?.ace === "boolean" ? { ace: options.ace } : undefined);
  // A round at a province in its first month welcomes it: it stays open for this player once it settles.
  const visitor = before.all.find((entry) => entry.visiting && entry.id === String(poiId).split(":")[0]);
  if (visitor && result.stars > 0) result.progress = withWelcomed(result.progress, visitor.id);
  const after = worldState(result.progress, options);
  const openBefore = new Set(before.all.filter((province) => province.state === "open").map((province) => province.id));
  const poiBefore = before.all.flatMap((province) => province.pois).find((poi) => poi.id === poiId);
  const poiAfter = after.all.flatMap((province) => province.pois).find((poi) => poi.id === poiId);
  const province = after.all.find((entry) => entry.pois.some((poi) => poi.id === poiId));
  const nextInProvince = province?.pois[(poiAfter?.index ?? 0) + 1];
  const wasLocked = before.all.flatMap((p) => p.pois).find((poi) => poi.id === nextInProvince?.id)?.state === "locked";
  return {
    ...result,
    totalStars: after.stars,
    news: {
      tierOpened: poiAfter && poiBefore && poiAfter.tier > poiBefore.tier ? poiAfter.tier : null,
      holeOpened: Boolean(nextInProvince && wasLocked && nextInProvince.state === "open"),
      provincesOpened: after.all.filter((entry) => entry.state === "open" && !openBefore.has(entry.id)).map((entry) => entry.name),
      // This round opened a championship (the summons): the province's id and the championship's name.
      bossOpened: bossOpenedBetween(before, after),
      // A championship round that won a finish, or a better one than before: { finish, first }.
      bossFinish: bossFinishBetween(before, after, poiId),
      // Tier 3 made in par: the first Encore opens here (only said when it does).
      ...(poiAfter && poiBefore && poiAfter.encore > (poiBefore.encore || 0) ? { encoreOpened: poiAfter.encore } : {}),
    },
  };
}

function bossOpenedBetween(before, after) {
  const wasOpen = new Set(before.all.filter((entry) => entry.boss.state === "open").map((entry) => entry.id));
  const opened = after.all.find((entry) => entry.boss.state === "open" && !wasOpen.has(entry.id));
  return opened ? { provinceId: opened.id, poiId: opened.boss.id, name: opened.boss.name } : null;
}

function bossFinishBetween(before, after, poiId) {
  if (!isBossId(poiId)) return null;
  const was = before.all.find((entry) => entry.boss.id === poiId)?.boss.finish || null;
  const now = after.all.find((entry) => entry.boss.id === poiId)?.boss.finish || null;
  if (!now || (was && FINISH_RANK[now] <= FINISH_RANK[was])) return null;
  return { finish: now, first: !was };
}

export { BOSS_PAR, MAX_TIER, STARS_TO_PROMOTE, bossFinish };

// The hole in play at a green (owner, 2026-11-25): its sign shows it and its card opens on it. The back hole, once
// open, when the car was sent to it or the map suggests it, or when it has fewer stars than the front (more to play
// for there); otherwise the front.
export function holeInPlay(front, back, { wanted = null, suggested = null } = {}) {
  if (!back || back.state !== "open") return front;
  if (back.id === wanted || back.id === suggested) return back;
  return front.id !== suggested && back.allStars < front.allStars ? back : front;
}
