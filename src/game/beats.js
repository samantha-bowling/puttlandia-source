// Beats: what each section of a shaped hole tests. docs/course-pieces.md, section 6.
//
// A beat is a small generator, not a drawing. It is written once, in the section's own frame, and works for a
// section playing in any direction:
//   u   across the lane, -W/2 (left of the direction of play) to W/2 (right)
//   v   along the lane, 0 where the section starts to L where it ends
// It returns its pieces and, separately, its EXTRAS: optional pieces that make it harder, added one at a time when
// the robot says the hole is too easy for its target (and taken away when it is too hard). So "harder" means a
// harder version of the same idea, never random clutter.
//
//   pieces   { kind: "wall", u1, v1, u2, v2, t? } | { kind: "water", u, v, w, d } | { kind: "block", u, v, w, d }
//            | { kind: "obstacle", type, u, v, slide?: "across" | "along", travel?, must? }
//   extras   [[pieces], [pieces], ...]
//   cup      { u, v }   greens only
//
// `need` is the shortest stretch of lane (in metres, along v) the beat fits in. VERSION changes whenever what a
// beat makes changes: the measured cost table (src/game/beat-costs.json) records the versions it was measured
// with, and a test fails when the two disagree.
//
// Fit and tone: these are mini-golf obstacles. Nothing here is sacred, sharp or unkind.

const between = (rng, lo, hi) => lo + rng() * (hi - lo);
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const side = (rng) => (rng() < 0.5 ? -1 : 1);

const obstacle = (type, u, v, more) => ({ kind: "obstacle", type, u, v, ...(more || {}) });
const wall = (u1, v1, u2, v2) => ({ kind: "wall", u1, v1, u2, v2 });
const water = (u, v, w, d) => ({ kind: "water", u, v, w, d });

// --- Sections along the way ------------------------------------------------------------------------------

