// Sweater Weather on foot. A hill town that started knitting in September and could
// not stop. One lane winds up the terraces from the wool market at the bottom, past the cottages, to the Great Cosy
// (the old watchtower) and the sheep fold at the top.
//
//                              the sheep fold (top of the hill)
//                  terrace wall  ~~~~~~~~~~  || ~~~~~~~~ terrace wall
//              cottage      giant rocking chair   ( the Great Cosy )   cottage
//                  terrace wall  ~~~~~~~~ ||  ~~~~~~~~~~~ terrace wall
//        west gate  cottage    the Wool Shop  ||   cottage       washing lines       east gate
//                    ( the wool market: trestles, baskets, bunting )
//                                 south gate
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const STRAW = "#D9B25F";
const PUMPKIN = "#D9652B";
const CRANBERRY = "#9E2F45";
const OATMEAL = "#EFE2C6";

// A teardrop: broad at the foot of the hill, narrowing up to the fold at the top.
const COAST = {
  radius: 24,
  bumps: [
    { at: 0, amp: 6, width: 24 },
    { at: 180, amp: 2.5, width: 70 },
    { at: 75, amp: -2.5, width: 40 },
    { at: 285, amp: -2, width: 40 },
    { at: 220, amp: 1.5, width: 30 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};
const GATES = [
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 250 },
  { side: "east", offset: 0, at: 112 },
];

const MARKET = { x: -1, z: 12.5, r: 5 };
// The lane winds up the hill in switchbacks, from the market to the fold.
const HILL_LANE = { id: "hill-lane", width: 2.8, points: [[0.5, 25.5], [-1, MARKET.z + MARKET.r - 0.6]] };
const UP_LANE = { id: "up-lane", width: 2.8, points: [[-1, MARKET.z - MARKET.r + 0.6], [5, 2], [-4, -7], [2, -16], [1, -18.8]] };
const WEST_LANE = { id: "west-lane", width: 2.6, points: [[-22.5, 8], [MARKET.x - MARKET.r + 0.6, 11.5]] };
const EAST_LANE = { id: "east-lane", width: 2.6, points: [[MARKET.x + MARKET.r - 0.6, 11.5], [12, 7], [20.5, 7.5]] };

// Terrace walls along the contours: gentle arcs across the hill, broken where the lane climbs through.
const terrace = (cz, radius, from, to, step, gaps) => {
  const out = [];
  for (let at = from; at <= to; at += step) {
    const a = (at * Math.PI) / 180;
    const x = round(Math.sin(a) * radius);
    const z = round(cz - Math.cos(a) * radius);
    if (gaps.some(([gx, gz, r = 2.6]) => Math.hypot(gx - x, gz - z) < r)) continue;
    out.push({ kind: "crate", asset: "low-stone-wall-8a8ea3", x, z, ry: round(at % 360), width: 2.1, solid: 0.35, params: { colorway: "limestone-moor", coping: "upright", mossCover: 0.3, courses: 3 } });
  }
  return out;
};

// Where the houses stand, so the terrace walls stop short of them: [x, z, clear radius].
const HOUSES = [[-11.5, 2.5, 6], [9.5, 4.5, 4.8], [-11, -6.5, 4.8], [-13, -14, 6], [14, 14.5, 4.8]];

const cottage = (id, asset, x, z, ry, colorway) => ({
  id,
  asset,
  x,
  z,
  ry,
  params: { colorway, chimney: true },
  standIn: asset === "two-story-house-40f6dc" ? { w: 5.7, h: 8.4, d: 7.7, wall: PAPER, roof: CRANBERRY, shape: "shop" } : { w: 6, h: 5.1, d: 4, wall: PAPER, roof: STRAW, shape: "shop" },
});

const PLACE = {
  id: "x-medieval-village-terrain-60051b",
  setting: "inland",
  half: 33,
  walkHalf: 29,
  ground: STRAW,
  coast: COAST,
  lagoon: { colour: "#5FB8E6", lobes: [] },
  shoreMargin: 0.7,
  shorePath: [],
  citizenRadius: 0.42,
  gates: GATES,
  spawnInset: 22.5,
  fence: { asset: "wooden-fence-3d8ee7", inset: 31, length: 2, gap: 6, params: { colorway: "weathered-oak", tallness: 0.6, wonk: 0.4 } },
  streets: [HILL_LANE, UP_LANE, WEST_LANE, EAST_LANE],

  // The Great Cosy: the old watchtower in its knitted cover, a row unravelling (the owner's model).
  landmark: landmarkFrom("own-great-cosy", { x: 10, z: -12, ry: 200, params: { colorway: "harvest" }, colour: PUMPKIN }),

  buildings: [
    // The business: the Wool Shop at the top of the market.
    {
      id: "kiosk",
      asset: "two-story-house-40f6dc",
      x: -11.5,
      z: 2.5,
      ry: 150,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "sand-cream", chimney: true, bays: 2 },
      standIn: { w: 5.7, h: 8.4, d: 7.7, wall: PAPER, roof: CRANBERRY, shape: "shop" },
    },
    cottage("home-1", "thatched-cottage-0e63f5", 9.5, 4.5, 210, "lime-oak"),
    cottage("home-2", "thatched-cottage-0e63f5", -11, -6.5, 160, "olive-shutter"),
    cottage("home-3", "two-story-house-40f6dc", -13, -14, 110, "sage-frame"),
    cottage("home-4", "thatched-cottage-0e63f5", 14, 14.5, 250, "barn-red"),
  ],

  features: [{ id: "green", ...MARKET, colour: OATMEAL }],
  patches: [],

  props: [
    // The terraces, two contours across the hill.
    // (Only on the flanks: the middle of the hill, where the lane climbs, stays open to walk across.)
    ...terrace(40, 37, -24, -10, 3.1, HOUSES),
    ...terrace(40, 37, 10, 24, 3.1, HOUSES),
    ...terrace(40, 47, -18, -8, 2.6, HOUSES),
    ...terrace(40, 47, 8, 18, 2.6, HOUSES),
    // The wool market: trestles under awnings, skeins in baskets, blankets folded, bunting across.
    ...[
      [-4.5, 10, 90],
      [-4.5, 14.5, 90],
      [3, 10, 270],
      [3, 14.5, 270],
    ].flatMap(([x, z, ry], i) => [
      { kind: "crate", asset: "timber-trestle-table-024d88", x, z, ry, width: 2.2, solid: 0.6, params: { colorway: "fresh-sawn", piece: "table" } },
      { kind: "decor", asset: "fabric-awning-4d6acc", x: x + (ry === 90 ? -0.7 : 0.7), z, ry, width: 2.6, r: 0.2, params: { colorway: i % 2 ? "saffron-canvas" : "sakura-red", hem: "scalloped" } },
      { kind: "crate", asset: "woven-storage-basket-983d80", x: x + (ry === 90 ? 0.9 : -0.9), z: z - 0.6, ry: 0, height: 0.6, solid: 0.2, detail: true, params: { colorway: "walnut-willow", fill: "rolled-blanket" } },
      { kind: "crate", asset: "throw-blanket-f1ab26", x: x + (ry === 90 ? 0.9 : -0.9), z: z + 0.7, ry: 10, width: 0.8, solid: 0.2, detail: true, params: { colorway: ["clay-accent", "oat-wool", "sage-wool", "slate-wool"][i], state: "folded" } },
      // Needles sold by the bucket, and a ball of wool, on every other trestle.
      ...(i % 2 ? [] : [{ kind: "decor", asset: "own-needle-bucket", x, z: z + 0.1, ry: 30, height: 0.55, r: 0.1, detail: true, params: { colorway: "market" } }, { kind: "decor", asset: "own-yarn-ball", x, z: z - 0.6, ry: 0, width: 0.27, r: 0.1, detail: true, params: { colorway: i ? "moss" : "oatmeal" } }]),
    ]),
    // The washing lines, every one hung with knits.
    ...[
      [15, 1, 30],
      [17.5, 5, 30],
      [-16.5, 13.5, 120],
    ].map(([x, z, ry]) => ({ kind: "decor", asset: "clothes-line-ee47e4", x, z, ry, width: 3.6, r: 0.2, params: { colorway: "harvest", season: "autumn", laundry: 1, wind: 0.5 } })),
    // The sheep fold at the top: a walled pen, its gate on the lane, sheep in sweaters (well, wool).
    ...[
      [-5.5, -21, 90],
      [-5.5, -23, 90],
      [5.5, -21, 90],
      [5.5, -23, 90],
      [-4.5, -24.6, 0],
      [-2.5, -24.6, 0],
      [2.5, -24.6, 0],
      [4.5, -24.6, 0],
      [-4.5, -19.4, 0],
      [-2.5, -19.4, 0],
      [3.5, -19.4, 0],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "low-stone-wall-8a8ea3", x, z, ry, width: 2.1, solid: 0.35, params: { colorway: "mossy-dale", coping: "capstones", mossCover: 0.5 } })),
    { kind: "crate", asset: "wooden-gate-0e001c", x: 1, z: -19.4, ry: 0, width: 2, solid: 0.3, params: { colorway: "weathered-ash" } },
    // The fold's sheep, every one in a sweater, two in hats as well (the owner's model).
    ...[
      [-2.5, -21.5, 30, "pumpkin", "off"],
      [0, -23, 200, "cranberry", "on"],
      [2, -21, 120, "moss", "off"],
      [-1.5, -20.6, 300, "oatmeal", "off"],
      [3.6, -20.6, 80, "pumpkin", "on"],
    ].map(([x, z, ry, colorway, hat]) => ({ kind: "crate", asset: "own-sheep-in-a-sweater", x, z, ry, height: 0.9, solid: 0.45, params: { colorway, hat } })),
    { kind: "crate", asset: "haystack-77b0dd", x: 3.5, z: -22.5, ry: 0, height: 1.8, solid: 0.9, params: {} },
    { kind: "crate", asset: "water-trough-318ee1", x: -3, z: -22.5, ry: 90, width: 2.2, solid: 0.5, params: { colorway: "mossy", fill: 0.8 } },
    // The giants: the Head Knitter's rocking chair, a blanket over its arm; a basket of yarn as big as a cart; a
    // laundry basket spilling knits by the washing lines.
    { kind: "crate", giant: true, asset: "porch-rocking-chair-89b2d7", x: 3.5, z: -8.5, ry: 160, height: 3.6, solid: 1.3, params: { colorway: "dark-stained", arms: true } },
    { kind: "decor", giant: true, asset: "throw-blanket-f1ab26", x: 3.5, z: -7.5, ry: 160, width: 2.4, r: 0.2, params: { colorway: "clay-accent", state: "draped" } },
    { kind: "crate", giant: true, asset: "own-yarn-ball", x: 8.6, z: 11.6, ry: 220, width: 2.8, solid: 1.1, params: { colorway: "pumpkin" } },
    { kind: "crate", giant: true, asset: "own-yarn-ball", x: 13.6, z: -6.2, ry: 40, width: 2.2, solid: 0.9, params: { colorway: "cranberry" } },
    { kind: "crate", giant: true, asset: "woven-storage-basket-983d80", x: 6.5, z: 13.5, ry: 0, height: 2.4, solid: 1.4, params: { colorway: "natural-seagrass", fill: "rolled-blanket", belly: 0.8 } },
    { kind: "crate", giant: true, asset: "laundry-basket-16ed8e", x: 18.5, z: 9.5, ry: 40, height: 2.2, solid: 1, params: { colorway: "walnut-willow", state: "spilling" } },
    // A porch chair outside each cottage, the knitting left on it.
    ...[[7, 7.5, 210], [-15, -1.5, 120], [10.5, 12.5, 250]].map(([x, z, ry]) => ({ kind: "bench", asset: "porch-rocking-chair-89b2d7", x, z, ry, width: 0.8, solid: 0.4, detail: true, params: { colorway: "porch-pine" } })),
    { kind: "crate", asset: "wheelbarrow-13f422", x: -13, z: 16, ry: 60, width: 0.8, solid: 0.4, detail: true, params: {} },
    ...[[-15.5, 11.2], [-15, 11.9]].map(([x, z]) => ({ kind: "crate", asset: "grain-sack-401d96", x, z, ry: 30, height: 0.7, solid: 0.3, detail: true, params: { colorway: "burlap-tan" } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.4);
      return { kind: "sign", asset: "signpost-8287c3", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "painted-red", rows: 2 } };
    }),
  ],
  creatures: [],
  look: { surround: "#C9A85A", path: "#B89A6A", wet: "#B6A170" },
  onMap: true,
};

