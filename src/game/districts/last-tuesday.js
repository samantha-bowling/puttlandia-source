// Last Tuesday on foot: a hearth camp that slipped one day behind the rest of the nation and decided it liked the
// view. PURE DATA, read as Pink-Beak Atoll's is (src/game/districts/pink-beak-atoll.js explains every field;
// src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-23: "a hand made district for all of the future districts"), in place of the
// generated plan and of the Chronos Hearth kit's place on the map. The province's board (the 2027 calendar canvas):
// a palisade village of log houses round the campfire common, with the log bench everyone saves you a seat on; the
// workshop row (the assembly workbench, the charcoal kiln and the core's stabiliser, always nearly finished); and at
// the far end the Time Core, cracked and humming teal in its crater, ringed by a sundial nobody trusts (the owner's
// own, `own-garden-oddities`), behind a polite fence and a sign. Warm clay and moss, smoke from the hearths, no moon
// and no metal shine.
//
// Left out on purpose, whatever the kit holds (owner, 2026-11-23): the kit's hide-working pieces (the fleshing
// workstation, the stretching rack, the waterproofing vat, the hide larder, door and funnel, the hide bellows), flint
// knapping and its seam, the edge-maintenance station, the firewood stand and anything with a blade, and the food
// smoker (its knobs are hides and meat). Nobody here is lost; they just like it.
//
//                        north gate
//            log house       ||          log house
//   palisade                 ||                         workshop row        ( the crater )
//   west gate === post hut ( campfire common ) ========== workbench  kiln  stabiliser   Time Core   east gate
//                    log bench                                            polite fence, sign, sundial
//            log house       ||          log house
//                        south gate
//
// The stockade layout (owner, 2026-11-10: each province's layout its own): the palisade is the district's own
// fence, round a common in the middle, and one lane runs out east through the workshops to the crater.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark", now the Time
// Core), the business ("kiosk", now the post hut, where the Postmaster delivers today's letters tomorrow) and the
// gathering place ("green", now the campfire common). Everything else is appended after them; never rename one. The
// people are Last Tuesday's own, dealt as they always were (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
// The board's palette: clay, moss, hearth, core glow, flint.
const CLAY = "#C98A4B";
const MOSS = "#6F7A3A";
const HEARTH = "#B4532A";
const CORE_GLOW = "#2FC9B3";

