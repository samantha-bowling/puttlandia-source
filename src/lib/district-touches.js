// Each district's own touches (docs/district-touches.md; review claude/district-worth-review-2026-11-28): the business
// that is its counter, that counter's name and line where the district's data gives only the shared kiosk's, the
// chalkboard's lines of the day, the signs on its doors and the plaque on its landmark. PURE DATA plus readers.
//
// Keyed by district id; a fair by its season ("harvest-fair", for "harvest-fair-<year>"), so every year's fair has
// the same signs. Building ids are the district's own (src/game/districts/<district>.js), never renamed: a test
// (tests/district-touches.test.js) fails on one that names a building, or a string, that is not there, and on a
// hand-made district with a named building left without a sign. A district not listed has the defaults (touchesOf).
//   counter  the building whose dialog is the province's counter (its holes, the board)
//   label    the counter's name, and `sub` its line, in place of the building's own `label` (a district's data keeps
//            the shared "districtKiosk"; the founding four's businesses keep their own names and have none here)
//   chalk    the board's lines: the first whose `tag` holds today (contextOn's tags), else the one with no tag
//   doors    building id -> its sign's line: what a walk to that door shows (print: no dialog, no voice)
//   plaque   the landmark's plaque
// Words are English lines in src/lib/strings.js.
export const DISTRICT_TOUCHES = Object.freeze({
  "pink-beak-atoll": { counter: "kiosk", chalk: [{ key: "touch_atoll_chalk0" }, { tag: "weather:heat", key: "touch_atoll_chalk1" }, { tag: "weather:showers", key: "touch_atoll_chalk2" }], doors: { "ice-cream-cart": "touch_atoll_door_iceCreamCart" }, plaque: "touch_atoll_plaque" },
  "fondant-hills": { counter: "tearoom", chalk: [{ key: "touch_fondant_chalk0" }, { tag: "weather:showers", key: "touch_fondant_chalk1" }, { tag: "weather:breezy", key: "touch_fondant_chalk2" }], doors: {}, plaque: "touch_fondant_plaque" },
  "windmill-canton": { counter: "stall", chalk: [{ key: "touch_canton_chalk0" }, { tag: "weather:breezy", key: "touch_canton_chalk1" }, { tag: "weather:fog", key: "touch_canton_chalk2" }], doors: { "windmill-west": "touch_canton_door_windmillWest", "windmill-east": "touch_canton_door_windmillEast", "clock-tower": "touch_canton_door_clockTower", "signal-box": "touch_canton_door_signalBox", "pump-house": "touch_canton_door_pumpHouse" }, plaque: "touch_canton_plaque" },
  "lunar-dairy": { counter: "milkbar", chalk: [{ key: "touch_dairy_chalk0" }, { tag: "time:night", key: "touch_dairy_chalk1" }, { tag: "weather:showers", key: "touch_dairy_chalk2" }], doors: { "barn": "touch_dairy_door_barn", "silo-west": "touch_dairy_door_siloWest", "silo-east": "touch_dairy_door_siloEast", "farmhouse": "touch_dairy_door_farmhouse", "greenhouse": "touch_dairy_door_greenhouse" }, plaque: "touch_dairy_plaque" },
  "cinder-parish": { counter: "kiosk", label: "touch_cinder_counter", sub: "touch_cinder_counterSub", chalk: [{ key: "touch_cinder_chalk0" }, { tag: "weather:showers", key: "touch_cinder_chalk1" }, { tag: "weather:heat", key: "touch_cinder_chalk2" }], doors: { "bathhouse": "touch_cinder_door_bathhouse" }, plaque: "touch_cinder_plaque" },
  "tumbleweed-territory": { counter: "kiosk", label: "touch_tumbleweed_counter", sub: "touch_tumbleweed_counterSub", chalk: [{ key: "touch_tumbleweed_chalk0" }, { tag: "weather:heat", key: "touch_tumbleweed_chalk1" }, { tag: "weather:showers", key: "touch_tumbleweed_chalk2" }], doors: { "general-store": "touch_tumbleweed_door_generalStore", "post-office": "touch_tumbleweed_door_postOffice", "water-tower": "touch_tumbleweed_door_waterTower", "windpump": "touch_tumbleweed_door_windpump" }, plaque: "touch_tumbleweed_plaque" },
  "upper-air": { counter: "kiosk", label: "touch_upperAir_counter", sub: "touch_upperAir_counterSub", chalk: [{ key: "touch_upperAir_chalk0" }, { tag: "weather:breezy", key: "touch_upperAir_chalk1" }, { tag: "weather:fog", key: "touch_upperAir_chalk2" }], doors: { "boiler-hall": "touch_upperAir_door_boilerHall", "silo": "touch_upperAir_door_silo", "windpump": "touch_upperAir_door_windpump", "machine-shed": "touch_upperAir_door_machineShed" }, plaque: "touch_upperAir_plaque" },
  "tall-timbers": { counter: "kiosk", label: "touch_timbers_counter", sub: "touch_timbers_counterSub", chalk: [{ key: "touch_timbers_chalk0" }, { tag: "weather:snow", key: "touch_timbers_chalk1" }, { tag: "weather:showers", key: "touch_timbers_chalk2" }], doors: {}, plaque: "touch_timbers_plaque" },
  "harvest-fair": { counter: "kiosk", label: "touch_harvestFair_counter", sub: "touch_harvestFair_counterSub", chalk: [{ key: "touch_harvestFair_chalk0" }, { tag: "weather:showers", key: "touch_harvestFair_chalk1" }, { tag: "weather:breezy", key: "touch_harvestFair_chalk2" }], doors: { "barn": "touch_harvestFair_door_barn", "apple-stall": "touch_harvestFair_door_appleStall", "cider-stall": "touch_harvestFair_door_ciderStall" }, plaque: "touch_harvestFair_plaque" },
  "frost-fair": { counter: "kiosk", label: "touch_frostFair_counter", sub: "touch_frostFair_counterSub", chalk: [{ key: "touch_frostFair_chalk0" }, { tag: "weather:snow", key: "touch_frostFair_chalk1" }, { tag: "weather:fog", key: "touch_frostFair_chalk2" }], doors: { "warming-hut": "touch_frostFair_door_warmingHut", "stall-ornaments": "touch_frostFair_door_stallOrnaments", "stall-gingerbread": "touch_frostFair_door_stallGingerbread", "stall-candles": "touch_frostFair_door_stallCandles", "stall-toys": "touch_frostFair_door_stallToys", "stall-pretzels": "touch_frostFair_door_stallPretzels", "stall-mittens": "touch_frostFair_door_stallMittens", "stall-roast-chestnuts": "touch_frostFair_door_stallRoastChestnuts" }, plaque: "touch_frostFair_plaque" },
  "blossom-fair": { counter: "kiosk", label: "touch_blossomFair_counter", sub: "touch_blossomFair_counterSub", chalk: [{ key: "touch_blossomFair_chalk0" }, { tag: "weather:showers", key: "touch_blossomFair_chalk1" }, { tag: "weather:fair", key: "touch_blossomFair_chalk2" }], doors: { "bandstand": "touch_blossomFair_door_bandstand", "potting-shed": "touch_blossomFair_door_pottingShed" }, plaque: "touch_blossomFair_plaque" },
  "summer-fair": { counter: "kiosk", label: "touch_summerFair_counter", sub: "touch_summerFair_counterSub", chalk: [{ key: "touch_summerFair_chalk0" }, { tag: "weather:heat", key: "touch_summerFair_chalk1" }, { tag: "weather:showers", key: "touch_summerFair_chalk2" }], doors: { "lemonade-stall": "touch_summerFair_door_lemonadeStall" }, plaque: "touch_summerFair_plaque" },
  "chrome-commons": { counter: "kiosk", label: "touch_chrome_counter", sub: "touch_chrome_counterSub", chalk: [{ key: "touch_chrome_chalk0" }, { tag: "weather:showers", key: "touch_chrome_chalk1" }, { tag: "weather:heat", key: "touch_chrome_chalk2" }], doors: { "vertical-farm": "touch_chrome_door_verticalFarm" }, plaque: "touch_chrome_plaque" },
  "grand-bleachers": { counter: "kiosk", label: "touch_bleachers_counter", sub: "touch_bleachers_counterSub", chalk: [{ key: "touch_bleachers_chalk0" }, { tag: "weather:showers", key: "touch_bleachers_chalk1" }, { tag: "weather:fair", key: "touch_bleachers_chalk2" }], doors: { "press-box": "touch_bleachers_door_pressBox", "players-tunnel": "touch_bleachers_door_playersTunnel", "turnstiles": "touch_bleachers_door_turnstiles", "groundsman-shed": "touch_bleachers_door_groundsmanShed" }, plaque: "touch_bleachers_plaque" },
  "far-shore": { counter: "kiosk", label: "touch_farShore_counter", sub: "touch_farShore_counterSub", chalk: [{ key: "touch_farShore_chalk0" }, { tag: "weather:breezy", key: "touch_farShore_chalk1" }, { tag: "weather:fog", key: "touch_farShore_chalk2" }], doors: { "boathouse": "touch_farShore_door_boathouse" }, plaque: "touch_farShore_plaque" },
  "blossom-prefecture": { counter: "kiosk", label: "touch_blossom_counter", sub: "touch_blossom_counterSub", chalk: [{ key: "touch_blossom_chalk0" }, { tag: "weather:showers", key: "touch_blossom_chalk1" }, { tag: "weather:breezy", key: "touch_blossom_chalk2" }], doors: { "flower-show": "touch_blossom_door_flowerShow", "greenhouse": "touch_blossom_door_greenhouse", "conservatory": "touch_blossom_door_conservatory" }, plaque: "touch_blossom_plaque" },
  "x-airport-terrain-0871f3": { counter: "kiosk", label: "touch_gateSeven_counter", sub: "touch_gateSeven_counterSub", chalk: [{ key: "touch_gateSeven_chalk0" }, { tag: "weather:fog", key: "touch_gateSeven_chalk1" }, { tag: "weather:fair", key: "touch_gateSeven_chalk2" }], doors: {}, plaque: "touch_gateSeven_plaque" },
  "marshmallow-lakes": { counter: "kiosk", label: "touch_marshmallow_counter", sub: "touch_marshmallow_counterSub", chalk: [{ key: "touch_marshmallow_chalk0" }, { tag: "weather:showers", key: "touch_marshmallow_chalk1" }, { tag: "weather:fair", key: "touch_marshmallow_chalk2" }], doors: { "picnic-shelter": "touch_marshmallow_door_picnicShelter" }, plaque: "touch_marshmallow_plaque" },
  "soggy-bottom": { counter: "kiosk", label: "touch_soggy_counter", sub: "touch_soggy_counterSub", chalk: [{ key: "touch_soggy_chalk0" }, { tag: "weather:downpour", key: "touch_soggy_chalk1" }, { tag: "weather:heat", key: "touch_soggy_chalk2" }], doors: {}, plaque: "touch_soggy_plaque" },
  "x-chronos-hearth-terrain-764465": { counter: "kiosk", label: "touch_lastTuesday_counter", sub: "touch_lastTuesday_counterSub", chalk: [{ key: "touch_lastTuesday_chalk0" }, { tag: "weather:showers", key: "touch_lastTuesday_chalk1" }, { tag: "weather:fair", key: "touch_lastTuesday_chalk2" }], doors: {}, plaque: "touch_lastTuesday_plaque" },
  "x-countryside-railway-terrain-421c5b": { counter: "kiosk", label: "touch_lostProperty_counter", sub: "touch_lostProperty_counterSub", chalk: [{ key: "touch_lostProperty_chalk0" }, { tag: "weather:showers", key: "touch_lostProperty_chalk1" }, { tag: "weather:fair", key: "touch_lostProperty_chalk2" }], doors: { "office": "touch_lostProperty_door_office", "water-tower": "touch_lostProperty_door_waterTower" }, plaque: "touch_lostProperty_plaque" },
  "midnight-shire": { counter: "kiosk", label: "touch_midnight_counter", sub: "touch_midnight_counterSub", chalk: [{ key: "touch_midnight_chalk0" }, { tag: "weather:fog", key: "touch_midnight_chalk1" }, { tag: "time:night", key: "touch_midnight_chalk2" }], doors: { "hay-barn": "touch_midnight_door_hayBarn" }, plaque: "touch_midnight_plaque" },
  "x-medieval-village-terrain-60051b": { counter: "kiosk", label: "touch_sweater_counter", sub: "touch_sweater_counterSub", chalk: [{ key: "touch_sweater_chalk0" }, { tag: "weather:snow", key: "touch_sweater_chalk1" }, { tag: "weather:breezy", key: "touch_sweater_chalk2" }], doors: {}, plaque: "touch_sweater_plaque" },
  "x-christmas-village-terrain-662c58": { counter: "kiosk", label: "touch_mistletoe_counter", sub: "touch_mistletoe_counterSub", chalk: [{ key: "touch_mistletoe_chalk0" }, { tag: "weather:snow", key: "touch_mistletoe_chalk1" }, { tag: "time:evening", key: "touch_mistletoe_chalk2" }], doors: { "lights-shop": "touch_mistletoe_door_lightsShop", "ornament-shop": "touch_mistletoe_door_ornamentShop", "stall-candles": "touch_mistletoe_door_stallCandles", "stall-ornaments": "touch_mistletoe_door_stallOrnaments", "stall-wreaths": "touch_mistletoe_door_stallWreaths", "stall-knits": "touch_mistletoe_door_stallKnits", "reindeer-stable": "touch_mistletoe_door_reindeerStable" }, plaque: "touch_mistletoe_plaque" },
});

