// Version 4's heroes, put on holes (docs/generator-v4.md; the owner's canvas "Puttlandia v4 Holes").
//
// Every v4 hole has one hero (src/game/heroes.js says which, and which variant). This file turns a hero and variant
// into parts, in the hero's own frame:
//   u   across the lane, to the right of the way play runs
//   v   along it, forward (toward the cup); the hero stands at v = 0
// and then into the hole, for a straight lane (play runs toward -z) or for a shaped hole's section (any of four
// directions). The six new hazards are built by src/game/hazards.js; the old favourites (windmill, turnstile,
// pop-up boards, magnet, flume) from the physics' own obstacles, walls and mechanisms.
//
// Where a pipe comes out (the frog's, a tunnel door's) is worked out from the hole: beside the cup, further down the
// lane, or back toward the tee.
//
// Only + - * / and Math.sqrt, like everything that decides a hole. All randomness comes from the `rng` handed in.
import { HAZARD_SIZE, buildHazard } from "@/game/hazards";
import { HEROES, LAUNCH, dealDay, dealEncore, dealProvince, dealWeek, heroesOn } from "@/game/heroes";
import { createSeededRng, hashString } from "@/game/rng";

const DIR_OF = {
  n: { fx: 0, fz: -1 },
  e: { fx: 1, fz: 0 },
  s: { fx: 0, fz: 1 },
  w: { fx: -1, fz: 0 },
};
const round2 = (value) => Number(value.toFixed(2)) + 0;
const round5 = (value) => Number(value.toFixed(5)) + 0;
const between = (rng, lo, hi) => lo + rng() * (hi - lo);

// --- Which hero ----------------------------------------------------------------------------------------------

const DAY_MS = 86400000;
const dateOf = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10);
// The Monday of an ISO week (the week holding the year's first Thursday is week 1), as "YYYY-MM-DD".
function isoMonday(year, week) {
  const jan4 = Math.floor(Date.UTC(year, 0, 4) / DAY_MS);
  // 1 January 1970 was a Thursday: day n is a Monday when (n + 3) % 7 is 0.
  const weekday = (((jan4 + 3) % 7) + 7) % 7;
  return dateOf(jan4 - weekday + (week - 1) * 7);
}

// The hero for a hole, from its seed (and `options.hero` when a caller already knows it). A world hole's province is
// dealt as a whole (no hero twice at a place, never at neighbours); a day's holes follow a rota; anything else (quick
// play, a challenge to a made-up seed, the tester pack) is dealt from its seed among the heroes there are at launch.
// `options.heroDate` is the province's arrival, when it arrived after launch.
export function heroFor(seed, options = {}) {
  if (options.hero && options.hero.hero) return options.hero;
  const text = String(seed || "").replace(/~\d+$/, "");
  const world = /^WORLD-(.+):(\d+)-T(\d+)$/.exec(text);
  if (world) {
    const [, province, place, tierText] = world;
    const tier = Number(tierText);
    const arrival = options.heroDate || LAUNCH;
    if (tier > 3) return dealEncore(`${province}:${place}`, arrival, tier);
    const deal = dealProvince(province, arrival, Math.max(6, Number(place) + 1));
    return deal[`${place}:${tier}`];
  }
  // The day's hole exactly (its remixes are made from the same seed); "DAILY-...-RIVAL" and the like are other seeds.
  const day = /^DAILY-(\d{4}-\d{2}-\d{2})$/.exec(text);
  if (day) return dealDay(day[1], LAUNCH, "DAILY");
  // The weekly tour's three holes ("WEEKLY-2026-W48-TOUR-A"): one rota for the three, by the week's Monday.
  const week = /^WEEKLY-(\d{4})-W(\d{2})-TOUR-([ABC])$/.exec(text);
  if (week) return dealWeek(isoMonday(Number(week[1]), Number(week[2])), "ABC".indexOf(week[3]));
  const pool = heroesOn(LAUNCH, HEROES);
  const rng = createSeededRng(`${text}|hero`);
  const hero = pool[Math.floor(rng() * pool.length)];
  return { hero: hero.id, variant: hero.variants[Math.floor(rng() * hero.variants.length)].id };
}

