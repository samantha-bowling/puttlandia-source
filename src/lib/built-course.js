// Course mode of the hole builder: holes made of pieces that snap together on a grid of plots, with heights,
// climbs, sidehills, a pipe and an island green (owner, 2026-11-17; mockups in the "Puttlandia piece builder"
// canvas). Pure data and arithmetic: no three.js, no React. The pieces become the same shaped-hole format the
// generator makes (src/game/course.js: pads, edges, pipes), so the physics, the drawing and the robot play a
// built course exactly as they play a generated one, and nothing here changes how any other hole plays.
//
// A course, as it is stored in a draft and travels in a link:
//   { pieces: [[col, row, kind, turn, level], ...] }
//     col 0-3, row 0-4 (row 0 is the top of the screen, the far end)
//     kind  one of PIECE_KINDS (its index travels in the link, so the list is append-only)
//     turn  0-3, quarter turns clockwise from the piece as drawn in the tray (which plays up the screen)
//     level 0-4, in steps of LEVEL_STEP metres: a flat piece's height, a climb's low end, a sidehill's low side
// Obstacles are kept beside it, as the quick builder keeps them, in metres from the middle of the grid.
//
// What a player can build is checked here (`checkCourse`), and whatever arrives in a link is untrusted: `cleanCourse`
// keeps only what the builder could have made.
import { courseOf, heightOn, onCourse } from "@/game/course";
import { obstacleRadius } from "@/game/physics";

export const GRID = { cols: 4, rows: 5 };
// A plot is one lane wide, as the generator's are (5.5 to 6.5 m).
export const PLOT = 6;
export const LEVEL_STEP = 0.25;
export const MAX_LEVEL = 4;
export const MAX_PIECES = 12;
export const MAX_PIPES = 1;
// A climb rises two steps over its plot (1 in 12, too steep to stop on); a sidehill falls one step across its plot
// (1 in 24, gentle enough to stop on), as the generator's climbs and sidehills do.
const CLIMB_RISE = 2;
const SIDEHILL_FALL = 1;

// Directions on the grid. x is east; north (up the screen) is -z.
const DIRS = ["n", "e", "s", "w"];
const VEC = { n: { x: 0, z: -1 }, e: { x: 1, z: 0 }, s: { x: 0, z: 1 }, w: { x: -1, z: 0 } };
const STEP = { n: { c: 0, r: -1 }, e: { c: 1, r: 0 }, s: { c: 0, r: 1 }, w: { c: -1, r: 0 } };
const OPPOSITE = { n: "s", e: "w", s: "n", w: "e" };
const turned = (dir, turn) => DIRS[(DIRS.indexOf(dir) + turn) % 4];

// --- Turning obstacles (owner, 2026-11-17) ------------------------------------------------------------------------
// Four of the obstacles have a way round: a windmill's tunnel, a bumper's beat, a boost pad's arrows and a ramp's
// arch. An obstacle's `turn` (0-3) points it north, east, south or west, in quarter turns only, so physics stays
// free of trig: the windmill and the bumper change how they play (their `axis`), the boost pad and the ramp only
// how they are drawn (`facing`; the boost speeds a ball whichever way it rolls, and a ramp lifts it either way).
export const TURNABLE = new Set(["windmill", "bumper", "boost", "ramp"]);
// What the builder offers to turn (owner, 2026-11-27): a boost pad looks and plays the same whichever way it faces, so
// it has no Rotate key. TURNABLE stays as it was, so a link that turned a pad cleans, and seeds, as before.
export const ROTATABLE = new Set(["windmill", "bumper", "ramp"]);
export const isTurn = (value) => Number.isInteger(value) && value >= 0 && value <= 3;
// What the engine needs to point an obstacle `turn` quarter turns round from north.
export function facingOf(obs, turn) {
  if (!TURNABLE.has(obs.type) || !isTurn(turn)) return {};
  const dir = DIRS[turn];
  const acrossX = dir === "e" || dir === "w";
  if (obs.type === "windmill") return acrossX ? { axis: "x" } : {};
  if (obs.type === "bumper") return acrossX ? { axis: "z" } : {};
  return { facing: { ...VEC[dir] } };
}
// The turn a piece's way of play points, for an obstacle set down on it.
export const turnOfPiece = (piece) => DIRS.indexOf(playOf(piece));

