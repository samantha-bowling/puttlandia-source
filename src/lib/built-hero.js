// Heroes and ground pieces in the hole builder (owner, 2026-11-26; the "v4 hole builder" mockups). Pure data and
// arithmetic: no three.js, no React.
//
// A built hole may carry one HERO (src/game/heroes.js says what the heroes are) and up to MAX_GROUND ground pieces.
// The hero is built by the generator's own recipe (`heroRecipe` and `placeRecipe` in src/game/hero-holes.js, used
// as they are), so a built castle is the same castle the game deals, with the same rules: it never traps a ball, and
// its pipe ends land on open turf. The builder decides only where it stands, which side its safe way round is on
// (`m`, mirror) and which of a hundred timings it has (`d`, deal).
//
// As stored in a draft and in a link (left out of the hole when there is none, so every link made before keeps its
// seed):
//   hero    { k, v, z, m?, d? }          on the quick lane: `z` where it stands along the lane, in metres
//           { k, v, c, r, s, m?, d? }    on a course: on the straight at plot (c, r), `s` metres along its way of play
//           k   a hero's id (HEROES: dated and append-only, so an id always means the same hero)
//           v   one of LANE_VARIANTS[k]; the variant actually built may be simpler (a pair on a narrow plot is one)
//           m   1 when mirrored; d 1-99, the timing dealt (0, the first, is left out)
//   ground  [{ type, x, z, turn? }]      type one of GROUND_KINDS; `turn` (gusts only) 0-3 the way it blows, n e s w
//
// Whatever arrives in a link is untrusted: `cleanHero` and `cleanGround` keep only what the builder could have made,
// and a hero only where the builder's own checks (`heroProblems`) pass it. A hero that fails is dropped, never moved
// or repaired, so the hole plays as the plain lane.
//
// Only + - * / Math.floor and Math.sqrt here, like everything that decides a hole (tests/holes.test.js).
import { HEROES } from "@/game/heroes";
import { frameAt, heroRecipe, placeRecipe } from "@/game/hero-holes";
import { obstacleRadius } from "@/game/physics";
import { courseOf, onCourse } from "@/game/course";
import { createSeededRng } from "@/game/rng";
import { GRID, PLOT, courseHole, pieceOf, playOf, plotCentre, cleanCourse } from "@/lib/built-course";

// The quick lane (src/lib/holes.js CUSTOM_LANE; repeated here so this file needs nothing from holes.js).
const LANE = { width: 7.5, length: 18, tee: { x: 0, z: 6.8 }, cup: { x: 0, z: -6.8 } };

// The variants the builder offers, by hero: the ones a straight band builds as themselves. The others (the frog's
// "guard", the turntable's "green", the windmill's "corner", the loop's "pipe", the magnet's "helper") need the
// composer's shaped holes, and on a straight lane play as one of these. A hero added to HEROES later is offered once
// its line is added here. Never remove or rename an entry: links carry these ids.
export const LANE_VARIANTS = Object.freeze({
  castle: ["single", "twin", "island"],
  frog: ["straight", "sideways", "pair"],
  tunnels: ["fair", "trick", "split"],
  pendulum: ["single", "pair", "pond"],
  loop: ["ramp", "terrace"],
  turntable: ["lane", "twin"],
  windmill: ["classic", "twin"],
  turnstile: ["single", "twin"],
  popup: ["row", "wave"],
  magnet: ["thief"],
  flume: ["downstream", "upstream"],
});

// The heroes a builder may pick on a day: those that had arrived by then (HEROES' own dates), in HEROES' order, each
// with the lane variants that had arrived too.
export function heroesOffered(date) {
  const day = typeof date === "string" ? date : "";
  return HEROES.filter((hero) => LANE_VARIANTS[hero.id] && hero.from <= day)
    .map((hero) => ({ id: hero.id, variants: LANE_VARIANTS[hero.id].filter((id) => hero.variants.some((v) => v.id === id && v.from <= day)) }))
    .filter((hero) => hero.variants.length);
}

