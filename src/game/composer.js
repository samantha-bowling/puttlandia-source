// The composer: a shaped hole, made from a grown route and dealt beats, then adjusted until the robot's rating
// lands in its difficulty band. docs/course-pieces.md, sections 6 and 7. Pure and deterministic, like the rest
// of the generator: every choice comes from the seed.
//
//   composeHole("WORLD-…", { band: "testing" })  ->  { hole, rating, attempts }   or null
//
// 1. Grow a route for the band (src/game/routes.js) and turn it into pads and sections.
// 2. Deal each section a beat that fits its length, and the last section a green, with no beat twice. The deal
//    aims at the middle of the band using the MEASURED cost of each beat (src/game/beat-costs.json).
// 3. Place the pieces, rate the hole with the robot, and adjust one step at a time: an extra piece added when the
//    hole is too easy, one taken away (or a beat made plain) when it is too hard. A new route if nothing works.
//
// A province's `course` block (src/lib/province-courses.js, handed in as plain data, never imported) can add its
// signature (always dealt, in the longest section it fits) and leanings (weights on the shared beats).
import { BEATS, GREENS, SIGNATURES } from "@/game/beats";
import COSTS from "@/game/beat-costs.json";
import { rateHole } from "@/game/caddie";
import { courseOf, distanceToSegment, onCourse } from "@/game/course";
import { PHYS, obstacleRadius } from "@/game/physics";
import { createSeededRng } from "@/game/rng";
import { DIRS, classifyRoute, growRoute, routeToCourse } from "@/game/routes";
import { frameAt, heroRecipe, placeRecipe } from "@/game/hero-holes";
import { withTwist } from "@/game/weather-twist";

// What each band asks of the robot's average strokes, [at least, below]. Tuning difficulty is editing these.
// The edges sit where par rounds (par is the average plus 0.2, rounded), so a hole in a band has that band's par.
// There is no par 2 band: even an empty L takes a club player more than 2.3 strokes, so par 2 is the straight
// layouts' job (src/game/generator.js).
export const BANDS = {
  steady: [2.3, 3.3],
  testing: [3.3, 4.3],
  feature: [4.3, 5.0],
  championship: [4.4, 5.1],
};
export const BAND_FOR_PAR = { 3: "steady", 4: "testing", 5: "feature" };

// How widely the dry-land rounds may spread, and how often a hazard may catch the ball.
const MAX_SPREAD = { championship: 1.1 };
const SPREAD = 1.3;
const MAX_WET = 0.5;
const TRIES_PER_ROUTE = 5;
const ROUTES = 3;
// The most tries a shaped hole can report: every route, every try on it.
export const COMPOSER_TRIES = ROUTES * TRIES_PER_ROUTE;
const AIM_AT = 0.68;
// How close (in strokes) a quick verdict must come to the band before the hole is rated in full, and how far out
// a miss must be before the beats are dealt again rather than changed one step.
const NEAR = 0.35;

const round2 = (value) => Number(value.toFixed(2)) + 0;
// How fast windmill sails turn (version 4): the same as src/game/generator.js's WINDMILL_SPEED (not imported: the
// generator imports this file).
const WINDMILL_SPEED = [0.55, 0.8];
// Distance with only + - * / and sqrt, which every browser computes to the last bit (Math.hypot is not promised).
const dist = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));
const between = (rng, lo, hi) => lo + rng() * (hi - lo);

// --- Where each beat goes ----------------------------------------------------------------------------------------

const rightOf = (dir) => ({ x: -DIRS[dir].z, z: DIRS[dir].x });

// For each main section, the stretch of lane its beat may use: whole plots of the leg that are not the tee's, a
// corner, a slope, a pipe's mouth or exit, or the green. The longest unbroken stretch.
export function regionsOf(route, course) {
  const { legs, size } = route;
  const reserved = new Set([0, route.cells.length - 1]);
  legs.slice(0, -1).forEach((leg) => reserved.add(leg.cells[leg.cells.length - 1]));
  for (const climb of route.climbs) reserved.add(climb.at);
  if (route.pipe) {
    reserved.add(route.pipe.mouth);
    reserved.add(route.pipe.exit);
  }
  return course.sections.map((section) => {
    if (section.role === "detour") return null;
    // A fork's main way: only its middle plot, and it is wet.
    if (route.fork && route.fork.leg === section.leg) return { cells: [route.fork.at[1]], length: size, forced: "causeway" };
    let best = [];
    let run = [];
    for (const index of section.cells) {
      if (reserved.has(index) || (route.fork && route.fork.at.includes(index))) {
        if (run.length > best.length) best = run;
        run = [];
      } else if (run.length && index !== run[run.length - 1] + 1) {
        if (run.length > best.length) best = run;
        run = [index];
      } else run.push(index);
    }
    if (run.length > best.length) best = run;
    return best.length ? { cells: best, length: best.length * size } : null;
  });
}

