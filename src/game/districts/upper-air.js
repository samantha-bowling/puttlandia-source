// The Upper Air on foot: a sky farm that grows the weather. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of the salvage farm kit on the map. The
// province's own words (the sky theme): Hot Air, Cloudburst, Tailwind, Altitude, Weather Balloon, Updraft, Kite
// String, Drizzle. A farm whose crop is the weather: the hot air balloon is the landmark, as on the map, resting on
// the Launch Field; the weather stand sells what the farm grows; the boiler hall makes the hot air; the windpump and
// the wind spinner work the breeze. The giants are the sky's, come down to the ground: a cloud hanging just over
// the grass like a prize marrow, dandelion seeds the size of a person, a pinwheel and a weathervane taller than a house.
// Nothing that fights: the scrap aeroplane is a crop duster, parked.
//
//              north gate     silo
//     weathervane  boiler hall  farmhouse  |  windpump                 farmhouse
//                                          | weather stand                     weather mast
//   west gate ====== Kite String Lane ======+====================================== east gate
//     scarecrow                  pinwheel  |  farmhouse        wind spinner
//     balloon  ( the Launch Field )        |  dandelion seed        ( a cloud, hanging low )
//     windsock      aeroplane   tender     |  washing line     machine shed
//                                     south gate
//
// The crossroads layout (owner, 2026-11-10: each province's layout its own), but off the middle: Tailwind Road
// north to south and Kite String Lane west to east cross north-east of centre, so the south-west quarter is big
// enough for the Launch Field.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the weather stand) and the gathering place ("green", now the Launch Field). Everything else
// is appended after them; never rename one. The people are the Upper Air's own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const BRASS = "#C9962E";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 220, amp: 1, width: 30 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

// Each gate on its road's line: the crossing is at (4, -3), not the middle.
const CROSSING = { x: 4, z: -3 };
const GATES = [
  { side: "north", offset: 0, at: 9, spawnInset: 6 },
  { side: "east", offset: 0, at: 83 },
  { side: "south", offset: 0, at: 171 },
  { side: "west", offset: 0, at: 277 },
];

// The crossroads: Tailwind Road north to south, Kite String Lane west to east.
const TAILWIND_ROAD = { id: "tailwind-road", width: 3, points: [[CROSSING.x, -24], [CROSSING.x, 24]] };
const KITE_STRING_LANE = { id: "kite-string-lane", width: 3, points: [[-23, CROSSING.z], [23, CROSSING.z]] };
const GREEN = { x: -9, z: 9, r: 6 };
const PATCH = { x: -18, z: 2 };

const farmhouse = (id, x, z, ry, colorway) => ({
  id,
  asset: "gabled-farmhouse-c7534f",
  x,
  z,
  ry,
  params: { colorway, season: "summer", shutters: true },
  standIn: { w: 6, h: 6.2, d: 5, wall: PAPER, roof: POP, shape: "shop" },
});