const KNOWN = new Set(HEROES.map((hero) => hero.id));

// --- Ground ---------------------------------------------------------------------------------------------------------
//
// The weather twist's own grounds (src/game/weather-twist.js), as pieces a builder places. Append-only: a link
// carries the type by name. (The puddle was left out, owner 2026-11-26: the molasses obstacle already does its job.)
export const GROUND_KINDS = ["gust", "ice"];
export const MAX_GROUND = 4;
// Sizes: a gust is a band 5.4 long across the way it blows and 1.6 deep; an icy patch is 2.4 square.
const GUST = { long: 5.4, deep: 1.6, drift: 0.02, period: 3.3, share: 0.4 };
const ICE = { size: 2.4, friction: 0.99 };
const DIRS = ["n", "e", "s", "w"];
const VEC = { n: { x: 0, z: -1 }, e: { x: 1, z: 0 }, s: { x: 0, z: 1 }, w: { x: -1, z: 0 } };

// The ground a piece covers: { x, z, w, d }.
export function groundRect(piece) {
  if (piece.type === "ice") return { x: piece.x, z: piece.z, w: ICE.size, d: ICE.size };
  // Blowing east or west, it is a band across the lane (as the weather's gust is); north or south, a strip along it.
  const across = (piece.turn || 0) % 2 === 1;
  return { x: piece.x, z: piece.z, w: across ? GUST.long : GUST.deep, d: across ? GUST.deep : GUST.long };
}

// The mechanism a ground piece plays as (src/game/mechanisms.js), at `shift` from where it is stored.
export function groundMechanism(piece, shift = { x: 0, z: 0 }) {
  const rect = groundRect(piece);
  const x = rect.x - shift.x;
  const z = rect.z - shift.z;
  if (piece.type === "ice") return { kind: "surface", x, z, w: rect.w, d: rect.d, friction: ICE.friction };
  const way = VEC[DIRS[piece.turn || 0]];
  return { kind: "wind", x, z, w: rect.w, d: rect.d, drift: { x: way.x * GUST.drift, z: way.z * GUST.drift }, period: GUST.period, share: GUST.share };
}

// --- Cleaning -------------------------------------------------------------------------------------------------------

const quarter = (n) => Math.round(n * 4) / 4;
const isInt = (value, lo, hi) => Number.isInteger(value) && value >= lo && value <= hi;
const finite = (n) => typeof n === "number" && Number.isFinite(n);

// The hero's own fields, checked for shape only: known hero and variant, numbers where numbers go, in range. Null
// for anything else. Where it stands is checked by `heroProblems`.
export function heroShape(raw, isCourse) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const k = raw.k;
  if (typeof k !== "string" || !KNOWN.has(k) || !LANE_VARIANTS[k]) return null;
  if (typeof raw.v !== "string" || !LANE_VARIANTS[k].includes(raw.v)) return null;
  const out = { k, v: raw.v };
  if (isCourse) {
    if (!isInt(raw.c, 0, GRID.cols - 1) || !isInt(raw.r, 0, GRID.rows - 1) || !finite(raw.s)) return null;
    const s = quarter(raw.s);
    if (s < -PLOT / 2 || s > PLOT / 2) return null;
    out.c = raw.c;
    out.r = raw.r;
    out.s = s + 0;
  } else {
    if (!finite(raw.z)) return null;
    const z = quarter(raw.z);
    if (z < -LANE.length / 2 || z > LANE.length / 2) return null;
    out.z = z + 0;
  }
  if (raw.m === 1) out.m = 1;
  if (isInt(raw.d, 1, 99)) out.d = raw.d;
  return out;
}

// --- Where a hero stands --------------------------------------------------------------------------------------------