// A section's frame: where it starts, which way is forward and which way is right.
function frameOf(course, cells, dir, size) {
  const first = course.cellAt[cells[0]];
  const f = DIRS[dir];
  return { ox: first.x - (f.x * size) / 2, oz: first.z - (f.z * size) / 2, f, r: rightOf(dir), dir };
}

const toWorld = (frame, u, v) => ({ x: frame.ox + frame.f.x * v + frame.r.x * u, z: frame.oz + frame.f.z * v + frame.r.z * u });

// Small numbers (drifts, throws) kept to five places, positions to the centimetre, like everything else stored.
const round5 = (value) => Number(value.toFixed(5)) + 0;
const clockOf = (t) => ({ period: round2(t.period), ...(t.share !== undefined ? { share: round2(t.share) } : {}), phase: round2(t.phase || 0) });
// A beat's {along, across} vector, in the world.
const vectorOf = (frame, p) => ({ x: round5(frame.f.x * (p.along || 0) + frame.r.x * (p.across || 0)), z: round5(frame.f.z * (p.along || 0) + frame.r.z * (p.across || 0)) });

// A mechanism piece, from the section's frame into the world.
function mechanismOf(frame, piece) {
  const c = toWorld(frame, piece.u, piece.v);
  const out = { kind: piece.mech, x: round2(c.x), z: round2(c.z) };
  if (piece.w !== undefined) {
    const across = frame.f.x === 0;
    out.w = round2(across ? piece.w : piece.d);
    out.d = round2(across ? piece.d : piece.w);
  }
  for (const key of ["r", "reach", "air", "friction", "across", "pull"]) if (piece[key] !== undefined) out[key] = key === "air" ? piece[key] : round5(piece[key]);
  for (const key of ["arm", "arms", "radius", "t"]) if (piece[key] !== undefined) out[key] = key === "arms" ? piece[key] : round5(piece[key]);
  if (piece.path) out.path = piece.path.map((p) => {
    const at = toWorld(frame, p.u, p.v);
    return { x: round2(at.x), z: round2(at.z) };
  });
  if (piece.drift) out.drift = vectorOf(frame, piece.drift);
  if (piece.throw) out.throw = vectorOf(frame, piece.throw);
  if (piece.grain) out.grain = piece.grain === "along" ? { x: frame.f.x, z: frame.f.z } : { x: frame.r.x, z: frame.r.z };
  if (piece.period !== undefined) Object.assign(out, clockOf(piece));
  return out;
}

// --- The deal --------------------------------------------------------------------------------------------------

// What a hero adds over open lane, in strokes, until the cost table measures each one (qa/courses.qa.js).
const HERO_COST = 0.7;

const costOf = (id, level) => {
  const entry = COSTS.costs[id];
  if (!entry) return 0;
  return entry[Math.min(level, entry.length - 1)];
};

function estimate(route, deal) {
  let total = COSTS.base[String(route.legs.length)] ?? 1 + route.legs.length * 0.6;
  for (const tag of classifyRoute(route).tags) total += COSTS.features[tag] || 0;
  for (const slot of deal) if (slot) total += slot.id.startsWith("hero:") ? HERO_COST : costOf(slot.id, slot.level);
  return total;
}

// Deal beats to the sections and a green to the last. Many random deals are tried; of those close to the aim, one
// is chosen by the seed (the closest alone would always be the cheapest filler), with plain lane counted against a
// deal so sections get something to do. Seeded, so the choice is the same on every device.
// The section a signature goes in: the longest it fits, or -1 if none does.
export function signatureSlot(regions, signature) {
  const sig = signature && SIGNATURES[signature];
  if (!sig) return -1;
  let best = -1;
  regions.forEach((region, index) => {
    if (!region || region.forced || region.length < sig.need) return;
    if (best < 0 || region.length > regions[best].length) best = index;
  });
  return best;
}

// One of a list, chosen by the seed, with each item's weight (a province's leanings) taken into account.
function weighted(rng, list, weightOf) {
  const total = list.reduce((sum, item) => sum + weightOf(item), 0);
  let at = rng() * total;
  for (const item of list) {
    at -= weightOf(item);
    if (at < 0) return item;
  }
  return list[list.length - 1];
}

