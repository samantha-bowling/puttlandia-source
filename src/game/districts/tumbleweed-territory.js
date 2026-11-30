// Tumbleweed Territory on foot: a sunbaked desert crossroads. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of the frontier town kit on the map. The
// province's own words (the desert theme): Dust Devil, Cactus, Dry Spell, Tumbleweed, Sandstone, Heatwave, Mirage,
// Sunbaked. A crossroads, not a gunfight: no saloon, no jail, nothing that shoots, as the game's rules ask. The diner
// is the business, the general store and the post office the town, the water tower and the windpump keep it going,
// and the Crossroads (the green) has its well. The giants are the heat's: tumbleweeds as tall as the huts, an ice
// cream cone melting in the heatwave, a rocking chair for a giant's porch, a prickly pear and a saguaro twice the
// landmark's height. No water: it is a desert.
//
//                          north gate
//      saguaro      diner     |  post office     water tower
//                   ice cream |  general store       giant saguaro
//   west gate ==== Dusty Road == ( the Crossroads, well ) ==== Dusty Road ==== east gate
//      rocking chair  hut     |    hut                  windpump
//          nopal              |  tumbleweed
//                   Main Street (south gate)
//
// The crossroads layout (owner, 2026-11-10: each province's layout its own): two straight roads meeting at the plaza.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the diner) and the gathering place ("green", now the Crossroads). Everything else is
// appended after them; never rename one. The people are the Territory's own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, GOLD } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const TERRACOTTA = "#C8643B";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 240, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 0, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 270 },
];

// The crossroads: Main Street north to south, Dusty Road west to east, meeting at the plaza by the well.
const MAIN_STREET = { id: "main-street", width: 3, points: [[0, -23], [0, 23]] };
const DUSTY_ROAD = { id: "dusty-road", width: 3, points: [[-22, 0], [22, 0]] };
const GREEN = { x: 0, z: 0, r: 5 };