export const BEATS = {
  // Nothing but lane: the breather between harder sections. Its extras are residents standing about.
  open: {
    version: 1,
    need: 0,
    make(rng, W, L) {
      const s = side(rng);
      return {
        pieces: [],
        extras: [
          [obstacle(pick(rng, ["gnome", "flamingo"]), s * between(rng, 0.6, W / 2 - 1.3), L * between(rng, 0.35, 0.65))],
          [obstacle("gnome", -s * between(rng, 0.4, W / 2 - 1.3), L * between(rng, 0.2, 0.4))],
        ],
      };
    },
  },

  // A board across the lane with one gap in it.
  gate: {
    version: 1,
    need: 3.5,
    make(rng, W, L) {
      const gap = between(rng, 2.2, 2.5);
      const centre = between(rng, -W / 2 + gap / 2 + 0.5, W / 2 - gap / 2 - 0.5);
      const v = L * between(rng, 0.45, 0.6);
      const pieces = [];
      if (centre - gap / 2 + W / 2 > 0.4) pieces.push(wall(-W / 2, v, centre - gap / 2, v));
      if (W / 2 - centre - gap / 2 > 0.4) pieces.push(wall(centre + gap / 2, v, W / 2, v));
      return {
        pieces,
        extras: [
          [obstacle("bumper", centre, v - 1.5, { slide: "across", travel: Math.max(0.3, gap / 2 - 0.2) })],
          [obstacle("gnome", centre + side(rng) * 1.3, Math.min(L - 0.9, v + 1.7))],
        ],
      };
    },
  },

  // A board across with a windmill in the short way through, and a narrow gap at one end.
  millgate: {
    version: 1,
    need: 4.4,
    make(rng, W, L) {
      const s = side(rng);
      const gap = between(rng, 1.85, 2.05);
      const lo = -W / 2 + 1.5;
      const hi = W / 2 - gap - 1.5;
      const mill = lo <= hi ? between(rng, lo, hi) : 0;
      const v = L * between(rng, 0.45, 0.55);
      const pieces = [obstacle("windmill", s * mill, v, { must: true })];
      // Boards either side of the mill, leaving the gap at one end (none if the lane is too narrow for one).
      const ends = lo <= hi ? [[-W / 2, mill - 1.15], [mill + 1.15, W / 2 - gap]] : [[-W / 2, mill - 1.15], [mill + 1.15, W / 2]];
      for (const [a, b] of ends) if (b - a > 0.3) pieces.push(wall(s * a, v, s * b, v));
      return {
        pieces,
        extras: [
          [obstacle("molasses", s * (W / 2 - gap / 2), Math.max(0.9, v - 1.8))],
          [obstacle("gnome", s * (mill - 1.4), Math.min(L - 0.9, v + 1.9))],
        ],
      };
    },
  },

  // A pond across the lane, with a causeway through it.
  causeway: {
    version: 1,
    need: 5,
    make(rng, W, L) {
      const width = between(rng, 2, 2.3);
      const centre = between(rng, -W / 2 + width / 2 + 1, W / 2 - width / 2 - 1);
      const depth = Math.min(L - 2.6, between(rng, 1.8, 2.4));
      const v = L * 0.55;
      const pieces = [];
      const left = centre - width / 2 - (-W / 2 + 0.35);
      const right = W / 2 - 0.35 - (centre + width / 2);
      if (left > 0.8) pieces.push(water(-W / 2 + 0.35 + left / 2, v, left, depth));
      if (right > 0.8) pieces.push(water(centre + width / 2 + right / 2, v, right, depth));
      return {
        pieces,
        extras: [[obstacle("bumper", centre, Math.min(L - 0.9, v + depth / 2 + 1.1), { slide: "across", travel: Math.max(0.3, width / 2) })]],
      };
    },
  },

  // A pond nearly across: carry it off the ramp, or take the channel at one end.
  carry: {
    version: 1,
    need: 6.5,
    make(rng, W, L) {
      const s = side(rng);
      const channel = between(rng, 1.9, 2.1);
      const depth = Math.min(L - 4.4, between(rng, 2, 2.4));
      // The pond runs from the far rail to the channel.
      const pondW = W - channel - 0.35;
      const pondU = (0.35 - channel) / 2;
      const v = L - depth / 2 - 1.2;
      return {
        pieces: [water(s * pondU, v, pondW, depth), obstacle("ramp", s * pondU, Math.max(1.1, v - depth / 2 - 2.1), { must: true })],
        extras: [[obstacle("molasses", s * (W / 2 - channel / 2 - 0.1), Math.max(1, v - 0.4))]],
      };
    },
  },

  // Two boards from opposite sides: an S to steer through.
  chicane: {
    version: 1,
    need: 6,
    make(rng, W, L) {
      const s = side(rng);
      const reach = between(rng, 0.55, 0.62) * W;
      const v1 = L * between(rng, 0.28, 0.34);
      const v2 = L * between(rng, 0.66, 0.72);
      return {
        pieces: [wall(-s * W / 2, v1, -s * (W / 2 - reach), v1), wall(s * W / 2, v2, s * (W / 2 - reach), v2)],
        extras: [[obstacle("molasses", 0, (v1 + v2) / 2)], [obstacle("gnome", -s * (W / 2 - 1.1), (v1 + v2) / 2 + 0.4)]],
      };
    },
  },

  // A bumper sliding across the lane.
  patrol: {
    version: 1,
    need: 3,
    make(rng, W, L) {
      const v = L * between(rng, 0.4, 0.6);
      const travel = W / 2 - 1.15;
      return {
        pieces: [obstacle("bumper", 0, v, { slide: "across", travel, must: true })],
        extras: L >= 6 ? [[obstacle("bumper", 0, Math.min(L - 1, v + 2.4), { slide: "across", travel, dir: -1 })]] : [[obstacle("molasses", side(rng) * 1.1, Math.max(0.9, v - 1.6))]],
      };
    },
  },

  // A patch of molasses to judge the pace through.
  sticky: {
    version: 1,
    need: 3,
    make(rng, W, L) {
      const s = side(rng);
      return {
        pieces: [obstacle("molasses", s * between(rng, 0, W / 2 - 1.3), L * between(rng, 0.35, 0.65), { must: true })],
        extras: [[obstacle("molasses", -s * between(rng, 0.3, W / 2 - 1.3), L * between(rng, 0.2, 0.8))]],
      };
    },
  },
};

