import { describe, expect, it } from "vitest";
import { isPlaza, nearestNode, townNetwork, townStops, wayBack } from "@/game/town-nav";

// A walker who stood off the paths (a judge at the car show's table) walks back onto them and along them to the
// stop they were bound for, rather than straight across the Green.
describe("the way back from a post", () => {
  const { nodes } = townNetwork();
  const stops = townStops().filter((s) => s.where === "loop");
  const onNode = (p) => nodes.some((n) => Math.abs(n.x - p.x) < 1e-6 && Math.abs(n.z - p.z) < 1e-6);
  // Points a few metres off the paths, out beyond the square.
  const offPaths = nodes.filter((n) => !isPlaza(n)).filter((_, i) => i % 17 === 0).map((n) => ({ x: n.x + 3, z: n.z - 2 })).filter((p) => !isPlaza(p));

  it("steps onto the nearest path first, then keeps to the paths, and ends at the stop", () => {
    expect(offPaths.length).toBeGreaterThan(3);
    for (const here of offPaths) {
      for (const stop of stops.slice(0, 4)) {
        const route = wayBack(here, stop.node);
        expect(route.length).toBeGreaterThan(0);
        const first = nearestNode(here);
        expect(route[0]).toMatchObject({ x: first.x, z: first.z });
        for (const p of route) expect(onNode(p)).toBe(true);
        expect(route.at(-1)).toMatchObject({ x: nodes[stop.node].x, z: nodes[stop.node].z });
      }
    }
  });

  it("gives no way for a stop that is not there", () => {
    expect(wayBack({ x: 0, z: 30 }, -1)).toEqual([]);
  });
});