// --- A hero's parts, in its own frame ------------------------------------------------------------------------------
//
// `lane` is the width across the hero's band; `exits` names the points a pipe may come out at, in the hole:
// { cup, ahead(v, u), back(v, u) } (functions return world points); the recipe returns
//   { hazards: [spec in the frame], walls, blocks, water, mechanisms, obstacles (all in the frame),
//     depth: [behind, ahead] how far along the band reaches, back toward the tee and on toward the cup }
// Hazard specs carry frame positions (u, v); `place` turns them into the hole's coordinates.

const HERO_MIN_LANE = { castle: 5.4, frog: 4.4, tunnels: 5.6, pendulum: 5.8, loop: 4.6, turntable: 4.8, windmill: 4.2, turnstile: 4.4, popup: 4.4, magnet: 4, flume: 4.4 };

export function heroRecipe(deal, rng, lane, exits) {
  const hero = deal.hero;
  const variant = deal.variant;
  // `built`: the variant actually built (a lane too narrow for a pair builds one; adversarial review, finding 9).
  const out = { hazards: [], walls: [], blocks: [], water: [], mechanisms: [], obstacles: [], depth: [1.5, 1.5], built: variant || null };
  const half = lane / 2;
  const clock = (lo, hi) => round2(between(rng, lo, hi));
  const side = rng() < 0.5 ? -1 : 1;
  switch (hero) {
    case "castle": {
      const moat = 2.1;
      const one = (v, phase, dryTo, dry) => out.hazards.push({ kind: "drawbridge", u: 0, v, lane, period: clock(3, 3.8), down: round2(between(rng, 0.42, 0.5)), phase, moat, dry, side: dryTo });
      if (variant === "twin" && lane >= 5.4) {
        one(0, round2(rng()), side, 1.2);
        one(-4.2, round2(rng()), -side, 1.2);
        out.depth = [4.2 + 0.88 + moat + 0.3, 1.2];
      } else {
        // The "island": no dry edge, so the bridge is the only way over.
        one(0, round2(rng()), side, variant === "island" ? 0 : 1.2);
        out.depth = [0.88 + moat + 0.3, 1.2];
        out.built = variant === "island" ? "island" : "single";
      }
      break;
    }
    case "frog": {
      const period = clock(2.8, 3.6);
      const open = round2(between(rng, 0.38, 0.46));
      if (variant === "pair" && lane >= 7) {
        out.hazards.push({ kind: "frog", u: -1.75, v: 0, lane: 3.5, period, open, phase: round2(rng()), exit: exits.cup(side) });
        out.hazards.push({ kind: "frog", u: 1.75, v: 0, lane: 3.5, period, open, phase: round2(rng()), exit: exits.back(3.6, 1.75) });
      } else {
        const u = variant === "sideways" ? side * Math.max(0, half - 1.9) : 0;
        out.hazards.push({ kind: "frog", u, v: 0, lane, period, open, phase: round2(rng()), exit: exits.cup(side) });
        out.built = variant === "sideways" && u !== 0 ? "sideways" : "straight";
      }
      out.depth = [1.9, 1.7];
      break;
    }
    case "tunnels": {
      const span = Math.max(5, Math.min(7, lane - 0.6));
      const step = (1.95 * span) / 6;
      const forward = exits.ahead(3.2, 0);
      // The middle door's pipe comes out short of the green, not beside the cup: the best door, not an ace machine.
      const middle = exits.ahead(Math.max(2.5, exits.reach ? exits.reach - 4.7 : 4.5), side * 0.6);
      const ways = [exits.ahead(2.6, -step), middle, variant === "trick" ? exits.back(3.4, side * step) : exits.ahead(2.6, step)];
      // Which door is which: the middle one is always the best; the trick door is on one side or the other.
      if (variant === "trick" && side < 0) [ways[0], ways[2]] = [ways[2], ways[0]];
      out.hazards.push({ kind: "tunnels", u: 0, v: 0, lane, span: round2(span), exits: variant === "split" ? [exits.ahead(4, -step), forward, exits.ahead(4, step)] : ways });
      out.built = variant === "split" || variant === "trick" ? variant : "fair";
      out.depth = [1.1, 1];
      break;
    }
    case "pendulum": {
      const span = Math.max(5.4, Math.min(7.2, lane - 0.4));
      const period = clock(2.2, 2.9);
      out.hazards.push({ kind: "pendulum", u: 0, v: 0, lane, span: round2(span), period, phase: round2(rng()) });
      if (variant === "pair") {
        out.hazards.push({ kind: "pendulum", u: 0, v: -3.4, lane, span: round2(span), period, phase: round2(rng()) });
        out.depth = [3.4 + 0.6, 0.6];
      } else if (variant === "pond") {
        out.water.push({ u: 0, v: 2.4, w: Math.max(1.6, lane - 2.6), d: 1.3 });
        out.depth = [0.6, 3.4];
      } else {
        out.depth = [0.6, 0.6];
        out.built = "single";
      }
      break;
    }
    case "loop": {
      out.hazards.push({ kind: "loop", u: variant === "ramp" ? 0 : side * Math.max(0, half - 1.9), v: 0, lane, gate: round2(between(rng, 0.2, 0.24)) });
      // Terrace and pipe: the loop stands to one side and a long planter makes the other side the long way round.
      if (variant !== "ramp" && half - 1.9 > 0.3) out.blocks.push({ u: -side * 0.6, v: 0, w: 1.2, d: 3.4 });
      out.depth = [2.6, 2.6];
      // Terrace and pipe play alike on a lane (the loop to one side, the long way round past a planter): one variant.
      out.built = variant === "ramp" || !(half - 1.9 > 0.3) ? "ramp" : "terrace";
      break;
    }
    case "turntable": {
      const spin = side;
      if (variant === "twin" && lane >= 5.4) {
        out.hazards.push({ kind: "turntable", u: -side * Math.min(1.1, half - 2.15), v: 2.4, period: clock(2.6, 3.4), spin });
        out.hazards.push({ kind: "turntable", u: side * Math.min(1.1, half - 2.15), v: -2.4, period: clock(2.6, 3.4), spin: -spin });
        out.depth = [4.6, 4.6];
      } else {
        out.hazards.push({ kind: "turntable", u: 0, v: 0, period: clock(2.6, 3.4), spin });
        out.depth = [2.2, 2.2];
        out.built = "lane";
      }
      break;
    }
    case "windmill": {
      const one = (u, v) => {
        out.obstacles.push({ type: "windmill", u, v });
        // Boards across the lane either side of the mill: its tunnel is the short way, a gap at one end the long way.
        const gap = 1.1;
        if (half - (u + 1) > gap + 0.3) out.walls.push({ u1: u + 1, v1: v, u2: half - gap, v2: v });
        if (u - 1 + half > 0.3) out.walls.push({ u1: -half, v1: v, u2: u - 1, v2: v });
      };
      one(0, 0);
      if (variant === "twin") {
        one(0, -3.6);
        out.depth = [4.6, 1];
      } else {
        out.depth = [1, 1];
        out.built = "classic";
      }
      break;
    }
    case "turnstile": {
      if (variant === "twin" && lane >= 5.4) {
        const arm = Math.min(1.5, half / 2);
        out.mechanisms.push({ mech: "spinner", u: -half / 2, v: 1.4, arm, arms: 2, period: clock(4, 5), phase: round2(rng()), t: 0.3 });
        out.mechanisms.push({ mech: "spinner", u: half / 2, v: -1.4, arm, arms: 2, period: clock(4, 5), phase: round2(rng()), t: 0.3, dir: -1 });
        out.depth = [2.4 + arm, 2.4 + arm];
      } else {
        const arm = Math.min(2.6, half - 0.45);
        out.mechanisms.push({ mech: "spinner", u: 0, v: 0, arm, arms: 2, period: clock(5, 6.2), phase: round2(rng()), t: 0.35 });
        out.depth = [arm + 0.3, arm + 0.3];
        out.built = "single";
      }
      break;
    }
    case "popup": {
      // Boards across in three, rising and falling in turn: at least one is always down.
      const period = clock(2.6, 3.2);
      const third = lane / 3;
      const row = (v, offset) => {
        for (let i = 0; i < 3; i++) out.walls.push({ u1: -half + third * i + 0.05, v1: v, u2: -half + third * (i + 1) - 0.05, v2: v, timed: { period, share: 0.6, phase: round2((offset + i / 3) % 1) } });
      };
      row(0, 0);
      if (variant === "wave") {
        row(-2.2, 1 / 6);
        out.depth = [2.6, 0.5];
      } else out.depth = [0.5, 0.5];
      break;
    }
    case "magnet": {
      // The thief sits by the green (the frame is near the cup on a lane only by chance), the helper in the lane: both
      // bend a putt; they are one magnet in two places, so they are kept as one variant here.
      out.mechanisms.push({ mech: "attractor", u: side * Math.max(0.6, half - 0.7), v: 0, reach: 3, pull: round5(between(rng, 0.0032, 0.0045)) });
      out.depth = [1.2, 1.2];
      out.built = "thief";
      break;
    }
    case "flume": {
      if (variant === "upstream") {
        out.mechanisms.push({ mech: "conveyor", u: 0, v: 0, w: lane - 0.1, d: 1.6, drift: { along: -round5(between(rng, 0.045, 0.06)), across: 0 } });
        out.depth = [1, 1];
      } else {
        const width = 1.5;
        out.mechanisms.push({ mech: "conveyor", u: side * Math.max(0, half - width / 2 - 0.05), v: -1.5, w: width, d: 5, drift: { along: round5(between(rng, 0.05, 0.065)), across: 0 } });
        out.depth = [4.2, 1.2];
      }
      break;
    }
    default:
      break;
  }
  return out;
}

