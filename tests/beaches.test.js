import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { BEACHES, BEACH_THINGS, createGround, inSummer } from "@/game/overworld-ground";
import { BUILT_IN_FRONTIER_IDS, emptyProgress, sanitizeProgress } from "@/lib/world-progress";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";

// The summer beaches (the owner, 2026-11-28): the Mere's by the Duck Race finish, Cinder Springs' black sand, Far
// Sound's shingle and the Moonpool's moon sand, each drawn once its water has arrived and its shore is dry land.
const groundOf = (now, everything = false) => {
  const progress = everything ? sanitizeProgress({ ...emptyProgress(), kept: { on: "2026-01-01", ids: [...BUILT_IN_FRONTIER_IDS] } }) : emptyProgress();
  return createGround(mapOf(worldState(progress, { now: new Date(`${now}T12:00:00Z`), extras: APPROVED_TERRAIN })));
};

describe("beaches", () => {
  it("are drawn only once their water has arrived and their shore is land", () => {
    expect([...groundOf("2026-11-28").beaches()].sort()).toEqual(["cinder-springs-beach", "duck-race-beach"]);
    expect([...groundOf("2027-07-10").beaches()].sort()).toEqual(["cinder-springs-beach", "duck-race-beach", "far-sound-beach"]);
    // The Moonpool's shore is the Midnight Shire's: open sea until the Shire is open.
    expect(groundOf("2028-07-10").beaches().has("moonpool-beach")).toBe(false);
    expect(groundOf("2028-07-10", true).beaches().has("moonpool-beach")).toBe(true);
  });

  it("stand their summer things on their own beaches, with ids of their own", () => {
    const ids = BEACH_THINGS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    const beaches = new Set(BEACHES.map((shore) => shore.beach || shore.id));
    for (const entry of BEACH_THINGS) expect(beaches.has(entry.spot)).toBe(true);
  });

  it("keep their things to the summer: June to August", () => {
    expect(["2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-12"].map((month) => inSummer(month))).toEqual([false, true, true, true, false, false]);
  });

  it("have nothing growing on the sand", () => {
    const ground = groundOf("2027-07-10");
    for (const prop of ground.countryProps) expect(ground.onBeach(prop.x, prop.z)).toBe(false);
  });
});
