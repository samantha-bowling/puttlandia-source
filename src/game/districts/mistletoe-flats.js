// Mistletoe Flats on foot: a snowy river town where the decorations went up in August and the judging has not
// stopped since. PURE DATA, read as Pink-Beak Atoll's is (src/game/districts/pink-beak-atoll.js explains every
// field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-23: "a hand made district for all of the future districts"), in place of the
// generated plan, and drawn on the map as itself: Polyfork ships the Christmas Village kit with no composed place, so
// the kit builder has nothing to draw. The province's board (the 2027 calendar canvas): in through the candy cane
// arch, up the high street (the lights shop and the ornament shop facing each other, the toy shelf, hot cocoa on the
// corner) to the frozen square, where the market stalls stand round the ice rink and the Village Tree stands with
// the Giant Ornament Ball beside it, both sure they will win. Snow on every roof; the reindeer stable and
// the sledging run down by the frozen river. Every roof, porch and lamp post is an entry.
//
// Not like the Winter Revels (the frost fair: a market square with four lanes in, its rink in the middle of a
// field): this is a town on a river, one high street up from the arch, its square at the top.
//
// Left out on purpose, whatever the kit holds (owner, 2026-11-23): children (the Kid in a Puffy Coat and the snow
// fort's kids; townsfolk are grown-ups only), both elves (they read young), anything religious (no nativity, no
// church; the carols are about snow and lights), naughty and nice lists (the letters-to-Santa mailbox), the elves'
// toy workbench, and, so it
// never reads as Fondant Hills, the candy shop, the candy cane path markers, the gingerbread house and the treat
// table. Candy canes stay at the arch.
//
//                          north gate
//     Ornament Ball  Village Tree     ||          reindeer stable
//     tree lot       stall  ( the ice rink )  stall                  east gate
//   west gate ====== stall                    stall      ~ frozen ~
//                     toy shelf   ||   hot cocoa            ~ river ~
//                 lights shop     ||   ornament shop       sledging run
//                                 ||                       ~ ~ ~
//                   candy cane arch
//                          south gate
//
// The river town layout (owner, 2026-11-10: each province's layout its own): one high street straight up from the
// south gate to a square at the top, the river down the east side.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark", now the
// Village Tree), the business ("kiosk", now the hot cocoa stand) and the gathering place ("green", now the ice rink).
// Everything else is appended after them; never rename one. The people are Mistletoe Flats' own, dealt as they always
// were (src/game/district-cast.js), at stands of their own, in the Christmas Village kit's own clothes.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
// The board's palette: snow, river ice, holly, evergreen, fairy lights.
const SNOW = "#F4EFE6";
const RIVER_ICE = "#8FC3D9";
const HOLLY = "#C8322B";
const EVERGREEN = "#2F6B4A";