// --- Greens: the last section ----------------------------------------------------------------------------------
// The green's frame is its whole plot: v from 0 (where the ball comes in) to L (the far rail).

export const GREENS = {
  plain: {
    version: 1,
    make(rng, W, L) {
      const cup = { u: between(rng, -1, 1), v: L - between(rng, 1.7, 2.1) };
      const s = side(rng);
      return { cup, pieces: [], extras: [[obstacle("gnome", s * 1.4, cup.v - 1.9)], [obstacle("flamingo", -s * 1.6, cup.v - 0.9)]] };
    },
  },

  // The cup in the middle of a ring of residents. The place facing the way in is always taken, so it is never a
  // straight putt; two of the other five are open.
  ring: {
    version: 1,
    make(rng, W, L) {
      const cup = { u: between(rng, -0.3, 0.3), v: L / 2 + between(rng, 0, 0.3) };
      const r = 1.75;
      const spots = [[0, -1], [0.8660254037844386, -0.5], [0.8660254037844386, 0.5], [0, 1], [-0.8660254037844386, 0.5], [-0.8660254037844386, -0.5]];
      const openA = 1 + Math.floor(rng() * 5);
      let openB = 1 + Math.floor(rng() * 4);
      if (openB >= openA) openB += 1;
      const pieces = [];
      const extras = [];
      spots.forEach(([du, dv], index) => {
        const piece = obstacle(index % 2 ? "gnome" : "flamingo", cup.u + du * r, cup.v + dv * r);
        if (index === openA || index === openB) extras.push([piece]);
        else pieces.push(piece);
      });
      // Closing one of the two ways in is the harder version; closing both would shut the cup.
      return { cup, pieces, extras: extras.slice(0, 1) };
    },
  },

  // A bumper patrolling the mouth of the green.
  guarded: {
    version: 1,
    make(rng, W, L) {
      const cup = { u: between(rng, -0.8, 0.8), v: L - between(rng, 1.6, 1.9) };
      return {
        cup,
        pieces: [obstacle("bumper", cup.u, cup.v - 2.4, { slide: "across", travel: Math.min(1.3, W / 2 - 1.2 - Math.abs(cup.u)), must: true })],
        extras: [[obstacle("gnome", -cup.u * 0.5 + side(rng) * 1.6, cup.v - 0.6)]],
      };
    },
  },

  // The cup on an island: water either side of the way in, and behind.
  island: {
    version: 1,
    make(rng, W, L) {
      const cup = { u: 0, v: L / 2 + 0.6 };
      const half = between(rng, 1.05, 1.25);
      const room = W / 2 - 0.35 - half;
      const pieces = [];
      if (room > 0.8) {
        pieces.push(water(-half - room / 2, cup.v - 0.4, room, 2.8));
        pieces.push(water(half + room / 2, cup.v - 0.4, room, 2.8));
      }
      return { cup, pieces, extras: [[water(0, L - 0.35 - 0.6, 2 * half + 0.2, 1.2)]] };
    },
  },

  // The cup tucked behind a short board from one side: round the end and back.
  shelf: {
    version: 1,
    make(rng, W, L) {
      const s = side(rng);
      const v = L - between(rng, 2.5, 2.8);
      const reach = between(rng, 0.58, 0.66) * W;
      const cup = { u: s * (W / 2 - between(rng, 1.3, 1.7)), v: L - 1.25 };
      return { cup, pieces: [wall(s * W / 2, v, s * (W / 2 - reach), v)], extras: [[obstacle("gnome", -s * (W / 2 - 1.2), v - 1.2)]] };
    },
  },

  // Two boards narrowing to a throat, the cup beyond.
  funnel: {
    version: 1,
    make(rng, W, L) {
      const throat = between(rng, 1.3, 1.5);
      const wide = between(rng, 0.9, 1.2);
      const narrow = wide + between(rng, 1.4, 1.7);
      const cup = { u: between(rng, -0.7, 0.7), v: L - between(rng, 1.4, 1.7) };
      return {
        cup,
        pieces: [wall(-W / 2, wide, -throat, narrow), wall(W / 2, wide, throat, narrow)],
        extras: [[obstacle("molasses", 0, Math.max(0.9, wide - 0.2))]],
      };
    },
  },
};