// The pieces, as drawn in the tray (turn 0): `open` is the sides a ball can roll through, `play` the way play runs
// across it. Append-only: a piece's place in this list is what a link carries.
export const PIECES = [
  { id: "tee", open: ["n"], play: "n" },
  { id: "straight", open: ["n", "s"], play: "n" },
  { id: "corner", open: ["s", "e"], play: "n" },
  { id: "climb", open: ["n", "s"], play: "n", rise: CLIMB_RISE },
  // A sidehill is open all round: where it meets another piece at the same height, the ball rolls on. Its high and
  // low sides are level along their length, so flat pieces meet it there; its other two sides slope, and only
  // another sidehill tilted the same way meets them, which is how a long sidehill is made.
  { id: "sidehill", open: ["n", "e", "s", "w"], play: "n", fall: SIDEHILL_FALL },
  { id: "pipe-in", open: ["s"], play: "n" },
  { id: "pipe-out", open: ["n"], play: "n" },
  { id: "green", open: ["s"], play: "n", cup: true },
  { id: "island", open: ["s"], play: "n", cup: true },
];
export const PIECE_KINDS = PIECES.map((piece) => piece.id);
const PIECE = Object.fromEntries(PIECES.map((piece) => [piece.id, piece]));

// The highest level a piece may stand at: a climb's top and a sidehill's high side stay within MAX_LEVEL.
export const topLevel = (kind) => MAX_LEVEL - (PIECE[kind]?.rise || 0) - (PIECE[kind]?.fall || 0);

// A piece as an object: { c, r, kind, turn, level }.
export const pieceOf = ([c, r, k, turn, level]) => ({ c, r, kind: PIECE_KINDS[k], turn, level });
export const pieceToRow = (piece) => [piece.c, piece.r, PIECE_KINDS.indexOf(piece.kind), piece.turn, piece.level];

export const opensOf = (piece) => PIECE[piece.kind].open.map((dir) => turned(dir, piece.turn));
export const playOf = (piece) => turned(PIECE[piece.kind].play, piece.turn);

// Where a plot's middle is, in metres from the middle of the grid.
export const plotCentre = (c, r) => ({ x: (c - (GRID.cols - 1) / 2) * PLOT, z: (r - (GRID.rows - 1) / 2) * PLOT });
// The plot under a point, or null.
export function plotAt(x, z) {
  const c = Math.floor(x / PLOT + GRID.cols / 2);
  const r = Math.floor(z / PLOT + GRID.rows / 2);
  return c >= 0 && c < GRID.cols && r >= 0 && r < GRID.rows ? { c, r } : null;
}

// --- Cleaning what arrives ------------------------------------------------------------------------------------

const isInt = (value, lo, hi) => Number.isInteger(value) && value >= lo && value <= hi;

// Only what the builder could have made: known pieces on the grid, one to a plot, at levels they may stand at, no
// more than MAX_PIECES, and the pipe pieces no more than MAX_PIPES pairs. Anything else is dropped, never repaired.
export function cleanCourse(raw) {
  const rows = Array.isArray(raw?.pieces) ? raw.pieces : [];
  const taken = new Set();
  const pieces = [];
  const count = {};
  for (const row of rows) {
    if (pieces.length >= MAX_PIECES) break;
    if (!Array.isArray(row) || row.length !== 5) continue;
    const [c, r, k, turn, level] = row;
    if (!isInt(c, 0, GRID.cols - 1) || !isInt(r, 0, GRID.rows - 1) || !isInt(k, 0, PIECE_KINDS.length - 1) || !isInt(turn, 0, 3)) continue;
    const kind = PIECE_KINDS[k];
    if (!isInt(level, 0, topLevel(kind))) continue;
    if (taken.has(`${c},${r}`)) continue;
    const limit = kind === "pipe-in" || kind === "pipe-out" ? MAX_PIPES : kind === "tee" || PIECE[kind].cup ? 1 : Infinity;
    if ((count[kind === "island" ? "green" : kind] || 0) >= limit) continue;
    count[kind === "island" ? "green" : kind] = (count[kind === "island" ? "green" : kind] || 0) + 1;
    taken.add(`${c},${r}`);
    pieces.push([c, r, k, turn, level]);
  }
  return { pieces };
}

// --- Pieces to pads --------------------------------------------------------------------------------------------

// A piece's turf: one pad covering its plot. Heights in metres; a climb's and a sidehill's tilt is rise per metre.
function padOf(piece, index) {
  const { x, z } = plotCentre(piece.c, piece.r);
  const spec = PIECE[piece.kind];
  const base = piece.level * LEVEL_STEP;
  const pad = { id: `b${index}`, x, z, w: PLOT, d: PLOT, y: base, dir: playOf(piece) };
  if (spec.rise) {
    // Rising toward the way of play.
    const up = VEC[playOf(piece)];
    const grade = (spec.rise * LEVEL_STEP) / PLOT;
    pad.y = base + (spec.rise * LEVEL_STEP) / 2;
    pad.tilt = { x: up.x * grade, z: up.z * grade };
  } else if (spec.fall) {
    // Falling toward the right of the way of play: its left side is the high side.
    const down = VEC[turned(playOf(piece), 1)];
    const grade = (spec.fall * LEVEL_STEP) / PLOT;
    pad.y = base + (spec.fall * LEVEL_STEP) / 2;
    pad.tilt = { x: -down.x * grade, z: -down.z * grade };
  }
  return pad;
}

