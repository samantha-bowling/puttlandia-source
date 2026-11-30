import { describe, expect, it } from "vitest";
import { districtFor, districtObstacles, standable } from "@/game/district-layout";
import { ICE_GRIP, SKATE_BOOST, glide, iceAt } from "@/game/district-ice";

// The Winter Revels' rink is skated on (owner, 2026-11-11: "the physics can be different so the player can feel
// it"): faster than walking, and still sliding a moment after the visitor stops.
const fair = districtFor("frost-fair-2026");
const obstacles = districtObstacles(fair);
const rink = fair.features.find((f) => f.ice);

describe("skating on the ice", () => {
  it("has a rink in the middle of the winter fair, its gathering place, stood on (never water)", () => {
    expect(rink.id).toBe("green");
    expect(Math.hypot(rink.x, rink.z)).toBeLessThan(2);
    expect(standable(fair, rink, obstacles)).toBe(true);
    expect(iceAt(fair, { x: rink.x, z: rink.z })).toBe(rink);
    expect(iceAt(fair, { x: rink.x + rink.r + 1, z: rink.z })).toBe(null);
    expect(SKATE_BOOST).toBeGreaterThan(1);
  });

  it("slides on after the visitor stops, slowing, and stops by itself", () => {
    let at = { x: rink.x + 1, z: rink.z + 2 };
    let velocity = { x: 3, z: 0 };
    let travelled = 0;
    for (let frame = 0; frame < 600 && velocity; frame++) {
      const next = glide(fair, at, velocity, 1 / 60, obstacles);
      travelled += Math.hypot(next.position.x - at.x, next.position.z - at.z);
      at = next.position;
      velocity = next.velocity;
    }
    expect(velocity).toBe(null);
    expect(travelled).toBeGreaterThan(0.5);
    expect(travelled).toBeLessThan(3 / ICE_GRIP + 0.01);
    expect(iceAt(fair, at)).toBeTruthy();
    expect(standable(fair, at, obstacles)).toBe(true);
  });

  it("never slides off the ice or into anything", () => {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      let at = { x: rink.x + Math.cos(a) * 2, z: rink.z + Math.sin(a) * 2 };
      if (!standable(fair, at, obstacles)) continue;
      let velocity = { x: Math.cos(a) * 9, z: Math.sin(a) * 9 };
      for (let frame = 0; frame < 600 && velocity; frame++) ({ position: at, velocity } = glide(fair, at, velocity, 1 / 60, obstacles));
      expect(iceAt(fair, at), `bearing ${k}`).toBeTruthy();
      expect(standable(fair, at, obstacles), `bearing ${k}`).toBe(true);
    }
  });

  it("does nothing off the ice", () => {
    const off = { x: rink.x + rink.r + 3, z: rink.z };
    expect(glide(fair, off, { x: 2, z: 0 }, 1 / 60, obstacles)).toEqual({ position: off, velocity: null });
  });
});