// The key a district is filed under: its own id, or a fair's season.
export function touchKey(districtId) {
  const id = String(districtId || "");
  const fair = /^([a-z]+-fair)-\d{4}$/.exec(id);
  return fair ? fair[1] : id;
}

// Any district with no touches of its own (a monthly arrival the generated plan lays out, or a district made before
// it has any): its first business is the counter, under its own name, with the shared board and plaque. So a new
// province has a counter, a board and a plaque the day it arrives; its own words come when someone writes them.
export const DEFAULT_CHALK = Object.freeze([{ key: "touch_default_chalk0" }, { tag: "weather:showers", key: "touch_default_chalk1" }, { tag: "weather:fair", key: "touch_default_chalk2" }]);
export const DEFAULT_PLAQUE = "touch_default_plaque";

// A district's own touches, or null (by id: see touchesOf for any district's, defaults and all).
export function touchesFor(districtId) {
  return DISTRICT_TOUCHES[touchKey(districtId)] || null;
}

// Every district's touches: its own, or the defaults worked out from the district itself.
export function touchesOf(district) {
  if (!district) return null;
  const own = touchesFor(district.id);
  if (own) return own;
  const business = (district.buildings || []).find((building) => building.label);
  return { counter: business?.id || null, chalk: DEFAULT_CHALK, doors: {}, plaque: district.landmark ? DEFAULT_PLAQUE : null };
}

// The building that is a district's counter, or null.
export function counterOf(district) {
  return touchesOf(district)?.counter || null;
}

// The name and line keys a business is shown under: the counter's own where the touches give one, else the building's.
export function businessWords(districtId, building) {
  if (!building?.label) return null;
  const touches = touchesFor(districtId);
  if (touches?.label && touches.counter === building.id) return { label: touches.label, sub: touches.sub };
  return { label: building.label, sub: `${building.label}Sub` };
}

// The chalkboard's line key for a day: the first line whose tag is among `tags` (a Set or array of contextOn's tags),
// else the untagged one. A district with no board of its own has the shared one.
export function chalkOn(districtId, tags = []) {
  const lines = touchesFor(districtId)?.chalk || DEFAULT_CHALK;
  const have = tags instanceof Set ? tags : new Set(tags);
  return (lines.find((line) => line.tag && have.has(line.tag)) || lines.find((line) => !line.tag))?.key || null;
}

// The sign on a building's door, or null.
export function doorSign(districtId, buildingId) {
  return touchesFor(districtId)?.doors?.[buildingId] || null;
}

// A district's landmark's plaque (its own or the shared one), or null for a district with no landmark.
export function plaqueOf(district) {
  return touchesOf(district)?.plaque || null;
}
