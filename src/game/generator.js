// The hole generator: text in, golf hole out.
//
//   generateHole("DAILY-2026-11-06")  ->  the same hole, for everyone, forever
//
// How a hole is made:
//   1. The seed picks a LAYOUT: one of the blueprints below (a dogleg, a chicane, a pond to carry...), then
//      its measurements, then whether it is flipped left to right.
//   2. The layout says where its signature obstacles go; the rest are scattered where there is room.
//   3. The caddie (caddie.js) plays the hole twenty-one times. If it cannot be finished, or is a slog, the
//      generator tries again with the next arrangement. Those rounds set the par.
//
// Nothing here is random at the time it runs: every choice comes from the seed, so the same seed gives the
// same hole and the same par on every device. To add variety, add a blueprint; the caddie checks it.
import { rateHole, hasRoute, routeLine } from "@/game/caddie";
import { BAND_FOR_PAR, composeHole } from "@/game/composer";
import { MIRROR_DIR } from "@/game/routes";
import { PHYS, isZone, obstacleRadius } from "@/game/physics";
import { createSeededRng, hashString } from "@/game/rng";
import { heroFor, heroOnLane } from "@/game/hero-holes";
import { HEROES, heroesOn, LAUNCH } from "@/game/heroes";
import { twistFor, withTwist } from "@/game/weather-twist";

// Which version of the rules makes the holes, and the launch version: src/game/version.js.
export { GENERATOR_VERSION, LAUNCH_VERSION, versionForLink } from "@/game/version";

// What every hole of this version looks like, condensed to a few numbers (tests/golden-holes.test.js works them
// out from a fixed set of seeds and fails if they differ). They change only when holes change, and then the
// version changes too once the game has launched. The device's hole cache (src/lib/hole-cache.js) is filed
// under them, so a player is never served a hole the current code would not make.
export const HOLE_FINGERPRINT = "daily:1b70xdl remix:1fl736h weekly:c14dm4 duel:i1njpw world:1ophtuh entry:1xzh9pe";

const WALL = PHYS.wallThickness;
const round2 = (value) => Number(value.toFixed(2)) + 0;
const between = (rng, lo, hi) => lo + rng() * (hi - lo);
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
// How fast windmill sails turn, as a share of the base speed (version 4; the composer uses the same).
export const WINDMILL_SPEED = [0.55, 0.8];

// --- Blueprints ----------------------------------------------------------------------------------------
// Each returns a layout drawn with the tee at the bottom (+z) and the cup at the top (-z):
//   width, length   the lane
//   tee, cup        {x, z}
//   walls           interior walls, {x1, z1, x2, z2}
//   blocks          planters, {x, z, w, d}
//   water           ponds, {x, z, w, d}
//   features        obstacles the layout is built around: {types, x, z, travel?}
//   scatter         how many more obstacles to scatter, [fewest, most]
// A layout must leave a way through that is at least two balls wide. The caddie rejects any that do not.

