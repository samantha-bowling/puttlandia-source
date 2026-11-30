// The hole's cinematic moments, as rules (docs/cinema.md): which moment a putt earns, and where the camera goes for it.
// Pure: no three.js, nothing drawn. The hole engine's moments (src/game/hole/moments.js) asks these and plays the
// answer through the camera's shot (src/game/shot.js). Drawing only: nothing here changes where a ball goes
// (AGENTS.md, rule 4). The forecast steps a COPY of the world, as the ace's look-ahead does.
import { PHYS, stepWorld } from "../physics";
import { ROLL_LIMIT_TICKS, safetyStop } from "../safety-stop";

// A near miss is a ball whose centre passes within this of the cup's centre without dropping, on the ground: the cup's
// rim plus half a ball (a ball's radius), so its edge has to reach the lip.
export const LIP_REACH = PHYS.cupRadius + PHYS.ballRadius;
// A putt has to start at least this far from the cup to earn a lip-out or the stakes (owner, 2026-11-27: so a tap-in
// that rattles round never triggers one).
export const MIN_PUTT_DISTANCE = 1.5;
// How long before the closest approach the lip-out's push-in starts, in ticks (half a second).
export const LIP_LEAD_TICKS = 30;
// A lip-out goes by the cup: the ball is still rolling this many ticks after its closest pass.
export const LIP_PAST_TICKS = 10;

const dist = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));

// THE LOOKAHEAD the game uses (review of 2026-11-27: never a whole roll inside the input handler). A copy of the world,
// taken as the putt is struck, runs `lead` ticks ahead of the real ball, one step per real tick after the first few:
// the same cost as the ball itself. It notices, ahead of time, the ball dropping and a near pass that rolls on (a
// lip-out). `copy` is a copy (src/game/caddie.js cloneWorld); it is stepped, the world never.
//   lead     ticks it runs ahead (45 for a lip-out, which needs 30 of warning; a championship's stakes ask for more)
//   ahead    the copy's tick, counted from the strike
//   sinkTick the tick it drops (-1 until then), `lip` the confirmed near pass ({ tick, d, x, z }) or null
export function createLookahead(copy, cup, { lead = 45 } = {}) {
  let tick = 0;
  let rolling = 0;
  let done = !copy.moving || copy.sunk;
  let sinkTick = -1;
  let near = null;
  let lip = null;
  function step() {
    if (done) return;
    rolling += 1;
    if (rolling >= ROLL_LIMIT_TICKS) safetyStop(copy);
    stepWorld(copy);
    tick += 1;
    if (copy.sunk) {
      sinkTick = tick;
      done = true;
      return;
    }
    const { ball } = copy;
    if (!ball.pipe && !(ball.air > 0)) {
      const d = dist(ball.x, ball.z, cup.x, cup.z);
      if (d <= LIP_REACH && (!near || d < near.d)) near = { tick, d, x: ball.x, z: ball.z };
    }
    // Still rolling a moment after its closest pass: it went by.
    if (near && !lip && tick - near.tick >= LIP_PAST_TICKS) lip = near;
    if (!copy.moving) done = true;
  }
  for (let i = 0; i < lead; i++) step();
  return {
    advance: step,
    get ahead() {
      return tick;
    },
    get sinkTick() {
      return sinkTick;
    },
    get lip() {
      return lip;
    },
    get done() {
      return done;
    },
  };
}

// The whole roll at once, for tests and tools only (the game uses the lookahead above): whether it drops and when, its
// closest pass by the cup on the ground, where it is at each tick, and the pipes it goes into.
export function forecast(copy, cup, { limit = ROLL_LIMIT_TICKS + 5 } = {}) {
  const path = [{ x: copy.ball.x, z: copy.ball.z }];
  const pipes = [];
  let closest = { tick: 0, d: dist(copy.ball.x, copy.ball.z, cup.x, cup.z), x: copy.ball.x, z: copy.ball.z };
  let sinkTick = -1;
  let rolling = 0;
  for (let tick = 1; tick <= limit && copy.moving && !copy.sunk; tick++) {
    rolling += 1;
    if (rolling >= ROLL_LIMIT_TICKS) safetyStop(copy);
    const events = stepWorld(copy) || [];
    for (const event of events) if (event.type === "pipe-in") pipes.push({ tick, pipe: event.pipe });
    path.push({ x: copy.ball.x, z: copy.ball.z });
    if (copy.sunk) {
      sinkTick = tick;
      break;
    }
    if (!copy.ball.pipe && !(copy.ball.air > 0)) {
      const d = dist(copy.ball.x, copy.ball.z, cup.x, cup.z);
      if (d < closest.d) closest = { tick, d, x: copy.ball.x, z: copy.ball.z };
    }
  }
  return { sinks: sinkTick >= 0, sinkTick, closest, path, pipes, ticks: path.length - 1 };
}

