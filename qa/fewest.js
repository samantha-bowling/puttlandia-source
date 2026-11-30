// The fewest strokes a hole can be done in, found by brute force, banks and flukes included. Too slow for a
// phone, so it is a checking tool: qa/holes.qa.js, qa/courses.qa.js and tests/composer.test.js use it to make
// sure par never hides an obvious short cut.
import { cloneWorld, roll, routeCost, surveyHole } from "@/game/caddie";
import { PHYS, createWorld } from "@/game/physics";

// Brute force: try every direction (3 degrees apart) at eight strengths, keep the five best lies, and
//    repeat. Finds the fewest strokes the hole can possibly be done in, banks and flukes included.
export function fewestStrokes(hole, maxDepth = 3) {
  const survey = surveyHole(hole);
  let frontier = [createWorld(hole)];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const lies = [];
    for (const start of frontier) {
      for (let a = 0; a < 120; a++) {
        const angle = (a * 3 * Math.PI) / 180;
        for (let p = 1; p <= 8; p++) {
          const world = cloneWorld(start);
          const speed = (PHYS.maxPuttSpeed * p) / 8;
          roll(world, Math.sin(angle) * speed, Math.cos(angle) * speed);
          if (world.sunk) return depth;
          lies.push({ world, cost: routeCost(survey, world.ball.x, world.ball.z) + (world.penalties - start.penalties) * 1000 });
        }
      }
    }
    lies.sort((a, b) => a.cost - b.cost);
    frontier = [];
    const seen = new Set();
    for (const lie of lies) {
      const key = `${Math.round(lie.world.ball.x * 2)}:${Math.round(lie.world.ball.z * 2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      frontier.push(lie.world);
      if (frontier.length === 5) break;
    }
  }
  return maxDepth + 1;
}