const BLUEPRINTS = {
  // An open lane. The obstacles are the whole puzzle.
  promenade(rng) {
    const width = between(rng, 6.6, 8);
    const length = between(rng, 15, 19);
    return {
      width,
      length,
      tee: { x: between(rng, -0.8, 0.8), z: length / 2 - 2.2 },
      cup: { x: between(rng, -0.24, 0.24) * width, z: -length / 2 + 2.4 },
      features: [{ types: ["windmill", "gnome", "flamingo"], x: between(rng, -0.7, 0.7), z: between(rng, -1.5, 0.6) }],
      scatter: [3, 4],
    };
  },

  // An L. Up the lane, round the corner, and the cup is at the far end of the top.
  dogleg(rng) {
    const width = between(rng, 9.4, 10.2);
    const length = between(rng, 14, 16);
    const lane = between(rng, 3.2, 3.7);
    const band = between(rng, 3.4, 3.9);
    const hw = width / 2;
    const hl = length / 2;
    const layout = {
      width,
      length,
      tee: { x: -hw + lane / 2, z: hl - 2 },
      cup: { x: hw - between(rng, 1.7, 2.3), z: -hl + band / 2 },
      blocks: [{ x: lane / 2, z: band / 2, w: width - lane, d: length - band }],
      walls: [],
      features: [
        { types: ["bumper", "boost", "gnome"], x: -hw + lane / 2 + between(rng, -0.4, 0.4), z: between(rng, -0.5, hl - 5), travel: lane / 2 - 1, mill: true },
        { types: ["gnome", "flamingo", "molasses"], x: between(rng, -1, hw - 4.4), z: -hl + band / 2 + between(rng, -0.5, 0.5) },
      ],
      scatter: [0, 1],
    };
    // A board across the corner turns a firm putt up the lane into a bank shot along the top.
    if (rng() < 0.6) layout.walls.push({ x1: -hw + 0.1, z1: -hl + 2.1, x2: -hw + 2.1, z2: -hl + 0.1 });
    return layout;
  },

  // Two walls from opposite sides: an S to steer through.
  chicane(rng) {
    const width = between(rng, 7, 8.2);
    const length = between(rng, 17.5, 20);
    const hw = width / 2;
    const reach = between(rng, 0.5, 0.58) * width;
    const zLow = length * between(rng, 0.13, 0.17);
    const zHigh = -length * between(rng, 0.13, 0.17);
    return {
      width,
      length,
      tee: { x: between(rng, -1.6, 0), z: length / 2 - 2.2 },
      cup: { x: between(rng, -0.1, 0.3) * width, z: -length / 2 + 2.3 },
      walls: [
        { x1: -hw, z1: zLow, x2: -hw + reach, z2: zLow },
        { x1: hw, z1: zHigh, x2: hw - reach, z2: zHigh },
      ],
      features: [
        // In the gap at the end of the first wall.
        { types: ["boost", "molasses", "bumper"], x: reach / 2 + 0.25, z: zLow, travel: 0.4 },
        { types: ["gnome", "flamingo", "molasses"], x: between(rng, -0.8, 0.8), z: (zLow + zHigh) / 2, mill: true },
      ],
      scatter: [0, 1],
    };
  },

  // A wall right across, with a windmill in the short way through and a quiet gap round the side.
  gate(rng) {
    const width = between(rng, 7.4, 8.6);
    const length = between(rng, 16, 18);
    const hw = width / 2;
    const z = between(rng, -1, 1);
    const tee = { x: between(rng, -1.2, 0.6), z: length / 2 - 2.2 };
    const cup = { x: between(rng, -0.28, 0.2) * width, z: -length / 2 + 2.4 };
    if (rng() < 0.55) {
      const mill = between(rng, -0.2, 0) * width;
      const side = between(rng, 1.9, 2.2);
      return {
        width,
        length,
        tee,
        cup,
        walls: [
          { x1: -hw, z1: z, x2: mill - 1.15, z2: z },
          { x1: mill + 1.15, z1: z, x2: hw - side, z2: z },
        ],
        features: [{ types: ["windmill"], x: mill, z, must: true }],
        scatter: [2, 3],
      };
    }
    // Or one wide gap, with something patrolling it.
    const gap = between(rng, 2.6, 3);
    const centre = between(rng, -0.2, 0.2) * width;
    return {
      width,
      length,
      tee,
      cup,
      walls: [
        { x1: -hw, z1: z, x2: centre - gap / 2, z2: z },
        { x1: centre + gap / 2, z1: z, x2: hw, z2: z },
      ],
      features: [{ types: ["bumper", "molasses"], x: centre, z: z - 1.5, travel: 0.9, mill: true }],
      scatter: [2, 3],
    };
  },

  // A wall between the tee and the cup. Go round it, or play it off the cushion.
  bank(rng) {
    const width = between(rng, 8, 9.2);
    const length = between(rng, 12.5, 14.5);
    const hw = width / 2;
    const hl = length / 2;
    const half = between(rng, 0.27, 0.32) * width;
    const z = between(rng, -0.6, 0.6);
    const layout = {
      width,
      length,
      tee: { x: between(rng, -0.6, 0.6), z: hl - 2 },
      cup: { x: between(rng, -0.8, 0.8), z: -hl + 2.2 },
      walls: [{ x1: -half, z1: z, x2: half, z2: z }],
      features: [{ types: ["flamingo", "gnome", "boost"], x: -(hw - 1.4), z: z - between(rng, 1.8, 2.4), mill: true }],
      scatter: [1, 2],
    };
    if (rng() < 0.5) layout.walls.push({ x1: hw - 0.1, z1: -hl + 2, x2: hw - 2, z2: -hl + 0.1 });
    return layout;
  },

  // Ponds either side of a causeway. Straight is safe; anything else is wet.
  lagoon(rng) {
    const width = between(rng, 8, 9.2);
    const length = between(rng, 16, 18.5);
    const hw = width / 2;
    const causeway = between(rng, 2.3, 2.9);
    const offset = between(rng, -0.8, 0.8);
    const z = between(rng, -1, 1);
    const depth = between(rng, 4, 5.5);
    const edge = hw - 0.35;
    const water = [];
    if (offset - causeway / 2 + edge > 1) water.push({ x: (-edge + offset - causeway / 2) / 2, z, w: offset - causeway / 2 + edge, d: depth });
    if (edge - offset - causeway / 2 > 1) water.push({ x: (edge + offset + causeway / 2) / 2, z, w: edge - offset - causeway / 2, d: depth });
    return {
      width,
      length,
      tee: { x: between(rng, -1.5, 1.5), z: length / 2 - 2.2 },
      cup: { x: between(rng, -0.25, 0.25) * width, z: -length / 2 + 2.3 },
      water,
      features: [{ types: ["bumper", "gnome", "flamingo"], x: offset, z: z - depth / 2 - 1.7, travel: 1, mill: true }],
      scatter: [1, 2],
    };
  },

  // Two boards narrowing to a throat, and the cup in the little room beyond.
  funnel(rng) {
    const width = between(rng, 8, 9.2);
    const length = between(rng, 15.5, 17.5);
    const hw = width / 2;
    const hl = length / 2;
    const throat = between(rng, 1.25, 1.5);
    const wide = -hl + between(rng, 6.2, 7.2);
    const narrow = -hl + between(rng, 3.7, 4.2);
    return {
      width,
      length,
      tee: { x: between(rng, -1.5, 1.5), z: hl - 2.2 },
      cup: { x: between(rng, -1, 1), z: -hl + 1.9 },
      walls: [
        { x1: -hw, z1: wide, x2: -throat, z2: narrow },
        { x1: hw, z1: wide, x2: throat, z2: narrow },
      ],
      features: [{ types: ["windmill", "gnome", "flamingo", "bumper"], x: between(rng, -0.8, 0.8), z: between(rng, 0.8, 2.6), travel: 1.2 }],
      scatter: [2, 3],
    };
  },

  // A long divider. The left lane is quick and risky, the right lane slow and safe.
  divide(rng) {
    const width = between(rng, 8, 9.2);
    const length = between(rng, 17, 19.5);
    const hw = width / 2;
    const hl = length / 2;
    const x = between(rng, -0.4, 0.4);
    const left = (-hw + x) / 2;
    const right = (hw + x) / 2;
    return {
      width,
      length,
      tee: { x: x + between(rng, -0.3, 0.3), z: hl - 2.2 },
      cup: { x: x + between(rng, -0.6, 0.6), z: -hl + 2.3 },
      walls: [{ x1: x, z1: hl - 5.2, x2: x, z2: -hl + 5.2, t: 0.6 }],
      features: [
        { types: ["boost"], x: left, z: between(rng, 1.5, 3) },
        { types: ["bumper"], x: left, z: between(rng, -3, -1.5), travel: (x + hw) / 2 - 1.3 },
        { types: ["molasses"], x: right, z: between(rng, 0.5, 2.5) },
        { types: ["gnome", "flamingo"], x: right + between(rng, -0.3, 0.3), z: between(rng, -3.2, -2), mill: true },
      ],
      scatter: [0, 1],
    };
  },

  // A wide square with the cup in the middle of a ring of residents.
  plaza(rng) {
    const width = between(rng, 9.2, 9.8);
    const length = between(rng, 11.5, 13);
    const cup = { x: between(rng, -0.8, 0.8), z: between(rng, -2, -1) };
    // Six places round the cup, sixty degrees apart. The one facing the tee is always taken, so the cup is
    // never a straight putt; two of the other five are left open as ways in.
    const ring = [
      [0, 1],
      [0.8660254037844386, 0.5],
      [0.8660254037844386, -0.5],
      [0, -1],
      [-0.8660254037844386, -0.5],
      [-0.8660254037844386, 0.5],
    ];
    const openA = 1 + Math.floor(rng() * 5);
    let openB = 1 + Math.floor(rng() * 4);
    if (openB >= openA) openB += 1;
    const radius = between(rng, 1.75, 1.9);
    const features = [];
    for (let i = 0; i < 6; i++) {
      if (i === openA || i === openB) continue;
      features.push({ types: [i % 2 ? "gnome" : "flamingo"], x: cup.x + ring[i][0] * radius, z: cup.z + ring[i][1] * radius, mill: i === 0 });
    }
    return { width, length, tee: { x: cup.x + between(rng, -1.6, 1.6), z: length / 2 - 2 }, cup, features, scatter: [0, 2] };
  },

  // The cup sits behind a shelf: up the right-hand side, then back along the top.
  culdesac(rng) {
    const width = between(rng, 7.6, 8.8);
    const length = between(rng, 15, 17);
    const hw = width / 2;
    const hl = length / 2;
    const shelf = -hl + between(rng, 3.3, 3.8);
    const reach = between(rng, 0.58, 0.66) * width;
    const layout = {
      width,
      length,
      tee: { x: between(rng, -1.5, 0.5), z: hl - 2.2 },
      cup: { x: -hw + between(rng, 1.5, 2.2), z: -hl + 1.7 },
      walls: [{ x1: -hw, z1: shelf, x2: -hw + reach, z2: shelf }],
      features: [{ types: ["gnome", "flamingo", "windmill"], x: between(rng, -1, 1), z: between(rng, 0, 2) }],
      scatter: [1, 3],
    };
    if (rng() < 0.6) layout.walls.push({ x1: hw - 0.1, z1: -hl + 2.1, x2: hw - 2.1, z2: -hl + 0.1 });
    return layout;
  },

  // Back and forth: boards from alternate sides, each leaving a narrow gap at its end, so the way to the cup
  // zigzags. Two boards on a shorter lane, three on a long one. The province's hardest holes are made of it.
  switchback(rng) {
    const width = between(rng, 8, 9);
    const length = between(rng, 18, 21);
    const hw = width / 2;
    const hl = length / 2;
    const count = length > 19.5 ? 3 : 2;
    const gap = between(rng, 2.1, 2.5);
    const walls = [];
    // Evenly spaced between the tee's end and the cup's, the first from the tee's left.
    const first = rng() < 0.5 ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const z = hl - 3.4 - ((length - 6.4) * (i + 0.5)) / count;
      const from = i % 2 === 0 ? first : -first;
      walls.push({ x1: from * hw, z1: z, x2: from * (gap - hw), z2: z });
    }
    // The tee on the side the first board starts from, so the first leg is across; the cup where the last
    // gap leads.
    const last = count % 2 === 1 ? first : -first;
    return {
      width,
      length,
      tee: { x: first * (hw - 1.6), z: hl - 2 },
      cup: { x: -last * between(rng, 0.2, hw - 1.6), z: -hl + 1.9 },
      walls,
      features: [{ types: ["gnome", "flamingo", "molasses", "bumper"], x: between(rng, -1, 1), z: (walls[0].z1 + walls[1].z1) / 2, travel: 1 }],
      scatter: [0, 1],
    };
  },

  // Something in the way, a narrow path round it, and a ramp for those who would rather fly.
  leap(rng) {
    const width = between(rng, 7.2, 8.4);
    const length = between(rng, 17, 19.5);
    const hw = width / 2;
    const z = between(rng, -0.8, 0.4);
    const depth = between(rng, 2.2, 2.8);
    const bypass = between(rng, 1.9, 2.3);
    const ramp = { x: between(rng, -hw + 1.6, hw - bypass - 1.6), z: z + depth / 2 + between(rng, 2, 2.6) };
    const layout = {
      width,
      length,
      tee: { x: ramp.x + between(rng, -0.4, 0.4), z: length / 2 - 2.2 },
      cup: { x: between(rng, -0.25, 0.15) * width, z: -length / 2 + 2.4 },
      features: [{ types: ["ramp"], x: ramp.x, z: ramp.z, must: true }],
      scatter: [1, 2],
    };
    if (rng() < 0.5) layout.blocks = [{ x: -bypass / 2, z, w: width - bypass, d: depth }];
    else layout.water = [{ x: -bypass / 2 + 0.15, z, w: width - bypass - 0.3, d: depth }];
    return layout;
  },
};

export const LAYOUT_IDS = Object.keys(BLUEPRINTS);