// The shared side between a plot and its neighbour in `dir`, as a segment.
function sideOf(c, r, dir) {
  const { x, z } = plotCentre(c, r);
  const h = PLOT / 2;
  if (dir === "n") return { x1: x - h, z1: z - h, x2: x + h, z2: z - h };
  if (dir === "s") return { x1: x - h, z1: z + h, x2: x + h, z2: z + h };
  if (dir === "e") return { x1: x + h, z1: z - h, x2: x + h, z2: z + h };
  return { x1: x - h, z1: z - h, x2: x - h, z2: z + h };
}

// Do two pads meet at the same height all along a side? (course.js asks the same question of the two ends.)
const HEIGHT_MATCH = 0.01;
function levelAlong(a, b, side) {
  for (const [x, z] of [[side.x1, side.z1], [side.x2, side.z2]]) {
    if (Math.abs(heightOn(a, x, z) - heightOn(b, x, z)) > HEIGHT_MATCH) return false;
  }
  return true;
}

// Every pair of neighbouring pieces, once: { a, b, dir (from a to b), side, open (both open toward each other),
// level (they meet at the same height) }.
function neighbours(pieces, pads) {
  const at = new Map(pieces.map((piece, index) => [`${piece.c},${piece.r}`, index]));
  const pairs = [];
  pieces.forEach((piece, i) => {
    for (const dir of ["e", "s"]) {
      const j = at.get(`${piece.c + STEP[dir].c},${piece.r + STEP[dir].r}`);
      if (j === undefined) continue;
      const other = pieces[j];
      const side = sideOf(piece.c, piece.r, dir);
      const open = opensOf(piece).includes(dir) && opensOf(other).includes(OPPOSITE[dir]);
      pairs.push({ a: i, b: j, dir, side, open, level: levelAlong(pads[i], pads[j], side) });
    }
  });
  return pairs;
}

// --- Checking a course -------------------------------------------------------------------------------------------

// What is wrong with a course, if anything, in the order a builder should fix it:
//   { ok, problems: [{ code, at: [[c, r], ...] }] }
//   codes: "no-tee", "no-cup", "pipe-pair" (a mouth without an exit, or the other way), "step" (two open pieces meet
//   at different heights), "cut-off" (no way from the tee to the cup)
export function checkCourse(course) {
  const pieces = cleanCourse(course).pieces.map(pieceOf);
  const problems = [];
  const where = (kind) => pieces.filter((piece) => piece.kind === kind);
  const tee = where("tee")[0];
  const cup = pieces.find((piece) => PIECE[piece.kind].cup);
  if (!tee) problems.push({ code: "no-tee", at: [] });
  if (!cup) problems.push({ code: "no-cup", at: [] });
  const ins = where("pipe-in");
  const outs = where("pipe-out");
  if (ins.length !== outs.length) problems.push({ code: "pipe-pair", at: [...ins, ...outs].map((p) => [p.c, p.r]) });
  const pads = pieces.map(padOf);
  const pairs = neighbours(pieces, pads);
  const steps = pairs.filter((pair) => pair.open && !pair.level);
  if (steps.length) {
    problems.push({ code: "step", at: steps.flatMap((pair) => [[pieces[pair.a].c, pieces[pair.a].r], [pieces[pair.b].c, pieces[pair.b].r]]) });
  }
  if (tee && cup && !reaches(pieces, pairs, tee, cup)) problems.push({ code: "cut-off", at: [] });
  return { ok: problems.length === 0, problems };
}