const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -6.6, z: 8.4, ry: 150 },
  { id: "greeter", role: "greeter", x: 2.5, z: 20.5, ry: 180 },
  { id: "custodian", role: "custodian", x: 5, z: -10, ry: 200 },
  { id: "local-1", role: "local", x: 0, z: -18, ry: 180 },
  { id: "local-2", role: "local", x: 1, z: 12, ry: 220 },
  { id: "local-3", role: "local", x: 14.5, z: 4, ry: 300 },
];
const KIT_CLOTHES = {
  custodian: { asset: "merchant-6f606b", params: { expression: "warm" } },
  "local-1": { asset: "tradesman-1707b9", params: { expression: "squint" } },
  "keeper-kiosk": { asset: "shopkeeper-be5547", params: {}, dealt: ["age", "figure", "build"] },
  "local-3": { asset: "village-gardener-9f7af6", params: {} },
};
// The body swaps to the province's clothes; the look they were dealt (age, figure, build, skin, hair, or `dealt`:
// the knobs that body has) stays.
function inKitClothes(resident) {
  const wear = KIT_CLOTHES[resident.id];
  if (!wear) return resident;
  const kept = Object.fromEntries((wear.dealt || ["age", "figure", "build", "skin", "hair"]).filter((knob) => resident.params[knob] !== undefined).map((knob) => [knob, resident.params[knob]]));
  return { ...resident, asset: wear.asset, params: { ...wear.params, ...kept } };
}
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS).map(inKitClothes);