function dealBeats(rng, route, regions, aim, course, heroAt = -1, hero = null) {
  const sectionCount = regions.length;
  const signature = course?.signature?.beat || null;
  const sigAt = signatureSlot(regions, signature);
  const leanings = course?.leanings || {};
  const weightOf = ([beatId]) => {
    const w = leanings[`beat:${beatId}`];
    return w === undefined ? 1 : Math.max(1e-6, w);
  };
  const samples = [];
  for (let sample = 0; sample < 32; sample++) {
    const used = new Set();
    const deal = regions.map((region, index) => {
      if (!region) return null;
      if (region.forced) return { id: `beat:${region.forced}`, level: 0 };
      if (index === heroAt && hero) return { id: `hero:${hero.hero}`, level: 0, fixed: true };
      if (index === sigAt) return { id: `sig:${signature}`, level: Math.floor(rng() * 2), fixed: true };
      const fits = Object.entries(BEATS).filter(([id, beat]) => beat.need <= region.length && (id === "open" || !used.has(id)));
      const [id] = weighted(rng, fits, weightOf);
      if (id !== "open") used.add(id);
      return { id: `beat:${id}`, level: Math.floor(rng() * 2) };
    });
    const greens = Object.keys(GREENS);
    deal.push({ id: `green:${greens[Math.floor(rng() * greens.length)]}`, level: Math.floor(rng() * 2) });
    const plain = deal.filter((slot) => slot && (slot.id === "beat:open" || slot.id === "green:plain")).length;
    samples.push({ deal, score: Math.abs(estimate(route, deal) - aim) + 0.12 * plain });
  }
  const least = Math.min(...samples.map((s) => s.score));
  const close = samples.filter((s) => s.score <= least + 0.15);
  const chosen = close[Math.floor(rng() * close.length)].deal;
  // Index sectionCount is the green.
  chosen.greenIndex = sectionCount;
  return chosen;
}

// How many extras a dealt beat has, for its section's length.
export function levelsOf(slot, region, size) {
  const [kind, name] = slot.id.split(":");
  if (kind === "hero") return 0;
  const made = kind === "green" ? GREENS[name].make(createSeededRng("levels"), size, size) : (kind === "sig" ? SIGNATURES : BEATS)[name].make(createSeededRng("levels"), size, region ? region.length : size);
  return made.extras.length;
}

// One step harder (+1) or easier (-1). Returns false if there is nothing left to change that way.
function adjust(rng, deal, regions, direction, size) {
  const slots = deal.map((slot, index) => ({ slot, index })).filter(({ slot }) => slot);
  const order = slots.map((entry) => ({ ...entry, key: rng() })).sort((a, b) => a.key - b.key);
  if (direction > 0) {
    for (const { slot, index } of order) {
      if (slot.level < levelsOf(slot, regions[index], size)) {
        slot.level += 1;
        return true;
      }
    }
    for (const { slot, index } of order) {
      if (slot.id !== "beat:open" || !regions[index]) continue;
      const fits = Object.entries(BEATS).filter(([id, beat]) => id !== "open" && beat.need <= regions[index].length && !deal.some((s) => s && s.id === `beat:${id}`));
      if (!fits.length) continue;
      slot.id = `beat:${fits[Math.floor(rng() * fits.length)][0]}`;
      slot.level = 0;
      return true;
    }
    return false;
  }
  for (const { slot } of order) {
    if (slot.level > 0) {
      slot.level -= 1;
      return true;
    }
  }
  for (const { slot, index } of order) {
    if (index === deal.greenIndex || slot.fixed) continue;
    if (slot.id !== "beat:open" && !(regions[index] && regions[index].forced)) {
      slot.id = "beat:open";
      slot.level = 0;
      return true;
    }
  }
  const green = deal[deal.greenIndex];
  if (green && green.id !== "green:plain") {
    green.id = "green:plain";
    green.level = 0;
    return true;
  }
  return false;
}

// --- Building the hole ---------------------------------------------------------------------------------------------

// Exported for QA (qa/courses.qa.js measures each beat's cost by making holes with chosen deals).
// The obstacle mix on shaped routes (owner, 2026-11-23). The hero takes the shortest section at least HERO_ROOMY long;
// an open section at least LEG_PIECE_FROM long gets one piece from ROUTE_BAG, up to LEG_PIECES a hole. No ramps or boost
// pads: a route's climbs and turns are its test, not a launch over them.
const HERO_ROOMY = 6;
const LEG_PIECE_FROM = 8;
const LEG_PIECES = 2;
const ROUTE_BAG = { bumper: 3, molasses: 2, windmill: 1, gnome: 1, flamingo: 1 };
function pickWeighted(rng, bag) {
  const entries = Object.entries(bag);
  let total = 0;
  for (const [, weight] of entries) total += weight;
  let roll = rng() * total;
  for (const [type, weight] of entries) {
    roll -= weight;
    if (roll < 0) return type;
  }
  return entries[entries.length - 1][0];
}