// --- Championship holes -----------------------------------------------------------------------------------
// A province's boss hole: a long lane in three sections, one after another, each a test on its own:
//   1. a pond across the lane: carry it off the ramp, or take the narrow channel round the side
//   2. a wall across the lane: through the windmill, or round by the gap at the far end
//   3. the green, with a bumper patrolling its mouth
// Asked for par 5. Kept apart from BLUEPRINTS on purpose: LAYOUT_IDS is what the daily rota and the world deal
// from, so a layout added there would change every hole those make. A championship is only ever asked for by
// name (`layout: "championship"`).
const BOSS_BLUEPRINTS = {
  championship(rng) {
    const width = between(rng, 8.4, 9.4);
    const length = between(rng, 27, 30);
    const hw = width / 2;
    const hl = length / 2;
    // Which side the channel round the pond is on, and which side the gap round the wall; never the same, so
    // the safe way is a long way.
    const channel = rng() < 0.5 ? -1 : 1;
    const gapSide = -channel;
    // 1. The pond, with the ramp in front of it.
    const pondZ = hl - between(rng, 8.6, 9.4);
    const depth = between(rng, 2.4, 2.9);
    const bypass = between(rng, 1.9, 2.2);
    const pondWidth = width - bypass - 0.3;
    const pondX = -channel * (bypass / 2 - 0.15) + 0;
    const ramp = { x: pondX + between(rng, -0.25, 0.25) * pondWidth, z: pondZ + depth / 2 + between(rng, 2, 2.4) };
    // 2. The wall, with its windmill and the gap at the far end.
    const wallZ = between(rng, -1.6, 0.2);
    const mill = gapSide * between(rng, -0.22, -0.06) * width;
    const side = between(rng, 1.9, 2.2);
    // 3. The green.
    const cup = { x: between(rng, -0.22, 0.22) * width, z: -hl + 2.4 };
    return {
      width,
      length,
      tee: { x: ramp.x + between(rng, -0.3, 0.3), z: hl - 2.2 },
      cup,
      water: [{ x: pondX, z: pondZ, w: pondWidth, d: depth }],
      walls: [
        { x1: -gapSide * hw, z1: wallZ, x2: mill - gapSide * 1.15, z2: wallZ },
        { x1: mill + gapSide * 1.15, z1: wallZ, x2: gapSide * (hw - side), z2: wallZ },
      ],
      features: [
        { types: ["ramp"], x: ramp.x, z: ramp.z, must: true },
        { types: ["windmill"], x: mill, z: wallZ, must: true },
        { types: ["bumper"], x: cup.x, z: cup.z + between(rng, 2.3, 2.8), travel: 1.5, must: true },
      ],
      scatter: [1, 2],
      // Nothing scattered that flies or speeds: the sections are the test, not a lucky launch over them.
      pool: ["gnome", "flamingo", "molasses", "bumper", "gnome", "flamingo", "molasses"],
      // Stricter than an ordinary hole: a championship is won by skill.
      maxSpread: 1.1,
    };
  },
};

export const BOSS_LAYOUT_IDS = Object.keys(BOSS_BLUEPRINTS);
const blueprintOf = (id) => BLUEPRINTS[id] || BOSS_BLUEPRINTS[id] || null;

// Which layouts can carry a hole of each par, as the robot finds them (qa/holes.qa.js prints each layout's
// average par). Open lanes make the twos, a corner or two the threes and fours, the zigzag the fives.
export const LAYOUTS_FOR_PAR = {
  2: ["promenade", "bank", "divide", "plaza", "leap", "funnel", "gate", "culdesac"],
  3: ["dogleg", "gate", "culdesac", "lagoon", "chicane", "funnel", "promenade", "leap"],
  4: ["chicane", "lagoon", "dogleg", "culdesac", "switchback", "gate"],
  5: ["switchback"],
};

export const LAYOUT_NAMES = {
  promenade: ["The Windmill Promenade", "Main Street, Puttlandia", "The Straight and Narrow", "Parade Ground", "The Esplanade", "The Long Parade", "Sunday Best Boulevard"],
  dogleg: ["The Bureaucrat's Elbow", "Detour Avenue", "The Long Way Round", "The Scenic Route", "Left at the Planter", "Bureau of Corners", "Mind the Corner"],
  chicane: ["The Royal Molasses S-Bend", "Indecision Lane", "The Wobble", "Second Thoughts", "Zig, Then Zag", "Form in Triplicate", "The Hesitation Waltz"],
  gate: ["Customs and Excise", "The Toll Gate", "Passport Control", "Checkpoint Fairway", "The Turnstile", "Papers Ready, Please", "The Gatekeeper's Lawn"],
  bank: ["The Billiard Room", "Ricochet Alley", "The Diplomatic Incident", "Off the Cushion", "The Carom Club", "Rebound Row", "The Indirect Approach"],
  lagoon: ["Lagoon Causeway", "The Duck Pond Dilemma", "Mind the Moat", "The Wet Ministry", "Puddle Crossing", "The Narrow Causeway", "Splash Zone Regulations"],
  funnel: ["The Tax Funnel", "Fondant Speed-Chute", "All Roads Lead to Cup", "The Bottleneck", "Single File, Please", "The Queue", "Narrowing Prospects"],
  divide: ["Two Roads Diverged", "The Great Divide", "Left or Right, Citizen", "The Fork in the Lane", "Heads or Tails", "Choose Wisely", "The Parting of the Turf"],
  plaza: ["Gnome Parliament Courtyard", "Town Square", "The Roundabout", "The Civic Square", "Gnome Assembly Hall", "The Bandstand Green", "Committee Circle"],
  culdesac: ["The Cul-de-sac", "Dead End Drive", "The Back Entrance", "No Through Road", "The Quiet Street", "Private Drive", "Round the Back"],
  leap: ["The Leap of Faith", "Ministry of Flight", "Up and Over", "Mind the Gap", "Air Mail", "The Short Cut", "Flight of Fancy"],
  switchback: ["The Switchback", "Red Tape Avenue", "The Long Queue", "Back and Forth", "The Paper Trail", "Proper Channels", "The Scenic Zigzag"],
  // A province's championship is named by the province; these are for one asked for without a name.
  championship: ["The Championship", "The Grand Hearing", "The Final Audit", "The Full Inquiry", "The Long Session", "The Last Word", "The Closing Arguments"],
};

// Shaped holes (src/game/composer.js) are titled by the shape the route grower made. Paperwork, not places.
export const SHAPE_NAMES = {
  straight: ["The Straight Answer", "Direct Debit", "As the Crow Files", "The Short Form"],
  l: ["Turn Left at the Ministry", "The Corner Office", "Round the Bend", "The Elbow Room", "Mind the Corner", "Left at the Lamp Post", "The Long Way Round"],
  hairpin: ["There and Back Again", "Return to Sender", "The U-Turn Permit", "Back Where You Started", "The Round Trip", "Please Return the Form", "The Boomerang Clause"],
  zigzag: ["Zig, Then Zag", "The Paper Trail", "Proper Channels", "The Long Corridor", "Second Thoughts", "Form in Triplicate", "The Wiggle Room"],
  staircase: ["Up the Ladder", "Promotion Pending", "The Staircase of Office", "Step by Step", "One Floor at a Time", "Mind the Steps", "The Corporate Ladder"],
  switchback: ["Red Tape Avenue", "Back and Forth", "The Long Queue", "Revised and Resubmitted", "The Switchback", "Pending Further Review", "The Endless Corridor"],
  fork: ["Two Roads Diverged", "Left or Right, Citizen", "The Fork in the Lane", "Choose Your Department", "The Parting of the Turf", "Optional Paperwork", "Either Form Will Do"],
  terrace: ["The Upper Terrace", "A Step Up", "Elevated Concerns", "The Mezzanine", "Upstairs, Please", "Rising Costs", "The Promotion"],
  pipe: ["The Pneumatic Post", "Internal Mail", "Down the Chute", "The Drain Pipe Express", "Express Delivery", "Through the Proper Pipe", "The Short Cut, Officially"],
  winding: ["The Scenic Route", "The Meandering Memo", "Winding Down", "The Long Afternoon", "Detour Avenue", "The Ramble", "Wherever It Leads"],
};

// Which obstacle a daily event crowds the lane with.
const MODIFIER_EXTRA_OBSTACLE = {
  extra_gnomes: "gnome",
  turbo_pads: "boost",
  bouncy_flamingos: "flamingo",
  extra_molasses: "molasses",
  carnival_bumpers: "bumper",
};

// The obstacle a daily event promises on the hole: its extra, or the windmill on Windmill Friday.
const promisedObstacle = (modifier) => (modifier === "windmill_friday" ? "windmill" : MODIFIER_EXTRA_OBSTACLE[modifier] || null);

