import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { GREEN_RADIUS, createGround } from "@/game/overworld-ground";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { WORLD_WATERS, waterOpen } from "@/lib/waters";
import { WATER_COURSES } from "@/lib/water-courses";
import { afloatAt, docksOf, waterRoute } from "@/game/overworld/boat";

// The waters that arrive with their provinces (the owner, 2026-11-23: planning doc waterways-2027-draft, step 4): each
// drawn for everyone from its month, never before, exactly as stored from then on whatever comes after it or a player
// has open, joined to the network, clear of every province and green, with a landing the boat can reach.

const arriving = WORLD_WATERS.filter((w) => w.arrives);
const at = (month, extra = {}) => ({ now: new Date(`${month}-10T12:00:00Z`), extras: APPROVED_TERRAIN, ...extra });
const groundOf = (progress, options) => createGround(mapOf(worldState(progress, options)));
const r = (v) => Math.round(v * 100) / 100;
const shapeOf = (ground, id) => {
  const s = ground.waters.shapes.find((shape) => shape.id === id);
  if (!s) return null;
  return s.kind === "lake" ? s.lobes.map((l) => [r(l.x), r(l.z), r(l.r)]) : s.points.map((p) => [r(p.x), r(p.z)]);
};
const stored = (id) => {
  const c = WATER_COURSES[id];
  return c.lobes ? c.lobes.map(([x, z, rr]) => [r(x), r(z), r(rr)]) : c.points.map(([x, z]) => [r(x), r(z)]);
};
const months = ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-07", "2027-09", "2027-10", "2027-12", "2028-06"];
let everything = emptyProgress();
for (let round = 0; round < 20; round++) {
  const state = worldState(everything, at("2028-01"));
  for (const province of state.all) if (province.state === "open") for (const poi of province.pois) if (poi.allStars === 0) for (const tier of [1, 2, 3]) everything = recordResult(everything, poi.id, tier, 1, 3).progress;
}

describe("the waters that arrive with their provinces", () => {
  it("each has its course stored, and a landing", () => {
    for (const water of arriving) {
      expect(WATER_COURSES[water.id], water.id).toBeTruthy();
      expect(WATER_COURSES[water.id].landing, water.id).toHaveLength(2);
    }
  });

  for (const month of months) {
    it(`are drawn in ${month} exactly when they have arrived, and exactly as stored`, () => {
      for (const progress of [emptyProgress(), everything]) {
        const ground = groundOf(progress, at(month));
        for (const water of arriving) {
          if (water.arrives > month) expect(shapeOf(ground, water.id), `${water.id} before ${water.arrives}`).toBeNull();
          else expect(shapeOf(ground, water.id), `${water.id} in ${month}`).toEqual(stored(water.id));
        }
      }
    });
  }

  it("keep each landing where it is from its month on, whatever the season's fair or a player has open, with water under its berth", () => {
    const landingOf = (ground, water) => {
      const stop = ground.waters.stops.find((s) => s.water === water.id && s.kind === "landing");
      return stop && { at: [stop.bank, stop.seat, stop.cast, stop.berth].map((q) => [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10]), afloat: afloatAt(ground, stop.berth.x, stop.berth.z) };
    };
    for (const water of arriving) {
      let first = null;
      for (const month of months.filter((m) => m >= water.arrives)) {
        for (const progress of [emptyProgress(), everything]) {
          const here = landingOf(groundOf(progress, at(month)), water);
          expect(here?.afloat, `${water.id} in ${month}`).toBe(true);
          first = first ?? here.at;
          expect(here.at, `${water.id} in ${month}`).toEqual(first);
        }
      }
    }
  }, 180_000); // (Builds the map for every month and three kinds of player: slower since crossings are laid square, 2026-11-27.)

  it("never take a bridge from the waters there before them, and name and cover their own the same in every month", () => {
    const launchBridges = groundOf(emptyProgress(), at("2026-11")).waters.bridges.map((b) => `${b.id}:${b.covered ? b.colorway : "plain"}`);
    const look = new Map();
    for (const month of months) {
      for (const progress of [emptyProgress(), everything]) {
        const bridges = groundOf(progress, at(month)).waters.bridges;
        const here = bridges.map((b) => `${b.id}:${b.covered ? b.colorway : "plain"}`);
        for (const bridge of launchBridges) expect(here, `${bridge} in ${month}`).toContain(bridge);
        // A bridge over an arriving water is named by where along its course it crosses: covered or not, for good.
        for (const b of bridges.filter((x) => arriving.some((w) => w.id === x.water))) {
          const key = b.covered ? b.colorway : "plain";
          if (look.has(b.id)) expect(key, `${b.id} in ${month}`).toBe(look.get(b.id));
          else look.set(b.id, key);
          expect(b.id.startsWith(`${b.water}-bridge-at`), b.id).toBe(true);
        }
      }
    }
  });

  it("keep clear of every province there will be and every green", () => {
    const world = mapOf(worldState(everything, at("2028-01")));
    const ground = createGround(world);
    for (const water of arriving) {
      const shape = ground.waters.shapes.find((s) => s.id === water.id);
      const pts = shape.kind === "lake" ? shape.lobes.map((l) => ({ x: l.x, z: l.z, r: l.r })) : shape.points.map((p) => ({ x: p.x, z: p.z, r: shape.half * (p.w ?? 1) }));
      for (const place of world.reserved) {
        for (const p of pts) expect(Math.hypot(p.x - place.x, p.z - place.z) - p.r, `${water.id} by a place`).toBeGreaterThan((place.reach || 0) * 0.98);
        for (const g of place.greens || []) for (const p of pts) expect(Math.hypot(p.x - g.x, p.z - g.z) - p.r, `${water.id} by a green`).toBeGreaterThan(GREEN_RADIUS);
      }
    }
  });

  it("join the network: the boat rows from Hazard's jetty to every landing", () => {
    const ground = groundOf(everything, at("2028-01"));
    const docks = docksOf(ground);
    const home = docks.find((d) => d.id === "mere-jetty");
    for (const water of arriving) {
      const dock = docks.find((d) => d.water === water.id);
      expect(dock, water.id).toBeTruthy();
      expect(afloatAt(ground, dock.berth.x, dock.berth.z), `${water.id} berth`).toBe(true);
      expect(waterRoute(ground, home.berth, dock.berth), `${water.id} by water`).not.toBeNull();
    }
  });

  it("open their landings to everyone from the day they arrive, the province open to them or not (the owner, 2026-11-24)", () => {
    const water = arriving.find((w) => w.id === "timber-run");
    expect(waterOpen(water, [{ id: "tall-timbers", state: "locked" }])).toBe(true);
    expect(waterOpen(water, [{ id: "tall-timbers", state: "open", visiting: true }])).toBe(true);
    expect(waterOpen(water, [])).toBe(true);
  });
});