// The town follows its river (owner, 2026-11-23: no more round districts): the east side swells out round the river
// bend, the south runs down to the arch, and the north swells a little behind the Village Tree.
const COAST = {
  radius: 25,
  bumps: [
    { at: 100, amp: 8, width: 38 },
    { at: 180, amp: 3.5, width: 35 },
    { at: 0, amp: 1.5, width: 35 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 0, spawnInset: 6 },
  { side: "east", offset: 0, at: 62 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 270 },
];

// The square at the top of the high street: the ice rink in it; the river down the east side, frozen.
const RINK = { x: 0, z: -6, r: 5.5 };
const HIGH_STREET = { id: "high-street", width: 3.5, points: [[0, 25], [0, RINK.z + RINK.r + 0.3]] };
const CROSS_STREET = { id: "cross-street", width: 3, points: [[-24.5, 0], [-13, 0]] };
const NORTH_LANE = { id: "north-lane", width: 3, points: [[0, RINK.z - RINK.r - 4.5], [0, -26]] };
const EAST_LANE = { id: "river-lane", width: 3, points: [[RINK.x + RINK.r, RINK.z], [14, -8], [21.5, -11.5]] };
// The river: a frozen bend down the east side, pools of ice in a line, walked right round on its banks.
const RIVER = [
  { x: 18.5, z: -1, r: 2.8 },
  { x: 20, z: 4, r: 3.2 },
  { x: 19, z: 9.5, r: 3.2 },
  { x: 15.5, z: 13.5, r: 2.8 },
];

// A point `r` out from the rink at bearing `at` (degrees, 0 north, 90 east), facing back in to it.
const out = (at, r) => {
  const a = (at * Math.PI) / 180;
  return { x: round(RINK.x + Math.sin(a) * r), z: round(RINK.z - Math.cos(a) * r), ry: (at + 180) % 360 };
};
const STALL_WARES = [
  ["stall-candles", 235, "candles", "honey-pine"],
  ["stall-ornaments", 300, "ornaments", "christmas-red"],
  ["stall-wreaths", 20, "wreaths", "fir-green"],
  ["stall-knits", 125, "knits", "stained-walnut"],
];
const stall = ([id, at, wares, colorway]) => ({
  id,
  asset: "christmas-market-stall-e0ebe9",
  ...out(at, 10),
  params: { colorway, wares, roofShape: "gable", sign: "snowflake", open: true, snow: 0.6, lit: true },
  standIn: { w: 4, h: 5.4, d: 4, wall: PAPER, roof: HOLLY, shape: "kiosk" },
});

const PLACE = {
  id: "x-christmas-village-terrain-662c58",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: SNOW,
  coast: COAST,
  // The river, frozen: drawn as water in ice colours, walked round (`shorePath`).
  lagoon: { colour: "#CFE6EE", lobes: RIVER },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: [
    [16, -6.5],
    [23.5, -5],
    [26, 3],
    [25, 11],
    [20, 15.5],
    [15.5, 19],
    [11.5, 18],
    [10.5, 13],
    [14, 6.5],
    [13.5, 0],
  ],
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "classic-white", piece: "straight", tip: "round" } },
  streets: [HIGH_STREET, CROSS_STREET, NORTH_LANE, EAST_LANE],

  // The landmark: the Village Tree, north of the rink, the Giant Ornament Ball beside it.
  landmark: landmarkFrom("village-christmas-tree-54277a", { x: -6, z: -18, ry: 180, params: { colorway: "classic", decorations: "full", lights: "multicolour", lit: true, snow: 0.6 }, colour: EVERGREEN }),

  buildings: [
    // The generated plan's business, kept by id: the hot cocoa stand, on the corner of the high street.
    {
      id: "kiosk",
      asset: "hot-cocoa-stand-884f36",
      x: 6,
      z: 6,
      ry: 270,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "christmas-red", snow: 0.6, lit: true, lamps: 3, mugs: 4 },
      standIn: { w: 4, h: 6, d: 4, wall: PAPER, roof: HOLLY, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The high street's shops, facing each other across it.
    { id: "lights-shop", asset: "christmas-lights-shop-62612d", x: -5.5, z: 12.5, ry: 90, params: { colorway: "fir-green", snow: 0.6, lit: true, strings: 4, words: "lights", dormer: true }, standIn: { w: 8, h: 6.3, d: 8, wall: PAPER, roof: EVERGREEN, shape: "shop" } },
    { id: "ornament-shop", asset: "ornament-shop-de2663", x: 5.2, z: 13, ry: 270, params: { colorway: "christmas-red", snow: 0.6, lit: true, baubles: 6, turret: true }, standIn: { w: 4, h: 7.5, d: 4, wall: PAPER, roof: HOLLY, shape: "shop" } },
    // The market round the rink.
    ...STALL_WARES.map(stall),
    // The reindeer stable, up by the river.
    { id: "reindeer-stable", asset: "reindeer-stable-ea3fc0", x: 13, z: -12.5, ry: 180, params: { colorway: "stable-red", snow: 0.6, lit: true, stalls: 3, hay: 0.6 }, standIn: { w: 8, h: 8.1, d: 8, wall: PAPER, roof: HOLLY, shape: "shop" } },
  ],

  features: [
    // The generated plan's gathering place, kept by id: the ice rink, skated on (src/game/district-ice.js).
    { id: "green", ...RINK, ice: true, colour: "#D6EFF9" },
  ],
  patches: [],

  props: [
    // The candy cane arch over the high street, at the south gate: the only candy canes in town.
    { kind: "decor", asset: "candy-cane-arch-c17ce3", x: 0, z: 19.5, ry: 180, height: 5.5, r: 0.2, params: { colorway: "classic", snow: 0.5, sign: true, words: "welcome", bulbs: "warm-white", lit: true } },
    // The Giant Ornament Ball beside the tree, entered in its own contest.
    { kind: "tub", giant: true, asset: "giant-lawn-ornament-ball-a92ef6", x: -10.5, z: -19.5, ry: 0, height: 3, solid: 1.3, params: { colorway: "gold", snow: 0.3 } },
    // The toy shelf on the high street, outside the shops.
    { kind: "crate", asset: "toy-shelf-3b4390", x: -4.5, z: 4, ry: 90, width: 2, solid: 0.7, params: { colorway: "workshop-oak", stock: "full", snow: 0.3 } },
    // The Tree Seller's lot, by the cross street: the stand, and netted trees ready to go.
    { kind: "crate", asset: "tree-lot-stand-89557d", x: -14, z: -6, ry: 90, width: 4, solid: 1.2, params: { colorway: "candy-stripe", snow: 0.4, lit: true, treeIcon: true } },
    ...[
      [-15, -9.5, 80],
      [-14.5, -2.5, 100],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "netted-tree-bundle-1bd759", x, z, ry, width: 2.2, solid: 0.5, detail: true, params: { colorway: "farm-twine", count: 3, snow: 0.3 } })),
    // The sledging run down to the river: toboggans at the top, the snowbank at the bottom.
    ...[
      [7, 20.5, 120],
      [8.5, 22, 140],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "two-seat-toboggan-09392b", x, z, ry, width: 1.2, solid: 0.5, detail: true, params: { colorway: "classic-red", snow: 0.3, ropes: true } })),
    { kind: "crate", asset: "ploughed-snowbank-run-5d60bd", x: 12, z: 20.5, ry: 40, width: 4, solid: 0.6, params: { colorway: "fresh-fall", piece: "straight", taper: "both" } },
    // Snowmen about the town, one entered in the judging.
    { kind: "post", asset: "snowman-18c02d", x: 7.5, z: -19, ry: 160, height: 2.2, solid: 0.7, params: { colorway: "cranberry", build: "three", arms: "raised", scarf: true } },
    { kind: "post", asset: "snowman-18c02d", x: -4, z: 21, ry: 160, height: 1.8, solid: 0.6, params: { colorway: "cranberry", build: "three", scarf: true } },
    // The giants, the season's, blown up: skates left by the rink, a present too big for any chimney, the sack the man
    // in the red coat says is not his, a mug of cocoa by the stand, a wreath leaning on the lights shop, a snowball pile.
    { kind: "crate", giant: true, asset: "pair-of-ice-skates-963142", x: -4.5, z: -12.8, ry: 30, height: 2.4, solid: 1, params: { colorway: "cherry-red", snow: 0.3, guards: true } },
    { kind: "crate", giant: true, asset: "big-wrapped-present-57b639", x: -12, z: -17, ry: 20, height: 2.6, solid: 1.2, params: { colorway: "red-and-gold", pattern: "plaid", snow: 0.4 } },
    { kind: "crate", giant: true, asset: "sack-of-toys-c53e9e", x: 3, z: -20.5, ry: 200, height: 2.2, solid: 1, params: { colorway: "santa-red", fullness: 0.9, snow: 0.3 } },
    { kind: "post", giant: true, asset: "takeaway-coffee-cup-1fd6dd", x: 9.5, z: 9, ry: 0, height: 2.6, solid: 0.9, params: { colorway: "signal-red", size: "large", lidStyle: "none", sleeveArt: "two-tone" } },
    { kind: "post", giant: true, asset: "evergreen-door-wreath-b126aa", x: -11.5, z: 16.5, ry: 45, height: 2.6, solid: 0.6, params: { colorway: "classic-red", size: "large", snow: 0.4 } },
    { kind: "crate", giant: true, asset: "snowball-pile-af4655", x: -17, z: 6.5, ry: 0, width: 2.6, solid: 1.1, params: { colorway: "fresh-powder", snow: 0.6 } },
    // Sleds and shovels left about, snowbanks where the lanes were cleared.
    { kind: "crate", asset: "wooden-runner-sled-30bcc1", x: -14, z: 10.5, ry: 70, width: 1.4, solid: 0.5, detail: true, params: {} },
    { kind: "post", asset: "snow-shovel-4196ff", x: 8.5, z: -4.1, ry: 20, height: 1.4, solid: 0.3, detail: true, params: {} },
    ...[
      [-3.3, 22, 90],
      [3.6, 21.5, 90],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "ploughed-snowbank-run-5d60bd", x, z, ry, width: 4, solid: 0.6, params: { colorway: "fresh-fall", piece: "straight", taper: "both" } })),
    // Light-up reindeer on the lawns: everyone's entries.
    { kind: "post", asset: "light-up-wireframe-reindeer-8627df", x: -13, z: 5, ry: 90, height: 1.6, solid: 0.5, params: {} },
    { kind: "post", asset: "light-up-wireframe-reindeer-8627df", x: 21, z: -9, ry: 240, height: 1.6, solid: 0.5, params: {} },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#EAF0F3", path: "#D7C3A6", wet: "#C3CFD8" },
  // On the map Mistletoe Flats is drawn as itself, on snow, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// Mistletoe Flats' people, dealt as they always were (roles: src/lib/story-roles.js): the Caroler greets you at the
