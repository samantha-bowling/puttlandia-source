// Part of the hole engine (src/game/engine.js). Pure: no three.js, no screen.
//
// THE REPLAY AND THE GHOST BALL (docs/cinema.md, moments 2 and 3). Both are the physics played again on a COPY of the
// world, never the world the ball rolls in (AGENTS.md, rule 4):
//
// - A replay is the last stroke, struck again on the copy of the world taken just before it was struck
//   (`playStroke`). The physics is deterministic, so the copy rolls exactly as the live ball did, tick for tick
//   (tests/cinema-replay.test.js holds it). Nothing is stored: the copy is gone when the hole is.
// - A ghost is a whole round played again from a fresh world (`rebuildGhost`): each stroke's speed, direction and the
//   tick it was struck on (counted from the moment the hole was made), with the hole's windmills and bumpers stepped
//   through the waits between strokes, so every stroke meets them as it did. The round is stored in the save
//   (src/lib/ghosts.js) and drawn in step with the player's own strokes. A rebuilt round that does not end where it was
//   recorded (the hole changed, or something moved the ball outside the physics) is thrown away.
//
// The engine's safety stop (src/game/safety-stop.js) is played exactly as the engine plays it, so a long roll replays
// to the same rest.
import { ballHeight, createWorld, puttWorld, stepWorld } from "../physics";
import { ROLL_LIMIT_TICKS, safetyStop } from "../safety-stop";
import { hashString } from "../rng";
import { GHOST_MAX_SHOTS, GHOST_MAX_TICK } from "@/lib/ghosts";

export { GHOST_MAX_SHOTS, GHOST_MAX_TICK };

// The owner's rule for which sinks offer "Watch it again" (2026-11-27, decision 4): it rolled at least this far (in the
// course's own units, as the lip-out's 1.5), came off a wall, or went through the hole's hero. Aces always do.
export const REPLAY_MIN_ROLL = 6;
// A stroke longer than this is not kept for a replay (it would be a minute of film).
export const REPLAY_MAX_TICKS = ROLL_LIMIT_TICKS + 10;

// One tick of a struck world, exactly as the engine's tick plays it: the safety stop first (counted from the strike),
// then the physics. `createRoll(world)` keeps the count; `step()` returns the tick's events.
export function createRoll(world) {
  let rolling = 0;
  return {
    step() {
      if (world.moving) {
        rolling += 1;
        if (rolling >= ROLL_LIMIT_TICKS) safetyStop(world);
      } else rolling = 0;
      return stepWorld(world) || [];
    },
  };
}

// The ball as drawn: where it is, how high off the turf, and whether it is out of sight in a pipe.
export const ballFrame = (world) => ({ x: world.ball.x, z: world.ball.z, y: ballHeight(world), hidden: Boolean(world.ball.pipe) });

// Steps a world that has just been struck until the ball comes to rest or drops, and returns every tick's ball
// (`ballFrame`). `stats` says what the stroke did: how far it rolled (the pipe's jump not counted), walls met, obstacles
// hit, pipes entered, launches off a ramp or loop, and whether it dropped.
export function rollOut(world, { limit = REPLAY_MAX_TICKS } = {}) {
  const frames = [];
  const stats = { rolled: 0, walls: 0, hits: 0, pipes: 0, launches: 0, water: 0, sunk: false, ticks: 0 };
  const roll = createRoll(world);
  let last = ballFrame(world);
  for (let tick = 1; tick <= limit && world.moving && !world.sunk; tick++) {
    for (const event of roll.step()) {
      if (event.type === "wall") stats.walls += 1;
      else if (event.type === "hit") stats.hits += 1;
      else if (event.type === "pipe-in") stats.pipes += 1;
      else if (event.type === "launch") stats.launches += 1;
      else if (event.type === "water") stats.water += 1;
    }
    const frame = ballFrame(world);
    // A ball in a pipe, or coming out of one, jumps: that is not rolling.
    if (!frame.hidden && !last.hidden) stats.rolled += Math.hypot(frame.x - last.x, frame.z - last.z);
    last = frame;
    frames.push(frame);
    stats.ticks = tick;
    if (world.sunk) stats.sunk = true;
  }
  return { frames, stats };
}

