// The nation's waters (src/lib/waters.js) and what the map's ground makes of them (src/game/overworld-ground.js):
// the shapes, the bridges where lanes cross, and the stops a car drives to for fishing. Pure arithmetic.
import { describe, expect, it } from "vitest";
import { MAP_SCALE, mapOf, worldState } from "@/lib/world";
import { ROAD_HALF_WIDTH, WATER, createGround } from "@/game/overworld-ground";
import { WORLD_WATERS, outsideWater, waterById, waterOfStop, waterOpen, waterShapes } from "@/lib/waters";
import { emptyProgress } from "@/lib/world-progress";
import { november, play } from "./world-helpers.js";

const S = MAP_SCALE;
const fresh = mapOf(worldState(emptyProgress(), november));
const ground = createGround(fresh);

// Everything open that a newcomer can open by playing every open hole, a dozen times over.
function opened() {
  let progress = emptyProgress();
  for (let round = 0; round < 12; round++) {
    for (const province of worldState(progress, november).provinces) {
      if (province.state !== "open") continue;
      for (const poi of province.pois) if (poi.state === "open" && poi.allStars === 0) progress = play(progress, poi.id, 1, 1, 3).progress;
    }
  }
  return mapOf(worldState(progress, november));
}

describe("the nation's waters as data", () => {
  it("has Hazard's Mere and the Duckway, under ids that never change", () => {
    expect(WORLD_WATERS.map((w) => w.id).slice(0, 2)).toEqual(["mere", "duckway"]);
    expect(new Set(WORLD_WATERS.map((w) => w.id)).size).toBe(WORLD_WATERS.length);
    expect(waterById("duckway")).toMatchObject({ kind: "river", from: "windmill-canton", to: "pink-beak-atoll" });
    expect(waterById("nope")).toBeNull();
    // ("province": a water that arrives with its province; the owner approved this change, 2026-11-24.)
    for (const water of WORLD_WATERS) expect(["frontier-first", "either-end", "province"]).toContain(water.opensWith);
  });

  it("shapes each water the same way every time, from its own seed", () => {
    const slotOf = (id) => ({ "windmill-canton": [1, -1], "pink-beak-atoll": [-1, 0] })[id] || null;
    const a = waterShapes({ block: 280, scale: S, slotOf });
    const b = waterShapes({ block: 280, scale: S, slotOf });
    expect(a).toEqual(b);
    const river = a.find((w) => w.id === "duckway");
    expect(river.points.length).toBeGreaterThan(20);
    // Narrower at its ends than in the middle.
    expect(river.points[0].w).toBeLessThan(river.points[Math.floor(river.points.length / 2)].w);
  });

  it("leaves out a river whose ends are not on the map", () => {
    // (The lakes and the Ring's channels are placed by corners alone, so they are drawn whatever is on the map.)
    expect(waterShapes({ block: 280, scale: S, slotOf: () => null }).map((w) => w.id)).toEqual(["mere", "cinder-springs", "cinder-run", "tumbleweed-wash", "buttermilk-creek"]);
  });

  it("measures inside as negative and outside as positive", () => {
    const [lake] = waterShapes({ block: 280, scale: S, slotOf: () => null });
    expect(outsideWater(lake, lake.x, lake.z)).toBeLessThan(0);
    expect(outsideWater(lake, lake.x + 1000, lake.z)).toBeGreaterThan(0);
  });
});

describe("when a water opens", () => {
  const mere = waterById("mere");
  const duckway = waterById("duckway");
  const p = (id, kind, state) => ({ id, kind, state });
  it("opens the Duckway with either of its ends", () => {
    expect(waterOpen(duckway, [p("windmill-canton", "founding", "locked"), p("pink-beak-atoll", "founding", "locked")])).toBe(false);
    expect(waterOpen(duckway, [p("windmill-canton", "founding", "open")])).toBe(true);
    expect(waterOpen(duckway, [p("pink-beak-atoll", "founding", "open")])).toBe(true);
  });
  it("opens the Mere with the first frontier province", () => {
    expect(waterOpen(mere, [p("windmill-canton", "founding", "open")])).toBe(false);
    expect(waterOpen(mere, [p("cinder-parish", "frontier", "locked")])).toBe(false);
    expect(waterOpen(mere, [p("cinder-parish", "frontier", "open")])).toBe(true);
  });
  it("opens nothing it does not know", () => {
    expect(waterOpen(null, [])).toBe(false);
    expect(waterOpen({ opensWith: "someday" }, [p("x", "frontier", "open")])).toBe(false);
  });
  it("reads a stop's water from its id", () => {
    expect(waterOfStop("mere-jetty")?.id).toBe("mere");
    expect(waterOfStop("duckway-bridge--85_-19")?.id).toBe("duckway");
    expect(waterOfStop("nope-1")).toBeNull();
    expect(waterOfStop(undefined)).toBeNull();
  });
});