// A section on a slope or the climb itself holds no beat of its own; a pipe's mouth sits beside whatever is there.
export const BEAT_IDS = Object.keys(BEATS);
export const GREEN_IDS = Object.keys(GREENS);

// Every beat's version, as the cost table records them.
export function beatVersions() {
  const out = {};
  for (const [id, beat] of Object.entries(BEATS)) out[`beat:${id}`] = beat.version;
  for (const [id, green] of Object.entries(GREENS)) out[`green:${id}`] = green.version;
  for (const [id, sig] of Object.entries(SIGNATURES)) out[`sig:${id}`] = sig.version;
  return out;
}

// --- Signatures: one province's own challenge ----------------------------------------------------------------
// docs/themed-challenges.md. Each is built from a mechanism (src/game/mechanisms.js), in the same frame as every
// beat, plus these pieces:
//   { kind: "mechanism", mech, u, v, w?, d?, r?, drift?, throw?, grain?, ... }   vectors as { along, across }
//   a wall or pond may carry `timed: { period, share, phase }`, and a wall `k` (how lively it is)
// `province` is the province (or fair, or kit theme) the signature is proposed for. Which province actually uses
// which signature is the province's `course` block (src/lib/province-courses.js on main), filled with Sam's
// review: nothing here assigns one.
const mech = (kind, u, v, more) => ({ kind: "mechanism", mech: kind, u, v, ...more });
const timed = (period, share, phase = 0) => ({ period, share, phase });

