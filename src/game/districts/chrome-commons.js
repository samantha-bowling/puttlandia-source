// Chrome Commons on foot: a tidy town of tomorrow where everything runs on time. PURE DATA, read as Pink-Beak
// Atoll's is (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the
// arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of the transit arcology kit on the map. The
// province's own words (the city theme): Rush Hour, Timetable, Neon, Traffic Cone, Lamp Post, Parking, Express,
// Turnstile. A suburb of the future, small and friendly, not a city of towers: the neon pylon is the landmark, as on
// the map, at the corner of Timetable Square; the coffee kiosk is the business; the vertical farm grows the town's
// salad; the hover pod is charging; the townhouses are brick. The giants are the commute's, blown up: a traffic cone
// taller than a townhouse, a station clock that keeps the timetable, a parking meter and a kick scooter for a giant
// in a hurry. Nothing that patrols: no security cruisers.
//
//                    north gate     vertical farm
//     townhouse          ||       signal gantry       station clock
//     kick scooter       ||     neon pylon
//   west gate  coffee kiosk  ||  ( Timetable Square )   water basin     east gate
//     holo billboard     ||       capsule benches
//     parking meter      ||   transit shelter            traffic cone
//     townhouse  hover pod  ||        townhouse
//                    south gate
//
// The main street layout (owner, 2026-11-10: each province's layout its own): Express Avenue, a wide boulevard,
// straight up the town from the south gate to the north (the Midnight Shire's lane runs across; this one runs up).
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the coffee kiosk) and the gathering place ("green", now Timetable Square). Everything else is
// appended after them; never rename one. The people are the Commons' own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const VIOLET = "#7C6BD6";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 300, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

// The avenue runs up x = -2, so its gates are a little west of north and south.
const AVENUE_X = -2;
const GATES = [
  { side: "north", offset: 0, at: 356, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 184 },
  { side: "west", offset: 0, at: 270 },
];

// Express Avenue: the town's one street, a wide boulevard, south gate to north.
const EXPRESS_AVENUE = { id: "express-avenue", width: 4, points: [[AVENUE_X, -24], [AVENUE_X, 24]] };
const GREEN = { x: 8, z: 0, r: 5.5 };

const townhouse = (id, x, z, ry, colorway) => ({
  id,
  asset: "townhouse-row-unit-b9544b",
  x,
  z,
  ry,
  params: { colorway, piece: "detached", lights: 2 },
  standIn: { w: 4, h: 7.5, d: 8, wall: PAPER, roof: VIOLET, shape: "shop" },
});

// The way in from the east and west gates to the rest of the paths, round the buildings (the paths review, owner 2026-11-24).
const EAST_GATE_LANE = { id: "east-gate-lane", width: 2.4, points: [[22.1, 0], [16.1, 0], [10.1, 0], [4, 0], [-2, 0]] };
const WEST_GATE_LANE = { id: "west-gate-lane", width: 2.4, points: [[-20.4, 0], [-14.6, 0.6], [-8.8, 1.1], [-3, 0.6], [-2, 0]] };

