// Nothing that stands sits on a drawn path (owner, 2026-11-25; docs/province-continuity.md 27): every solid prop and
// folly keeps off every way a district draws (its shore path, the ways in from its gates, its streets and the paths
// out to its greens), give or take half a metre at a ragged edge. A few stand there on purpose and are named.
import { describe, expect, it } from "vitest";
import { DISTRICTS, districtWays, propPosition } from "@/game/district-layout";

// On purpose, where a way ends (within 3 m of its end): signposts, the field gate at the top of Sweater Weather's
// lane up to the fold, and The Lost Property's platform, which its lane runs up to. A signpost may also stand at a
// lane's edge (into it by less than SIGN_EDGE), never out in the lane.
const MEANT = new Set(["alpine-fingerpost-d47349", "signpost-8287c3", "wooden-gate-0e001c", "platform-run-3738d0"]);
const SIGN_EDGE = 0.8;
const atEnd = (way, at) => [way.points[0], way.points[way.points.length - 1]].some(([x, z]) => Math.hypot(x - at.x, z - at.z) < 3);

const near = ([ax, az], [bx, bz], c) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(c.x - ax - dx * t, c.z - az - dz * t);
};

describe("drawn paths", () => {
  for (const district of new Map(Object.values(DISTRICTS).map((d) => [d.id, d])).values()) {
    it(`${district.id}: nothing that stands is on one`, () => {
      const ways = districtWays(district);
      const clashes = [];
      for (const prop of [...district.props, ...(district.follies || [])]) {
        if (!prop.solid) continue;
        const at = propPosition(prop);
        for (const way of ways) {
          if (MEANT.has(prop.asset) && atEnd(way, at)) continue;
          let d = Infinity;
          for (let i = 0; i + 1 < way.points.length; i++) d = Math.min(d, near(way.points[i], way.points[i + 1], at));
          const into = way.width / 2 + prop.solid - d;
          if (prop.kind === "sign" && into < SIGN_EDGE) continue;
          if (into > 0.5) clashes.push(`${prop.asset} at ${at.x},${at.z} on ${way.id}`);
        }
      }
      expect(clashes).toEqual([]);
    });
  }
});
