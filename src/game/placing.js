// Where a ball may be placed by hand: a referee's placing, never a change to how the ball rolls (Ministry Permits'
// Preferred Lie, docs/design/m3a-ground.md 2.2; owner, 2026-11-14). Pure: it reads the physics world (src/game/physics.js)
// and changes nothing.
//
//   placeProblem(world, to, { reach }) -> null when the ball may go to `to` = { x, z }, else why not:
//     "moving"   the ball is not at rest, or the hole is over
//     "far"      more than `reach` metres from where the ball sits
//     "water"    in a pond (any pond, even one the tide has uncovered for now)
//     "block"    in a planter
//     "obstacle" on an obstacle, or a bumper's, windmill's or zone's ground
//     "cup"      too near the cup (a placed ball is never a gimme)
//     "wall"     too near a wall or the course's edge, or the way there crosses one (so it stays on this side)
import { PHYS } from "./physics";

export const PLACE_REACH = 1;
export const PLACE_CUP_CLEAR = 1.2;

// The nearest distance from point (px, pz) to a wall segment as physics keeps it ({ ax, az, ex, ez, len2 }).
function toSegment(seg, px, pz) {
  const t = seg.len2 > 0 ? Math.max(0, Math.min(1, ((px - seg.ax) * seg.ex + (pz - seg.az) * seg.ez) / seg.len2)) : 0;
  return Math.hypot(px - (seg.ax + seg.ex * t), pz - (seg.az + seg.ez * t));
}

// Whether the straight way from a to b crosses a wall segment.
function crosses(seg, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const denom = dx * seg.ez - dz * seg.ex;
  if (Math.abs(denom) < 1e-9) return false;
  const t = ((seg.ax - a.x) * seg.ez - (seg.az - a.z) * seg.ex) / denom;
  const u = ((seg.ax - a.x) * dz - (seg.az - a.z) * dx) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

const inRect = (rect, x, z, pad) => x > rect.minX - pad && x < rect.maxX + pad && z > rect.minZ - pad && z < rect.maxZ + pad;

export function placeProblem(world, to, { reach = PLACE_REACH } = {}) {
  if (!world || world.sunk || world.moving) return "moving";
  const x = Number(to?.x);
  const z = Number(to?.z);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return "far";
  const from = { x: world.ball.x, z: world.ball.z };
  if (Math.hypot(x - from.x, z - from.z) > reach + 1e-6) return "far";
  const r = PHYS.ballRadius;
  if (world.water.some((pond) => inRect(pond, x, z, r))) return "water";
  if (world.blocks.some((block) => inRect(block, x, z, r))) return "block";
  if (world.obstacles.some((obs) => Math.hypot(x - obs.x, z - obs.z) < (obs.radius || 0.5) + r)) return "obstacle";
  const cup = world.hole.cup;
  if (Math.hypot(x - cup.x, z - cup.z) < PLACE_CUP_CLEAR) return "cup";
  for (const seg of [...world.walls, ...world.edges]) {
    if (toSegment(seg, x, z) < (seg.reach || r) + 0.02) return "wall";
    if (crosses(seg, from, { x, z })) return "wall";
  }
  return null;
}