// The narrowest lane each hero needs.
export const heroMinLane = (hero) => HERO_MIN_LANE[hero] || 4.4;

// --- Into the hole ---------------------------------------------------------------------------------------------

// A frame: where the hero stands (x, z) and which way play runs (dir). (u, v) -> the hole's (x, z).
export function frameAt(x, z, dir) {
  const { fx, fz } = DIR_OF[dir] || DIR_OF.n;
  // Right of forward: (-fz, fx).
  const rx = -fz;
  const rz = fx;
  return { x, z, dir, at: (u, v) => ({ x: x + rx * u + fx * v, z: z + rz * u + fz * v }), vec: (u, v) => ({ x: rx * u + fx * v, z: rz * u + fz * v }), swap: fx !== 0 };
}

// Every part of a recipe, in the hole. Returns { walls, blocks, water, pipes, mechanisms, obstacles, hazards, clear }:
// `clear` is the rectangle no scattered obstacle should stand in.
export function placeRecipe(recipe, frame, lane) {
  const out = { walls: [], blocks: [], water: [], pipes: [], mechanisms: [], obstacles: [], hazards: [], clear: [], built: recipe.built };
  const rect = (r) => {
    const c = frame.at(r.u, r.v);
    return { x: round2(c.x), z: round2(c.z), w: round2(frame.swap ? r.d : r.w), d: round2(frame.swap ? r.w : r.d) };
  };
  for (const spec of recipe.hazards) {
    const c = frame.at(spec.u || 0, spec.v || 0);
    const { u, v, ...rest } = spec;
    const placed = { ...rest, x: round2(c.x), z: round2(c.z), dir: frame.dir };
    const parts = buildHazard(placed);
    out.walls.push(...parts.walls);
    out.blocks.push(...parts.blocks);
    out.water.push(...parts.water);
    out.pipes.push(...parts.pipes);
    out.mechanisms.push(...parts.mechanisms);
    out.hazards.push(placed);
  }
  for (const w of recipe.walls) {
    const a = frame.at(w.u1, w.v1);
    const b = frame.at(w.u2, w.v2);
    out.walls.push({ x1: round2(a.x), z1: round2(a.z), x2: round2(b.x), z2: round2(b.z), ...(w.timed ? { timed: w.timed } : {}) });
  }
  for (const b of recipe.blocks) out.blocks.push(rect(b));
  for (const p of recipe.water) out.water.push(rect(p));
  for (const m of recipe.mechanisms) {
    const c = frame.at(m.u, m.v);
    const { mech, u, v, w, d, drift, ...rest } = m;
    const placed = { kind: mech, x: round2(c.x), z: round2(c.z), ...rest };
    if (w !== undefined) {
      placed.w = round2(frame.swap ? d : w);
      placed.d = round2(frame.swap ? w : d);
    }
    if (drift) {
      const dv = frame.vec(drift.across || 0, drift.along || 0);
      placed.drift = { x: round5(dv.x), z: round5(dv.z) };
    }
    out.mechanisms.push(placed);
  }
  for (const o of recipe.obstacles) {
    const c = frame.at(o.u, o.v);
    out.obstacles.push({ type: o.type, x: round2(c.x), z: round2(c.z), ...(frame.swap && o.type === "windmill" ? { axis: "x" } : {}) });
  }
  // The band the hero takes up, kept clear of anything scattered.
  const [behind, ahead] = recipe.depth;
  out.clear.push(rect({ u: 0, v: (ahead - behind) / 2, w: lane, d: behind + ahead }));
  return out;
}