const PLACE = {
  id: "upper-air",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#CFE6B0",
  coast: COAST,
  lagoon: { colour: "#6FC3E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "salvage-fence-run-e9538a", inset: 30, length: 4, gap: 6, params: { colorway: "commons" } },
  streets: [TAILWIND_ROAD, KITE_STRING_LANE],

  // The landmark: the map's hot air balloon, come down to rest at the Launch Field's edge.
  landmark: landmarkFrom("hot-air-balloon-a2a511", { x: -16.5, z: 7, ry: 30, params: {}, colour: POP }),

  buildings: [
    // The generated plan's business, kept by id: the Upper Air's is the weather stand, on the crossing's corner.
    {
      id: "kiosk",
      asset: "roadside-farm-stand-e218ca",
      x: 9,
      z: -8,
      ry: 180,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "barn-red", season: "summer", open: true },
      standIn: { w: 2, h: 2.5, d: 2, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The boiler hall, where the hot air is made.
    { id: "boiler-hall", asset: "riveted-boiler-hall-da0c09", x: -12, z: -10, ry: 90, params: { colorway: "mint-works", wear: "kept", fittings: true }, standIn: { w: 4, h: 5, d: 8, wall: PAPER, roof: SKY, shape: "shop" } },
    { id: "silo", asset: "rolled-plate-silo-42304a", x: -5, z: -21, ry: 0, params: { colorway: "cream-copper", wear: "kept" }, standIn: { w: 4, h: 9, d: 4, wall: PAPER, roof: BRASS, shape: "tower" } },
    { id: "windpump", asset: "windpump-tower-1633a9", x: 10, z: -19, ry: 200, params: { colorway: "sun-bleached", season: "summer" }, standIn: { w: 2, h: 7.93, d: 2, wall: PAPER, roof: POP, shape: "tower" } },
    // The cloud shed, where the small ones are kept in.
    { id: "machine-shed", asset: "machine-shed-be7361", x: 13, z: 17, ry: 330, params: { colorway: "cream-brass", wear: "kept", endWall: "open" }, standIn: { w: 8, h: 4.1, d: 4, wall: PAPER, roof: SKY, shape: "shop" } },
    farmhouse("home-1", -3, -13, 90, "cream-plaster"),
    farmhouse("home-2", 15, -12, 180, "ochre-barn"),
    farmhouse("home-3", 12, 7, 270, "orchard-plum"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Launch Field, where the balloons go up.
    { id: "green", ...GREEN, colour: "#B9DC94" },
  ],
  // Drawn only: the vegetable patch the scarecrow keeps.
  patches: [{ x: PATCH.x, z: PATCH.z, r: 2.4, colour: "#A88C64" }],

  props: [
    // The giants: the sky's, come down to the ground.
    // The cloud floats (`lift`), so there is nothing under it to bump into.
    { kind: "post", giant: true, asset: "towering-cloud-2e00f1", x: 18, z: 9, ry: 0, width: 7, lift: 4.5, params: { colorway: "noon-white", wear: "kept", altitude: 9 } },
    ...[
      [8, 14, 30],
      [19, 1, 200],
    ].map(([x, z, ry]) => ({ kind: "post", giant: true, asset: "dandelion-seed-c6a8b7", x, z, ry, height: 3.6, solid: 0.5, params: { colorway: "meadow" } })),
    { kind: "post", giant: true, asset: "remolino-pinwheel-1ca67e", x: 0, z: 3, ry: 45, height: 4.5, solid: 0.4, params: { colorway: "rainbow" } },
    { kind: "post", giant: true, asset: "weathervane-4b2013", x: -18, z: -8, ry: 120, height: 6, solid: 0.6, params: { colorway: "verdigris-brass", wear: "kept", vaneShape: "arrow" } },
    // The Launch Field's own: a small balloon tender, the crop duster parked, and the windsock.
    { kind: "crate", asset: "lighter-than-air-tender-0c7361", x: -3.5, z: 16.5, ry: 300, height: 3.5, solid: 1.2, params: { colorway: "seafoam-copper", wear: "kept" } },
    { kind: "crate", asset: "scrap-built-aeroplane-65ac95", x: -10, z: 18, ry: 30, width: 7, solid: 2.6, params: { colorway: "mint-seafoam", wear: "kept", wings: "biplane", load: "hopper" } },
    { kind: "post", asset: "windsock-d5df79", x: -17, z: 14.5, ry: 60, height: 4.5, solid: 0.4, params: { colorway: "international-orange", wind: 0.8 } },
    // The farm's: the wind spinner, the weather mast, steam off the boiler hall, the washing out.
    { kind: "post", asset: "oil-drum-wind-spinner-7c1a9d", x: 18, z: 2.5, ry: 250, height: 5, solid: 1, params: { colorway: "cream-brass", wear: "kept" } },
    { kind: "post", asset: "weather-station-mast-f84278", x: 19, z: -7, ry: 0, height: 4.5, solid: 0.9, params: { colorway: "galvanised", snowfall: 0 } },
    { kind: "post", asset: "steam-plume-f06841", x: -15.5, z: -14.5, ry: 0, height: 3, solid: 0.6, params: { colorway: "copper-vent", wear: "kept" } },
    { kind: "crate", asset: "washing-line-06b44e", x: 8, z: 20.5, ry: 0, width: 4, solid: 0.5, params: { colorway: "washday", wear: "kept" } },
    { kind: "post", asset: "salvage-scarecrow-eec74d", x: PATCH.x, z: PATCH.z, ry: 90, height: 2.4, solid: 0.5, params: { colorway: "orchard", wear: "kept" } },
    ...[
      [15.5, 3.5, 0],
      [-7, -16, 90],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "glass-cold-frame-3cf74e", x, z, ry, width: 2, solid: 0.8, params: { colorway: "verdigris-iron", wear: "kept", contents: "crowded" } })),
    ...[
      [6.5, -12, 20],
      [-8, -6.5, 70],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "salvage-crate-3a7e1d", x, z, ry, width: 0.9, solid: 0.5, detail: true, params: { colorway: "marigold-stock", wear: "kept" } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#A6CF8C", path: "#EDE3C8", wet: "#8DB574" },
  // On the map the Upper Air is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Upper Air's people, dealt as they always were, standing about the farm (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 10, z: -5.8, ry: 180 },
  { id: "greeter", role: "greeter", x: 1, z: 0.5, ry: 135 },
  { id: "custodian", role: "custodian", x: -13, z: 4, ry: 270 },
  { id: "local-1", role: "local", x: -3, z: -7, ry: 0 },
  { id: "local-2", role: "local", x: 8, z: 4, ry: 270 },
  { id: "local-3", role: "local", x: -5, z: 21, ry: 300 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 5 }];
const PATCH_OPEN = [{ x: PATCH.x, z: PATCH.z, r: 2.6 }];
// Nothing grows under the balloon.
const UNDER_BALLOON = [{ x: PLACE.landmark.x, z: PLACE.landmark.z, r: 4 }];
// Nor under the cloud: it hangs low, and a tree under it would read as its trunk.
const UNDER_CLOUD = [{ x: 18, z: 9, r: 4.5 }];
const AT_THE_CROSSING = [{ x: CROSSING.x, z: CROSSING.z, r: 3 }];
// Both roads: brass post lamps, with kite-string bunting strung across. The lane's lamps keep clear of the road's
// where they cross.
const roadFurniture = (street, keep) =>
  streetFurniture({ ...PLACE, residents: RESIDENTS }, street, {
    lamp: { asset: "brass-post-lamp-984201", height: 3.4, params: { colorway: "brass-verdigris", wear: "kept", arm: true } },
    bunting: { asset: "bunting-run-2ac207", at: 2.8, sag: 0.7, params: { colorway: "seaside-pastel", piece: "straight" } },
    spacing: 7,
    keep,
  });
const ROAD = [...roadFurniture(TAILWIND_ROAD, GREEN_OPEN), ...roadFurniture(KITE_STRING_LANE, [...GREEN_OPEN, ...AT_THE_CROSSING])];
const FIXED = { ...PLACE, props: [...PLACE.props, ...ROAD], residents: RESIDENTS };

// Fruit trees, and bushes, wildflowers and grass between them.
const GREENS = greenery(FIXED, {
  seed: "upper-air",
  keep: [...GREEN_OPEN, ...PATCH_OPEN, ...UNDER_BALLOON, ...UNDER_CLOUD],
  trees: {
    count: 10,
    make: (spot, rng, i) => ({ kind: "bush", asset: "fruit-tree-4bb1af", height: round(3.4 + rng() * 1.2), solid: 0.45, params: { colorway: i % 2 ? "orchard-summer" : "high-summer", wear: "kept" } }),
  },
  low: {
    count: 30,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "decor", asset: "wildflower-plant-cf4279", height: round(0.5 + rng() * 0.3), r: 0.3, params: { colorway: ["marigold", "cornflower-blue", "daisy-white"][i % 3 === 0 ? (i / 3) % 3 : 0], wear: "kept" } };
      return { kind: "bush", asset: "leafy-bush-d37bba", height: round(0.8 + rng() * 0.4), solid: 0.5, params: { colorway: i % 2 ? "summer-green" : "spring-flush", wear: "kept" } };
    },
  },
});

export const UPPER_AIR = { ...FIXED, props: [...FIXED.props, ...GREENS] };