describe("the waters on the map", () => {
  const { shapes, bridges, stops } = ground.waters;

  it("lowers the ground under each water below the sea's level, so the water shows", () => {
    const mere = shapes.find((w) => w.id === "mere");
    expect(ground.heightAt(mere.x, mere.z)).toBeLessThan(WATER);
    const river = shapes.find((w) => w.id === "duckway");
    // The point nearest its middle that no lane crosses (over a lane the ground is the bridge's road).
    const order = river.points.map((p, i) => ({ p, d: Math.abs(i - river.points.length / 2) })).sort((a, b) => a.d - b.d);
    const mid = order.find(({ p }) => ground.distRoad(p.x, p.z) > ROAD_HALF_WIDTH + 6 * S).p;
    expect(ground.heightAt(mid.x, mid.z)).toBeLessThan(WATER);
  });

  it("keeps every green, roadside sign and lay-by dry", () => {
    for (const green of ground.greens) expect(ground.outsideWaters(green.x, green.z), green.id).toBeGreaterThan(10 * S);
    for (const sign of ground.roadside.signs) expect(ground.outsideWaters(sign.x, sign.z), sign.id).toBeGreaterThan(6 * S);
    for (const rest of ground.roadside.rests) expect(ground.outsideWaters(rest.x, rest.z), rest.id).toBeGreaterThan(rest.radius + 6 * S);
  });

  it("bridges every lane where it crosses a water, level with the road", () => {
    expect(bridges.length).toBeGreaterThan(0);
    for (const bridge of bridges) {
      expect(ground.distRoad(bridge.x, bridge.z), bridge.id).toBeLessThan(1);
      expect(ground.heightAt(bridge.x, bridge.z), bridge.id).toBeCloseTo(0.3, 1);
      expect(ground.blockedAt(bridge.x, bridge.z, 1.7), bridge.id).toBeNull();
      expect(WORLD_WATERS.map((w) => w.id)).toContain(bridge.water);
    }
    // No two bridges on one crossing.
    for (let i = 0; i < bridges.length; i++) for (let j = i + 1; j < bridges.length; j++) expect(Math.hypot(bridges[i].x - bridges[j].x, bridges[i].z - bridges[j].z)).toBeGreaterThan(8 * S);
  });

  it("gives a bridge to the water nearest its middle", () => {
    for (const bridge of bridges) {
      const mine = outsideWater(shapes.find((w) => w.id === bridge.water), bridge.x, bridge.z);
      for (const other of shapes) expect(mine, bridge.id).toBeLessThanOrEqual(outsideWater(other, bridge.x, bridge.z) + 1e-9);
    }
  });

  it("has a jetty on the Mere: from the shore out over the water, the car parked on the lane", () => {
    const jetty = stops.find((stop) => stop.id === "mere-jetty");
    expect(jetty).toBeTruthy();
    expect(ground.distRoad(jetty.park.x, jetty.park.z)).toBeLessThan(ROAD_HALF_WIDTH);
    expect(ground.heightAt(jetty.shore.x, jetty.shore.z)).toBeGreaterThan(WATER);
    expect(ground.heightAt(jetty.bank.x, jetty.bank.z)).toBeLessThan(WATER);
    expect(ground.heightAt(jetty.cast.x, jetty.cast.z)).toBeLessThan(WATER);
  });

  it("makes each bridge a stop, its car on dry road and its line over water", () => {
    for (const stop of stops.filter((s) => s.kind === "bridge")) {
      expect(ground.distRoad(stop.park.x, stop.park.z), stop.id).toBeLessThan(ROAD_HALF_WIDTH);
      expect(ground.blockedAt(stop.park.x, stop.park.z, 1.7), stop.id).toBeNull();
      expect(ground.heightAt(stop.cast.x, stop.cast.z), stop.id).toBeLessThan(WATER);
    }
    expect(new Set(stops.map((s) => s.id)).size).toBe(stops.length);
  });

  it("gives every stop a seat over the water, a deck beside it and a board on dry land", () => {
    for (const stop of stops) {
      expect(stop.seat.y, stop.id).toBeGreaterThan(WATER);
      expect(stop.bank.y, stop.id).toBeGreaterThan(WATER);
      expect(Math.hypot(stop.seat.x - stop.cast.x, stop.seat.z - stop.cast.z), stop.id).toBeLessThan(12 * S);
      expect(ground.heightAt(stop.foot.x, stop.foot.z), stop.id).toBeGreaterThan(WATER + 0.3);
      expect(ground.distRoad(stop.foot.x, stop.foot.z), stop.id).toBeGreaterThan(ROAD_HALF_WIDTH);
    }
  });

  it("drives to every stop by road from Puttington, ending where the car parks", () => {
    for (const stop of stops) {
      const way = ground.routeTo(ground.townGate, { kind: "water", id: stop.id });
      expect(way?.length, stop.id).toBeGreaterThan(1);
      for (const point of way) expect(ground.blockedAt(point.x, point.z, 1.7), `${stop.id} at ${Math.round(point.x)},${Math.round(point.z)}`).toBeNull();
      const last = way[way.length - 1];
      expect(Math.hypot(last.x - stop.park.x, last.z - stop.park.z), stop.id).toBeLessThan(0.5);
      expect(ground.whereIs({ kind: "water", id: stop.id })).toEqual(stop.park);
      // And from the stop itself (the car already on that lane): straight there.
      const again = ground.routeTo(stop.park, { kind: "water", id: stop.id });
      expect(again.length, stop.id).toBeGreaterThan(0);
    }
    expect(ground.routeTo(ground.townGate, { kind: "water", id: "nowhere" })).toBeNull();
    expect(ground.whereIs({ kind: "water", id: "nowhere" })).toBeNull();
  });

  it("keeps the stops it had when more of the world opens: same ids, same places", () => {
    const later = createGround(opened()).waters.stops;
    for (const stop of stops) {
      const same = later.find((s) => s.id === stop.id);
      expect(same, stop.id).toBeTruthy(); // since the review of 2026-11-23 the stops are the same however much is open (tests/waters-steady.test.js)
      expect(Math.hypot(same.bank.x - stop.bank.x, same.bank.z - stop.bank.z), stop.id).toBeLessThan(1);
    }
    expect(later.some((s) => s.id === "mere-jetty")).toBe(true);
  });
});