// A round camp, bulging east for the crater.
// Lopsided (owner, 2026-11-23: no more round districts): the stockade is roundish, but the crater pushes the camp out
// east into a lobe of its own, and the south-west side is pulled in a little.
const COAST = {
  radius: 26,
  bumps: [
    { at: 90, amp: 7, width: 30 },
    { at: 0, amp: 1.5, width: 40 },
    { at: 195, amp: 3, width: 45 },
    { at: 240, amp: -1.5, width: 20 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: -5, at: 349, spawnInset: 6 },
  // The east gate's way in bends south of the Time Core to Workshop Row (paths review, owner 2026-11-25).
  { side: "east", offset: 0, at: 92, way: [[24.6, -2.2], [19.5, -3.4], [16.9, -2.1], [15.4, 0], [14, 0]] },
  { side: "south", offset: -6, at: 194 },
  { side: "west", offset: 0, at: 270 },
];

// The campfire common, west of the middle; the crater at the far east.
const COMMON = { x: -6, z: 0, r: 5.5 };
const FIRE = { x: -6, z: -2.2 };
const CRATER = { x: 20, z: 0, r: 4.5 };
// The lanes: west gate to the common, on out east through the workshops to the crater; north and south to the common.
const WEST_LANE = { id: "west-lane", width: 3, points: [[-25, 0], [COMMON.x - COMMON.r + 0.6, 0]] };
const WORKSHOP_ROW = { id: "workshop-row", width: 3, points: [[COMMON.x + COMMON.r - 0.6, 0], [CRATER.x - CRATER.r - 1.5, 0]] };
const NORTH_LANE = { id: "north-lane", width: 2.5, points: [[-2.6, COMMON.z - COMMON.r + 0.8], [-4.8, -9.5], [-4.8, -25]] };
const SOUTH_LANE = { id: "south-lane", width: 2.5, points: [[COMMON.x, COMMON.z + COMMON.r - 0.6], [COMMON.x, 26]] };

// The log houses, in the four corners round the common, doors to it.
const house = (id, asset, x, z, ry, colorway, extra = {}) => ({
  id,
  asset,
  x,
  z,
  ry,
  params: { colorway, ...extra },
  standIn: asset === "log-cabin-4fac3b" ? { w: 6, h: 5.5, d: 7, wall: CLAY, roof: MOSS, shape: "shop" } : { w: 8, h: 6, d: 8, wall: CLAY, roof: MOSS, shape: "shop" },
});

const PLACE = {
  id: "x-chronos-hearth-terrain-764465",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#A89A6A",
  coast: COAST,
  lagoon: { colour: "#6FC3E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  // The palisade is the camp's own fence, all the way round.
  fence: { asset: "palisade-wall-621e29", inset: 30, length: 3, gap: 6, params: { colorway: "fire-hardened", piece: "straight", era: "timber", condition: "intact" } },
  streets: [WEST_LANE, WORKSHOP_ROW, NORTH_LANE, SOUTH_LANE],

  // The landmark: the damaged Time Core, cracked and humming teal in its crater.
  landmark: landmarkFrom("damaged-time-core-2fbf9b", { x: CRATER.x, z: CRATER.z, ry: 270, params: { colorway: "verdigris-relic", power: "flickering", damage: "cracked", condition: "damaged" }, colour: CORE_GLOW }),

  buildings: [
    // The generated plan's business, kept by id: Last Tuesday's is the post hut, by the west lane.
    {
      id: "kiosk",
      asset: "telegraph-and-post-office-71d3ff",
      x: -18,
      z: -8.5,
      ry: 90,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "dusty-pine", parapet: "flat", entrance: "left" },
      standIn: { w: 4, h: 6.5, d: 6, wall: PAPER, roof: HEARTH, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    house("home-1", "porch-log-cabin-d2f3ef", -10.5, -15, 180, "golden-pine", { chimney: true, season: "autumn" }),
    house("home-2", "log-cabin-4fac3b", 3, -12.5, 225, "moss-roof", { shutters: true }),
    house("home-3", "log-cabin-4fac3b", -16, 12, 45, "pine-cabin", { shutters: true }),
    house("home-4", "porch-log-cabin-d2f3ef", 3.5, 12.5, 315, "weathered-spruce", { chimney: true, season: "autumn" }),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the campfire common.
    { id: "green", ...COMMON, colour: "#B79A68" },
  ],
  patches: [
    // The crater, scorched dark round the Time Core.
    { ...CRATER, colour: "#6B5A42" },
  ],

  props: [
    // The campfire common: the fire at its north side, and the log benches round it, the south side left open (the
    // seat everyone saves you is the open one).
    { kind: "tub", asset: "open-campfire-5b463f", x: FIRE.x, z: FIRE.z, ry: 0, width: 1.6, solid: 0.9, params: { colorway: "river-stone", fire: "burning", condition: "intact" } },
    ...[270, 330, 30, 90].map((at) => {
      const a = (at * Math.PI) / 180;
      return { kind: "bench", asset: "hearth-log-bench-c3c5ec", x: round(FIRE.x + Math.sin(a) * 2.8), z: round(FIRE.z - Math.cos(a) * 2.8), ry: (at + 180) % 360, width: 1.8, solid: 0.6, params: { colorway: "campfire-oak", era: "timber", condition: "intact" } };
    }),
    // The workshop row, along the lane to the crater: the workbench, the kiln, the log store and the firewood stand.
    { kind: "crate", asset: "upgradeable-assembly-workbench-a18ff3", x: 3.5, z: -3, ry: 180, width: 2, solid: 0.9, params: { colorway: "weathered", era: "timber", workpiece: "in-progress", condition: "intact" } },
    { kind: "crate", asset: "charcoal-production-kiln-853efe", x: 7.5, z: 3.5, ry: 0, height: 1.6, solid: 1, params: { colorway: "river-clay", stage: "firing", airHoles: "four", condition: "intact" } },
    { kind: "crate", asset: "log-store-25e0b5", x: 2.5, z: 4, ry: 0, width: 2, solid: 0.8, params: { colorway: "hearth-oak", fill: "full", condition: "intact" } },
    // The core's stabiliser, always nearly finished, at the crater's edge.
    { kind: "crate", asset: "time-core-stabilizer-034ed1", x: 13.5, z: -3.5, ry: 90, height: 2.2, solid: 0.9, params: { colorway: "hearth-oak", stage: "rings", power: "subtle", condition: "intact" } },
    // The polite fence round the crater's near side, its sign ("Please do not touch the present"), and the sundial
    // nobody trusts beside it (the owner's own model).
    // The fence runs round the crater's near side (each run along the rim, not out from it), with a gap where the
    // workshop lane comes in.
    ...[-85, -55, -25, 25, 55, 85].map((off) => {
      const at = 270 + off;
      const a = (at * Math.PI) / 180;
      return { kind: "post", asset: "picket-fence-run-9310c1", x: round(CRATER.x + Math.sin(a) * (CRATER.r + 1.4)), z: round(CRATER.z - Math.cos(a) * (CRATER.r + 1.4)), ry: at % 360, height: 1.1, solid: 0.3, params: { colorway: "classic-white", piece: "straight", tip: "round" } };
    }),
    { kind: "sign", asset: "signpost-0bf523", x: 14, z: 3.6, ry: 270, solid: 0.4, params: { colorway: "weathered-oak", season: "autumn", boards: 1 } },
    { kind: "post", giant: true, asset: "own-garden-oddities", x: 16, z: -6.5, ry: 200, height: 2.4, solid: 0.7, params: { kind: "sundial" } },
    // The giants, time's own, blown up: an hourglass by the common that nobody turns, and a clock that stopped at
    // home time (it is always home time somewhere, usually here).
    { kind: "post", giant: true, asset: "an-hourglass-with-sand-ec9f11", x: -1.5, z: 5.5, ry: 20, height: 4, solid: 0.9, params: { colorway: "walnut", sand: 0.5 } },
    { kind: "post", giant: true, asset: "wall-clock-0c555c", x: 7, z: -6.5, ry: 200, height: 2.6, solid: 0.8, params: { colorway: "green-gloss", time: "home-time", markers: "twelve" } },
    // What came down with the core: pieces of its machine round the crater, overgrown.
    { kind: "crate", asset: "salvaged-machine-hull-section-e18dc6", x: 25.5, z: -5, ry: 30, width: 2.4, solid: 1.1, params: { colorway: "verdigris-wreck", part: "wing-root", condition: "overgrown" } },
    { kind: "crate", asset: "salvaged-machine-hull-section-e18dc6", x: 26, z: 5, ry: 120, width: 2.2, solid: 1, params: { colorway: "verdigris-wreck", part: "engine-duct", condition: "overgrown" } },
    { kind: "crate", asset: "salvaged-machine-hull-section-e18dc6", x: 20, z: 7.5, ry: 200, width: 2, solid: 1, params: { colorway: "pale-salvage", part: "cargo-pod", condition: "damaged" } },
    // The camp's own work, all in hand: the mortar pit, the water filter, the quern, the wattle jig, a second log store.
    { kind: "crate", asset: "lime-mortar-mixing-pit-57c677", x: 9.5, z: 8.5, ry: 20, width: 3, solid: 1.3, params: { colorway: "quarry-grey", state: "mixed", condition: "intact" } },
    { kind: "crate", asset: "gravity-water-filter-stack-4a54f5", x: -12.5, z: -5, ry: 90, height: 1.6, solid: 0.7, params: { colorway: "terracotta-hearth", state: "filtering", condition: "intact" } },
    { kind: "crate", asset: "saddle-quern-food-mill-8e3657", x: -1.5, z: -6.5, ry: 0, width: 0.8, solid: 0.4, detail: true, params: { colorway: "sandstone-ash", contents: "grain", condition: "intact" } },
    { kind: "crate", asset: "wattle-panel-weaving-jig-d1aa1c", x: -12.5, z: 5.5, ry: 60, width: 3, solid: 1.2, params: { colorway: "green-willow", panelWidth: "3m", progress: "half", condition: "intact" } },
    { kind: "crate", asset: "log-store-25e0b5", x: -21, z: 6, ry: 90, width: 2, solid: 0.8, params: { colorway: "hearth-oak", fill: "half", condition: "intact" } },
    // Supper: the hearth's cooking lift by the common.
    { kind: "crate", asset: "adjustable-hearth-cooking-lift-bc42d1", x: COMMON.x - 4.2, z: COMMON.z + 3.6, ry: 45, height: 1.8, solid: 0.6, params: {} },
    // The withy coppice by the north houses, where the wattle comes from.
    ...[
      [11, -15],
      [13.5, -12.5],
      [8, -18],
    ].map(([x, z], i) => ({ kind: "bush", asset: "managed-withy-coppice-5b7759", x, z, ry: (i * 97) % 360, height: 2.6, solid: 0.6, params: { colorway: "golden-osier", stage: "full", season: "autumn" } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#8E8A55", path: "#C9A878", wet: "#7E7A48" },
  // On the map Last Tuesday is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// Last Tuesday's people, dealt as they always were (roles: src/lib/story-roles.js): the Postmaster at the post hut,
// the greeter who says "Welcome back" at the west gate, the Timekeeper (custodian) by the sundial, the Woodcutter at
// the log store, the Tinkerer at the stabiliser.
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -14.5, z: -3, ry: 270 },
  { id: "greeter", role: "greeter", x: -20, z: 2.5, ry: 90 },
  { id: "custodian", role: "custodian", x: 14.5, z: -6.2, ry: 90 },
  { id: "local-1", role: "local", x: 0.5, z: 5.5, ry: 180 },
  { id: "local-2", role: "local", x: 8.5, z: -2.6, ry: 120 },
  { id: "local-3", role: "local", x: -10.5, z: 6, ry: 45 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const COMMON_OPEN = [{ x: COMMON.x, z: COMMON.z, r: COMMON.r + 1 }];
const CRATER_OPEN = [{ x: CRATER.x, z: CRATER.z, r: CRATER.r + 2.5 }];
// The lanes: hearth lanterns on posts.
const LANES = [WEST_LANE, WORKSHOP_ROW].flatMap((street) =>
  streetFurniture({ ...PLACE, residents: RESIDENTS }, street, {
    lamp: { asset: "lantern-post-f47665", height: 2.8, params: {} },
    spacing: 8,
    keep: [...COMMON_OPEN, ...CRATER_OPEN],
  })
);
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANES], residents: RESIDENTS };

// Oaks and young pines, ferns and moss-covered stumps: the kit's own woodland, between the houses and the palisade.
const GREENS = greenery(FIXED, {
  clear: GATES.filter((gate) => gate.way).map((gate) => ({ points: gate.way, width: 2.4 })),
  seed: "last-tuesday",
  keep: [...COMMON_OPEN, ...CRATER_OPEN],
  trees: {
    count: 14,
    make: (spot, rng, i) => (i % 2 ? { kind: "bush", asset: "broadleaf-oak-997c22", height: round(5 + rng() * 1.5), solid: 0.5, params: {} } : { kind: "bush", asset: "young-pine-0d7695", height: round(4 + rng() * 1.5), solid: 0.45, params: {} }),
  },
  low: {
    count: 34,
    make: (spot, rng, i) =>
      [
        { kind: "decor", asset: "fern-plant-1559b8", height: round(0.6 + rng() * 0.3), r: 0.4, params: {} },
        { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.7 + rng() * 0.4), solid: 0.5, params: {} },
        { kind: "crate", asset: "fern-covered-boulder-2e0375", width: round(1.4 + rng() * 0.6), solid: 0.6, params: { colorway: "riverbank", climate: "lush" } },
        { kind: "crate", asset: "moss-covered-stump-7253ab", height: round(0.8 + rng() * 0.4), solid: 0.4, params: { colorway: "valley-floor", climate: "lush" } },
      ][i % 4],
  },
});

export const LAST_TUESDAY = { ...FIXED, props: [...FIXED.props, ...GREENS] };
