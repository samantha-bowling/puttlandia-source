import { PHYS, windmillOpen } from "@/game/physics";
import { isOn } from "@/game/mechanisms";

// What the survey permits show on a hole (docs/rpg-design.md 7.2, milestone 3 step 3.3). PURE, and only ever handed a
// copy of the world (src/lib/hole-aids.js, the engine's `worldCopy`), so nothing here can change where a ball goes.
// Each is capped at what a careful golfer could work out by looking: never the way to the cup.

// The Spirit Level (owner, 2026-11-20, decision 2 of the mobile review's close-out: option B): a straight line from the
// ball along the aim to the first wall it meets, marked `bank: true`. Geometry only, from the hole's walls as they stand
// on the copy: the lane's sides, its interior walls (a timed one while it is up), its planters and a shaped hole's
// edges, each met where the ball's own edge would touch it. Nothing is rolled, so the line is the same at every power
// and shows neither how far a putt goes nor how the green breaks: it is never a power gauge (the earlier rolled line
// was, finding 1 of the review of 2026-11-19). Ponds and obstacles are things a golfer can see, and the line passes
// over them.
// The no-line zone round the cup stays ("never the way to the cup"): a line that would pass within CUP_WIDE of the cup
// anywhere on its way to the wall, or a ball already that close, shows nothing.
const CUP_WIDE = 3.5; // no line passing this close to the cup
const SPACING = 0.42; // metres between dots, so a long line reads as evenly as a short one
const MOST_POINTS = 110; // under the aim guide's own cap (src/lib/hole-aids.js)
const STEP = 0.05; // metres between the march's samples; the touch is then found to a millimetre
const LEAST_LINE = 0.3; // a wall closer than this along the aim is no line

// Whether a ball centred at (x, z) touches a wall of the copy: the same reaches the physics keeps the ball out by.
function touches(world, x, z) {
  const { hole } = world;
  const halfW = hole.width / 2 - PHYS.wallInset;
  const halfL = hole.length / 2 - PHYS.wallInset;
  if (x < -halfW || x > halfW || z < -halfL || z > halfL) return true;
  const near = (wall) => {
    let along = wall.len2 > 0 ? ((x - wall.ax) * wall.ex + (z - wall.az) * wall.ez) / wall.len2 : 0;
    along = along < 0 ? 0 : along > 1 ? 1 : along;
    const dx = x - (wall.ax + wall.ex * along);
    const dz = z - (wall.az + wall.ez * along);
    return dx * dx + dz * dz < wall.reach * wall.reach;
  };
  if ((world.edges || []).some(near)) return true;
  if ((world.walls || []).some((wall) => !(wall.timed && !isOn(wall.timed, world.time)) && near(wall))) return true;
  const r = PHYS.ballRadius;
  return (world.blocks || []).some((block) => {
    const qx = x < block.minX ? block.minX : x > block.maxX ? block.maxX : x;
    const qz = z < block.minZ ? block.minZ : z > block.maxZ ? block.maxZ : z;
    return (x - qx) * (x - qx) + (z - qz) * (z - qz) < r * r;
  });
}

// How close the segment from `a` to `b` passes to `p`.
function segmentMiss(a, b, p) {
  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const len2 = ex * ex + ez * ez;
  let along = len2 > 0 ? ((p.x - a.x) * ex + (p.z - a.z) * ez) / len2 : 0;
  along = along < 0 ? 0 : along > 1 ? 1 : along;
  return Math.hypot(a.x + ex * along - p.x, a.z + ez * along - p.z);
}

// How far along the aim from `start` the ball first touches a wall, or null if it never does in `most` metres.
function firstWall(world, start, dx, dz, most) {
  if (touches(world, start.x, start.z)) return 0;
  let free = 0;
  for (let along = STEP; along <= most; along += STEP) {
    if (!touches(world, start.x + dx * along, start.z + dz * along)) {
      free = along;
      continue;
    }
    let hit = along;
    for (let i = 0; i < 12; i++) {
      const mid = (free + hit) / 2;
      if (touches(world, start.x + dx * mid, start.z + dz * mid)) hit = mid;
      else free = mid;
    }
    return free;
  }
  return null;
}

export function spiritLevelGuide(world, { angle, power }) {
  if (!world?.ball || !world.hole || !(power > 0.04) || !Number.isFinite(angle)) return null;
  const dx = Math.sin(angle);
  const dz = Math.cos(angle);
  const start = { x: world.ball.x, z: world.ball.z };
  const most = Math.hypot(world.hole.width, world.hole.length) + 1;
  const length = firstWall(world, start, dx, dz, most);
  if (length === null || length < LEAST_LINE) return null;
  const bank = { x: start.x + dx * length, z: start.z + dz * length };
  const cup = world.hole.cup;
  if (cup && segmentMiss(start, bank, cup) < CUP_WIDE) return null;
  const gap = Math.max(SPACING, length / (MOST_POINTS - 1)); // a very long line is spread thinner
  const points = [];
  for (let along = gap; along < length - gap / 2; along += gap) points.push({ x: start.x + dx * along, z: start.z + dz * along });
  points.push({ ...bank, bank: true });
  return points.slice(-MOST_POINTS);
}