describe("the Angler's stop", async () => {
  const { anglerSeenAt, anglerStop, anglerTip, fishOf } = await import("@/rpg/pastimes/fishing");
  it("is the same stop for everyone, and seen only where it is open to the player (review, 2026-11-23)", () => {
    const all = [{ id: "duckway-bridge-1" }, { id: "mere-jetty" }, { id: "duckway-bridge-2" }];
    const riverOnly = all.filter((s) => s.id !== "mere-jetty");
    for (let d = 1; d <= 30; d++) {
      const day = `2026-11-${String(d).padStart(2, "0")}`;
      const his = anglerStop(all, day);
      expect(anglerSeenAt(all, all, day)).toBe(his);
      // A player with the Mere closed sees him on the river only on the days the river is where he is.
      expect(anglerSeenAt(all, riverOnly, day)).toBe(his === "mere-jetty" ? null : his);
    }
  });
  const stops = [{ id: "duckway-bridge-1" }, { id: "mere-jetty" }, { id: "duckway-bridge-2" }];
  it("stands at one open stop all day, the same for everyone that day (the owner, 2026-11-27: no longer mornings only)", () => {
    const one = anglerStop(stops, "2026-11-20");
    expect(stops.map((s) => s.id)).toContain(one);
    expect(anglerStop([...stops].reverse(), "2026-11-20")).toBe(one);
    expect(anglerStop([], "2026-11-20")).toBeNull();
    // Over a month he gets about.
    const seen = new Set(Array.from({ length: 30 }, (_, i) => anglerStop(stops, `2026-11-${String(i + 1).padStart(2, "0")}`)));
    expect(seen.size).toBeGreaterThan(1);
  });
  it("names a fish the player has logged, or gives the rhythm of one they have not", () => {
    const fresh = anglerTip("hazard:duckway", "2026-11-20", {});
    expect(fresh.key).toBe("fishAnglerTipNew");
    expect(fresh.rhythm.length).toBeGreaterThan(0);
    const six = fishOf("hazard:duckway");
    const log = Object.fromEntries(six.map((f) => [f.id, { n: 1 }]));
    const known = anglerTip("hazard:duckway", "2026-11-20", log);
    expect(known.key).toBe("fishAnglerTipKnown");
    expect(anglerTip("nowhere:at-all", "2026-11-20", {})).toBeNull();
  });
});