export function makeHole(seed, route, course, regions, deal, attempt, promise = null, hero = null) {
  const rng = createSeededRng(`${seed}|pieces`);
  const { size } = route;
  const hole = {
    width: course.width,
    length: course.length,
    pads: course.pads,
    walls: [],
    blocks: [],
    water: [],
    obstacles: [],
    pipes: [],
    mechanisms: [],
  };
  // A separate object for the placement checks: the course of `hole` itself is remembered the first time it is
  // asked for, and must not be asked for until its pipes are in.
  const courseShape = courseOf({ width: hole.width, length: hole.length, pads: hole.pads });
  const sections = [];

  // The tee, a little way into the first plot.
  const first = route.legs[0];
  const teeFrame = frameOf(course, [0], first.dir, size);
  const teeRng = createSeededRng(`${seed}|tee`);
  const tee = toWorld(teeFrame, between(teeRng, -0.8, 0.8), 1.9);
  hole.tee = { x: round2(tee.x), z: round2(tee.z) };

  // The green: its frame is the last plot.
  const last = route.legs[route.legs.length - 1];
  const greenFrame = frameOf(course, [route.cells.length - 1], last.dir, size);
  const greenSlot = deal[deal.greenIndex];
  const greenName = greenSlot.id.split(":")[1];
  const green = GREENS[greenName].make(createSeededRng(`${seed}|green|${greenName}`), size, size);
  const cup = toWorld(greenFrame, green.cup.u, green.cup.v);
  hole.cup = { x: round2(cup.x), z: round2(cup.z) };

  const placed = [];
  const pieceSets = [];
  regions.forEach((region, index) => {
    const section = course.sections[index];
    const slot = deal[index];
    if (!region || !slot) {
      pieceSets.push(null);
      return;
    }
    const [kind, name] = slot.id.split(":");
    if (kind === "hero") {
      pieceSets.push({ frame: frameOf(course, region.cells, section.dir, size), hero: true, slot, index, region, dir: section.dir });
      return;
    }
    const made = (kind === "sig" ? SIGNATURES : BEATS)[name].make(createSeededRng(`${seed}|beat|${index}|${name}`), size, region.length);
    pieceSets.push({ frame: frameOf(course, region.cells, section.dir, size), made, slot, index });
  });
  pieceSets.push({ frame: greenFrame, made: green, slot: greenSlot, index: deal.greenIndex });

  // The pipe, before the beats, so they keep clear of its two ends.
  if (route.pipe) {
    const mouthCell = course.cellAt[route.pipe.mouth];
    const exitCell = course.cellAt[route.pipe.exit];
    const mouthDir = route.legs[route.pipe.from].dir;
    const exitDir = route.legs[route.pipe.to].dir;
    const r = rightOf(mouthDir);
    const inner = size / 2 - 1.05;
    const mouth = { x: mouthCell.x + r.x * inner * route.pipe.side, z: mouthCell.z + r.z * inner * route.pipe.side };
    const f = DIRS[exitDir];
    const exit = { x: exitCell.x - f.x * (size / 2 - 1.1), z: exitCell.z - f.z * (size / 2 - 1.1) };
    const dx = exit.x - mouth.x;
    const dz = exit.z - mouth.z;
    hole.pipes.push({ in: { x: round2(mouth.x), z: round2(mouth.z) }, out: { x: round2(exit.x), z: round2(exit.z) }, dir: { x: f.x, z: f.z }, delay: 30 + Math.round(Math.sqrt(dx * dx + dz * dz) * 2) });
  }

  const pipeEnds = hole.pipes.flatMap((pipe) => [pipe.in, pipe.out]);
  const fitsHere = (obs) => {
    const radius = obstacleRadius(obs.type);
    if (!onCourse(courseShape, obs.x, obs.z, radius + 0.35)) return false;
    if (dist(obs.x, obs.z, hole.tee.x, hole.tee.z) < radius + 1.9) return false;
    if (dist(obs.x, obs.z, hole.cup.x, hole.cup.z) < radius + 0.9) return false;
    for (const end of pipeEnds) if (dist(obs.x, obs.z, end.x, end.z) < radius + 1.1) return false;
    for (const r of hole.clear || []) if (Math.abs(obs.x - r.x) < r.w / 2 + radius && Math.abs(obs.z - r.z) < r.d / 2 + radius) return false;
    for (const other of placed) if (dist(obs.x, obs.z, other.x, other.z) < radius + obstacleRadius(other.type) + 0.1) return false;
    return true;
  };

  const obstacleAt = (frame, piece) => {
    const c = toWorld(frame, piece.u, piece.v);
    const obs = { id: "", type: piece.type, x: round2(c.x), z: round2(c.z), rotation: 0, speed: round2(piece.type === "windmill" ? between(rng, WINDMILL_SPEED[0], WINDMILL_SPEED[1]) : between(rng, 0.9, 1.9)) };
    // A windmill's tunnel runs along the section; a bumper slides across it (or along, if asked).
    const along = frame.f.z !== 0 ? "z" : "x";
    const across = along === "z" ? "x" : "z";
    if (piece.type === "windmill" && along === "x") obs.axis = "x";
    if (piece.type === "bumper") {
      const axis = piece.slide === "along" ? along : across;
      if (axis === "z") obs.axis = "z";
      obs.travel = round2(Math.max(0, piece.travel ?? PHYS.bumperTravel));
      if (piece.dir === -1) obs.dir = -1;
    }
    // A boost pad's arrows follow the section (the engine turns them; physics has no use for it).
    if (piece.type === "boost") obs.facing = { x: frame.f.x, z: frame.f.z };
    return obs;
  };

  hole.hazards = [];
  hole.clear = [];
  let heroPlaced = false;
  for (const set of pieceSets) {
    if (!set) continue;
    if (set.hero) {
      // The hero (version 4): in the middle of its section, facing the way play runs there.
      const centre = toWorld(set.frame, 0, set.region.length / 2);
      const heroFrame = frameAt(centre.x, centre.z, set.dir);
      const lastDir = DIRS[last.dir];
      const onTurf = (p) => onCourse(courseShape, p.x, p.z, 0.65) && dist(p.x, p.z, hole.cup.x, hole.cup.z) > 0.9;
      const cupExit = (sgn) => {
        const r = rightOf(last.dir);
        for (const back of [1.9, 2.4, 1.5]) {
          for (const across of [sgn * 0.9, 0, -sgn * 0.9]) {
            const p = { x: hole.cup.x - lastDir.x * back + r.x * across, z: hole.cup.z - lastDir.z * back + r.z * across };
            if (onTurf(p)) return { x: round2(p.x), z: round2(p.z), dir: { x: lastDir.x, z: lastDir.z } };
          }
        }
        return null;
      };
      const exits = {
        cup: (sgn) => cupExit(sgn),
        ahead: (v, u) => {
          const p = heroFrame.at(u, v + 1.2);
          const f = heroFrame.vec(0, 1);
          return onTurf(p) ? { x: round2(p.x), z: round2(p.z), dir: { x: f.x, z: f.z } } : cupExit(1);
        },
        back: (v, u) => {
          const p = heroFrame.at(u, -(v + 1.2));
          const f = heroFrame.vec(0, -1);
          return onTurf(p) ? { x: round2(p.x), z: round2(p.z), dir: { x: f.x, z: f.z } } : null;
        },
      };
      const heroRng = createSeededRng(`${seed}|hero|${set.index}`);
      let recipe = heroRecipe(hero, heroRng, size, exits);
      // A variant too long for the section, or with a pipe that has nowhere to come out, gives way to the hero's
      // first variant; failing that, the section goes plain and the hole is made again.
      const fits = (r) => r.depth[0] + r.depth[1] <= set.region.length - 0.6 && r.hazards.every((h) => (h.exit === undefined || h.exit) && (!h.exits || h.exits.every(Boolean)));
      if (!fits(recipe)) recipe = heroRecipe({ hero: hero.hero, variant: null }, createSeededRng(`${seed}|hero|${set.index}|plain`), size, exits);
      if (!fits(recipe)) return { failed: set.index };
      const parts = placeRecipe(recipe, heroFrame, size);
      hole.walls.push(...parts.walls);
      hole.blocks.push(...parts.blocks);
      hole.water.push(...parts.water);
      hole.pipes.push(...parts.pipes);
      hole.mechanisms.push(...parts.mechanisms);
      hole.hazards.push(...parts.hazards);
      hole.clear.push(...parts.clear);
      heroPlaced = parts.built || hero.variant || true;
      for (const o of parts.obstacles) {
        const obs = { id: "", type: o.type, x: o.x, z: o.z, rotation: 0, speed: round2(between(rng, WINDMILL_SPEED[0], WINDMILL_SPEED[1])), ...(o.axis ? { axis: o.axis } : {}) };
        placed.push(obs);
        hole.obstacles.push(obs);
      }
      continue;
    }
    const { frame, made, slot } = set;
    const pieces = [...made.pieces, ...made.extras.slice(0, slot.level).flat()];
    let ok = true;
    const add = { walls: [], water: [], blocks: [], obstacles: [], mechanisms: [] };
    for (const piece of pieces) {
      if (piece.kind === "wall") {
        const a = toWorld(frame, piece.u1, piece.v1);
        const b = toWorld(frame, piece.u2, piece.v2);
        add.walls.push({ x1: round2(a.x), z1: round2(a.z), x2: round2(b.x), z2: round2(b.z), ...(piece.timed ? { timed: clockOf(piece.timed) } : {}), ...(piece.k !== undefined ? { k: piece.k } : {}) });
      } else if (piece.kind === "mechanism") {
        add.mechanisms.push(mechanismOf(frame, piece));
      } else if (piece.kind === "water" || piece.kind === "block") {
        const c = toWorld(frame, piece.u, piece.v);
        const across = frame.f.x === 0;
        const rect = { x: round2(c.x), z: round2(c.z), w: round2(across ? piece.w : piece.d), d: round2(across ? piece.d : piece.w) };
        // Never over the tee, the cup or a pipe's end.
        const covers = (p, pad) => Math.abs(p.x - rect.x) < rect.w / 2 + pad && Math.abs(p.z - rect.z) < rect.d / 2 + pad;
        if (covers(hole.tee, 1) || covers(hole.cup, 0.9) || pipeEnds.some((end) => covers(end, 0.9))) {
          ok = false;
          break;
        }
        if (piece.kind === "water" && piece.timed) rect.timed = clockOf(piece.timed);
        (piece.kind === "water" ? add.water : add.blocks).push(rect);
      } else {
        const obs = obstacleAt(frame, piece);
        if (!fitsHere(obs)) {
          if (piece.must) {
            ok = false;
            break;
          }
          continue;
        }
        placed.push(obs);
        add.obstacles.push(obs);
      }
    }
    if (!ok) return { failed: set.index };
    hole.walls.push(...add.walls);
    hole.water.push(...add.water);
    hole.blocks.push(...add.blocks);
    hole.obstacles.push(...add.obstacles);
    hole.mechanisms.push(...add.mechanisms);
  }
  // A daily event's promise (Gnome Monday and so on): if the beats did not bring the promised obstacle, one goes
  // in the longest section with room for it. The robot rates the hole with it, so the band still holds. If there
  // is no room anywhere, the longest section goes plain and the hole is made again.
  const free = (obs) => {
    const radius = obstacleRadius(obs.type) + 0.25;
    if ([...hole.water, ...hole.blocks].some((r) => Math.abs(obs.x - r.x) < r.w / 2 + radius && Math.abs(obs.z - r.z) < r.d / 2 + radius)) return false;
    if (hole.walls.some((w) => distanceToSegment(obs.x, obs.z, w) < radius)) return false;
    return !hole.mechanisms.some((m) => dist(obs.x, obs.z, m.x, m.z) < radius + (m.r || Math.max(m.w || 0, m.d || 0) / 2));
  };
  // A bumper has to fit along its whole slide, not just where it starts.
  const reaches = (obs) => {
    if (obs.type !== "bumper") return [obs];
    const onZ = obs.axis === "z";
    return [-1, -0.5, 0, 0.5, 1].map((part) => ({ ...obs, x: onZ ? obs.x : obs.x + part * obs.travel, z: onZ ? obs.z + part * obs.travel : obs.z }));
  };
  // A long plain leg gets one piece dealt from the routes' bag (the obstacle mix, owner 2026-11-23): an open section at
  // least LEG_PIECE_FROM long, up to LEG_PIECES a hole, where one fits clear of everything else. None fitting is fine.
  const legRng = createSeededRng(`${seed}|legs`);
  let legPieces = 0;
  for (const set of pieceSets) {
    if (legPieces >= LEG_PIECES) break;
    if (!set || set.hero || !set.slot || set.slot.id !== "beat:open" || !regions[set.index] || regions[set.index].length < LEG_PIECE_FROM) continue;
    const length = regions[set.index].length;
    const type = pickWeighted(legRng, ROUTE_BAG);
    const travel = type === "bumper" ? Math.min(PHYS.bumperTravel, size / 2 - 1.15) : undefined;
    const across = legRng() < 0.5 ? -1.1 : 1.1;
    let done = false;
    for (const at of [0.5, 0.4, 0.6]) {
      for (const u of [0, across]) {
        if (done) continue;
        const obs = obstacleAt(set.frame, { type, u, v: length * at, ...(travel === undefined ? {} : { travel }) });
        if (!reaches(obs).every((spot) => fitsHere(spot) && free(spot))) continue;
        placed.push(obs);
        hole.obstacles.push(obs);
        done = true;
      }
    }
    if (done) legPieces += 1;
  }
  if (promise && !hole.obstacles.some((obs) => obs.type === promise)) {
    const sets = pieceSets.filter((set) => set && regions[set.index]).sort((a, b) => regions[b.index].length - regions[a.index].length);
    const side = rng() < 0.5 ? -1 : 1;
    const lanes = promise === "bumper" ? [0] : [side * 1.2, 0, -side * 1.2];
    let done = false;
    for (const set of sets) {
      const length = regions[set.index].length;
      for (const at of [0.5, 0.35, 0.65, 0.25, 0.75]) {
        for (const u of lanes) {
          if (done) continue;
          const travel = promise === "bumper" ? Math.min(PHYS.bumperTravel, size / 2 - 1.15) : undefined;
          const obs = obstacleAt(set.frame, { type: promise, u, v: length * at, ...(travel === undefined ? {} : { travel }) });
          if (!reaches(obs).every((spot) => fitsHere(spot) && free(spot))) continue;
          placed.push(obs);
          hole.obstacles.push(obs);
          done = true;
        }
      }
      if (done) break;
    }
    if (!done) return { failed: sets.find((set) => !regions[set.index].forced)?.index ?? deal.greenIndex };
  }
  if (!hole.mechanisms.length) delete hole.mechanisms;
  if (!hole.hazards.length) delete hole.hazards;
  if (heroPlaced) hole.hero = { hero: hero.hero, variant: typeof heroPlaced === "string" ? heroPlaced : hero.variant };
  hole.obstacles.forEach((obs, index) => {
    obs.id = `obs-${index}`;
  });

  // Sections, tee to green, with what each is.
  course.sections.forEach((section, index) => {
    const slot = deal[index];
    const beat = section.role === "detour" ? "detour" : slot ? slot.id.split(":")[1] : route.climbs.some((c) => section.cells.includes(c.at)) ? "climb" : "turn";
    sections.push({ key: section.key, role: section.role, dir: section.dir, pads: section.pads, beat, level: slot ? slot.level : 0, ...(slot && slot.id.startsWith("sig:") ? { signature: true } : {}), ...(slot && slot.id.startsWith("hero:") ? { hero: true } : {}) });
  });
  const greenSection = [...sections].reverse().find((section) => section.role !== "detour");
  greenSection.green = greenName;
  greenSection.greenLevel = greenSlot.level;
  hole.sections = sections;

  const named = classifyRoute(route);
  hole.shape = named.shape;
  hole.tags = named.tags;
  // Where a set piece can stand: the plot of ground most surrounded by the route.
  const spots = [...course.offCourse].sort((a, b) => b.around - a.around || a.x - b.x || a.z - b.z);
  hole.setPiece = spots.length && spots[0].around >= 3 ? { x: spots[0].x, z: spots[0].z, w: spots[0].w, d: spots[0].d } : null;
  hole.offCourse = course.offCourse.map(({ x, z, w, d }) => ({ x, z, w, d }));
  hole.attempt = attempt;
  return { hole };
}

