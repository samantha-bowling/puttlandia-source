// The Winter Revels on foot: the frost fair, every winter. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// The season's fair (owner, 2026-11-10), in place of the generated plan and of the cozy farm kit on the map. One
// layout for every year's fair (`frost-fair-<year>`), with that year's people. The season's words: Snowglobe,
// Sledge, Bobble Hat, Snowflake, Fireside, Ice Rink, Woolly, Igloo, Penguin, Frost Fair, Hot Water Bottle, Candy Cane.
// A Christmas market round an ice rink, in cartoon colours (owner, 2026-11-11: "European winter/Christmas market...
// a vibrant cartoon version", "an ice skating rink in the middle"): the rink is the gathering place, and on it a
// visitor skates (faster, and still sliding a moment after they stop: src/game/district-ice.js); the market's
// stalls stand round it facing in, under string lights; the lit tree stands at the square's west end; the candy
// cane is the landmark, as on the map; the hot cocoa stand is the business. The giants are the season's: a snowman
// taller than the stalls, a gingerbread house you could nearly live in, a bauble and a pile of presents.
//
//                           north gate
//   candy cane  tree   stall   stall  ||  stall   hot cocoa        snowman
//                    . . . . market ring . . . .
//   west gate ====== :         ( the rink )         : ====== east gate
//     fireside        . . . . . . . . . . . . . .         bauble
//         stall   stall          ||       stall   stall    gingerbread house
//                             south gate
//
// The market square layout (owner, 2026-11-11): the rink in the middle, the market ring round it, four lanes in.
//
// Stable ids: the plan's (`landmark`, building `kiosk`, feature `green`) first, then the fair's own appended; never
// rename one. The places a story can name are the district's own `spots` (src/lib/story-places.js `spotsFor`).
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const PINE = "#2F5D4A";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 270, amp: 1.5, width: 35 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 0, spawnInset: 6 },
  { side: "east", offset: 0, at: 88 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 272 },
];

// The rink, in the middle: the gathering place, and ice (`ice: true`). The market ring goes round it.
const RINK = { x: 0, z: -1, r: 7 };
const RING = 10;
const MARKET_RING = { id: "market-ring", width: 3, points: Array.from({ length: 21 }, (_, i) => {
  const a = (i * Math.PI * 2) / 20;
  return [round(RINK.x + Math.cos(a) * RING), round(RINK.z + Math.sin(a) * RING)];
}) };
// The lanes in from the gates, to the market ring.
const LANES = [
  { id: "north-lane", width: 3, points: [[0, RINK.z - RING - 1], [0, -24]] },
  { id: "east-lane", width: 3, points: [[RING + 1, RINK.z], [23, RINK.z]] },
  { id: "south-lane", width: 3, points: [[0, RINK.z + RING + 1], [0, 24]] },
  { id: "west-lane", width: 3, points: [[-RING - 1, RINK.z], [-23, RINK.z]] },
];
const FIRESIDE = { x: -15, z: 12 };
// A point `r` out from the rink at bearing `at` (degrees, 0 north, 90 east), and the bearing back in to it.
const out = (at, r) => {
  const a = (at * Math.PI) / 180;
  return { x: round(RINK.x + Math.sin(a) * r), z: round(RINK.z - Math.cos(a) * r), ry: (at + 180) % 360 };
};

// The market's stalls, round the ring, facing in; every colour of the season.
const STALL_COLOURS = ["market-day", "harvest-fair", "greengrocer", "slate-market"];
const stall = (id, at, i) => ({
  id,
  asset: "market-stall-94937d",
  ...out(at, 13.5),
  params: { colorway: STALL_COLOURS[i % STALL_COLOURS.length], crateCount: 3, heap: 0.35 },
  standIn: { w: 2, h: 2, d: 1.1, wall: PAPER, roof: POP, shape: "kiosk" },
});
const COCOA = out(45, 14);

