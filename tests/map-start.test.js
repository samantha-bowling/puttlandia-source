import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { createGround } from "@/game/overworld-ground";
import { emptyProgress } from "@/lib/world-progress";

// Where a newcomer's car starts (the read-through re-shoot, 2026-11-24): five road steps out of Puttington, as it
// always did, even with the town's fork moved nearer the gate. Started just outside the gate, the town's own card took
// the screen on a phone, and a story drive's "Drive me there" was nowhere to be seen.
describe("the car's start on the map", () => {
  it("is well out of the gate, on the way south, heading away from town", () => {
    const ground = createGround(mapOf(worldState(emptyProgress(), { now: new Date(Date.UTC(2026, 10, 24)) })));
    const { start, townGate } = ground;
    expect(Math.hypot(start.x - townGate.x, start.z - townGate.z)).toBeGreaterThan(12);
    expect(start.z).toBeGreaterThan(townGate.z);
    expect(Math.abs(start.heading)).toBeLessThan(0.5);
  });
});
