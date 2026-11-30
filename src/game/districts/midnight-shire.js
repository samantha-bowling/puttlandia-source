// The Midnight Shire on foot: a harvest village that keeps the night shift. PURE DATA, read as Pink-Beak Atoll's
// is (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of the Halloween kit on the map. The
// province's own words (the night theme): Midnight, Lantern, Owl, Night Shift, Moonbeam, Candle, Pyjama, Stargazer.
// Cosy, not spooky: no graves, no ghosts, no witches, as the game's rules ask. The great jack-o'-lantern is the
// landmark, as on the map; the pumpkin stand is the business; the Moonlit Green is strung with lights; the moon pond
// holds the moon; the hay barn and the cottages keep their lamps lit all night. The giants are the harvest's and the
// night's: pumpkins the size of a shed, a paper-bag lantern taller than a person, a candle lantern taller still,
// and a scarecrow keeping watch over the patch.
//
//          north gate          hay barn
//      ~ moon pond ~                    jack-o'-lantern         candle lantern
//      pumpkin stand    cottage    cottage
//   west gate ======== Lantern Lane: lantern posts, string lights ======== east gate
//       scarecrow  pumpkin patch     cottage      paper-bag lantern
//                      south gate             ( Moonlit Green )
//
// The main street layout (owner, 2026-11-10: each province's layout its own): one straight lane across the village.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the pumpkin stand) and the gathering place ("green", now the Moonlit Green). Everything else
// is appended after them; never rename one. The people are the Shire's own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, GOLD } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const PLUM = "#5B3E7A";
const DUSK = "#7D6BB0";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 290, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 330, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 200 },
  { side: "west", offset: 0, at: 270 },
];

// The moon pond, walked round on its bank (`shorePath`).
const POND = { x: -9, z: -14 };
const bank = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI * 2) / 12;
  return [round(POND.x + Math.cos(a) * 7), round(POND.z + Math.sin(a) * 7)];
});

// Lantern Lane: the village's one street, straight across from the west gate to the east.
const LANTERN_LANE = { id: "lantern-lane", width: 3, points: [[-23, 2], [23, 2]] };
const GREEN = { x: 12, z: 13, r: 5 };
const PATCH = { x: -8, z: 12.5 };

const cottage = (id, x, z, ry, colorway) => ({
  id,
  asset: "thatched-cottage-0e63f5",
  x,
  z,
  ry,
  params: { colorway, chimney: true },
  standIn: { w: 6, h: 5.06, d: 3.97, wall: PAPER, roof: GOLD, shape: "shop" },
});

// The way in from the south gate to the rest of the paths, round the buildings (the paths review, owner 2026-11-24).
const SOUTH_GATE_LANE = { id: "south-gate-lane", width: 2.4, points: [[-7.9, 21.6], [-3.6, 15.2], [-3.2, 9.5], [-7.9, 2]] };