export const SIGNATURES = {
  // A spout in a pool of milk erupts every few seconds: roll onto it as it goes up and it carries you over.
  "milk-geyser": {
    version: 1,
    need: 6,
    province: "lunar-dairy",
    make(rng, W, L) {
      const s = side(rng);
      const channel = between(rng, 1.9, 2.1);
      const pondW = W - channel - 0.35;
      const pondU = s * ((0.35 - channel) / 2);
      const depth = Math.min(L - 3.8, between(rng, 2, 2.5));
      const pondV = L - depth / 2 - 1.1;
      const spoutV = pondV - depth / 2 - 1.3;
      // Thrown from the spout to a little past the far edge of the pool, in 40 ticks.
      const reach = spoutV < 0 ? 0 : pondV + depth / 2 + 0.9 - spoutV;
      return {
        pieces: [
          water(pondU, pondV, pondW, depth),
          mech("launcher", pondU, Math.max(0.8, spoutV), { r: 0.7, throw: { along: reach / 40, across: 0 }, air: 40, period: between(rng, 2.6, 3.4), share: 0.3, phase: rng(), must: true }),
        ],
        extras: [[obstacle("molasses", s * (W / 2 - channel / 2 - 0.1), Math.max(1, pondV - 0.6))]],
      };
    },
  },

  // Stretched taffy instead of a rail on one side: banks come back faster than they went in.
  "taffy-pull": {
    version: 1,
    need: 5,
    province: "fondant-hills",
    make(rng, W, L) {
      const s = side(rng);
      const blockW = W / 2 + 0.4;
      return {
        pieces: [
          { kind: "block", u: s * ((0.4 - W / 2) / 2), v: L / 2, w: blockW, d: 1.6 },
          { kind: "wall", u1: s * (W / 2 - 0.3), v1: 0.6, u2: s * (W / 2 - 0.3), v2: L - 0.6, k: 1.15, must: true },
        ],
        extras: [[obstacle("gnome", s * (W / 2 - 1.3), Math.min(L - 0.9, L / 2 + 1.9))]],
      };
    },
  },

  // A shallow channel whose waves push the ball one way, then the other.
  "wave-machine": {
    version: 1,
    need: 5,
    province: "pink-beak-atoll",
    make(rng, W, L) {
      return {
        pieces: [mech("current", 0, L / 2, { w: W, d: L * 0.8, drift: { along: 0, across: between(rng, 0.012, 0.016) }, period: between(rng, 4, 5), phase: rng(), must: true })],
        extras: [[obstacle("flamingo", side(rng) * 1.2, L * 0.55)]],
      };
    },
  },

  // Bellows puff across the lane on a beat, shoving the ball toward the cinders.
  "forge-bellows": {
    version: 1,
    need: 5,
    province: "cinder-parish",
    make(rng, W, L) {
      const s = side(rng);
      return {
        pieces: [
          mech("wind", 0, L / 2, { w: W, d: L * 0.7, drift: { along: 0, across: s * between(rng, 0.018, 0.024) }, period: between(rng, 3, 3.6), share: 0.4, phase: rng(), must: true }),
          water(s * (W / 2 - 0.35 - 0.6), L / 2, 1.2, L * 0.55),
        ],
        extras: [[obstacle("gnome", -s * 0.8, L * 0.5)]],
      };
    },
  },

  // The rails are marshmallow: banks die on them.
  "marshmallow-banks": {
    version: 1,
    need: 6,
    province: "marshmallow-lakes",
    make(rng, W, L) {
      const s = side(rng);
      const reach = between(rng, 0.55, 0.62) * W;
      const v1 = L * 0.32;
      const v2 = L * 0.7;
      return {
        pieces: [
          { kind: "wall", u1: -s * W / 2, v1, u2: -s * (W / 2 - reach), v2: v1, k: 0.4, must: true },
          { kind: "wall", u1: s * W / 2, v1: v2, u2: s * (W / 2 - reach), v2, k: 0.4, must: true },
        ],
        extras: [[obstacle("molasses", 0, (v1 + v2) / 2)]],
      };
    },
  },

  // A mud flat across the lane: carry it, or go round by the firm strip at the edge.
  squelch: {
    version: 1,
    need: 4,
    province: "soggy-bottom",
    make(rng, W, L) {
      const s = side(rng);
      const strip = between(rng, 1.2, 1.5);
      const width = W - strip;
      return {
        pieces: [mech("surface", -s * (strip / 2), L / 2, { w: width, d: Math.min(3, L - 1.6), friction: 0.935, must: true })],
        extras: [[obstacle("molasses", s * (W / 2 - strip / 2), L / 2)]],
      };
    },
  },

  // Sand flats the tide covers and uncovers: cross while they are dry, or take the narrow line of rocks at one side,
  // which the tide never covers.
  "tide-flats": {
    version: 2,
    need: 4.5,
    province: "far-shore",
    make(rng, W, L) {
      const s = side(rng);
      const depth = Math.min(L - 2.4, between(rng, 1.6, 2.2));
      const rocks = between(rng, 1.1, 1.3);
      const width = W - 0.35 - rocks;
      return {
        pieces: [{ kind: "water", u: -s * (W / 2 - 0.35 - width / 2), v: L / 2, w: width, d: depth, timed: timed(between(rng, 5.5, 6.5), 0.45, rng()), must: true }],
        extras: [[obstacle("flamingo", side(rng) * 1.3, Math.min(L - 0.9, L / 2 + depth / 2 + 1))]],
      };
    },
  },

  // Walls that are there, then are not: the way through changes as you watch.
  "phantom-walls": {
    version: 1,
    need: 5,
    province: "midnight-shire",
    make(rng, W, L) {
      const s = side(rng);
      const period = between(rng, 3.6, 4.4);
      const gap = between(rng, 2, 2.3);
      return {
        pieces: [
          { kind: "wall", u1: -s * W / 2, v1: L * 0.33, u2: s * (W / 2 - gap), v2: L * 0.33, timed: timed(period, 0.5, 0), must: true },
          { kind: "wall", u1: s * W / 2, v1: L * 0.7, u2: -s * (W / 2 - gap), v2: L * 0.7, timed: timed(period, 0.5, 0.5), must: true },
        ],
        extras: [[obstacle("gnome", 0, L * 0.52)]],
      };
    },
  },

  // Raked gravel: roll along the rake lines and the ball runs true; cross them and it stops short.
  "raked-garden": {
    version: 1,
    need: 4,
    province: "blossom-prefecture",
    make(rng, W, L) {
      return {
        pieces: [mech("surface", 0, L / 2, { w: W, d: L * 0.85, friction: 0.978, grain: "along", across: between(rng, 0.88, 0.91), must: true })],
        extras: [[obstacle("gnome", side(rng) * 0.4, L * 0.5)]],
      };
    },
  },

  // A walled flume runs to the green: get in and it carries you; miss the mouth and it is the long way round.
  "log-flume": {
    version: 1,
    need: 6,
    province: "tall-timbers",
    make(rng, W, L) {
      const s = side(rng);
      const width = between(rng, 1.6, 1.8);
      const inner = s * (W / 2 - width - 0.1);
      return {
        pieces: [
          mech("conveyor", s * (W / 2 - width / 2 - 0.05), L / 2 + 0.4, { w: width, d: L - 0.8, drift: { along: between(rng, 0.05, 0.065), across: 0 }, must: true }),
          wall(inner, 1.4, inner, L - 0.4),
        ],
        extras: [[obstacle("molasses", -s * 1, L * 0.5)]],
      };
    },
  },

  // A ramp throws the ball into a fan's updraft, which carries it on over the pond.
  updraft: {
    version: 1,
    need: 7,
    province: "upper-air",
    make(rng, W, L) {
      const s = side(rng);
      const channel = between(rng, 1.9, 2.1);
      const pondW = W - channel - 0.35;
      const pondU = s * ((0.35 - channel) / 2);
      const depth = Math.min(L - 4.6, between(rng, 2.2, 2.8));
      const pondV = L - depth / 2 - 1.1;
      return {
        pieces: [
          water(pondU, pondV, pondW, depth),
          obstacle("ramp", pondU, Math.max(1.1, pondV - depth / 2 - 2.1), { must: true }),
          mech("wind", pondU, pondV, { w: pondW, d: depth + 2, drift: { along: 0.02, across: 0 }, period: 1, share: 1, must: true }),
        ],
        extras: [[obstacle("molasses", s * (W / 2 - channel / 2 - 0.1), Math.max(1, pondV - 0.6))]],
      };
    },
  },

  // A row of boards that rise and fall in turn, like a stadium wave: thread the gap as it travels.
  "mexican-wave": {
    version: 1,
    need: 4,
    province: "grand-bleachers",
    make(rng, W, L) {
      const boards = 4;
      const period = between(rng, 3.6, 4.4);
      const span = W / boards;
      const v = L * between(rng, 0.45, 0.55);
      const pieces = [];
      for (let i = 0; i < boards; i++) {
        pieces.push({ kind: "wall", u1: -W / 2 + i * span + 0.05, v1: v, u2: -W / 2 + (i + 1) * span - 0.05, v2: v, timed: timed(period, 0.75, i / boards), must: true });
      }
      return { pieces, extras: [[obstacle("bumper", 0, Math.max(0.9, v - 1.6), { slide: "across", travel: W / 2 - 1.2 })]] };
    },
  },

  // A magnet bends the ball's line toward it: use it to curl round, or fight it.
  "maglev-magnet": {
    version: 1,
    need: 5,
    province: "chrome-commons",
    make(rng, W, L) {
      const s = side(rng);
      return {
        pieces: [mech("attractor", s * (W / 2 - 0.6), L * 0.5, { reach: 3, pull: between(rng, 0.003, 0.0045), must: true }), obstacle("gnome", -s * 0.5, L * 0.5)],
        extras: [[obstacle("molasses", s * 0.6, L * 0.75)]],
      };
    },
  },

  // A great cog's two arms sweep the lane: go through between them, or wait for the gap to come round.
  "gear-turnstile": {
    version: 1,
    need: 5,
    province: "windmill-canton",
    make(rng, W, L) {
      return {
        pieces: [mech("spinner", 0, L / 2, { arm: Math.min(W / 2 - 0.5, L / 2 - 0.6), arms: 2, period: between(rng, 5.5, 6.5), phase: rng(), t: 0.35, must: true })],
        extras: [[obstacle("molasses", side(rng) * 1.2, Math.max(0.9, L / 2 - 2.4))]],
      };
    },
  },

  // A tumbleweed rolls across the lane and back. It bounces you somewhere unhelpful.
  tumbleweed: {
    version: 1,
    need: 4,
    province: "tumbleweed-territory",
    make(rng, W, L) {
      const v = L * between(rng, 0.4, 0.6);
      const drift = between(rng, -0.6, 0.6);
      return {
        pieces: [{ kind: "mechanism", mech: "rover", u: 0, v, path: [{ u: -W / 2 + 0.9, v: v - drift }, { u: W / 2 - 0.9, v: v + drift }], radius: 0.6, period: between(rng, 3.4, 4.2), phase: rng(), must: true }],
        extras: [[obstacle("gnome", side(rng) * 1.2, Math.min(L - 0.9, v + 2))]],
      };
    },
  },

  // A maypole's ribbon sweeps round the pole.
  maypole: {
    version: 1,
    need: 5,
    province: "blossom-fair",
    make(rng, W, L) {
      const s = side(rng);
      const arm = Math.min(W / 2 - 0.4, L / 2 - 0.6);
      return {
        pieces: [
          { kind: "block", u: 0, v: L / 2, w: 0.5, d: 0.5 },
          mech("spinner", 0, L / 2, { arm, arms: 1, period: between(rng, 3.5, 4.5), phase: rng(), t: 0.25, must: true }),
        ],
        extras: [[obstacle("flamingo", s * (W / 2 - 1.1), Math.min(L - 0.9, L / 2 + 2))]],
      };
    },
  },

  // A soft heap of leaves that stops a ball dead.
  "leaf-pile": {
    version: 1,
    need: 3,
    province: "harvest-fair",
    make(rng, W, L) {
      const s = side(rng);
      return {
        pieces: [mech("surface", s * between(rng, 0, W / 2 - 1.4), L * between(rng, 0.4, 0.6), { w: 1.8, d: 1.8, friction: 0.88, must: true })],
        extras: [[mech("surface", -s * between(rng, 0.3, W / 2 - 1.4), L * between(rng, 0.2, 0.8), { w: 1.6, d: 1.6, friction: 0.88 })]],
      };
    },
  },

  // An ice rink: the ball runs and runs.
  "ice-rink": {
    version: 1,
    need: 4,
    province: "frost-fair",
    make(rng, W, L) {
      return {
        pieces: [mech("surface", 0, L / 2, { w: W, d: L * 0.9, friction: 0.99, must: true })],
        extras: [[obstacle("gnome", side(rng) * 0.9, L * 0.55)]],
      };
    },
  },

  // Jets push the ball sideways on a beat, first one way, then the other.
  "sprinkler-run": {
    version: 1,
    need: 5,
    province: "summer-fair",
    make(rng, W, L) {
      const period = between(rng, 2.4, 3);
      return {
        pieces: [
          mech("wind", 0, L * 0.3, { w: W, d: 1.6, drift: { along: 0, across: 0.02 }, period, share: 0.4, phase: 0, must: true }),
          mech("wind", 0, L * 0.7, { w: W, d: 1.6, drift: { along: 0, across: -0.02 }, period, share: 0.4, phase: 0.5, must: true }),
        ],
        extras: [[obstacle("flamingo", side(rng) * 1.3, L * 0.5)]],
      };
    },
  },
};

export const SIGNATURE_IDS = Object.keys(SIGNATURES);