// --- Building a hole from a blueprint --------------------------------------------------------------------

function flipLayout(layout) {
  const fx = (p) => ({ ...p, x: -p.x });
  return {
    ...layout,
    tee: fx(layout.tee),
    cup: fx(layout.cup),
    walls: (layout.walls || []).map((w) => ({ ...w, x1: -w.x1, x2: -w.x2 })),
    blocks: (layout.blocks || []).map(fx),
    water: (layout.water || []).map(fx),
    features: (layout.features || []).map(fx),
  };
}

// Everything is rounded to the centimetre, so a hole can be stored, sent and compared exactly.
function tidy(layout) {
  const point = (p) => ({ x: round2(p.x), z: round2(p.z) });
  // A pond's clock (the tide) and a wall's clock and bounce are kept, so a mechanism survives a mirror.
  const rect = (r) => ({ x: round2(r.x), z: round2(r.z), w: round2(r.w), d: round2(r.d), ...(r.timed ? { timed: r.timed } : {}), ...(r.hz ? { hz: r.hz } : {}) });
  return {
    width: round2(layout.width),
    length: round2(layout.length),
    tee: point(layout.tee),
    cup: point(layout.cup),
    walls: (layout.walls || []).map((w) => ({ x1: round2(w.x1), z1: round2(w.z1), x2: round2(w.x2), z2: round2(w.z2), ...(w.t ? { t: w.t } : {}), ...(w.timed ? { timed: w.timed } : {}), ...(w.k !== undefined ? { k: w.k } : {}), ...(w.hz ? { hz: w.hz } : {}) })),
    blocks: (layout.blocks || []).map(rect),
    water: (layout.water || []).map(rect),
    features: layout.features || [],
    scatter: layout.scatter || [2, 3],
    ...(layout.pool ? { pool: layout.pool, maxSpread: layout.maxSpread } : {}),
  };
}

const distance = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));

// A sliding bumper must never pass over the cup: it would sit on a putt that had already dropped, or knock a
// ball off the lip. This is how close, along the lane and across it, its body may come to the cup's edge.
const CUP_SWEEP = obstacleRadius("bumper") + PHYS.cupRadius + 0.1;
const bumperReach = (obs) => (obs.travel === undefined ? PHYS.bumperTravel : obs.travel);
function sweepsCup(obs, cup) {
  return obs.type === "bumper" && Math.abs(obs.z - cup.z) < CUP_SWEEP && Math.abs(obs.x - cup.x) - bumperReach(obs) < CUP_SWEEP;
}

// Is there room for this obstacle here: clear of the walls, planters and ponds, the tee, the cup, and
// every obstacle already placed?
function fits(hole, obs, feature = false) {
  const radius = obstacleRadius(obs.type);
  const hw = hole.width / 2;
  const hl = hole.length / 2;
  const room = radius + 0.4;
  if (Math.abs(obs.x) > hw - room || Math.abs(obs.z) > hl - room) return false;
  for (const w of hole.walls) {
    const ex = w.x2 - w.x1;
    const ez = w.z2 - w.z1;
    const len2 = ex * ex + ez * ez || 1;
    const along = Math.max(0, Math.min(1, ((obs.x - w.x1) * ex + (obs.z - w.z1) * ez) / len2));
    // A windmill is allowed to stand in a gap in a wall; nothing else may crowd one.
    const gapMill = obs.type === "windmill" && feature;
    if (!gapMill && distance(obs, { x: w.x1 + ex * along, z: w.z1 + ez * along }) < room + WALL / 2) return false;
  }
  for (const r of [...hole.blocks, ...hole.water]) {
    if (Math.abs(obs.x - r.x) < r.w / 2 + room && Math.abs(obs.z - r.z) < r.d / 2 + room) return false;
  }
  // A pipe's two ends (version 4: a frog's or a tunnel door's on a straight lane): nothing stands on them.
  for (const pipe of hole.pipes || []) {
    for (const end of [pipe.in, pipe.out]) if (distance(obs, end) < radius + 1.1) return false;
  }
  // The hero's band (version 4): nothing scattered stands in it.
  for (const r of hole.clear || []) {
    if (Math.abs(obs.x - r.x) < r.w / 2 + radius && Math.abs(obs.z - r.z) < r.d / 2 + radius) return false;
  }
  // Nor on a mechanism's ground (a conveyor, a turntable, a gust's strip).
  for (const m of hole.mechanisms || []) {
    if (m.r !== undefined ? distance(obs, m) < m.r + radius + 0.2 : m.w !== undefined && Math.abs(obs.x - m.x) < m.w / 2 + radius && Math.abs(obs.z - m.z) < m.d / 2 + radius) return false;
  }
  if (distance(obs, hole.tee) < radius + 1.9) return false;
  if (sweepsCup(obs, hole.cup)) return false;
  // A layout may stand its own obstacles closer to the cup than a scattered one is allowed.
  const cupRoom = feature ? radius + 0.9 : obs.type === "ramp" ? 3.6 : isZone(obs.type) ? 1.7 : radius + 1.5;
  if (distance(obs, hole.cup) < cupRoom) return false;
  for (const other of hole.obstacles) {
    // A layout may stand its own obstacles shoulder to shoulder (the plaza's ring); scattered ones keep apart.
    const gap = feature ? 0.1 : obs.type === "windmill" || other.type === "windmill" ? 1.1 : 0.7;
    if (distance(obs, other) < radius + obstacleRadius(other.type) + gap) return false;
    // Keep a sliding bumper's beat clear.
    for (const [bumper, thing] of [
      [obs, other],
      [other, obs],
    ]) {
      if (bumper.type !== "bumper") continue;
      const reach = (bumper.travel === undefined ? PHYS.bumperTravel : bumper.travel) + obstacleRadius(thing.type) + 0.75;
      if (Math.abs(bumper.z - thing.z) < 1.3 && Math.abs(bumper.x - thing.x) < reach) return false;
    }
  }
  return true;
}

// How far a bumper placed here can slide each way before it meets something.
function slideRoom(hole, x, z) {
  const blocked = (px) => {
    if (Math.abs(px) > hole.width / 2 - 0.95) return true;
    for (const w of hole.walls) {
      const ex = w.x2 - w.x1;
      const ez = w.z2 - w.z1;
      const len2 = ex * ex + ez * ez || 1;
      const along = Math.max(0, Math.min(1, ((px - w.x1) * ex + (z - w.z1) * ez) / len2));
      if (distance({ x: px, z }, { x: w.x1 + ex * along, z: w.z1 + ez * along }) < 0.55 + WALL / 2 + 0.3) return true;
    }
    for (const r of [...hole.blocks, ...hole.water]) {
      if (Math.abs(px - r.x) < r.w / 2 + 0.85 && Math.abs(z - r.z) < r.d / 2 + 0.85) return true;
    }
    return false;
  };
  let reach = 0;
  while (reach < PHYS.bumperTravel && !blocked(x + reach + 0.15) && !blocked(x - reach - 0.15)) reach += 0.15;
  return Math.min(PHYS.bumperTravel, reach);
}

function makeObstacle(rng, type, x, z, index, travel) {
  // Windmill sails at 0.55 to 0.8 of the base speed (version 4, owner 2026-11-22): the shutters stay open about 0.35 to
  // 0.55 s, where 1 to 1.5 left them open 0.2 to 0.3 s.
  const obs = { id: `obs-${index}`, type, x: round2(x), z: round2(z), rotation: 0, speed: round2(type === "windmill" ? between(rng, WINDMILL_SPEED[0], WINDMILL_SPEED[1]) : between(rng, 0.9, 1.9)) };
  if (type === "bumper" && travel !== undefined) obs.travel = round2(Math.max(0, travel));
  return obs;
}