// --- Straight lanes -------------------------------------------------------------------------------------------
//
// A straight layout (src/game/generator.js) keeps its form; the hero takes a band across the lane between tee and
// cup, and the layout's own walls, planters, ponds and obstacles in that band give way to it. Returns the layout with
// the hero in it, or null if no band fits (the caller tries another layout or seed).

const overlapsZ = (z0, z1, lo, hi) => z0 < hi && z1 > lo;

export function heroOnLane(layout, deal, rng) {
  if (!deal) return layout;
  // A variant too long or too wide for this lane gives way to the hero's plain variant.
  return placeOnLane(layout, deal, rng) || (deal.variant ? placeOnLane(layout, { hero: deal.hero, variant: null }, rng) : null);
}

function placeOnLane(layout, deal, rng) {
  const tee = layout.tee;
  const cup = layout.cup;
  const hw = layout.width / 2;
  const recipeFor = (lane, x, z) => {
    const frame = frameAt(x, z, "n");
    const exits = {
      reach: z - cup.z,
      cup: (s) => ({ x: round2(clampX(cup.x + s * 0.9, x, lane)), z: round2(cup.z + 1.9), dir: { x: 0, z: -1 } }),
      ahead: (v, u) => ({ x: round2(clampX(x + u, x, lane)), z: round2(z - v - 1.2), dir: { x: 0, z: -1 } }),
      back: (v, u) => ({ x: round2(clampX(x + u, x, lane)), z: round2(z + v + 1.2), dir: { x: 0, z: 1 } }),
    };
    return { frame, recipe: heroRecipe(deal, rng, lane, exits) };
  };
  // Try spots from the middle of the way out.
  for (const share of [0.5, 0.42, 0.58, 0.35, 0.65]) {
    const zMid = tee.z + (cup.z - tee.z) * share;
    // The free span across at this height: the lane less any planter that crosses it.
    const spans = freeSpans(layout, zMid, hw);
    for (const [a, b] of spans) {
      const lane = b - a;
      if (lane < heroMinLane(deal.hero)) continue;
      const x = (a + b) / 2;
      const { frame, recipe } = recipeFor(lane, x, zMid);
      const [behind, ahead] = recipe.depth;
      // The band's extent along z (play runs toward -z: "behind" is +z).
      const top = zMid + behind;
      const bottom = zMid - ahead;
      if (top > tee.z - 1.4 || bottom < cup.z + 1.6) continue;
      if (top > layout.length / 2 - 0.6 || bottom < -layout.length / 2 + 0.6) continue;
      const parts = placeRecipe(recipe, frame, lane);
      // Exits must land on open lane, inside the hole, clear of the layout's ponds and planters outside the band.
      const blocked = (pt) => [...(layout.blocks || []), ...(layout.water || [])].some((r) => Math.abs(pt.x - r.x) < r.w / 2 + 0.7 && Math.abs(pt.z - r.z) < r.d / 2 + 0.7 && !(r.z + r.d / 2 > bottom - 0.4 && r.z - r.d / 2 < top + 0.4));
      if (parts.pipes.some((p) => Math.abs(p.out.x) > hw - 0.6 || Math.abs(p.out.z) > layout.length / 2 - 0.6 || blocked(p.out))) continue;
      const keep = (r) => !overlapsZ(r.z - r.d / 2, r.z + r.d / 2, bottom - 0.4, top + 0.4) || r.x + r.w / 2 < a || r.x - r.w / 2 > b;
      const keepWall = (w) => !overlapsZ(Math.min(w.z1, w.z2), Math.max(w.z1, w.z2), bottom - 0.4, top + 0.4);
      const keepFeature = (f) => !(f.z > bottom - 1.2 && f.z < top + 1.2);
      // A piece the layout cannot do without (the Leap's ramp) is never given up for the hero: another band is tried
      // (the obstacle mix, owner 2026-11-23).
      if (layout.protectMust && (layout.features || []).some((f) => f.must && !keepFeature(f))) continue;
      const next = {
        ...layout,
        walls: [...(layout.walls || []).filter(keepWall), ...parts.walls],
        blocks: [...(layout.blocks || []).filter(keep), ...parts.blocks],
        water: [...(layout.water || []).filter(keep), ...parts.water],
        pipes: [...(layout.pipes || []), ...parts.pipes],
        mechanisms: [...(layout.mechanisms || []), ...parts.mechanisms],
        hazards: [...(layout.hazards || []), ...parts.hazards],
        clear: [...(layout.clear || []), ...parts.clear],
        features: (layout.features || []).filter(keepFeature),
        heroObstacles: parts.obstacles,
        hero: { hero: deal.hero, variant: parts.built || deal.variant || null },
      };
      // A planter that was the only way round is gone with it; the route is checked by the caller.
      return next;
    }
  }
  return null;
}

function clampX(x, centre, lane) {
  const lo = centre - lane / 2 + 0.7;
  const hi = centre + lane / 2 - 0.7;
  return x < lo ? lo : x > hi ? hi : x;
}

// Open spans across the lane at height z: the lane's width less the planters that cross z.
function freeSpans(layout, z, hw) {
  let spans = [[-hw, hw]];
  for (const r of layout.blocks || []) {
    if (Math.abs(z - r.z) > r.d / 2 + 0.3) continue;
    const lo = r.x - r.w / 2;
    const hi = r.x + r.w / 2;
    const next = [];
    for (const [a, b] of spans) {
      if (hi <= a || lo >= b) next.push([a, b]);
      else {
        if (lo > a) next.push([a, lo]);
        if (hi < b) next.push([hi, b]);
      }
    }
    spans = next;
  }
  return spans.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
}

// The hero's name for a hole's card ("A castle with a drawbridge"): strings live in src/lib/strings.js, keyed by id.
export const heroKey = (deal) => (deal ? `hero_${deal.hero}` : null);

// A deterministic jitter for callers that need one per hole.
export const heroSeed = (seed) => hashString(`${seed}|hero-place`);
