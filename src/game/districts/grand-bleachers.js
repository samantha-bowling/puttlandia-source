// The Grand Bleachers on foot: a sports town where every day is match day. PURE DATA, read as Pink-Beak Atoll's
// is (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of the stadium kit on the map. The
// province's own words (the sport theme): Season Ticket, Instant Replay, Half Time, Photo Finish, Scoreboard, Kick
// Off, Mascot, Overtime. The whole town is a sports ground: the Pitch is its green, with the match ball (the map's
// landmark) on its plinth at the north end; the running track goes round it, and every path in town is track red. The bleachers
// themselves stand on the north side, the press box behind them; the refreshment kiosk is the business. The giants are
// half time's, blown up: a hot dog as long as a car, a takeaway coffee and a crate of water bottles you could sit in.
//
//                      press box                        north-east gate
//        floodlight   ( the bleachers, facing in )    floodlight   /
//     cottage          . . . . running track . . . .             /     cottage
//   west gate ====== :    corner flag  ( the Pitch )  corner flag  : ====== east gate
//     dugout  hot dog  :         ( match ball on its plinth )      :  players' tunnel
//     groundsman's shed  . . . . . . . . . . . . . . .  refreshment kiosk    coffee
//          cottage       scoreboard          |  turnstiles     water bottles
//                                        south gate
//
// The plaza ring layout (owner, 2026-11-10: each province's layout its own), as an oval: the track is the ring, the
// Pitch the middle; three paths run straight out to the gates and the fourth goes off north-east, round the stand.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the refreshment kiosk) and the gathering place ("green", now the Pitch). Everything else is
// appended after them; never rename one. The people are the Bleachers' own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const CLARET = "#8E2F45";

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
  { side: "north", offset: 0, at: 30, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 270 },
];

// The Pitch, and the running track round it: an oval, closed.
const PITCH = { x: 0, z: -2 };
const TRACK_RX = 11;
const TRACK_RZ = 9;
const trackPoints = Array.from({ length: 21 }, (_, i) => {
  const a = (i * Math.PI * 2) / 20;
  return [round(PITCH.x + Math.cos(a) * TRACK_RX), round(PITCH.z + Math.sin(a) * TRACK_RZ)];
});
const TRACK = { id: "running-track", width: 3, points: trackPoints };
// The paths out to the gates: three straight, and the north-east one round the end of the stand.
const PATHS = [
  { id: "east-path", width: 3, points: [[PITCH.x + TRACK_RX, PITCH.z], [23, PITCH.z]] },
  { id: "south-path", width: 3, points: [[PITCH.x, PITCH.z + TRACK_RZ], [0, 24]] },
  { id: "west-path", width: 3, points: [[PITCH.x - TRACK_RX, PITCH.z], [-23, PITCH.z]] },
  { id: "north-east-path", width: 3, points: [[6.5, -9.3], [12, -21]] },
];
const GREEN = { x: PITCH.x, z: PITCH.z, r: 6.5 };
// The bleachers: a run of terraces on the north side, facing the Pitch.
const STAND = { x: -5, z: -15.5, runs: 9 };

const cottage = (id, x, z, ry, colorway) => ({
  id,
  asset: "crossing-keeper-s-cottage-de49a4",
  x,
  z,
  ry,
  params: { colorway, porch: true, bayWindow: true },
  standIn: { w: 8, h: 6.9, d: 4, wall: PAPER, roof: CLARET, shape: "shop" },
});