// --- The mix (owner, 2026-11-23) --------------------------------------------------------------------------------------
//
// Each layout deals its scattered obstacles from a bag of its own: the same pieces, weighted to suit its shape, so
// courses differ in what is on them as well as in their shape. Cards are drawn by weight without replacement, at most
// two of a kind on the hole (counting what the layout and the hero already put there), and the first card is an active
// piece (bumper, boost pad, ramp or windmill) when the hole has none. Before, one shared pool (two gnomes, two
// flamingos and two molasses in ten cards) and redraws after a misfit made gnomes and flamingos 60% of what was
// scattered (the canvas, "The obstacle mix"). Boost pads are leaned on half as much as first drawn: at full lean they
// made holes easier (par moved down on 12 sample holes in 89).
const MIX_ACTIVE = ["bumper", "boost", "ramp", "windmill"];
const MIX_BASE = { gnome: 2, flamingo: 2, molasses: 2, bumper: 2, boost: 1, ramp: 1, windmill: 1 };
export const MIX_FLAVOURS = {
  promenade: {},
  dogleg: { boost: 2, molasses: 3 },
  leap: { ramp: 3, boost: 2, gnome: 1 },
  divide: { bumper: 4, flamingo: 1 },
  chicane: { molasses: 3, bumper: 3, gnome: 1 },
  funnel: { bumper: 3, flamingo: 1, windmill: 2 },
  gate: { windmill: 3, ramp: 2, gnome: 1 },
  culdesac: { boost: 2, gnome: 1, molasses: 3 },
  switchback: { bumper: 3, boost: 2, flamingo: 1 },
  lagoon: { boost: 2, ramp: 2, gnome: 1 },
  bank: { molasses: 3, boost: 2, flamingo: 1 },
  plaza: { bumper: 4, molasses: 3, gnome: 1, flamingo: 1 },
};
// Spots a dealt piece is tried in before the next card.
const MIX_CARD_TRIES = 12;

function dealMix(rng, layoutId, wanted, have, extra) {
  const weights = { ...MIX_BASE, ...(MIX_FLAVOURS[layoutId] || {}) };
  // The day's obstacle (Gnome Monday's gnome) is promised elsewhere; it is one more card in the bag here.
  if (extra) weights[extra] = (weights[extra] || 0) + 1;
  const count = {};
  for (const type of have) count[type] = (count[type] || 0) + 1;
  const takeFrom = (types) => {
    const open = types.filter((type) => (weights[type] || 0) > 0 && (count[type] || 0) < 2);
    if (!open.length) return null;
    let total = 0;
    for (const type of open) total += weights[type];
    let roll = rng() * total;
    for (const type of open) {
      roll -= weights[type];
      if (roll < 0) return type;
    }
    return open[open.length - 1];
  };
  const deck = [];
  // Twice as many cards as wanted, so a piece that will not fit has a stand-in.
  for (let i = 0; i < wanted * 2; i++) {
    const first = i === 0 && !have.some((type) => MIX_ACTIVE.includes(type));
    const type = (first && takeFrom(MIX_ACTIVE)) || takeFrom(Object.keys(weights));
    if (!type) break;
    deck.push(type);
    count[type] = (count[type] || 0) + 1;
    weights[type] = Math.max(0, weights[type] - 1);
  }
  return deck;
}

