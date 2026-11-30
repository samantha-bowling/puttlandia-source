// The hole engine's safety stop.

import { PHYS } from "./physics";

// The safety stop (owner, 2026-11-25; review G1): a ball still rolling after this many ticks (30 seconds) is brought
// to rest where it is, and the stroke stands. A few booked holes have a pipe whose exit sends the ball dead square at
// an obstacle in front of a wall, and the obstacle's least kick keeps it bouncing for ever. The robot gives up on a
// shot at 1,500 ticks (src/game/caddie.js), so nothing it rated rolls this long; the physics is not touched (rule 4):
// the engine only empties the ball's speed and lets the physics' own stop settle it on the next tick.
export const ROLL_LIMIT_TICKS = 1800;

// Empty a rolling ball's speed so the physics' next step stops it (and settles it out of a windmill's tunnel, as any
// stop does). A ball in a pipe or in the air is left to come out or land first; the count keeps running, so it stops
// on the first tick it can. Taken out on its own so the stop can be tested without a renderer.
export function safetyStop(world) {
  const { ball } = world;
  if (!world.moving || world.sunk || ball.pipe || ball.air > 0) return false;
  // Over the cup: slowed to a crawl instead, so the physics' own cup check drops it in next tick rather than leaving it
  // at rest on the hole (fix review of 2026-11-25).
  const cup = world.hole?.cup;
  if (cup && (ball.x - cup.x) ** 2 + (ball.z - cup.z) ** 2 < PHYS.cupRadius * PHYS.cupRadius) {
    const speed = Math.hypot(ball.vx, ball.vz) || 1;
    const crawl = PHYS.stopSpeed * 2;
    ball.vx = (ball.vx / speed) * crawl;
    ball.vz = (ball.vz / speed) * crawl;
    if (!ball.vx && !ball.vz) ball.vx = crawl;
    return true;
  }
  ball.vx = 0;
  ball.vz = 0;
  ball.creep = PHYS.creepTicks;
  return true;
}