const MARKET_OPEN = [{ x: MARKET.x, z: MARKET.z, r: MARKET.r + 2.5 }];
const FOLD_OPEN = [{ x: 0, z: -22, r: 7 }];
const TOWER_OPEN = [{ x: 9, z: -11.5, r: 5.5 }];
const STREET = streetFurniture({ ...PLACE, residents: RESIDENTS }, UP_LANE, {
  lamp: { asset: "own-scarfed-lamp-post", height: 3.2, params: { colorway: "cranberry-scarf", post: "iron" } },
  bunting: { asset: "bunting-run-2ac207", at: 2.6, sag: 0.4, params: { colorway: "fete-warm" } },
  spacing: 6,
  keep: [...MARKET_OPEN, ...FOLD_OPEN, ...TOWER_OPEN],
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...STREET], residents: RESIDENTS };

// The knitted trees on the terraces (the owner's model), bushes and tufts between.
const GREENS = greenery(FIXED, {
  seed: "sweater-weather",
  keep: [...MARKET_OPEN, ...FOLD_OPEN, ...TOWER_OPEN],
  trees: {
    count: 13,
    make: (spot, rng, i) => ({ kind: "bush", asset: "own-knitted-tree", height: round(4.5 + rng() * 1.5), solid: 0.45, params: { colorway: ["pumpkin-stripe", "cranberry-stripe", "moss-stripe", "bare"][i % 4] } }),
  },
  low: {
    count: 24,
    make: (spot, rng, i) => (i % 2 ? { kind: "bush", asset: "bush-8bb596", height: round(0.8 + rng() * 0.4), solid: 0.5, params: {} } : { kind: "decor", asset: "grass-tuft-5ccff0", width: round(0.8 + rng() * 0.4), r: 0.3, params: {} }),
  },
});

export const SWEATER_WEATHER = { ...FIXED, props: [...FIXED.props, ...GREENS] };