const PLACE = {
  id: "chrome-commons",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#DCE6D2",
  coast: COAST,
  lagoon: { colour: "#6FC3E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "boundary-fence-run-ed6782", inset: 30, length: 4, gap: 6, params: { colorway: "arcology-white", piece: "straight", infill: "glass" } },
  streets: [EXPRESS_AVENUE, EAST_GATE_LANE, WEST_GATE_LANE],

  // The landmark: the map's neon pylon, at the corner of Timetable Square.
  landmark: landmarkFrom("neon-sign-pylon-dcc03c", { x: 6, z: -7, ry: 270, params: {}, colour: VIOLET }),

  buildings: [
    // The generated plan's business, kept by id: the Commons' is the coffee kiosk, on the avenue.
    {
      id: "kiosk",
      asset: "coffee-kiosk-406d3e",
      x: -8.5,
      z: -3,
      ry: 90,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "sage", hatch: "open" },
      standIn: { w: 4, h: 3.2, d: 4, wall: PAPER, roof: VIOLET, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The vertical farm, where the town's salad grows.
    { id: "vertical-farm", asset: "vertical-farm-tower-77d887", x: 11, z: -14, ry: 225, params: { colorway: "chrome-white", floors: 3, planting: 0.9 }, standIn: { w: 8, h: 21, d: 8, wall: PAPER, roof: SKY, shape: "tower" } },
    townhouse("home-1", -10, -15, 90, "brick-red"),
    townhouse("home-2", -10, 13, 90, "cream-clapboard"),
    townhouse("home-3", 8.5, 14.5, 270, "olive-front"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: Timetable Square, off the avenue.
    { id: "green", ...GREEN, colour: "#C9D3DC" },
  ],
  patches: [],

  props: [
    // Timetable Square's own: the water basin and capsule benches.
    { kind: "tub", asset: "plaza-water-basin-8c8185", x: 13, z: 2.5, ry: 0, width: 3, solid: 1.5, params: { colorway: "mint-court", piece: "basin" } },
    ...[
      [8, 5.2, 180],
      [3.3, 2.5, 90],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "floating-capsule-bench-f6eb72", x, z, ry, width: 2, solid: 0.6, params: { colorway: "violet-transit", plan: "straight" } })),
    // The avenue's: the transit shelter, the signal gantry, the hover pod charging, the holo billboard.
    { kind: "crate", asset: "transit-shelter-canopy-16d66c", x: 2.2, z: 9, ry: 270, width: 4, solid: 1, params: { colorway: "violet-transit", endScreens: true } },
    { kind: "post", asset: "traffic-signal-gantry-e02176", x: 1.6, z: -13, ry: 270, height: 4.7, solid: 0.6, params: { colorway: "civic-violet", span: "cantilever" } },
    { kind: "crate", asset: "commuter-hover-pod-5b6307", x: -7.5, z: 6.5, ry: 0, width: 2, solid: 1.1, params: { colorway: "butter-cab", glazing: "canopy" } },
    { kind: "post", asset: "vehicle-charging-post-45cbb8", x: -5.5, z: 4.5, ry: 270, height: 1.4, solid: 0.3, params: { colorway: "mint-glass" } },
    { kind: "crate", asset: "holo-billboard-frame-96e583", x: -14.5, z: 3, ry: 90, width: 4, solid: 0.8, params: { colorway: "aurora", mount: "stand" } },
    // The giants: the commute's, blown up.
    { kind: "post", giant: true, asset: "traffic-cone-33e81e", x: 16, z: 9.5, ry: 0, height: 5, solid: 1.4, params: { colorway: "taxi-yellow", bands: "two" } },
    { kind: "post", giant: true, asset: "station-clock-post-eaaf63", x: 15.5, z: -6, ry: 270, height: 7, solid: 0.7, params: { colorway: "royal-blue", faces: "double" } },
    { kind: "post", giant: true, asset: "parking-meter-e9cf71", x: -16, z: 10, ry: 90, height: 4.5, solid: 0.8, params: { colorway: "meter-red", head: "twin" } },
    { kind: "crate", giant: true, asset: "scooter-b4b718", x: -15.5, z: -6, ry: 200, height: 3.5, solid: 1.2, params: { colorway: "mint" } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#C2CEB8", path: "#EEF0F4", wet: "#AAB7A0", paths: "paved" },
  // On the map the Commons is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Commons' people, dealt as they always were, standing about the town (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -4.9, z: -1.5, ry: 90 },
  { id: "greeter", role: "greeter", x: 2.5, z: -3, ry: 90 },
  { id: "custodian", role: "custodian", x: 4, z: -9.5, ry: 90 },
  { id: "local-1", role: "local", x: 0.8, z: 11.5, ry: 270 },
  { id: "local-2", role: "local", x: -12, z: -1, ry: 90 },
  { id: "local-3", role: "local", x: 13, z: 7.5, ry: 225 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 5 }];
// Express Avenue: neon pylons for lamp posts, both sides, and the commons' canopy trees between them.
const AVENUE = streetFurniture({ ...PLACE, residents: RESIDENTS }, EXPRESS_AVENUE, {
  lamp: { asset: "neon-sign-pylon-dcc03c", height: 3.2, params: { colorway: "transit-cyan" } },
  spacing: 7,
  keep: GREEN_OPEN,
  tree: (spot, i) => ({ kind: "bush", asset: "sculptural-canopy-tree-681c3d", ry: (i * 71) % 360, height: 4.2 + (i % 3) * 0.3, solid: 0.45, params: { colorway: i % 2 ? "mint-terrace" : "blossom-court", growth: "street" } }),
  treeSpacing: 9,
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...AVENUE], residents: RESIDENTS };

// Canopy trees, and clipped shrubs and pastel flowers between them.
const GREENS = greenery(FIXED, {
  seed: "chrome-commons",
  keep: GREEN_OPEN,
  trees: {
    count: 9,
    make: (spot, rng, i) => ({ kind: "bush", asset: "sculptural-canopy-tree-681c3d", height: round(3.8 + rng() * 1.2), solid: 0.45, params: { colorway: ["plaza-white", "violet-mall", "amber-dusk"][i % 3], growth: "plaza" } }),
  },
  low: {
    count: 30,
    make: (spot, rng, i) => {
      if (i % 2) return { kind: "bush", asset: "faceted-shrub-blob-04ce6b", height: round(0.8 + rng() * 0.4), solid: 0.5, params: { colorway: i % 4 === 1 ? "clipped-mint" : "arc-garden", form: "clipped" } };
      return { kind: "decor", asset: "pastel-flowering-plant-d16a03", height: round(0.5 + rng() * 0.3), r: 0.3, params: { colorway: ["blossom-pink", "violet-civic", "peach-verge"][(i / 2) % 3] } };
    },
  },
});

export const CHROME_COMMONS = { ...FIXED, props: [...FIXED.props, ...GREENS] };