// The last stroke played again: `before` is a copy of the world taken just before the stroke (engine.js), copied once
// more here so a replay can be played any number of times. Returns null when the stroke would not be taken.
export function playStroke(before, vx, vz, copyWorld) {
  const world = copyWorld(before);
  if (!puttWorld(world, vx, vz)) return null;
  return { world, ...rollOut(world) };
}

// Whether a sink offers "Watch it again": an ace always; otherwise a long roll, a wall, or through the hero (a pipe or
// tunnel, a launch off a ramp or loop, or a hit on one of its moving parts, on a hole that has a hero).
export function replayWorthy(stats, { ace = false, hero = false } = {}) {
  if (!stats?.sunk) return false;
  if (ace) return true;
  if (stats.rolled >= REPLAY_MIN_ROLL || stats.walls > 0) return true;
  return Boolean(hero) && (stats.pipes > 0 || stats.launches > 0 || stats.hits > 0);
}

// The hole's layout, as a short key kept with its ghost (src/lib/ghosts.js `h`): the same seed can make another layout
// (a world hole's tier, a new generator version), and a round of the old one is no score to beat on the new one. The
// whole hole is read, so anything that could change how a ball rolls changes the key.
export function layoutOf(hole) {
  try {
    return hashString(JSON.stringify(hole)).toString(36);
  } catch {
    return "";
  }
}

// How many ticks of waiting a slice of the rebuild steps before it hands the frame back (`rebuildGhostSteps`): well
// under a frame's worth of time on a phone.
export const REBUILD_SLICE = 2500;

// A whole round played again from a fresh world, in slices: a generator that yields after every REBUILD_SLICE ticks of
// waiting and returns what `rebuildGhost` returns. The engine runs it a slice a frame (docs/cinema.md, moment 3), so a
// ghost struck late in a long visit never holds up the screen.
export function* rebuildGhostSteps(hole, shots) {
  if (!Array.isArray(shots) || !shots.length || shots.length > GHOST_MAX_SHOTS) return null;
  const world = createWorld(hole);
  let ticks = 0;
  let slice = 0;
  const strokes = [];
  for (const shot of shots) {
    const [at, vx, vz] = shot;
    if (!Number.isInteger(at) || at < ticks || at > GHOST_MAX_TICK) return null;
    // The wait before the stroke: the hole keeps time (windmills, bumpers, timed walls) with the ball at rest.
    while (ticks < at) {
      stepWorld(world);
      ticks += 1;
      if (++slice >= REBUILD_SLICE) {
        slice = 0;
        yield ticks;
      }
    }
    if (world.moving || world.sunk) return null;
    const from = { x: world.ball.x, z: world.ball.z };
    if (!puttWorld(world, vx, vz)) return null;
    const { frames } = rollOut(world);
    ticks += frames.length;
    strokes.push({ from, frames, rest: { x: world.ball.x, z: world.ball.z, sunk: world.sunk } });
    if (world.sunk) break;
    yield ticks;
  }
  if (strokes.length !== shots.length) return null;
  return { strokes, sunk: world.sunk };
}

// A whole round played again from a fresh world, all at once: `shots` is [[tick, vx, vz], ...], each tick counted from
// the hole being made (strictly rising). Returns { strokes: [{ from, frames, rest }], sunk } or null when the round
// cannot be played (a stroke struck while the ball still rolled, a stroke the physics refuses, a tick out of range).
export function rebuildGhost(hole, shots) {
  const steps = rebuildGhostSteps(hole, shots);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

// Where a recorded round ended, to the centimetre: kept with the ghost so a rebuild that ends anywhere else is known to
// be another hole (or a round something moved by hand) and is not drawn.
export const restKey = (rest) => `${Math.round(rest.x * 100)},${Math.round(rest.z * 100)}`;