// arch, Mrs Claus runs the rink and the judging, the man in the red coat is only visiting (every year), the Tree
// Seller carries a tree in case anyone needs one. The third local keeps the coat they were dealt, as does the keeper.
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 3.5, z: 8.6, ry: 180 },
  { id: "greeter", role: "greeter", x: 2.8, z: 17.5, ry: 180 },
  { id: "custodian", role: "custodian", x: -3, z: -0.3, ry: 20 },
  { id: "local-1", role: "local", x: -2.5, z: -16, ry: 200 },
  { id: "local-2", role: "local", x: -11.5, z: -5, ry: 90 },
  { id: "local-3", role: "local", x: 7.5, z: 16, ry: 300 },
];
// The kit's people for the dealt ones. Two take names that fit who they are (owner, 2026-11-23): the custodian is
// Mrs Claus; the man in the red coat is Nick Winters. Ids, voices and the chapter's roles are as dealt.
const KIT_CLOTHES = {
  greeter: { asset: "caroler-e0234a", params: {}, dealt: ["skin", "hair", "build"] },
  custodian: { asset: "mrs-claus-e8be40", params: { tray: true }, dealt: ["skin", "build"], first: "Mrs", last: "Claus" },
  "local-1": { asset: "santa-0e0332", params: {}, dealt: ["skin"], first: "Nick", last: "Winters" },
  "local-2": { asset: "parent-carrying-a-cut-b77909", params: {}, dealt: ["skin", "hair", "build"] },
};
function inKitClothes(resident) {
  const wear = KIT_CLOTHES[resident.id];
  if (!wear) return resident;
  const { asset, params, dealt, ...names } = wear;
  // Only knobs the body has, from the look they were dealt (white hair stays white where the body has its own).
  const kept = Object.fromEntries(dealt.filter((knob) => resident.params[knob] !== undefined).map((knob) => [knob, resident.params[knob]]));
  return { ...resident, asset, params: { ...params, ...kept }, ...names };
}
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS).map(inKitClothes);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const RINK_OPEN = [{ x: RINK.x, z: RINK.z, r: 12 }];
const RIVER_OPEN = RIVER.map((pool) => ({ x: pool.x, z: pool.z, r: pool.r + 1.5 }));
// The high street: garland lamp posts, lit, with string lights across.
const STREET = streetFurniture({ ...PLACE, residents: RESIDENTS }, HIGH_STREET, {
  lamp: { asset: "garland-lamp-post-af02f0", height: 3.6, params: { colorway: "slate-blue", lit: true, snow: 0.6 } },
  bunting: { asset: "roofline-string-light-run-fa1160", at: 3, sag: 0.5, lengthKnob: false, params: { colorway: "fir-green", bulbs: "multicolour", lit: true, snow: 0.3 } },
  spacing: 7,
  keep: [...RINK_OPEN, { x: 0, z: 19.5, r: 3 }],
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...STREET], residents: RESIDENTS };

// Snow-laden spruces and lit firs in the gardens, low pines in the snow.
const GREENS = greenery(FIXED, {
  seed: "mistletoe-flats",
  keep: [...RINK_OPEN, ...RIVER_OPEN, { x: -6, z: -18, r: 4 }],
  trees: {
    count: 14,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "front-yard-fir-tree-0a278d", height: round(2.8 + rng() * 0.8), solid: 0.5, params: { colorway: "frosted-silver", decorations: "baubles", lights: "warm-white", lit: true, snow: 0.6 } }
        : { kind: "bush", asset: "snow-laden-spruce-36716e", height: round(5 + rng() * 2), solid: 0.6, params: { colorway: i % 2 ? "mountain-spruce" : "blue-shadow", snowfall: 0.6 } },
  },
  low: {
    count: 26,
    make: (spot, rng) => ({ kind: "decor", asset: "dwarf-pine-mat-faee77", width: round(1.4 + rng() * 0.5), r: 0.6, params: { colorway: "silvered-stems", snowfall: 0.6 } }),
  },
});

export const MISTLETOE_FLATS = { ...FIXED, props: [...FIXED.props, ...GREENS] };