const near = (a, b, d) => (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z) < d * d;
const inRect = (p, r, pad) => Math.abs(p.x - r.x) < r.w / 2 + pad && Math.abs(p.z - r.z) < r.d / 2 + pad;
const rectsMeet = (a, b, pad = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad;
const clampU = (u, lane) => (u < -lane / 2 + 0.7 ? -lane / 2 + 0.7 : u > lane / 2 - 0.7 ? lane / 2 - 0.7 : u);

// The generator's recipe's rng, dealt from the hero's own fields. Its first draw chooses the hero's side
// (`heroRecipe`: the dry edge, the frog's exit, the loop's side); mirroring answers it the other way.
function dealtRng(hero) {
  const rest = createSeededRng(`BUILT-HERO|${hero.k}|${hero.v}|${hero.d || 0}`);
  let first = true;
  return () => {
    if (first) {
      first = false;
      return hero.m ? 0.25 : 0.75;
    }
    return rest();
  };
}

// The hole a hero is placed on, before the hero: the quick lane, or a course's turf (in the hole's coordinates).
//   { course?, obstacles } with obstacles already cleaned (src/lib/holes.js).
function baseOf(course, obstacles) {
  if (!course) return { lane: true, tee: LANE.tee, cup: LANE.cup, water: [], blocks: [], pipes: [], obstacles: obstacles || [], shape: null, offset: { x: 0, z: 0 } };
  const hole = courseHole(course, obstacles || [], { partial: true });
  if (!hole) return null;
  return { lane: false, tee: hole.tee, cup: hole.cup, water: hole.water, blocks: hole.blocks, pipes: hole.pipes, obstacles: hole.obstacles, shape: courseOf(hole), offset: hole.offset, pieces: cleanCourse(course).pieces.map(pieceOf) };
}

// Where a hero stands and what it is made of, in the hole's coordinates, with anything wrong with it:
//   { parts: { walls, blocks, water, pipes, mechanisms, obstacles, hazards }, band: { x, z, w, d }, built,
//     problems: [{ code, ids? }] }
// or null when it cannot stand anywhere at all (no course, no piece). Problem codes, in the order to fix them:
//   "hero-straight"  on a course, not on a straight piece
//   "hero-run"       on a course, its band runs off the straights it stands on (a pair or twin needs two in a row)
//   "hero-tee"       too close to the tee (or, on a course, the band reaches the tee's piece)
//   "hero-cup"       too close to the cup
//   "hero-exit"      a pipe end does not land on open turf
//   "hero-crowded"   an obstacle stands in its band (`ids`: the obstacles' ids)
export function placeHero(hero, course, obstacles) {
  const base = baseOf(course, obstacles);
  if (!base || !hero) return null;
  return base.lane ? onLane(hero, base) : onCourseHero(hero, base);
}

function onLane(hero, base) {
  const lane = LANE.width;
  const z = hero.z;
  const frame = frameAt(0, z, "n");
  const exits = {
    reach: z - LANE.cup.z,
    cup: (s) => ({ x: r2(clampU(LANE.cup.x + s * 0.9, lane)), z: r2(LANE.cup.z + 1.9), dir: { x: 0, z: -1 } }),
    ahead: (v, u) => ({ x: r2(clampU(u, lane)), z: r2(z - v - 1.2), dir: { x: 0, z: -1 } }),
    back: (v, u) => ({ x: r2(clampU(u, lane)), z: r2(z + v + 1.2), dir: { x: 0, z: 1 } }),
  };
  const recipe = heroRecipe({ hero: hero.k, variant: hero.v }, dealtRng(hero), lane, exits);
  const parts = placeRecipe(recipe, frame, lane);
  const [behind, ahead] = recipe.depth;
  const band = { x: 0, z: r2(z + (behind - ahead) / 2), w: lane, d: r2(behind + ahead) };
  const problems = [];
  // As the generator keeps it (`placeOnLane`): clear of the tee by 1.4, of the cup by 1.6.
  if (z + behind > LANE.tee.z - 1.4) problems.push({ code: "hero-tee" });
  if (z - ahead < LANE.cup.z + 1.6) problems.push({ code: "hero-cup" });
  const off = (p) => Math.abs(p.x) > lane / 2 - 0.6 || Math.abs(p.z) > LANE.length / 2 - 0.6;
  return finish(hero, base, parts, band, off, problems);
}

function onCourseHero(hero, base) {
  const piece = base.pieces.find((p) => p.c === hero.c && p.r === hero.r);
  if (!piece) return null;
  const dir = playOf(piece);
  const f = VEC[dir];
  const plot = plotCentre(hero.c, hero.r);
  const cx = plot.x + f.x * hero.s - base.offset.x;
  const cz = plot.z + f.z * hero.s - base.offset.z;
  const lane = PLOT;
  const frame = frameAt(cx, cz, dir);
  const back = { x: -f.x, z: -f.z };
  const cupPiece = base.pieces.find((p) => p.kind === "green" || p.kind === "island");
  const cupDir = cupPiece ? VEC[playOf(cupPiece)] : f;
  const exits = {
    cup: (s) => {
      if (!base.cup) return { x: cx, z: cz, dir: f };
      // Short of the cup by 1.9, to one side: the green's way of play, as the lane's exit is.
      const rx = -cupDir.z;
      const rz = cupDir.x;
      return { x: r2(base.cup.x - cupDir.x * 1.9 + rx * s * 0.9), z: r2(base.cup.z - cupDir.z * 1.9 + rz * s * 0.9), dir: { x: cupDir.x, z: cupDir.z } };
    },
    ahead: (v, u) => {
      const p = frame.at(clampU(u, lane), v + 1.2);
      return { x: r2(p.x), z: r2(p.z), dir: { x: f.x, z: f.z } };
    },
    back: (v, u) => {
      const p = frame.at(clampU(u, lane), -(v + 1.2));
      return { x: r2(p.x), z: r2(p.z), dir: back };
    },
  };
  const recipe = heroRecipe({ hero: hero.k, variant: hero.v }, dealtRng(hero), lane, exits);
  const parts = placeRecipe(recipe, frame, lane);
  const [behind, ahead] = recipe.depth;
  const mid = frame.at(0, (ahead - behind) / 2);
  const along = behind + ahead;
  const band = { x: r2(mid.x), z: r2(mid.z), w: r2(f.x === 0 ? lane : along), d: r2(f.x === 0 ? along : lane) };
  const problems = [];
  if (piece.kind !== "straight") problems.push({ code: "hero-straight" });
  else {
    // The run of straights it stands on: in line with it, on the same axis, at the same height. Its band (along its
    // way of play, from `behind` back to `ahead` on) must lie within the run, 0.2 clear of either end.
    const at = new Map(base.pieces.map((p) => [`${p.c},${p.r}`, p]));
    const step = { c: f.x, r: f.z };
    const inRun = (p) => p && p.kind === "straight" && p.level === piece.level && (playOf(p) === dir || VEC[playOf(p)].x === -f.x && VEC[playOf(p)].z === -f.z);
    let fwd = 0;
    while (inRun(at.get(`${hero.c + step.c * (fwd + 1)},${hero.r + step.r * (fwd + 1)}`))) fwd++;
    let bwd = 0;
    while (inRun(at.get(`${hero.c - step.c * (bwd + 1)},${hero.r - step.r * (bwd + 1)}`))) bwd++;
    const lo = -PLOT / 2 - bwd * PLOT + 0.2;
    const hi = PLOT / 2 + fwd * PLOT - 0.2;
    if (hero.s - behind < lo || hero.s + ahead > hi) problems.push({ code: "hero-run" });
  }
  if (base.tee && inRect(base.tee, band, 1.2)) problems.push({ code: "hero-tee" });
  if (base.cup && inRect(base.cup, band, 1.4)) problems.push({ code: "hero-cup" });
  const off = (p) => !onCourse(base.shape, p.x, p.z, 0.6);
  return finish(hero, base, parts, band, off, problems);
}

// What every hero shares: pipe ends on open turf, and nothing standing in its band.
function finish(hero, base, parts, band, off, problems) {
  // The hole's own water and planters (an island green's pond); the hero's own parts are its recipe's, which puts
  // its exits clear of them, as the generator's lane check trusts it to.
  const rects = [...base.water, ...base.blocks];
  const ends = (base.pipes || []).flatMap((p) => [p.in, p.out]);
  const badExit = (p) =>
    off(p) ||
    rects.some((r) => inRect(p, r, 0.5)) ||
    (base.tee && near(p, base.tee, 1.2)) ||
    (base.cup && near(p, base.cup, 1.2)) ||
    ends.some((e) => near(p, e, 1)) ||
    base.obstacles.some((obs) => near(p, obs, obstacleRadius(obs.type) + 0.7));
  if (parts.pipes.some((pipe) => badExit(pipe.out))) problems.push({ code: "hero-exit" });
  // The generator clears 0.4 round its band; so does the builder.
  const crowded = base.obstacles.filter((obs) => rectsMeet({ x: obs.x, z: obs.z, w: 0, d: 0 }, band, obstacleRadius(obs.type) + 0.4));
  if (crowded.length) problems.push({ code: "hero-crowded", ids: crowded.map((obs) => obs.id) });
  // The hero's own obstacles (a windmill hero's mills), as obstacles the engine plays: sails at version 4's pace
  // (src/game/generator.js makeObstacle deals 0.55 to 0.8; the builder's mill turns in the middle of that).
  const obstacles = parts.obstacles.map((obs, i) => ({ id: `hero-${i}`, type: obs.type, x: obs.x, z: obs.z, rotation: 0, speed: 0.7, ...(obs.axis ? { axis: obs.axis } : {}) }));
  return {
    hero,
    offset: base.offset,
    parts: { walls: parts.walls, blocks: parts.blocks, water: parts.water, pipes: parts.pipes, mechanisms: parts.mechanisms, hazards: parts.hazards, obstacles },
    band,
    built: parts.built || hero.v,
    problems,
  };
}

const r2 = (value) => Number(value.toFixed(2)) + 0;

// --- What arrives in a link -----------------------------------------------------------------------------------------

// A hero from a link: its shape, then only if it stands where the builder's checks would pass it. `obstacles` are
// the hole's, already cleaned.
export function cleanHero(raw, course, obstacles) {
  const hero = heroShape(raw, Boolean(course));
  if (!hero) return null;
  const placed = placeHero(hero, course, obstacles);
  return placed && placed.problems.length === 0 ? hero : null;
}

// Ground pieces from a link: known types, at most MAX_GROUND (the first ones), each on turf, clear of the tee, the
// cup, pipe ends and the hero's band. Anything else is dropped. `hero` is the cleaned hero or null.
export function cleanGround(raw, course, obstacles, hero) {
  if (!Array.isArray(raw)) return [];
  const base = baseOf(course, obstacles);
  if (!base) return [];
  const placed = hero ? placeHero(hero, course, obstacles) : null;
  const ends = [...(base.pipes || []), ...(placed ? placed.parts.pipes : [])].flatMap((p) => [p.in, p.out]);
  const keep = [];
  // Only the first few are looked at, however many a link carries.
  for (const item of raw.slice(0, MAX_GROUND * 4)) {
    if (keep.length >= MAX_GROUND) break;
    if (!item || typeof item !== "object" || !GROUND_KINDS.includes(item.type) || !finite(item.x) || !finite(item.z)) continue;
    const piece = { type: item.type, x: quarter(item.x) + 0, z: quarter(item.z) + 0 };
    if (item.type === "gust" && isInt(item.turn, 1, 3)) piece.turn = item.turn;
    if (!groundFits(piece, base, placed, ends)) continue;
    // Never one piece over another.
    if (keep.some((other) => rectsMeet(groundRect(other), groundRect(piece)))) continue;
    keep.push(piece);
  }
  return keep;
}

// Is a ground piece somewhere the builder lets it go? (Positions as stored: grid metres on a course.)
function groundFits(piece, base, placed, ends) {
  const rect = groundRect(piece);
  const r = { ...rect, x: rect.x - base.offset.x, z: rect.z - base.offset.z };
  return onTurf(r, base) && !clashes(r, base, ends) && !(placed && rectsMeet(r, placed.band));
}

// All of it on turf: the lane, or (on a course) every corner, side and the middle on a piece, clear of its water.
function onTurf(r, base) {
  if (base.lane) return Math.abs(r.x) + r.w / 2 <= LANE.width / 2 + 0.001 && Math.abs(r.z) + r.d / 2 <= LANE.length / 2 + 0.001;
  for (const u of [-0.5, 0, 0.5]) {
    for (const v of [-0.5, 0, 0.5]) {
      if (!onCourse(base.shape, r.x + u * (r.w - 0.1), r.z + v * (r.d - 0.1), 0)) return false;
    }
  }
  return !base.water.some((w) => rectsMeet(r, w));
}

// Over the tee, the cup or a pipe's end.
function clashes(r, base, ends) {
  return Boolean((base.tee && inRect(base.tee, r, 0.8)) || (base.cup && inRect(base.cup, r, 0.8)) || ends.some((e) => inRect(e, r, 0.8)));
}

// Why a ground piece cannot stay where it is, for the builder's checks: "ground-off" (off the turf), "ground-tee"
// (on the tee, the cup or a pipe end), "ground-hero" (in the hero's band) or "ground-over" (over an earlier ground
// piece in `before`). Null when it fits.
export function groundProblem(piece, course, obstacles, hero, before = []) {
  const base = baseOf(course, obstacles);
  if (!base) return "ground-off";
  const placed = hero ? placeHero(hero, course, obstacles) : null;
  const ends = [...(base.pipes || []), ...(placed ? placed.parts.pipes : [])].flatMap((p) => [p.in, p.out]);
  const rect = groundRect(piece);
  const r = { ...rect, x: rect.x - base.offset.x, z: rect.z - base.offset.z };
  if (!onTurf(r, base)) return "ground-off";
  if (clashes(r, base, ends)) return "ground-tee";
  if (placed && rectsMeet(r, placed.band)) return "ground-hero";
  if (before.some((other) => rectsMeet(groundRect(other), groundRect(piece)))) return "ground-over";
  return null;
}

// --- Into the hole --------------------------------------------------------------------------------------------------

// What a cleaned hero and ground add to the hole the engine plays (src/lib/holes.js laneOf), in its coordinates.
// Empty lists and no `hero` when there is neither, so the caller adds nothing to a hole without them.
export function builtExtras(hole) {
  const course = hole.course || null;
  const out = { walls: [], blocks: [], water: [], pipes: [], mechanisms: [], hazards: [], obstacles: [], hero: null };
  if (hole.hero) {
    const placed = placeHero(hole.hero, course, hole.obstacles);
    if (placed && !placed.problems.length) {
      for (const key of ["walls", "blocks", "water", "pipes", "mechanisms", "hazards", "obstacles"]) out[key].push(...placed.parts[key]);
      out.hero = { hero: hole.hero.k, variant: placed.built };
    }
  }
  if (hole.ground && hole.ground.length) {
    const base = baseOf(course, hole.obstacles);
    const shift = base ? base.offset : { x: 0, z: 0 };
    for (const piece of hole.ground) out.mechanisms.push(groundMechanism(piece, shift));
  }
  return out;
}