const PLACE = {
  id: "midnight-shire",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#B9C595",
  coast: COAST,
  lagoon: {
    colour: "#3F6FA8",
    lobes: [
      { x: -10, z: -13.5, r: 3 },
      { x: -6.5, z: -15, r: 2.2 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: bank,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "point" } },
  streets: [LANTERN_LANE, SOUTH_GATE_LANE],

  // The landmark: the map's great jack-o'-lantern, lit, with a friendly face.
  landmark: landmarkFrom("jack-o-lantern-0b1ddb", { x: 8, z: -13, ry: 200, params: { colorway: "classic", face: "goofy", lit: true }, colour: POP }),

  buildings: [
    // The generated plan's business, kept by id: the Shire's is the pumpkin stand, on the lane.
    {
      id: "kiosk",
      asset: "pumpkin-patch-farm-stand-5c30be",
      x: -12,
      z: -3,
      ry: 180,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "pumpkin-stripe", awning: "open", valance: "scallop" },
      standIn: { w: 4, h: 2.6, d: 2, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    { id: "hay-barn", asset: "alpine-hay-barn-3965e5", x: 6, z: -22, ry: 180, params: { colorway: "high-pasture", hayLoad: 0.8, snowfall: 0 }, standIn: { w: 6, h: 4.28, d: 8, wall: PAPER, roof: PLUM, shape: "shop" } },
    cottage("home-1", -3, -4.5, 180, "moss-oak"),
    cottage("home-2", 7, -4.5, 180, "weathered-daub"),
    cottage("home-3", 4, 9, 0, "olive-shutter"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Moonlit Green, at the lane's east end.
    { id: "green", ...GREEN, colour: "#B4C784" },
  ],
  // Drawn only: the pumpkin patch's turned earth.
  patches: [{ x: PATCH.x, z: PATCH.z, r: 4.6, colour: "#9C7C55" }],

  props: [
    // The giants: the harvest's and the night's, blown up.
    ...[
      [PATCH.x - 2, PATCH.z + 1, 3, "field"],
      [PATCH.x + 2, PATCH.z - 1.5, 2.6, "heirloom-blue"],
      [PATCH.x + 1.5, PATCH.z + 2.6, 2.2, "ghost"],
    ].map(([x, z, height, colorway]) => ({ kind: "tub", giant: true, asset: "pumpkin-5f977e", x, z, ry: (x * 47) % 360, height, solid: height * 0.55, params: { colorway } })),
    { kind: "post", giant: true, asset: "table-candle-lantern-a7b5af", x: 17, z: -9, ry: 30, height: 4, solid: 1.1, params: { colorway: "brass-warm", style: "framed", lit: true } },
    { kind: "post", giant: true, asset: "paper-bag-luminaria-0e8a1a", x: 9.4, z: 6.5, ry: 200, height: 2.8, solid: 1, params: { colorway: "kraft", motif: "moon-stars", lit: true } },
    { kind: "post", giant: true, asset: "scarecrow-334079", x: -14, z: 9, ry: 120, height: 4.2, solid: 0.8, params: { colorway: "autumn-ochre", season: "autumn" } },
    // The Moonlit Green's ring of paper-bag lanterns, knee-high, all lit; a gap left where its path comes in.
    ...Array.from({ length: 7 }, (_, i) => {
      const a = ((i * 360) / 7 + 40) * (Math.PI / 180);
      return { kind: "decor", asset: "paper-bag-luminaria-0e8a1a", x: round(GREEN.x + Math.cos(a) * 4.6), z: round(GREEN.z + Math.sin(a) * 4.6), ry: (i * 51) % 360, height: 0.9, detail: true, params: { colorway: "kraft", motif: i % 2 ? "plain" : "moon-stars", lit: true } };
    }),
    // The lane's own: pumpkin displays and straw.
    ...[
      [-0.5, -1.5, 180],
      [10, -1.5, 180],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "porch-pumpkin-display-bbc997", x, z, ry, width: 1.2, solid: 0.6, detail: true, params: { colorway: "harvest" } })),
    ...[
      [-1, -19, "golden-wheat"],
      [13, -19, "rye-amber"],
    ].map(([x, z, colorway]) => ({ kind: "tub", asset: "straw-bale-56facd", x, z, ry: (x * 31) % 360, height: 1.1, solid: 0.8, params: { colorway, bale: "round" } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  // Dusk all day: a violet sky over a blue-green village, so the lanterns read as lit.
  look: { surround: "#6F7F5E", path: "#E2D9B8", sky: DUSK, wet: "#6E7F55" },
  // On the map the Shire is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Shire's people, dealt as they always were, standing about the village (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -9.5, z: -0.6, ry: 180 },
  { id: "greeter", role: "greeter", x: 16, z: 6.5, ry: 270 },
  { id: "custodian", role: "custodian", x: 3.5, z: -11, ry: 90 },
  { id: "local-1", role: "local", x: -2, z: 6.5, ry: 0 },
  { id: "local-2", role: "local", x: 18, z: -3.5, ry: 270 },
  { id: "local-3", role: "local", x: -18, z: -6, ry: 90 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4 }];
// The footpath from Lantern Lane up to the green (district-layout.js greenPathPoints; owner, 2026-11-25): no lamp on it.
const GREEN_WAY = [{ x: GREEN.x, z: 4.6, r: 1.4 }];
const PATCH_OPEN = [{ x: PATCH.x, z: PATCH.z, r: 4.6 }];
// Lantern Lane: lantern posts, with string lights strung across.
const LANE = streetFurniture({ ...PLACE, residents: RESIDENTS }, LANTERN_LANE, {
  lamp: { asset: "lantern-post-f47665", height: 3, params: { colorway: "oak-lantern" } },
  bunting: { asset: "orange-and-purple-string-1fbdab", at: 2.6, sag: 0.5, lengthKnob: false, params: { colorway: "rust-brown", mount: "eave", lit: true } },
  spacing: 6,
  keep: [...GREEN_OPEN, ...GREEN_WAY],
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANE], residents: RESIDENTS };

// Autumn trees, and bushes, hay and pumpkins between them.
const GREENS = greenery(FIXED, {
  seed: "midnight-shire",
  keep: [...GREEN_OPEN, ...GREEN_WAY, ...PATCH_OPEN],
  trees: {
    count: 12,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "birch-tree-181b33", height: round(5 + rng() * 1.2), solid: 0.4, params: { colorway: "autumn-birch" } }
        : { kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", height: round(4.5 + rng() * 1.5), solid: 0.6, params: { colorway: "spring-lime", season: "autumn" } },
  },
  low: {
    count: 28,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "decor", asset: "hay-bale-079e8c", width: round(1 + rng() * 0.3), r: 0.5, params: { colorway: "rich-gold", season: "autumn" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: i % 2 ? "autumn-turn" : "deep-shade" } };
    },
  },
});

export const MIDNIGHT_SHIRE = { ...FIXED, props: [...FIXED.props, ...GREENS] };