// The Pocket Watch: how long until the next windmill's mouth or a wall that comes and goes is open, or null on a hole
// with neither. { kind: "windmill" | "gate", seconds (whole, at least 0), open (true while it is open now) }.
const TICK_SECONDS = 1 / 60;
const STEP_TIME = 0.016; // the physics' own time step (stepWorld)
const MOST_WAIT = 900;
export function watchOf(world) {
  if (!world) return null;
  let best = null;
  const consider = (kind, ticks) => {
    if (ticks === null) return;
    if (!best || ticks < best.ticks) best = { kind, ticks };
  };
  for (const obs of world.obstacles || []) {
    if (obs.type !== "windmill") continue;
    let angle = obs.bladeAngle || 0;
    let ticks = null;
    for (let n = 0; n < MOST_WAIT; n++) {
      if (windmillOpen(angle)) {
        ticks = n;
        break;
      }
      angle += 0.035 * (obs.speed || 1);
    }
    consider("windmill", ticks);
  }
  for (const wall of world.walls || []) {
    if (!wall.timed) continue;
    let ticks = null;
    for (let n = 0; n < MOST_WAIT; n++) {
      if (!isOn(wall.timed, world.time + n * STEP_TIME)) {
        ticks = n;
        break;
      }
    }
    consider("gate", ticks);
  }
  if (!best) return null;
  return { kind: best.kind, open: best.ticks === 0, seconds: Math.ceil(best.ticks * TICK_SECONDS) };
}

// The Rangefinder: the distance from the ball to the cup, in metres, to a tenth.
export function rangeOf(world) {
  const ball = world?.ball;
  const cup = world?.hole?.cup;
  if (!ball || !cup) return null;
  return Math.round(Math.hypot(cup.x - ball.x, cup.z - ball.z) * 10) / 10;
}

// The Ordnance Survey: the hole as a survey sheet, from its own data, in a box of the given size: the lane, walls,
// blocks, water, obstacles, the cup and the ball. Shapes only; no route and no line.
// The sheet is centred on the hole and, with `fit`, cut to the hole's own shape (no larger than the box), so a wide
// hole is not a strip in the middle of an empty page (R5 of the mobile review, 2026-11-20). Each label ("the cup",
// "you") is placed on the side of its mark with room, `anchor` "start" (to the right) or "end" (to the left), and kept
// inside the sheet: `labelRoom` is the most a label is allowed across.
export function surveyOf(hole, ball = hole?.tee, { width = 320, height = 520, pad = 18, fit = false, labelRoom = 96 } = {}) {
  if (!hole) return null;
  const pads = Array.isArray(hole.pads) && hole.pads.length ? hole.pads : [{ x: 0, z: 0, w: hole.width, d: hole.length }];
  const minX = Math.min(...pads.map((p) => p.x - p.w / 2));
  const maxX = Math.max(...pads.map((p) => p.x + p.w / 2));
  const minZ = Math.min(...pads.map((p) => p.z - p.d / 2));
  const maxZ = Math.max(...pads.map((p) => p.z + p.d / 2));
  const scale = Math.min((width - pad * 2) / (maxX - minX || 1), (height - pad * 2) / (maxZ - minZ || 1));
  const tall = fit ? Math.min(height, Math.ceil((maxZ - minZ) * scale + pad * 2)) : height;
  // Cut in width as well: the hole's own width, and room for each label on its cheaper side (a sheet as wide as the
  // room only where a label needs it).
  const across = (maxX - minX) * scale;
  const need = (at) => {
    if (!at) return 0;
    const mx = (at.x - minX) * scale;
    return Math.min(2 * (mx + 18 + labelRoom) - across, across + 2 * (18 + labelRoom) - 2 * mx);
  };
  const wide = fit ? Math.min(width, Math.ceil(Math.max(across + pad * 2, need(hole.cup), need(ball)))) : width;
  // The tee at the bottom of the sheet, as the player sees the hole from the tee.
  const sx = (x) => pad + (x - minX) * scale + ((wide - pad * 2) - across) / 2;
  const sy = (z) => pad + (z - minZ) * scale + ((tall - pad * 2) - (maxZ - minZ) * scale) / 2;
  const flip = (hole.tee?.z ?? 0) < (hole.cup?.z ?? 0);
  const y = (z) => (flip ? tall - sy(z) : sy(z));
  const mark = (at) => (at ? { x: sx(at.x), y: y(at.z) } : null);
  const label = (at) => {
    if (!at) return null;
    const roomRight = wide - 4 - (at.x + 14);
    const roomLeft = at.x - 14 - 4;
    const right = roomRight >= labelRoom || (roomLeft < labelRoom && roomRight >= roomLeft);
    return { x: right ? at.x + 14 : at.x - 14, y: Math.min(tall - 6, Math.max(20, at.y + 6)), anchor: right ? "start" : "end" };
  };
  const cup = mark(hole.cup);
  const you = mark(ball);
  return {
    width: wide,
    height: tall,
    pads: pads.map((p) => ({ x: sx(p.x - p.w / 2), y: Math.min(y(p.z - p.d / 2), y(p.z + p.d / 2)), w: p.w * scale, h: p.d * scale })),
    walls: (hole.walls || []).map((w) => ({ x1: sx(w.x1), y1: y(w.z1), x2: sx(w.x2), y2: y(w.z2), timed: Boolean(w.timed) })),
    blocks: (hole.blocks || []).map((b) => ({ x: sx(b.x - b.w / 2), y: Math.min(y(b.z - b.d / 2), y(b.z + b.d / 2)), w: b.w * scale, h: b.d * scale })),
    water: (hole.water || []).map((b) => ({ x: sx(b.x - b.w / 2), y: Math.min(y(b.z - b.d / 2), y(b.z + b.d / 2)), w: b.w * scale, h: b.d * scale })),
    obstacles: (hole.obstacles || []).map((o) => ({ type: o.type, x: sx(o.x), y: y(o.z) })),
    cup,
    ball: you,
    labels: { cup: label(cup), ball: label(you) },
    scale,
  };
}