const PLACE = {
  id: "grand-bleachers",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#BFE0A0",
  coast: COAST,
  lagoon: { colour: "#6FC3E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "classic-white", piece: "straight", tip: "flat" } },
  streets: [TRACK, ...PATHS],

  // The landmark: the map's match ball, on its plinth at the Pitch's north end (the middle is left to stand in).
  landmark: landmarkFrom("match-ball-0e675d", { x: PITCH.x, z: PITCH.z - 4, ry: 20, params: {}, colour: POP }),

  buildings: [
    // The generated plan's business, kept by id: the Bleachers' is the refreshment kiosk, by the track.
    {
      id: "kiosk",
      asset: "refreshment-kiosk-406f65",
      x: 10,
      z: 12,
      ry: 330,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "claret", sign: "teas" },
      standIn: { w: 3, h: 3.2, d: 3, wall: PAPER, roof: CLARET, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    { id: "press-box", asset: "press-box-55553b", x: -5, z: -23, ry: 180, params: { colorway: "pale-block" }, standIn: { w: 5, h: 3.3, d: 3, wall: PAPER, roof: SKY, shape: "shop" } },
    { id: "players-tunnel", asset: "players-tunnel-4a210b", x: 15.5, z: 5, ry: 270, params: { colorway: "red-brick", head: "basket" }, standIn: { w: 4, h: 3.5, d: 3, wall: PAPER, roof: CLARET, shape: "shop" } },
    { id: "turnstiles", asset: "turnstile-bank-9294b4", x: 4, z: 20, ry: 180, params: { colorway: "claret", drum: "waist" }, standIn: { w: 3, h: 2.8, d: 2, wall: PAPER, roof: CLARET, shape: "kiosk" } },
    { id: "groundsman-shed", asset: "groundsman-s-store-shed-5b6996", x: -15, z: 11, ry: 90, params: { colorway: "club-green", windows: true }, standIn: { w: 4, h: 3, d: 3, wall: PAPER, roof: SKY, shape: "shop" } },
    cottage("home-1", -15.5, -12, 90, "red-brick"),
    cottage("home-2", 16, -10, 270, "green-cream"),
    cottage("home-3", -10, 17.5, 0, "chocolate-cream"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Pitch.
    { id: "green", ...GREEN, colour: "#7FC46A" },
  ],
  patches: [],

  props: [
    // The bleachers themselves, facing the Pitch.
    ...Array.from({ length: STAND.runs }, (_, i) => ({
      kind: "crate",
      asset: "terrace-step-run-b631a9",
      x: STAND.x - (STAND.runs - 1) / 2 + i,
      z: STAND.z,
      ry: 180,
      height: 4,
      // Every other run is solid: they stand a metre apart, and two solid neighbours would overlap.
      solid: i % 2 ? 0 : 0.9,
      params: { colorway: "claret-and-sand", piece: i === 0 || i === STAND.runs - 1 ? "end" : "straight" },
    })),
    // The Pitch's corner flags.
    ...[
      [-4.5, -6.6],
      [4.5, -6.6],
      [-4.5, 2.6],
      [4.5, 2.6],
    ].map(([x, z], i) => ({ kind: "post", asset: "corner-flag-0b43b0", x, z, ry: i * 90, height: 1.5, solid: 0.2, params: { colorway: "club-red", sport: "soccer", pennant: "swallowtail" } })),
    // Floodlights, the scoreboard, the dugout and the clock.
    ...[
      [-14, -18.5],
      [7, -19.5],
    ].map(([x, z]) => ({ kind: "post", asset: "floodlight-mast-4482be", x, z, ry: x < 0 ? 135 : 225, height: 12, solid: 1.2, params: { colorway: "fresh-club", height: "12" } })),
    { kind: "crate", asset: "match-scoreboard-58f51e", x: -6, z: 11.5, ry: 180, height: 4.8, solid: 1.4, params: { colorway: "club-green", sport: "soccer" } },
    { kind: "bench", asset: "team-dugout-ddb70c", x: -14.5, z: 4, ry: 90, width: 5, solid: 1.1, params: { colorway: "claret" } },
    { kind: "post", asset: "stadium-clock-post-4d1ce8", x: 11.1, z: -13.6, ry: 330, height: 3, solid: 0.4, params: { colorway: "park-green" } },
    // The groundsman's: the roller, the line marker, the ball cart.
    { kind: "crate", asset: "pitch-roller-21c373", x: -18, z: 13.5, ry: 20, width: 2, solid: 0.9, params: { colorway: "groundsman-green" } },
    { kind: "crate", asset: "line-marking-cart-2f7b12", x: -11.5, z: 9.5, ry: 60, height: 1, solid: 0.4, detail: true, params: { colorway: "safety-yellow" } },
    { kind: "crate", asset: "ball-cart-8274fd", x: 18.5, z: 8.5, ry: 0, height: 1.1, solid: 0.5, detail: true, params: { colorway: "municipal-blue", sport: "soccer" } },
    // The giants: half time's, blown up.
    { kind: "crate", giant: true, asset: "hotdog-4e86d3", x: -18.5, z: 6, ry: 30, width: 4.5, solid: 1.3, params: { colorway: "classic" } },
    { kind: "post", giant: true, asset: "takeaway-coffee-cup-1fd6dd", x: 17, z: 13, ry: 0, height: 3.2, solid: 1.2, params: { colorway: "signal-red", lidStyle: "domed", sleeveArt: "stripes" } },
    { kind: "crate", giant: true, asset: "water-bottle-crate-78c8db", x: 11, z: 19, ry: 15, width: 2.8, solid: 1.3, params: { colorway: "club-red", sport: "soccer" } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  // Every path in town is track red.
  look: { surround: "#8CC873", path: "#D98466", wet: "#78B060" },
  // On the map the Bleachers are drawn as themselves, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Bleachers' people, dealt as they always were, standing about the ground (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 7.9, z: 8.4, ry: 330 },
  { id: "greeter", role: "greeter", x: 2.5, z: 13, ry: 180 },
  { id: "custodian", role: "custodian", x: -3, z: 2.5, ry: 20 },
  { id: "local-1", role: "local", x: -9, z: -13, ry: 180 },
  { id: "local-2", role: "local", x: 14, z: 0.5, ry: 270 },
  { id: "local-3", role: "local", x: -12.5, z: 13.5, ry: 45 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

// Nothing grows on the Pitch, or inside the track.
const PITCH_OPEN = [{ x: PITCH.x, z: PITCH.z, r: 9 }];
const STAND_OPEN = [{ x: STAND.x, z: STAND.z, r: 6 }];
// The paths out: club lamps, with claret bunting strung across. The track itself is lit by the floodlights.
const pathFurniture = (street) =>
  streetFurniture({ ...PLACE, residents: RESIDENTS }, street, {
    lamp: { asset: "campus-lamp-post-579291", height: 4, params: { colorway: "warm-stone", founded: "1890" } },
    bunting: { asset: "bunting-run-2ac207", at: 3.2, sag: 0.7, params: { colorway: "fete-warm", piece: "straight" } },
    spacing: 7,
    keep: PITCH_OPEN,
  });
const LAMPS = PATHS.flatMap(pathFurniture);
const FIXED = { ...PLACE, props: [...PLACE.props, ...LAMPS], residents: RESIDENTS };

// Plane trees and hedges round the ground.
const GREENS = greenery(FIXED, {
  seed: "grand-bleachers",
  keep: [...PITCH_OPEN, ...STAND_OPEN],
  trees: {
    count: 10,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "birch-tree-181b33", height: round(5 + rng() * 1.2), solid: 0.4, params: { colorway: "deep-summer" } }
        : { kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", height: round(4.5 + rng() * 1.5), solid: 0.6, params: { colorway: "spring-lime", season: "summer" } },
  },
  low: {
    count: 26,
    make: (spot, rng, i) => ({ kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: i % 2 ? "deep-shade" : "spring-flush" } }),
  },
});

export const GRAND_BLEACHERS = { ...FIXED, props: [...FIXED.props, ...GREENS] };