// --- The public face -------------------------------------------------------------------------------------------

export function composeHole(seed, options = {}) {
  const band = BANDS[options.band] ? options.band : "steady";
  const [lo, hi] = BANDS[band];
  // Aimed above the middle: every band's empty route already sits near its middle (one leg count per band), and the
  // beats are the hole's character, so they get the room.
  const aim = lo + (hi - lo) * AIM_AT;
  const spreadCap = MAX_SPREAD[band] || SPREAD;
  // A hole is kept only if a perfect round beats its par: by one stroke, by two on a championship, whose finishes
  // are for par, one under and two under (the same rule as src/game/generator.js, where the reason is written).
  const underParBy = band === "championship" ? 2 : 1;
  let attempts = 0;
  let best = null;
  for (let r = 0; r < ROUTES; r++) {
    const route = growRoute(`${seed}|r${r}`, band);
    if (!route) continue;
    const course = routeToCourse(route);
    const regions = regionsOf(route, course);
    const rng = createSeededRng(`${seed}|deal|${r}`);
    // How far the robot's averages have come out from the cost table's estimates on this route, so far: the next
    // deal aims that much the other way. Combinations are not quite the sum of their parts.
    let bias = 0;
    let rated = 0;
    // A province's signature has to fit somewhere on this route, or the next route is grown.
    const signature = options.course?.signature?.beat;
    if (signature && signatureSlot(regions, signature) < 0) continue;
    // The hero's section (version 4): the shortest the signature does not take that is at least HERO_ROOMY long, so
    // the longer sections keep their beats (a bumper patrol needs room; the obstacle mix, owner 2026-11-23). A route
    // with nothing that long gives the hero its longest section.
    const sigAt = signatureSlot(regions, signature);
    let heroAt = -1;
    if (options.hero) {
      let roomy = -1;
      regions.forEach((region, index) => {
        if (!region || region.forced || index === sigAt) return;
        if (region.length < 5) return;
        if (heroAt < 0 || region.length > regions[heroAt].length) heroAt = index;
        if (region.length >= HERO_ROOMY && (roomy < 0 || region.length < regions[roomy].length)) roomy = index;
      });
      if (roomy >= 0) heroAt = roomy;
    }
    // A route with no section for the hero is passed over: every v4 hole has its hero.
    if (options.hero && heroAt < 0) continue;
    let deal = dealBeats(rng, route, regions, aim, options.course, heroAt, options.hero);
    for (let t = 0; t < TRIES_PER_ROUTE; t++) {
      attempts += 1;
      const made = makeHole(`${seed}|r${r}`, route, course, regions, deal, attempts, options.promise || null, heroAt >= 0 ? options.hero : null);
      // The day's weather on the day's hole (version 4): placed before the robot plays it.
      if (made.hole && options.weather) {
        const twisted = withTwist(made.hole, options.weather, createSeededRng(`${seed}|r${r}|weather|${t}`));
        if (!twisted) continue;
        made.hole = twisted;
      }
      // The supporting cast (src/game/generator.js): left out where it will not fit.
      if (made.hole && options.support) made.hole = withTwist(made.hole, options.support, createSeededRng(`${seed}|r${r}|support|${t}`)) || made.hole;
      if (made.failed !== undefined) {
        // A beat that will not fit becomes open lane (or a plain green), and the hole is made again.
        const slot = deal[made.failed];
        if (slot.id === "green:plain" || (slot.id === "beat:open" && slot.level === 0)) break;
        if (slot.id.startsWith("green:")) slot.id = "green:plain";
        else slot.id = "beat:open";
        slot.level = 0;
        continue;
      }
      // A quick verdict first. Only a hole that might be in its band gets the full twenty rounds.
      const quick = rateHole(made.hole, { quick: true });
      let verdict = quick;
      if (quick.ok && quick.average >= lo - NEAR && quick.average < hi + NEAR) verdict = rateHole(made.hole);
      const valid = (!options.hero || Boolean(made.hole.hero)) && !verdict.quick && verdict.ok && verdict.average <= 5.2 && verdict.scores[verdict.scores.length - 1] <= 9 && verdict.pro <= verdict.par - underParBy && verdict.luck <= spreadCap && verdict.wet <= MAX_WET;
      const outside = verdict.ok ? (verdict.average < lo ? lo - verdict.average : verdict.average >= hi ? verdict.average - hi : 0) : Infinity;
      if (valid && (!best || outside < best.miss)) best = { hole: made.hole, rating: verdict, miss: outside };
      if (valid && outside === 0) return { ...best, attempts, band };
      // Far out: deal again, aimed past the miss. Close, or unplayable, lucky or wet: one step.
      if (verdict.ok) {
        rated += 1;
        bias += (verdict.average - estimate(route, deal) - bias) / rated;
      }
      const harder = verdict.ok && verdict.average < lo && !(verdict.luck > spreadCap) && !(verdict.wet > MAX_WET);
      if (verdict.ok && outside > NEAR) {
        const next = dealBeats(rng, route, regions, aim - bias, options.course, heroAt, options.hero);
        if (JSON.stringify(next) !== JSON.stringify(deal)) {
          next.greenIndex = deal.greenIndex;
          deal = next;
          continue;
        }
      }
      if (!adjust(rng, deal, regions, harder ? 1 : -1, route.size)) break;
    }
  }
  return best ? { ...best, attempts, band } : null;
}