// Places the layout's own obstacles, then scatters the rest. Returns null if something the layout cannot do
// without will not fit (so the caller rolls again).
function furnish(base, rng, options) {
  const hole = { ...base, obstacles: [] };
  delete hole.heroObstacles;
  const extra = MODIFIER_EXTRA_OBSTACLE[options.modifier];
  let index = 0;
  // The hero's own obstacles (a windmill hero), where the hero put them.
  for (const obs of base.heroObstacles || []) {
    const made = makeObstacle(rng, obs.type, obs.x, obs.z, index, undefined);
    if (obs.axis) made.axis = obs.axis;
    hole.obstacles.push(made);
    index += 1;
  }

  for (const feature of base.features) {
    let types = feature.types;
    // On Windmill Friday the first place that can take a windmill gets one.
    const millDay = options.modifier === "windmill_friday" && !hole.obstacles.some((obs) => obs.type === "windmill");
    if (millDay && (types.includes("windmill") || feature.mill)) types = ["windmill"];
    else if (extra && !options.plain && types.includes(extra) && !hole.obstacles.some((obs) => obs.type === extra)) types = [extra];
    const type = pick(rng, types);
    let travel = feature.travel;
    if (type === "bumper") {
      travel = Math.min(travel === undefined ? PHYS.bumperTravel : travel, slideRoom(hole, feature.x, feature.z));
      // A layout's bumper near the cup's row patrols a shorter beat rather than crossing it.
      if (Math.abs(feature.z - hole.cup.z) < CUP_SWEEP) travel = Math.min(travel, Math.abs(feature.x - hole.cup.x) - CUP_SWEEP - 0.01);
      if (travel < 0) {
        if (feature.must) return null;
        continue;
      }
    }
    const obs = makeObstacle(rng, type, feature.x, feature.z, index, travel);
    if (!fits(hole, obs, true)) {
      // A layout cannot do without its windmill or its ramp; anything else it can.
      if (feature.must) return null;
      continue;
    }
    hole.obstacles.push(obs);
    index += 1;
  }

  const pool = base.pool ? [...base.pool] : ["gnome", "flamingo", "boost", "molasses", "bumper", "windmill", "ramp", "gnome", "flamingo", "molasses"];
  // The day's obstacle is promised once below; one more card in the pool is plenty. (More turned Flamingo
  // Wednesday into pinball.)
  if (extra) pool.push(extra);
  let wanted = base.scatter[0] + Math.floor(rng() * (base.scatter[1] - base.scatter[0] + 1));
  // A crowded hole adds three more (or `crowd` more), and never has fewer than four plus that. The extra
  // ones stand in the way: beside the line a ball would take from tee to cup, not anywhere at all, so each
  // one makes the hole harder rather than just busier.
  let inTheWay = 0;
  let line = null;
  if (options.dense) {
    const crowd = options.crowd === undefined ? 3 : options.crowd;
    wanted = Math.max(wanted + crowd, 4 + crowd - hole.obstacles.length);
    inTheWay = crowd;
    line = routeLine(hole);
    if (line.length < 4) line = null;
  }
  if (options.plain) wanted = 0;
  // A daily event is a promise: on Windmill Friday every hole has a windmill, on Gnome Monday a gnome, and
  // so on, whatever the layout. If the layout's own obstacles did not include one, the first one scattered is.
  const promised = options.modifier === "windmill_friday" ? "windmill" : extra;
  let owed = promised && !hole.obstacles.some((obs) => obs.type === promised) ? promised : null;
  if (owed) wanted = Math.max(wanted, 1);

  // The mix (owner, 2026-11-23): the scattered obstacles are dealt from the layout's own bag, without repeats past two
  // of a kind and with an active piece first, and a piece that will not fit is tried in other spots before the next
  // card is turned (`dealMix`). The pool's redraws favoured whatever fits anywhere. A layout with a pool of its own (the
  // championships) keeps it, and so does a crowded hole (the gauntlet; a too-easy hole made again): two of a kind is
  // no crowd.
  const deck = !base.pool && !options.dense && wanted > 0 ? dealMix(rng, options.mixLayout, wanted, hole.obstacles.map((obs) => obs.type), extra) : null;
  let card = 0;
  let cardTries = 0;
  for (let placed = 0, tries = 0; placed < wanted && tries < wanted * 30; tries++) {
    if (deck && !owed) {
      if (cardTries >= MIX_CARD_TRIES) {
        card += 1;
        cardTries = 0;
      }
      if (card >= deck.length) break;
      cardTries += 1;
    }
    const type = owed || (deck ? deck[card] : pick(rng, pool));
    let x = between(rng, -hole.width / 2 + 1, hole.width / 2 - 1);
    let z = between(rng, -hole.length / 2 + 1.6, hole.length / 2 - 3);
    if (line && placed >= wanted - inTheWay) {
      // Somewhere along the middle of the route, a little to one side of it.
      const at = Math.floor(between(rng, 0.15, 0.85) * (line.length - 1));
      const a = line[at];
      const b = line[at + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.sqrt(dx * dx + dz * dz) || 1;
      const aside = between(rng, -1.3, 1.3);
      x = a.x - (dz / length) * aside;
      z = a.z + (dx / length) * aside;
    }
    let travel;
    if (type === "bumper") {
      travel = slideRoom(hole, x, z);
      if (travel < 0.6) continue;
    }
    const obs = makeObstacle(rng, type, x, z, index, travel);
    if (!fits(hole, obs)) continue;
    // A windmill needs a run-up on both sides of its tunnel.
    if (type === "windmill" && !(fits(hole, { ...obs, z: obs.z + 1.3 }) && fits(hole, { ...obs, z: obs.z - 1.3 }))) continue;
    hole.obstacles.push(obs);
    if (!isZone(type) && !hasRoute(hole)) {
      hole.obstacles.pop();
      continue;
    }
    if (type === owed) owed = null;
    else if (deck) {
      card += 1;
      cardTries = 0;
    }
    placed += 1;
    index += 1;
  }
  // A promise that cannot be kept is a reason to start over.
  return owed ? null : hole;
}

// --- The public face -----------------------------------------------------------------------------------

// Options:
//   layout        force a blueprint (the daily rota does this, so layouts do not repeat from day to day)
//   avoid         blueprint ids not to use
//   modifier      a daily event: windmill_friday, forgiving_par, extra_gnomes, turbo_pads, ...
//   dense         crowd the lane with extra obstacles (the gauntlet remix, harder world tiers)
//   crowd         how many extra, when dense (3 if not given)
//   targetPar     2 to 5: crowd the lane more or less until the robot's par is this (the world's tiers)
//   bounce        livelier walls and obstacles (the pinball remix)
//   mirror        flip the finished hole left to right (the looking-glass remix)
//   theme         the province it is dressed as
//   customName    a title, instead of the layout's own
//   seedLabel     the seed scores are filed under, when it is not the one the hole was made from
//   band          a shaped hole's difficulty band (src/game/composer.js), with layout "route"
//   course        a province's course block, as plain data: its signature and leanings (shaped holes only)
const cache = new Map();

// Everything that decides which hole a seed and its options make. Two calls with the same key always get the
// same hole, so the key is also how a finished hole is filed for later (the store below).
export function holeKey(seedStr, options = {}) {
  const seed = String(seedStr || "puttlandia");
  const parts = [seed, options.layout, options.avoid, options.modifier, options.dense, options.crowd, targetOf(options.targetPar), options.bounce, options.mirror, options.customName, options.seedLabel, options.theme?.id];
  // A shaped hole's band, only when one is asked for, so every other hole keeps the key it always had.
  if (options.band) parts.push(options.band);
  // A province's course block (its signature and leanings), only when one is handed in.
  if (options.course) parts.push(options.course);
  // A hero handed in, or a province's arrival date for dealing one (version 4), only when given.
  if (options.hero) parts.push({ hero: options.hero });
  if (options.heroDate) parts.push({ heroDate: options.heroDate });
  return JSON.stringify(parts);
}

// Somewhere to keep finished holes between visits, so a hole is made once per device, not once per visit.
// Set by the browser (src/lib/hole-service.js) and by the hole worker; tests and the server have none, and
// then every hole is simply made. `read` returns a hole or nothing; `write` keeps one. Neither may throw.
let store = null;
export function setHoleStore(next) {
  store = next && typeof next.read === "function" && typeof next.write === "function" ? next : null;
}

// Forget every hole made in this visit (they are still wherever the store keeps them). For the hole book's build and
// its tests, which must know that a hole really is in a given book and not merely remembered from making another:
// a hole held here is handed back without the store being asked.
export function forgetMadeHoles() {
  cache.clear();
}

// While `onlyKept` runs, a hole that has not been made before is not made now: generateHole throws instead.
// The browser uses it to find out, without a pause, whether a hole is ready or should be made in the worker.
const NOT_KEPT = Symbol("not kept");
let keptOnly = false;
export function onlyKept(compute) {
  keptOnly = true;
  try {
    return { kept: true, value: compute() };
  } catch (error) {
    if (error === NOT_KEPT) return { kept: false, value: null };
    throw error;
  } finally {
    keptOnly = false;
  }
}

export function generateHole(seedStr, options = {}) {
  const seed = String(seedStr || "puttlandia");
  const key = holeKey(seed, options);
  if (!cache.has(key)) {
    let made = store ? store.read(key) : null;
    if (!made) {
      if (keptOnly) throw NOT_KEPT;
      made = build(seed, options);
      if (store) store.write(key, { ...made, theme: undefined });
    }
    if (cache.size > 60) cache.clear();
    cache.set(key, made);
  }
  // A fresh copy each time: the engine restarts whenever it is handed a new hole object.
  const made = cache.get(key);
  return { ...made, theme: options.theme || made.theme };
}

// How widely the club rounds may spread on dry land (the caddie's `luck`: a standard deviation in strokes,
// water penalties left out) before a hole is judged to be mostly luck.
const MAX_SPREAD = 1.3;

// How many tries a hole gets before the emergency lane stands in (see `build`).
export const BUILD_TRIES = 24;

// A hole is only kept if it can be beaten: the robot's perfect round (every shot struck exactly, `pro`) must come in
// under par, by one stroke, or by two on a championship. Three stars are for beating par, and a championship's
// finishes are for par, one under and two under: each must be a round that can be played. A hole whose perfect round
// only equals its par promised a star nobody could be shown how to earn (owner, 2026-11-10;
// planning doc engines-adversarial-review, A2). The composer holds shaped holes to the same rule (src/game/composer.js).
export const UNDER_PAR_BY = 1;
// Version 4: a hole a club player averages under this many strokes on is too easy to be worth playing (the beta's
// players finished straight holes in 1.0 to 1.6 strokes): it is made again, more crowded.
export const MIN_CLUB_AVERAGE = 1.8;
export const CHAMPIONSHIP_UNDER_PAR_BY = 2;
const beatable = (verdict, by = UNDER_PAR_BY) => verdict.pro <= verdict.par - by;

function mirrorHole(hole) {
  const turned = {
    ...hole,
    ...tidy(flipLayout({ ...hole, features: [] })),
    obstacles: hole.obstacles.map((obs) => ({ ...(obs.type === "bumper" && obs.axis !== "z" ? { ...obs, x: round2(-obs.x), dir: -(obs.dir || 1) } : { ...obs, x: round2(-obs.x) }), ...(obs.facing ? { facing: { x: -obs.facing.x + 0, z: obs.facing.z } } : {}) })),
  };
  delete turned.features;
  delete turned.scatter;
  // A shaped hole's pads, pipes, sections and set-piece ground turn with it.
  if (hole.pads) {
    // Pads sit on a 12.5 cm grid, so they are turned exactly, never rounded to the centimetre.
    turned.pads = hole.pads.map((pad) => ({ ...pad, x: -pad.x + 0, dir: MIRROR_DIR[pad.dir] || pad.dir, ...(pad.tilt ? { tilt: { x: -pad.tilt.x + 0, z: pad.tilt.z } } : {}) }));
    turned.sections = hole.sections.map((section) => ({ ...section, dir: MIRROR_DIR[section.dir] || section.dir }));
    if (hole.setPiece) turned.setPiece = { ...hole.setPiece, x: -hole.setPiece.x + 0 };
    if (hole.offCourse) turned.offCourse = hole.offCourse.map((spot) => ({ ...spot, x: -spot.x + 0 }));
  }
  // Pipes turn with it, on any hole that has them (version 4: a straight lane's frog and tunnels too).
  if (hole.pipes) turned.pipes = hole.pipes.map((pipe) => ({ ...pipe, in: { ...pipe.in, x: -pipe.in.x + 0 }, out: { ...pipe.out, x: -pipe.out.x + 0 }, dir: { x: -pipe.dir.x + 0, z: pipe.dir.z } }));
  // The heroes as drawn: their places and the way they face, a drawbridge's dry edge, a turntable's spin.
  if (hole.hazards) {
    // The parts' tags name the hazard by its place, so they are named again from the turned place.
    const retag = (hz) => (hz ? hz.replace(/^(-?[\d.]+),/, (_, x) => `${Number((-Number(x) + 0).toFixed(3)) + 0},`) : hz);
    for (const list of ["walls", "blocks", "pipes"]) if (turned[list]) turned[list] = turned[list].map((part) => (part.hz ? { ...part, hz: retag(part.hz) } : part));
    turned.hazards = hole.hazards.map((h) => ({
      ...h,
      x: -h.x + 0,
      dir: MIRROR_DIR[h.dir] || h.dir,
      ...(h.side ? { side: -h.side } : {}),
      ...(h.kind === "turntable" ? { spin: h.spin === -1 ? 1 : -1 } : {}),
      // Drawn mirrored too: a loop's mouth and exit are not left-right alike (adversarial review, finding 3).
      flip: !h.flip,
    }));
  }
  // Mechanisms turn with it: their places, and every push, throw and grain across the lane.
  if (hole.mechanisms) {
    const flip = (v) => (v ? { ...v, x: -v.x + 0 } : v);
    turned.mechanisms = hole.mechanisms.map((m) => {
      const out = { ...m, ...(m.x !== undefined ? { x: -m.x + 0 } : {}), ...(m.drift ? { drift: flip(m.drift) } : {}), ...(m.throw ? { throw: flip(m.throw) } : {}), ...(m.grain ? { grain: flip(m.grain) } : {}) };
      if (m.path) out.path = m.path.map(flip);
      // A turntable turns the other way; a pendulum swinging across the lane swings the other way (one swinging
      // along it is only moved).
      if (m.kind === "turntable") out.dir = m.dir === -1 ? 1 : -1;
      if (m.kind === "pendulum" && m.axis !== "z") out.dir = m.dir === -1 ? 1 : -1;
      // A spinner turns the other way, from the mirrored starting angle (half a turn less its own).
      if (m.kind === "spinner") {
        out.dir = m.dir === -1 ? 1 : -1;
        const phase = 0.5 - (m.phase || 0);
        out.phase = phase - Math.floor(phase);
      }
      return out;
    });
  }
  return turned;
}

// The emergency hole: an open lane, the same for every seed, mirror-symmetric. tests/holes.test.js plays it.
export const FALLBACK_LANE = { width: 7.4, length: 16, tee: { x: 0, z: 5.8 }, cup: { x: 0, z: -5.6 } };

// --- Asking for a par -------------------------------------------------------------------------------------
//
// A hole can be asked for with a par in mind (`targetPar`, 2 to 5): the world's tiers and bosses do. The
// layout stays the one chosen; what changes is how crowded it is, one step at a time, the way a course
// designer would add or take away a gnome:
//   -1  only the layout's own obstacles
//    0  the layout as designed, with its usual scatter
//   1+  that many more obstacles scattered on top (`crowd`)
// Each try is rated by the robot as usual; too easy and the next try is more crowded, too hard and it is
// less. The first exact match is kept; failing that, the nearest. Rules about slogs and luck still apply.

const MAX_CROWD = 6;
const AIM_TRIES = 10;
const BOSS_AIM_TRIES = 20;
// Where the search starts for each par: measured over all layouts (qa/holes.qa.js prints how it does).
const START_CROWD = { 2: 0, 3: 1, 4: 3, 5: 5 };
const targetOf = (value) => {
  const par = Math.floor(Number(value));
  return par >= 2 && par <= 5 ? par : null;
};

function stageFor(options, crowd) {
  if (crowd < 0) return { ...options, plain: true, dense: false };
  if (crowd === 0) return { ...options, dense: false };
  return { ...options, dense: true, crowd };
}

function aimForPar(seed, options, layoutId, flipped, target, cast = {}) {
  // A championship starts with the lane as designed: its three sections already make the par.
  const start = BOSS_BLUEPRINTS[layoutId] ? 0 : START_CROWD[target];
  let crowd = start;
  let best = null;
  let attempts = 0;
  // A championship gets more tries: it must come out at its par, and each one is quick to rate.
  const tries = BOSS_BLUEPRINTS[layoutId] ? BOSS_AIM_TRIES : AIM_TRIES;
  for (let attempt = 0; attempt < tries; attempt++) {
    attempts = attempt + 1;
    const shape = createSeededRng(`${seed}|shape|${Math.floor(attempt / 3)}`);
    let layout = tidy(blueprintOf(layoutId)(shape));
    if (flipped) layout = tidy(flipLayout(layout));
    // A layout's signature piece (the Leap's ramp) is never given up for the hero (src/game/hero-holes.js).
    layout = { ...layout, protectMust: true };
    layout = castOn(layout, cast, `${seed}|aim|${attempt}`);
    if (!layout) continue;
    let candidate = furnish(layout, createSeededRng(`${seed}|aim|${attempt}`), { ...stageFor(options, crowd), mixLayout: layout.form || layoutId });
    if (!candidate) continue;
    candidate = twistOn(candidate, cast, `${seed}|aim|${attempt}`, attempt >= tries - 3);
    if (!candidate) continue;
    if (options.bounce) candidate.bounce = options.bounce;
    const verdict = rateHole(candidate);
    if (!verdict.ok || verdict.average > 5 || verdict.scores[verdict.scores.length - 1] > 8 || !beatable(verdict, BOSS_BLUEPRINTS[layoutId] ? CHAMPIONSHIP_UNDER_PAR_BY : UNDER_PAR_BY)) {
      // Too much for the robot, or no way to beat par: the next try is a little less crowded.
      crowd = Math.max(-1, crowd - 1);
      continue;
    }
    if (verdict.luck > (layout.maxSpread || MAX_SPREAD)) continue;
    // Too easy (version 4): more crowded next time, but kept as a last resort behind anything fair, so a hole is never
    // left without one (adversarial review: par-2 targets could otherwise end on the emergency lane).
    const easy = verdict.average < MIN_CLUB_AVERAGE;
    if (easy) crowd = Math.min(MAX_CROWD, crowd + 1);
    const miss = Math.abs(verdict.par - target) + (easy ? 0.5 : 0);
    if (!best || miss < best.miss) best = { hole: candidate, rating: verdict, miss };
    if (miss === 0) break;
    if (!easy) crowd = Math.max(-1, Math.min(MAX_CROWD, crowd + (verdict.par < target ? 1 : -1)));
  }
  return { hole: best?.hole || null, rating: best?.rating || null, attempts };
}

// Version 4: every hole has a hero (src/game/hero-holes.js), and the day's holes feel the day's weather
// (src/game/weather-twist.js). `cast` is { hero, weather }, worked out once per hole in `build`.
function castFor(seed, options) {
  const championship = options.layout === "championship" || options.band === "championship" || BOSS_BLUEPRINTS[options.layout];
  const weather = options.noWeather ? null : twistFor(seed);
  let hero = championship || options.noHero ? null : heroFor(seed, options);
  // The Lost Windmill takes the day's windmills: a windmill hero that day gives way to the next hero in the list.
  if (hero && hero.hero === "windmill" && weather?.twist === "noWindmill") {
    const pool = heroesOn(LAUNCH, HEROES).filter((h) => h.id !== "windmill");
    const next = pool[hashString(`${seed}|lost`) % pool.length];
    hero = { hero: next.id, variant: next.variants[0].id };
  }
  // The supporting cast (version 4, the variety sweep): about four holes in ten (three until the obstacle mix, owner
  // 2026-11-23) get one of the physics' ground pieces on the line as well, a gust, a sticky patch or an ice patch,
  // whatever the weather. Not on championships.
  const roll = hashString(`${seed}|support`);
  const support = championship || options.plain ? null : roll % 10 < 4 ? { twist: SUPPORT[(roll >>> 4) % SUPPORT.length], support: true } : null;
  return { hero, weather, support };
}
const SUPPORT = ["gust", "puddle", "ice"];

// The hero on a straight layout; a layout too narrow for it gives way to a narrower hero, and a layout no hero fits
// keeps its shape with none.
// Heroes that fit a narrow lane, for a layout too narrow for the dealt one (a dogleg's lane, a plaza's gaps).
const NARROW_HEROES = ["magnet", "windmill", "popup", "turnstile", "flume", "frog"];

function castOn(layout, cast, salt) {
  if (!cast.hero) return layout;
  const placed = heroOnLane(layout, cast.hero, createSeededRng(`${salt}|hero`));
  if (placed) return placed;
  // The layout keeps its place in the day's rota: a narrower hero stands in on it before the open lane does
  // (version 4, the full suite: doglegs and plazas were nearly always the open lane).
  const lostMill = cast.weather?.twist === "noWindmill";
  const narrow = NARROW_HEROES.filter((id) => id !== cast.hero.hero && !(lostMill && id === "windmill"));
  const from = hashString(`${salt}|narrow`) % narrow.length;
  for (let k = 0; k < narrow.length; k++) {
    const entry = HEROES.find((hero) => hero.id === narrow[(from + k) % narrow.length]);
    if (!entry) continue;
    const stand = heroOnLane(layout, { hero: entry.id, variant: entry.variants[0].id }, createSeededRng(`${salt}|hero|${entry.id}`));
    if (stand) return stand;
  }
  // A layout no hero fits (a dogleg's narrow lane) keeps its own shape with no hero: its bend is its feature, and the
  // day's rota keeps its variety (version 4, the full suite: the open lane standing in made doglegs all but vanish).
  // The owner may prefer the open lane with the hero; it was `heroOnLane(promenade)` with `form: "promenade"`.
  return layout;
}

function twistOn(hole, cast, salt, lastTries = false) {
  let out = hole;
  // The weather's twist must fit; on the last few tries a hole that cannot take it is kept without it (and says so:
  // the hole carries no twist, and the menu and the hole name none).
  if (cast.weather) out = withTwist(out, cast.weather, createSeededRng(`${salt}|weather`)) || (lastTries ? { ...hole, weather: { kind: cast.weather.kind, event: cast.weather.event, twist: null } } : null);
  // A supporting piece that will not fit is simply left out.
  if (out && cast.support) out = withTwist(out, cast.support, createSeededRng(`${salt}|support`)) || out;
  return out;
}

function build(seed, options) {
  const choose = createSeededRng(`${seed}|layout`);
  const allowed = LAYOUT_IDS.filter((id) => !(options.avoid || []).includes(id));
  const layoutId = options.layout && blueprintOf(options.layout) ? options.layout : pick(choose, allowed.length ? allowed : LAYOUT_IDS);
  const flipped = choose() < 0.5;

  let hole = null;
  let rating = null;
  let attempts = 0;
  let usedLayout = layoutId;
  // Up to BUILD_TRIES tries, each a little less ambitious than the last:
  //   1-6    the layout as designed; each try re-rolls the obstacles, every third the measurements too
  //   7-9    the layout with only its own obstacles, nothing scattered (a crowded remix: a little crowded)
  //   10 on  an open lane instead, its obstacles rolled again each time (it was three tries until 2026-11-10; since a
  //          hole must be one a perfect round can beat, a crowded remix on an easy lane sometimes needs more)
  // In practice the first or second try is nearly always the one (qa/holes.qa.js counts them).
  // Asked for a par: crowd the lane more or less until the robot's par matches (`aimForPar` below).
  const target = targetOf(options.targetPar);
  const cast = castFor(seed, options);
  // A shaped hole, asked for by name: a grown route with dealt beats, aimed at a difficulty band, for the
  // rota, the weekly and the world. If the composer cannot make one, the straight layouts make the hole as usual.
  let shaped = null;
  if (options.layout === "route") {
    const band = options.band || BAND_FOR_PAR[target] || "steady";
    const promise = promisedObstacle(options.modifier);
    shaped = composeHole(seed, { band, course: options.course, ...(promise ? { promise } : {}), ...(cast.hero ? { hero: cast.hero } : {}), ...(cast.weather ? { weather: cast.weather } : {}), ...(cast.support ? { support: cast.support } : {}) });
    if (shaped) {
      hole = shaped.hole;
      rating = shaped.rating;
      attempts = shaped.attempts;
      usedLayout = "route";
    }
  }
  if (target && !shaped) {
    const aimed = aimForPar(seed, options, layoutId, flipped, target, cast);
    attempts = aimed.attempts;
    if (aimed.hole) {
      hole = aimed.hole;
      rating = aimed.rating;
    }
  }
  let tooEasy = 0;
  // Windmill Friday promises a windmill on every hole. A hero that leaves no room for one (twin turnstiles, say) gets
  // a second round of tries with the windmill as the hero, which keeps the promise itself, rather than ending on the
  // emergency lane (book build, 2026-11-23). Only a hole that would have been the emergency lane is changed by it.
  const millRound = options.modifier === "windmill_friday" && cast.hero && cast.hero.hero !== "windmill";
  const millCast = millRound ? { ...cast, hero: { hero: "windmill", variant: "classic" } } : cast;
  // And a hole the day's weather (or its supporting piece) leaves no room for on any try gets a last round without
  // them, rather than the emergency lane: the hole keeps the day's weather, with no twist (book build after the
  // obstacle mix, 2026-11-23). Again only a hole that would have been the emergency lane is changed.
  const calmRound = Boolean(cast.weather || cast.support);
  const calmCast = { ...millCast, weather: null, support: null };
  const rounds = 1 + (millRound ? 1 : 0) + (calmRound ? 1 : 0);
  for (let n = 0; n < BUILD_TRIES * rounds && !rating && !(target && !shaped); n++) {
    const attempt = n % BUILD_TRIES;
    const round = Math.floor(n / BUILD_TRIES);
    const calm = calmRound && round === rounds - 1;
    const tryCast = calm ? calmCast : round === 0 ? cast : millCast;
    if (attempt === 0) tooEasy = 0;
    attempts = n + 1;
    usedLayout = attempt < 9 ? layoutId : "promenade";
    const shape = createSeededRng(`${seed}|shape|${Math.floor(attempt / 3)}`);
    let layout = tidy(blueprintOf(usedLayout)(shape));
    if (flipped) layout = tidy(flipLayout(layout));
    layout = { ...layout, protectMust: true };
    layout = castOn(layout, tryCast, `${seed}|obstacles|${attempt}`);
    if (!layout) continue;
    const plain = attempt >= 6 && attempt < 9;
    // A crowded remix stays crowded when it is hard to make: each later try crowds it a little less, rather
    // than emptying it.
    const crowd = options.crowd === undefined ? 3 : options.crowd;
    let stage = options.dense ? { ...options, crowd: attempt < 3 ? crowd : attempt < 6 ? Math.max(1, crowd - 1) : 1 } : plain ? { ...options, plain: true, dense: false } : options;
    // Too easy so far (version 4): crowd it, a little more each time.
    if (tooEasy > 0) stage = { ...options, dense: true, crowd: Math.min(MAX_CROWD, tooEasy + 1) };
    let candidate = furnish(layout, createSeededRng(`${seed}|obstacles|${attempt}`), { ...stage, mixLayout: layout.form || usedLayout });
    if (!candidate) continue;
    candidate = twistOn(candidate, tryCast, `${seed}|obstacles|${attempt}`, attempt >= BUILD_TRIES - 4);
    if (!candidate) continue;
    if (calm && cast.weather) candidate = { ...candidate, weather: { kind: cast.weather.kind, event: cast.weather.event, twist: null } };
    if (options.bounce) candidate.bounce = options.bounce;
    const verdict = rateHole(candidate);
    // Reject anything unfinishable, and anything that would be a slog: a club average over 5, a round of 9 or
    // more, or a hole even a perfect round cannot beat par on (`beatable`). And anything that is mostly luck: when the
    // club rounds are spread this wide (about one hole in twenty), the score says more about the bounces
    // than about the player.
    if (!verdict.ok || verdict.average > 5 || verdict.scores[verdict.scores.length - 1] > 8 || !beatable(verdict)) continue;
    if (verdict.luck > MAX_SPREAD) continue;
    // Too easy (version 4): the next try is made again, more crowded on a later try.
    if (verdict.average < MIN_CLUB_AVERAGE && attempt < BUILD_TRIES - 1) {
      tooEasy += 1;
      continue;
    }
    hole = candidate;
    rating = verdict;
  }
  let fallback = false;
  if (!rating) {
    // Not reached in testing (tests/holes.test.js checks thousands of seeds), but a player must always get a
    // hole: a plain, fixed lane the tests prove the robot can rate.
    fallback = true;
    usedLayout = "promenade";
    hole = { ...FALLBACK_LANE, walls: [], blocks: [], water: [], obstacles: [] };
    if (options.bounce) hole.bounce = options.bounce;
    rating = rateHole(hole);
  }

  // The looking-glass remix is today's hole exactly, left and right swapped. Every rule of the physics is
  // the same either way round (sliding bumpers start their beat the other way too), so the turned hole plays
  // exactly as the original did, and keeps its rating and par.
  if (options.mirror) hole = mirrorHole(hole);

  const names = shaped ? SHAPE_NAMES[hole.shape] || SHAPE_NAMES.winding : LAYOUT_NAMES[hole.form || usedLayout];
  const title = options.customName || names[hashString(`${seed}|name`) % names.length];
  const finished = {
    // `seedLabel` files scores under a different seed than the one the hole was generated from, so a remix
    // of the daily hole gets its own records.
    seed: options.seedLabel || seed,
    name: options.customName || `${title} #${(hashString(seed) % 900) + 100}`,
    title,
    layout: hole.form || usedLayout,
    par: rating.par + (options.modifier === "forgiving_par" ? 1 : 0),
    width: hole.width,
    length: hole.length,
    tee: hole.tee,
    cup: hole.cup,
    walls: hole.walls,
    blocks: hole.blocks,
    water: hole.water,
    obstacles: hole.obstacles,
    theme: options.theme,
    // How the robots got on, for anyone checking the generator's work.
    rating: { pro: rating.pro, average: rating.average, scores: rating.scores, luck: rating.luck, legs: rating.legs, attempts, fallback },
  };
  if (hole.bounce) finished.bounce = hole.bounce;
  // Version 4: the hero and what it is built of, and the day's weather.
  if (!shaped) {
    if (hole.pipes && hole.pipes.length) finished.pipes = hole.pipes;
    if (hole.mechanisms && hole.mechanisms.length) finished.mechanisms = hole.mechanisms;
  }
  if (hole.hazards && hole.hazards.length) finished.hazards = hole.hazards;
  if (hole.hero) finished.hero = hole.hero;
  if (hole.weather) finished.weather = hole.weather;
  if (shaped) {
    Object.assign(finished, { pads: hole.pads, pipes: hole.pipes, mechanisms: hole.mechanisms, sections: hole.sections, shape: hole.shape, tags: hole.tags, setPiece: hole.setPiece, offCourse: hole.offCourse, band: shaped.band });
    Object.assign(finished.rating, { wet: rating.wet, margin: rating.margin, sections: rating.sections, miss: shaped.miss });
  }
  return finished;
}