// Can a ball get from the tee's piece to the cup's, through open sides that meet level, and the pipe?
function reaches(pieces, pairs, from, to) {
  const index = (piece) => pieces.indexOf(piece);
  const links = pieces.map(() => []);
  for (const pair of pairs) {
    if (pair.open && pair.level) {
      links[pair.a].push(pair.b);
      links[pair.b].push(pair.a);
    }
  }
  const ins = pieces.filter((piece) => piece.kind === "pipe-in");
  const outs = pieces.filter((piece) => piece.kind === "pipe-out");
  if (ins.length === 1 && outs.length === 1) links[index(ins[0])].push(index(outs[0]));
  const seen = new Set([index(from)]);
  const queue = [index(from)];
  while (queue.length) {
    const at = queue.shift();
    if (at === index(to)) return true;
    for (const next of links[at]) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

// "Fix it for me": walk out from the tee, and set each piece it reaches to the level that meets the piece it came
// from, where one exists. Pieces it cannot reach keep their levels. Returns a new course.
export function levelCourse(course) {
  const pieces = cleanCourse(course).pieces.map(pieceOf);
  const tee = pieces.find((piece) => piece.kind === "tee");
  if (!tee) return { pieces: pieces.map(pieceToRow) };
  const at = new Map(pieces.map((piece) => [`${piece.c},${piece.r}`, piece]));
  const done = new Set([tee]);
  const queue = [tee];
  while (queue.length) {
    const piece = queue.shift();
    for (const dir of opensOf(piece)) {
      const next = at.get(`${piece.c + STEP[dir].c},${piece.r + STEP[dir].r}`);
      if (!next || done.has(next) || !opensOf(next).includes(OPPOSITE[dir])) continue;
      const side = sideOf(piece.c, piece.r, dir);
      const mine = padOf(piece, 0);
      // The level nearest its own that meets this side, if any.
      const options = [];
      for (let level = 0; level <= topLevel(next.kind); level++) {
        if (levelAlong(mine, padOf({ ...next, level }, 1), side)) options.push(level);
      }
      if (options.length) next.level = options.sort((a, b) => Math.abs(a - next.level) - Math.abs(b - next.level))[0];
      done.add(next);
      queue.push(next);
    }
    // A pipe's exit carries on from wherever it is: nothing to match.
    if (piece.kind === "pipe-in") {
      const out = pieces.find((p) => p.kind === "pipe-out");
      if (out && !done.has(out)) {
        done.add(out);
        queue.push(out);
      }
    }
  }
  return { pieces: pieces.map(pieceToRow) };
}

// --- A course as a playable hole -------------------------------------------------------------------------------

const round2 = (value) => Math.round(value * 100) / 100;
const along = (piece, metres) => {
  const { x, z } = plotCentre(piece.c, piece.r);
  const f = VEC[playOf(piece)];
  return { x: x + f.x * metres, z: z + f.z * metres };
};

// The obstacles a course can hold: each on a piece's turf, clear of its edges, the tee, the cup, the pipe and the
// water. Positions in metres from the middle of the grid. Anything that is not is dropped.
export function cleanCourseObstacles(list, course, types, max) {
  if (!Array.isArray(list)) return [];
  const hole = courseHole(course, [], { partial: true });
  if (!hole) return [];
  const shape = courseOf(hole);
  const keep = [];
  for (const obs of list) {
    if (keep.length >= max) break;
    if (!obs || !types.has(obs.type) || !Number.isFinite(obs.x) || !Number.isFinite(obs.z)) continue;
    const x = Math.round(obs.x * 4) / 4;
    const z = Math.round(obs.z * 4) / 4;
    const gx = x - hole.offset.x;
    const gz = z - hole.offset.z;
    const radius = obstacleRadius(obs.type);
    if (!onCourse(shape, gx, gz, radius + 0.15)) continue;
    const near = (p, room) => Boolean(p) && (gx - p.x) * (gx - p.x) + (gz - p.z) * (gz - p.z) < room * room;
    if (near(hole.tee, radius + 1.1) || near(hole.cup, radius + 1.1)) continue;
    if (hole.pipes.some((pipe) => near(pipe.in, radius + 0.9) || near(pipe.out, radius + 0.9))) continue;
    if (hole.water.some((w) => Math.abs(gx - w.x) < w.w / 2 + radius && Math.abs(gz - w.z) < w.d / 2 + radius)) continue;
    keep.push({
      id: `obs-${keep.length}`,
      type: obs.type,
      x,
      z,
      speed: Math.max(0.2, Math.min(4, Number(obs.speed) || 1.2)),
      // Kept whenever it is given (north is a turn too); missing, the obstacle follows its piece's way of play.
      ...(TURNABLE.has(obs.type) && isTurn(obs.turn) ? { turn: obs.turn } : {}),
    });
  }
  return keep;
}

// The hole a course makes, in the generator's shaped-hole format, centred on the middle of the pieces it uses as
// generated holes are. Null for a course without a tee and a cup. `obstacles` are in grid metres (as stored).
//   { width, length, pads, walls, water, blocks, pipes, obstacles, tee, cup, offCourse, offset }
//   offset: where the grid's middle ended up, to turn grid metres into the hole's (x - offset.x)
//   With { partial: true }, a course still being built (no tee or no cup yet) gives its turf too, with tee or cup
//   null: the builder places obstacles on the pieces there are, whatever is still missing.
export function courseHole(course, obstacles, { partial = false } = {}) {
  const pieces = cleanCourse(course).pieces.map(pieceOf);
  const tee = pieces.find((piece) => piece.kind === "tee");
  const cupPiece = pieces.find((piece) => PIECE[piece.kind].cup);
  if (!pieces.length || (!partial && (!tee || !cupPiece))) return null;
  const pads = pieces.map(padOf);
  const minX = Math.min(...pads.map((p) => p.x - PLOT / 2));
  const maxX = Math.max(...pads.map((p) => p.x + PLOT / 2));
  const minZ = Math.min(...pads.map((p) => p.z - PLOT / 2));
  const maxZ = Math.max(...pads.map((p) => p.z + PLOT / 2));
  const offset = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
  const shift = (p) => ({ x: round2(p.x - offset.x), z: round2(p.z - offset.z) });

  // Where two pieces touch but the ball is not meant to roll from one to the other, and the turf would otherwise
  // run on at the same height, a board goes along the side. (Where they meet at different heights, the course
  // already has a retaining wall there.)
  const walls = [];
  for (const pair of neighbours(pieces, pads)) {
    if (pair.open || !pair.level) continue;
    const a = shift({ x: pair.side.x1, z: pair.side.z1 });
    const b = shift({ x: pair.side.x2, z: pair.side.z2 });
    walls.push({ x1: a.x, z1: a.z, x2: b.x, z2: b.z });
  }

  // The tee a little way in from its back; the cup a little way short of the green's far end, or on its island.
  const teeAt = tee ? shift(along(tee, -1.1)) : null;
  const water = [];
  let cupAt;
  if (!cupPiece) {
    cupAt = null;
  } else if (cupPiece.kind === "island") {
    cupAt = shift(along(cupPiece, 0.6));
    // Water either side of the way in and behind, as the generator's island green (src/game/beats.js) has it.
    const f = VEC[playOf(cupPiece)];
    const across = f.x === 0;
    const pond = (u, v, w, d) => {
      const centre = shift(along(cupPiece, v));
      const side = VEC[turned(playOf(cupPiece), 1)];
      return { x: round2(centre.x + side.x * u), z: round2(centre.z + side.z * u), w: across ? w : d, d: across ? d : w };
    };
    water.push(pond(-1.9, 0.2, 1.5, 2.8), pond(1.9, 0.2, 1.5, 2.8), pond(0, 2.05, 2.5, 1.2));
  } else {
    cupAt = shift(along(cupPiece, 1.1));
  }

  const pipes = [];
  const mouth = pieces.find((piece) => piece.kind === "pipe-in");
  const exit = pieces.find((piece) => piece.kind === "pipe-out");
  if (mouth && exit) {
    pipes.push({ in: shift(plotCentre(mouth.c, mouth.r)), out: shift(plotCentre(exit.c, exit.r)), dir: VEC[playOf(exit)], delay: 40 });
  }

  // The plots between the pieces, inside their bounds: garden ground for the drawing.
  const used = new Set(pieces.map((piece) => `${piece.c},${piece.r}`));
  const offCourse = [];
  for (let c = 0; c < GRID.cols; c++) {
    for (let r = 0; r < GRID.rows; r++) {
      const centre = plotCentre(c, r);
      if (used.has(`${c},${r}`) || centre.x < minX || centre.x > maxX || centre.z < minZ || centre.z > maxZ) continue;
      offCourse.push({ ...shift(centre), w: PLOT, d: PLOT });
    }
  }

  // Obstacles face the way of play on their piece: a windmill's tunnel runs along it, a bumper slides across it.
  const placed = (obstacles || []).map((obs) => {
    const plot = plotAt(obs.x, obs.z);
    const piece = plot && pieces.find((p) => p.c === plot.c && p.r === plot.r);
    // Its own turn if it has one; otherwise it faces the way of play on its piece (courses made before obstacles
    // could be turned, 2026-11-17, keep playing as they did).
    const turn = isTurn(obs.turn) ? obs.turn : piece ? turnOfPiece(piece) : 0;
    return { ...obs, ...shift(obs), ...facingOf(obs, turn) };
  });

  return {
    width: maxX - minX,
    length: maxZ - minZ,
    pads: pads.map((pad) => ({ ...pad, ...shift(pad) })),
    walls,
    water,
    blocks: [],
    pipes,
    obstacles: placed,
    tee: teeAt,
    cup: cupAt,
    offCourse,
    offset,
  };
}