// Whether a putt struck from here can earn a lip-out or the stakes at all: if not, nothing is looked ahead.
export function mayEarn(from, cup) {
  return dist(from.x, from.z, cup.x, cup.z) >= MIN_PUTT_DISTANCE;
}

// A lip-out: the putt grazes the cup without dropping, struck from far enough out.
export function isLipOut(cast, from, cup) {
  if (!cast || cast.sinks) return false;
  if (dist(from.x, from.z, cup.x, cup.z) < MIN_PUTT_DISTANCE) return false;
  // It goes by: still rolling a moment after its closest pass. A ball that dies short of the cup is not a lip-out.
  return cast.closest.d <= LIP_REACH && cast.closest.tick > 0 && cast.ticks - cast.closest.tick >= LIP_PAST_TICKS;
}

// The championship's stakes: on a championship, a stroke that would win the ball if it drops (the card at or under
// par), heading for the cup (it drops, or grazes it), struck from far enough out.
export function isStakes(cast, from, cup, { boss = false, card = Infinity, par = 0 } = {}) {
  if (!boss || !cast || card > par) return false;
  if (dist(from.x, from.z, cup.x, cup.z) < MIN_PUTT_DISTANCE) return false;
  return cast.sinks || cast.closest.d <= LIP_REACH;
}

// A birdie (or better) that is not an ace and not a championship's own parade.
export function isBirdie({ strokes, card, par, given = false, parade = false }) {
  return !given && !parade && strokes > 1 && card < par;
}

// --- Where the camera goes --------------------------------------------------------------------------------------
// Poses are { eye, look } as plain { x, y, z }; `floor(x, z)` is the turf's height there.

function unit(dx, dz, fallback = { x: 0, z: -1 }) {
  const length = Math.sqrt(dx * dx + dz * dz);
  return length < 1e-6 ? fallback : { x: dx / length, z: dz / length };
}

// The lip-out: low behind the ball at its closest pass, on the line to the cup (about 1.3 up, 4 back: a little wider
// than the storyboard's 1 and 3, so a phone keeps the ball and the cup in frame), looking at the cup.
export function lipOutPose(from, near, cup, floor) {
  const d = unit(cup.x - from.x, cup.z - from.z);
  const y = floor(near.x, near.z);
  return {
    eye: { x: near.x - d.x * 4, y: y + 1.3, z: near.z - d.z * 4 },
    look: { x: cup.x, y: floor(cup.x, cup.z) + 0.1, z: cup.z },
  };
}

// The birdie's settle: a low three-quarter shot of the cup, about 1.6 up and 5.5 off, from the side the camera is on,
// looking up at the flag's middle so the flag stands whole in the frame (checked in the browser, 2026-11-27).
export function birdiePose(cup, camera, floor) {
  const d = unit(camera.x - cup.x, camera.z - cup.z, { x: 0, z: 1 });
  // A quarter-turn round from straight on, so the flag stands in three-quarter view.
  const side = { x: d.x * 0.92 - d.z * 0.38, z: d.z * 0.92 + d.x * 0.38 };
  const y = floor(cup.x, cup.z);
  return {
    eye: { x: cup.x + side.x * 5.5, y: y + 1.6, z: cup.z + side.z * 5.5 },
    look: { x: cup.x, y: y + 1.9, z: cup.z },
  };
}

// The pipe's exit: about 7 past the exit along the way the ball comes out, 5 up, looking back at the mouth.
export function pipeExitPose(pipe, floor) {
  const out = pipe.out;
  const d = unit(pipe.dir.x, pipe.dir.z);
  const y = floor(out.x, out.z);
  return {
    eye: { x: out.x + d.x * 7, y: y + 5, z: out.z + d.z * 7 },
    look: { x: out.x, y: y + 0.3, z: out.z },
  };
}

// The stakes: first low behind the ball (about 1.5 up, 5 back, on the line to the cup), then drifting to a low side
// angle on the cup. Returns { via, to }: the shot curves from wherever the camera is, through `via`, to `to`.
export function stakesPoses(from, cup, floor) {
  const d = unit(cup.x - from.x, cup.z - from.z);
  const yBall = floor(from.x, from.z);
  const yCup = floor(cup.x, cup.z);
  const side = { x: -d.z, z: d.x };
  return {
    via: { eye: { x: from.x - d.x * 5, y: yBall + 1.5, z: from.z - d.z * 5 }, look: { x: cup.x, y: yCup + 0.2, z: cup.z } },
    to: { eye: { x: cup.x + side.x * 4 - d.x * 2.5, y: yCup + 1.1, z: cup.z + side.z * 4 - d.z * 2.5 }, look: { x: cup.x, y: yCup + 0.1, z: cup.z } },
  };
}

// Whether a point on the course is on screen, from its projected position (x, y, z in normalised device coordinates).
export function onScreen(ndc, margin = 0.9) {
  return ndc.z < 1 && Math.abs(ndc.x) <= margin && Math.abs(ndc.y) <= margin;
}
