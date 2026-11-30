import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { createGround } from "@/game/overworld-ground";
import { emptyProgress } from "@/lib/world-progress";
import { BOAT_CLEAR, afloatAt, dockNear, docksOf, joinedByWater, waterRoute } from "@/game/overworld/boat";
import { boatMended, dockName } from "@/rpg/ui/Boating";

// Boating (the owner, 2026-11-23): the Far Rower's boat on the nation's waters. The waters' side: the docks, where a
// boat lies, and the way by water between them.

const ground = createGround(mapOf(worldState(emptyProgress(), { now: new Date(Date.UTC(2026, 10, 23)) })));
const docks = docksOf(ground);
const home = docks.find((d) => d.id === "mere-jetty");
const length = (route) => route.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - route[i - 1].x, p.z - route[i - 1].z) : 0), 0);

describe("the docks", () => {
  it("are every water stop but the bridges: the jetty, the banks, and a landing on each water with no fishing yet", () => {
    const ids = docks.map((d) => d.id);
    expect(ids).toContain("mere-jetty");
    expect(ids).toContain("duckway-bank-lower");
    for (const water of ["cinder-springs", "cinder-run", "tumbleweed-wash", "buttermilk-creek"]) expect(ids).toContain(`${water}-landing`);
    expect(docks.some((d) => d.kind === "bridge")).toBe(false);
  });

  it("each have a berth with water under it, and the berth is where a boat comes alongside", () => {
    for (const dock of docks.filter((d) => d.id !== "duckway-bank-upper")) {
      expect(afloatAt(ground, dock.berth.x, dock.berth.z), dock.id).toBe(true);
      expect(dockNear(ground, dock.berth.x, dock.berth.z)?.id, dock.id).toBe(dock.id);
    }
  });
});

describe("the way by water", () => {
  it("joins the Mere's jetty to every dock on the Ring, Cinder Springs and the Duckway's lower reach", () => {
    for (const id of ["cinder-springs-landing", "cinder-run-landing", "tumbleweed-wash-landing", "buttermilk-creek-landing", "duckway-bank-lower"]) {
      const route = waterRoute(ground, home.berth, docks.find((d) => d.id === id).berth);
      expect(route, id).not.toBeNull();
      expect(length(route), id).toBeGreaterThan(20);
    }
  });

  it("keeps to water a boat floats in, the whole way", () => {
    const route = waterRoute(ground, home.berth, docks.find((d) => d.id === "buttermilk-creek-landing").berth);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1];
      const b = route[i];
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
      for (let k = 1; k < n; k++) expect(ground.outsideWaters(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)).toBeLessThan(-BOAT_CLEAR + 0.5);
    }
  });

  // Every dock, the Duckway's upper bank included: its boat ties up where the river has room for one (the owner,
  // 2026-11-25).
  it("knows which docks water joins without searching: every one, as the routes say", () => {
    for (const dock of docks) {
      const joined = joinedByWater(ground, home.berth, dock.berth);
      expect(joined, dock.id).toBe(true);
      expect(Boolean(waterRoute(ground, home.berth, dock.berth)), dock.id).toBe(joined);
    }
  });

  it("finds nothing from dry land", () => {
    expect(waterRoute(ground, { x: 0, z: 0 }, home.berth)).toBeNull();
  });
});

describe("the boat on the map's side", () => {
  it("is mended once a fish is logged on the Mere and one on the Duckway (the Angler mends it, the owner, 2026-11-23)", () => {
    const log = (ids) => ({ optIn: "accepted", fishing: { log: Object.fromEntries(ids.map((id) => [id, { first: "2026-11-20", best: 100, at: "hazard:mere-jetty", n: 1 }])) } });
    expect(boatMended(log([]))).toBe(false);
    expect(boatMended(log(["far-rower-perch"]))).toBe(false);
    expect(boatMended(log(["far-rower-perch", "racing-roach"]))).toBe(true);
    expect(boatMended({ ...log(["far-rower-perch", "racing-roach"]), optIn: "declined" })).toBe(false);
  });

  it("names the docks", () => {
    expect(dockName({ id: "mere-jetty", kind: "jetty", water: "mere" })).toBe("Hazard's jetty");
    expect(dockName({ id: "duckway-bank-lower", kind: "bank", water: "duckway" })).toBe("The Duckway, lower bank");
    expect(dockName({ id: "cinder-springs-landing", kind: "landing", water: "cinder-springs" })).toBe("Cinder Springs landing");
  });
});