const PLACE = {
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#F2F6F9",
  coast: COAST,
  lagoon: { colour: "#CFE8F2", lobes: [] },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "classic-white", piece: "straight", tip: "round" } },
  streets: [MARKET_RING, ...LANES],

  // The landmark: the map's candy cane, on its plinth in the north-west.
  landmark: landmarkFrom("candy-cane-eb113b", { x: -15, z: -14, ry: 30, params: {}, colour: POP }),

  buildings: [
    // The plan's business, kept by id: the fair's is the hot cocoa stand, on the ring, facing the rink.
    {
      id: "kiosk",
      asset: "hot-cocoa-stand-884f36",
      x: COCOA.x,
      z: COCOA.z,
      ry: COCOA.ry,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "christmas-red", snow: 0.6, lit: true, lamps: 3, mugs: 4 },
      standIn: { w: 4, h: 6, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The warming hut by the east lane, where the skates come off.
    { id: "warming-hut", asset: "race-start-hut-c6d405", x: 17.5, z: 5, ry: 270, params: { colorway: "honey-larch", snowfall: 0.6, windows: "two" }, standIn: { w: 2, h: 3.5, d: 4, wall: PAPER, roof: PINE, shape: "shop" } },
    // The market: its stalls round the ring.
    ...[
      ["stall-ornaments", 20],
      ["stall-gingerbread", 340],
      ["stall-candles", 310],
      ["stall-toys", 110],
      ["stall-pretzels", 150],
      ["stall-mittens", 210],
      ["stall-roast-chestnuts", 245],
    ].map(([id, at], i) => stall(id, at, i)),
  ],

  features: [
    // The plan's gathering place, kept by id: the rink, skated on.
    { id: "green", ...RINK, ice: true, colour: "#D6EFF9" },
  ],
  patches: [],

  props: [
    // The market's tree, lit, at the west end of the square, its presents piled beside it.
    { kind: "bush", giant: true, asset: "front-yard-fir-tree-0a278d", x: -16, z: -6.5, ry: 0, height: 7, solid: 1.2, params: { colorway: "frosted-silver", decorations: "baubles", lights: "warm-white", lit: true, snow: 0.6 } },
    // The Fireside: the fire pit, and log benches round it.
    { kind: "tub", asset: "cleared-fire-pit-399cda", x: FIRESIDE.x, z: FIRESIDE.z, ry: 0, width: 1.8, solid: 0.9, params: { colorway: "blackened-slate", snowfall: 0.3, burning: true } },
    ...[
      [FIRESIDE.x - 2.7, FIRESIDE.z, 90],
      [FIRESIDE.x, FIRESIDE.z + 2.7, 0],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "hearth-log-bench-c3c5ec", x, z, ry, width: 2, solid: 0.9, params: { colorway: "campfire-oak", era: "timber", condition: "intact" } })),
    // The market's: cut trees for sale, the treat table, toboggans, and the skates' rack.
    { kind: "crate", asset: "a-frame-cut-tree-7bb743", x: 17, z: -6, ry: 270, width: 3.4, solid: 1.2, params: { colorway: "tree-lot", count: 6, snow: 0.6 } },
    { kind: "crate", asset: "north-pole-treat-table-91a6e4", x: -11, z: 13, ry: 30, width: 1.8, solid: 0.8, params: { colorway: "gingerbread", snow: 0.3 } },
    { kind: "crate", asset: "timber-ski-rack-8239d1", x: 15, z: 1.2, ry: 270, width: 2, solid: 0.8, params: { colorway: "fresh-larch", snowfall: 0.6 } },
    ...[
      [-18, 17, 30],
      [-16, 18.5, 60],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "wooden-toboggan-940bbc", x, z, ry, width: 1.2, solid: 0.5, detail: true, params: { colorway: "varnished-ash", snowfall: 0.3 } })),
    // The giants: the season's, blown up.
    { kind: "post", giant: true, asset: "snowman-18c02d", x: 17, z: -15, ry: 220, height: 4.5, solid: 1.5, params: { colorway: "cranberry", build: "three", arms: "raised", scarf: true } },
    { kind: "crate", giant: true, asset: "gingerbread-house-8b9049", x: 14, z: 16, ry: 330, width: 4.5, solid: 2.2, params: { colorway: "classic", snow: 0.6, lit: true } },
    { kind: "tub", giant: true, asset: "giant-lawn-ornament-ball-a92ef6", x: 19.5, z: 10, ry: 0, height: 2.6, solid: 1.1, params: { colorway: "gold", snow: 0.3 } },
    { kind: "crate", giant: true, asset: "wrapped-present-pile-b2ddd9", x: -18.5, z: -10, ry: 20, width: 3.2, solid: 1.4, params: { colorway: "candy-stripe", count: 8, snow: 0.3 } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#E6EDF1", path: "#D7C3A6", wet: "#C3CFD8" },
  // On the map the fair is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
  // Its room on the map is the farm's, as it always was: the fair's holes and their greens stay where they stood.
  map: { reach: 33 },
  // The places a story can name.
  spots: [
    { id: "landmark", kind: "landmark", tags: ["candy-cane"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["hot-cocoa"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["ice-rink"], feature: "green" },
  ],
};

// The fair's people, dealt for that year's fair, about the market and on the ice (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", ...out(45, 9.3), ry: (COCOA.ry + 180) % 360 },
  { id: "greeter", role: "greeter", x: 2.5, z: 15, ry: 180 },
  { id: "custodian", role: "custodian", x: -12, z: -11, ry: 135 },
  { id: "local-1", role: "local", x: 3.5, z: 1.5, ry: 300 },
  { id: "local-2", role: "local", x: -12.5, z: 9.5, ry: 45 },
  { id: "local-3", role: "local", x: 12.5, z: 4.5, ry: 270 },
];

const RINK_OPEN = [{ x: RINK.x, z: RINK.z, r: RING + 2 }];

// The fair for one year (`frost-fair-<year>`): the same rinks, that year's people.
export function winterRevels(id) {
  const residents = dealCast({ id }, STANDS);
  const base = { ...PLACE, id, residents };
  // The lanes in: garland lamp posts, lit, with warm string lights across; the ring, lamps only.
  const lanes = [MARKET_RING, ...LANES].flatMap((street) =>
    streetFurniture(base, street, {
      lamp: { asset: "garland-lamp-post-af02f0", height: 3.6, params: { colorway: "slate-blue", lit: true, snow: 0.6 } },
      ...(street === MARKET_RING ? {} : { bunting: { asset: "roofline-string-light-run-fa1160", at: 3, sag: 0.5, lengthKnob: false, params: { colorway: "fir-green", bulbs: "multicolour", lit: true, snow: 0.3 } } }),
      spacing: street === MARKET_RING ? 10 : 8,
      keep: street === MARKET_RING ? [] : [{ x: RINK.x, z: RINK.z, r: RING + 1.5 }],
    })
  );
  const fixed = { ...base, props: [...PLACE.props, ...lanes] };
  // Snow-laden spruces and lit firs, and log piles and pine mats in the snow.
  const greens = greenery(fixed, {
    seed: "winter-revels",
    keep: RINK_OPEN,
    trees: {
      count: 12,
      make: (spot, rng, i) =>
        i % 3 === 2
          ? { kind: "bush", asset: "front-yard-fir-tree-0a278d", height: round(2.8 + rng() * 0.8), solid: 0.5, params: { colorway: "frosted-silver", decorations: "baubles", lights: "warm-white", lit: true, snow: 0.6 } }
          : { kind: "bush", asset: "snow-laden-spruce-36716e", height: round(5 + rng() * 2), solid: 0.6, params: { colorway: i % 2 ? "mountain-spruce" : "blue-shadow", snowfall: 0.6 } },
    },
    low: {
      count: 24,
      make: (spot, rng, i) =>
        i % 2
          ? { kind: "decor", asset: "dwarf-pine-mat-faee77", width: round(1.4 + rng() * 0.5), r: 0.6, params: { colorway: "silvered-stems", snowfall: 0.6 } }
          : { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.7 + rng() * 0.4), solid: 0.5, params: { colorway: "deep-shade" } },
    },
  });
  return { ...fixed, props: [...fixed.props, ...greens] };
}