const PLACE = {
  id: "tumbleweed-territory",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#EAD7AC",
  coast: COAST,
  lagoon: { colour: "#6FC3E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "dogEar" } },
  streets: [MAIN_STREET, DUSTY_ROAD],

  // The landmark: the map's saguaro, on the north-west corner lot.
  landmark: landmarkFrom("saguaro-cactus-6b27eb", { x: -15, z: -15, ry: 200, params: { colorway: "sonoran" }, colour: POP }),

  buildings: [
    // The generated plan's business, kept by id: the Territory's is the diner, on the north-west corner.
    {
      id: "kiosk",
      asset: "street-diner-40fc87",
      x: -7,
      z: -8.5,
      ry: 90,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "cherry-chrome", lights: 1, flue: true },
      standIn: { w: 8, h: 5.45, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    { id: "general-store", asset: "general-store-a2187a", x: 8, z: -9, ry: 270, params: { colorway: "painted-sage", width: "6", parapet: "stepped", boomtown: 0.6 }, standIn: { w: 6, h: 6, d: 8, wall: PAPER, roof: GOLD, shape: "shop" } },
    { id: "post-office", asset: "telegraph-and-post-office-71d3ff", x: 7, z: -19, ry: 270, params: { colorway: "painted-cream", parapet: "pediment" }, standIn: { w: 4, h: 6.47, d: 6, wall: PAPER, roof: POP, shape: "shop" } },
    { id: "water-tower", asset: "water-tower-dd6200", x: 17, z: -12, ry: 200, params: { colorway: "signal-red", form: "timber-stage" }, standIn: { w: 3.92, h: 7.89, d: 3.98, wall: TERRACOTTA, roof: PAPER, shape: "tower" } },
    { id: "windpump", asset: "windpump-tower-1633a9", x: 17, z: 13, ry: 250, params: { colorway: "barn-red", season: "summer" }, standIn: { w: 2, h: 7.93, d: 2, wall: PAPER, roof: POP, shape: "tower" } },
    { id: "home-1", asset: "mountain-refuge-hut-32ab1e", x: -9, z: 9.5, ry: 90, params: { colorway: "storm-pine", bench: true, snowfall: 0 }, standIn: { w: 6, h: 4.41, d: 6, wall: PAPER, roof: TERRACOTTA, shape: "shop" } },
    { id: "home-2", asset: "mountain-refuge-hut-32ab1e", x: 9, z: 9.5, ry: 270, params: { colorway: "silvered-larch", bench: true, snowfall: 0 }, standIn: { w: 6, h: 4.41, d: 6, wall: PAPER, roof: TERRACOTTA, shape: "shop" } },
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Crossroads, where the two roads meet.
    { id: "green", ...GREEN, colour: "#E5C795" },
  ],
  patches: [
    { x: -18, z: -6, r: 2.2, colour: "#DCC08C" },
    { x: 18, z: 5, r: 2, colour: "#DCC08C" },
  ],

  props: [
    // The Crossroads' well, on the plaza's corner.
    { kind: "crate", asset: "country-well-8feec8", x: -4, z: 4, ry: 30, height: 2.5, solid: 1.1, params: { colorway: "old-rancho", bucket: "up" } },
    // The giants: the heat's, blown up.
    ...[
      [-16, 6, 0, "desert-straw"],
      [6, 18, 50, "fresh-gold"],
    ].map(([x, z, ry, colorway]) => ({ kind: "tub", giant: true, asset: "tumbleweed-077954", x, z, ry, height: 3.6, solid: 1.8, params: { colorway } })),
    { kind: "post", giant: true, asset: "ice-cream-cone-9d3d4b", x: 3.5, z: -3.8, ry: 20, height: 4.5, solid: 0.9, params: { colorway: "strawberry-cream", scoopSize: 1 } },
    { kind: "chair", giant: true, asset: "porch-rocking-chair-89b2d7", x: -15, z: -4.5, ry: 120, height: 4, solid: 1.9, params: { colorway: "fresh-pine", arms: true } },
    { kind: "post", giant: true, asset: "nopal-797b9a", x: -7, z: 18, ry: 30, height: 4.5, solid: 1.1, params: { colorway: "nopal" } },
    { kind: "post", giant: true, asset: "saguaro-cactus-8b588d", x: 17, z: -4, ry: 80, height: 9, solid: 1.1, params: { colorway: "sonoran", arms: 3 } },
    // The town's yard: troughs, straw and red rock.
    { kind: "crate", asset: "plank-trough-baf3d5", x: -11, z: 3.5, ry: 0, width: 2.5, solid: 0.8, params: { colorway: "pine-and-iron", fill: "water" } },
    ...[
      [-4, -14, 20],
      [4.5, -14, 300],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "porch-straw-bale-c47f80", x, z, ry, width: 1.2, solid: 0.5, detail: true, params: { colorway: "golden-straw" } })),
    ...[
      [16, 19, 200, "painted-desert"],
      [-17, 15, 100, "buff-sandstone"],
    ].map(([x, z, ry, colorway]) => ({ kind: "crate", asset: "sandstone-outcrop-75800b", x, z, ry, width: 4, solid: 1.8, params: { colorway } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "sun-bleached" } };
    }),
  ],
  creatures: [],
  look: { surround: "#D9BE8C", path: "#F3E6C6", wet: "#C2A779" },
  // On the map the Territory is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Territory's people, dealt as they always were, standing about the crossroads (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -3.4, z: -11.5, ry: 90 },
  { id: "greeter", role: "greeter", x: 3, z: 3.2, ry: 180 },
  { id: "custodian", role: "custodian", x: -11, z: -13, ry: 300 },
  { id: "local-1", role: "local", x: -4, z: 13, ry: 90 },
  { id: "local-2", role: "local", x: 3, z: -17.5, ry: 270 },
  { id: "local-3", role: "local", x: 13, z: 4, ry: 225 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 6 }];
// Both roads: warm stone lamps, with warm bunting strung across.
const roadFurniture = (street) =>
  streetFurniture({ ...PLACE, residents: RESIDENTS }, street, {
    lamp: { asset: "campus-lamp-post-579291", height: 4, params: { colorway: "warm-stone", founded: "1890" } },
    bunting: { asset: "bunting-run-2ac207", at: 3.2, sag: 0.7, params: { colorway: "fete-warm", piece: "straight" } },
    spacing: 7,
    keep: GREEN_OPEN,
  });
const ROAD = [...roadFurniture(MAIN_STREET), ...roadFurniture(DUSTY_ROAD)];
const FIXED = { ...PLACE, props: [...PLACE.props, ...ROAD], residents: RESIDENTS };

// Saguaros, and agaves, prickly pear and tumbleweeds in the sand.
const GREENS = greenery(FIXED, {
  seed: "tumbleweed-territory",
  keep: GREEN_OPEN,
  trees: {
    count: 8,
    make: (spot, rng) => ({ kind: "bush", asset: "saguaro-cactus-8b588d", height: round(3.5 + rng() * 1.5), solid: 0.45, params: { colorway: "sonoran" } }),
  },
  low: {
    count: 30,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "bush", asset: "agave-faf53a", height: round(0.9 + rng() * 0.4), solid: 0.6, params: { colorway: "verde" } };
      if (i % 3 === 1) return { kind: "decor", asset: "tumbleweed-077954", height: round(0.8 + rng() * 0.4), r: 0.45, params: { colorway: "sun-bleached" } };
      return { kind: "bush", asset: "nopal-797b9a", height: round(1 + rng() * 0.4), solid: 0.4, params: { colorway: "nopal" } };
    },
  },
});

export const TUMBLEWEED_TERRITORY = { ...FIXED, props: [...FIXED.props, ...GREENS] };
