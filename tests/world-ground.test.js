import { describe, expect, it } from "vitest";
import { BLOCK, MAP_SCALE, GREENS_PER_PROVINCE, allProvinces, mapOf, worldState } from "@/lib/world";
import { BALLS_PER_PROVINCE, GREEN_RADIUS, NEAR_GREEN, ROAD_HALF_WIDTH, WATER, createGround } from "@/game/overworld-ground";
import { GOLDEN_VALUE, ballDay, sanitizeBalls, withBall } from "@/lib/lost-balls";
import { emptyProgress } from "@/lib/world-progress";
import { november, play } from "./world-helpers.js";

// The overworld's ground: terrain, roads, greens, set dressing and the lost balls.

const world_block = (world) => world.block;

describe("the lie of the land", () => {
  const worldFor = (progress) => mapOf(worldState(progress, november));
  const fresh = worldFor(emptyProgress());
  const ground = createGround(fresh);

  it("puts every green on dry land the car can reach, beside a road", () => {
    // Three greens (six places since version 4, two at each) and a championship in each open province.
    expect(ground.greens).toHaveLength(5 * (GREENS_PER_PROVINCE + 1));
    for (const green of ground.greens) {
      expect(ground.heightAt(green.x, green.z), green.id).toBeGreaterThan(WATER + 0.5);
      expect(ground.blockedAt(green.x, green.z, 1), green.id).toBeNull();
      expect(ground.distRoad(green.x, green.z), green.id).toBeLessThan(GREEN_RADIUS + ROAD_HALF_WIDTH + 2);
    }
  });

  it("keeps the car out of the water, out of the places and out of locked provinces", () => {
    expect(ground.blockedAt(0, 0)?.kind).toBe("place");
    const lunar = fresh.provinces.find((p) => p.id === "lunar-dairy");
    expect(ground.blockedAt(lunar.x, lunar.z)?.kind).toBe("place");
    // Inside the road round a place there is a verge, and then the place: no lake, no moat.
    expect(ground.blockedAt(lunar.x + lunar.ring - 3.5, lunar.z)).toBeNull();
    expect(ground.blockedAt(lunar.x + lunar.reach - 0.5, lunar.z)?.kind).toBe("place");
    const locked = fresh.provinces.find((p) => p.state === "locked");
    expect(ground.blockedAt(locked.x + 70, locked.z + 70)).toEqual({ kind: "locked", id: locked.id });
    expect(ground.blockedAt(4000, 4000)?.kind).toBe("water");
    // At Puttington's gate, and where a newcomer's car starts on the lane out of it, all is well.
    expect(ground.blockedAt(ground.townGate.x, ground.townGate.z)).toBeNull();
    expect(ground.blockedAt(ground.start.x, ground.start.z)).toBeNull();
    expect(ground.distRoad(ground.start.x, ground.start.z)).toBeLessThan(ROAD_HALF_WIDTH);
  });

  it("is one country: dry land all the way between the places, with no line where provinces meet", () => {
    const open = ground.zones.filter((zone) => zone.state === "open");
    for (const zone of open) {
      // Everywhere in an open block, short of the coast, is dry land.
      for (let i = -1; i <= 1; i += 0.25) {
        for (let j = -1; j <= 1; j += 0.25) {
          const x = zone.x + i * (BLOCK / 2 - 12);
          const z = zone.z + j * (BLOCK / 2 - 12);
          if (ground.zoneAt(x, z).state !== "open") continue;
          const coast = !open.some((other) => other !== zone && Math.max(Math.abs(x - other.x), Math.abs(z - other.z)) < BLOCK / 2 + 40) && (Math.abs(i) > 0.9 || Math.abs(j) > 0.9);
          // A landmark's own pond is water on purpose.
          if (coast || ground.landmarks.some((mark) => mark.pond && Math.hypot(x - mark.x, z - mark.z) < mark.pond + 2)) continue;
          // So are the nation's waters (src/lib/waters.js), banks and all.
          if (ground.outsideWaters(x, z) < 8 * MAP_SCALE) continue;
          expect(ground.heightAt(x, z), `${zone.id} at ${Math.round(x)},${Math.round(z)}`).toBeGreaterThan(WATER + 0.6);
        }
      }
    }
    // Across a border between two open provinces the ground neither dips nor steps, and the colour is a mix.
    const hub = open.find((zone) => zone.isHub);
    const lunar = open.find((zone) => zone.id === "lunar-dairy");
    const border = (hub.x + lunar.x) / 2;
    const rgb = [0, 0, 0];
    let previous = null;
    for (let z = hub.z - 60; z <= hub.z + 60; z += 3) {
      if (ground.outsideWaters(border, z) < 8 * MAP_SCALE) {
        previous = null;
        continue;
      }
      const h = ground.heightAt(border, z);
      expect(h, `border at ${z}`).toBeGreaterThan(WATER + 0.6);
      if (previous !== null) expect(Math.abs(h - previous), `step at ${z}`).toBeLessThan(0.9);
      previous = h;
    }
    const mixes = [];
    for (let z = hub.z - 60; z <= hub.z + 60; z += 6) {
      ground.colorAt(border, z, 1, rgb);
      mixes.push([...rgb]);
    }
    const hubRgb = ground.byId.get(hub.id).rgb;
    const lunarRgb = ground.byId.get(lunar.id).rgb;
    const between = (c) => c.every((v, k) => v >= Math.min(hubRgb[k], lunarRgb[k]) * 0.85 - 0.02 && v <= Math.max(hubRgb[k], lunarRgb[k]) * 1.15 + 0.02);
    expect(mixes.every(between)).toBe(true);
    expect(mixes.some((c) => Math.abs(c[0] - hubRgb[0]) > 0.02 && Math.abs(c[0] - lunarRgb[0]) > 0.02)).toBe(true);
  });

  it("takes in a place's own ground once it has arrived, ponds and all, and keeps the road round it level", () => {
    const land = createGround(fresh);
    const lunar = fresh.provinces.find((p) => p.id === "lunar-dairy");
    const step = 2;
    const n = Math.round((lunar.reach * 2) / step) + 1;
    const x0 = lunar.x - lunar.reach;
    const z0 = lunar.z - lunar.reach;
    const heights = new Float32Array(n * n).fill(Number.NaN);
    const rgb = new Float32Array(n * n * 3).fill(Number.NaN);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step;
        const z = z0 + j * step;
        const d = Math.hypot(x - lunar.x, z - lunar.z);
        // A hill, with a pond on one side of it, and a red floor.
        heights[j * n + i] = Math.hypot(x - (lunar.x + 20), z - lunar.z) < 9 ? WATER - 1.2 : d < 40 ? 1.5 : 0.2;
        rgb.set([0.8, 0.1, 0.1], (j * n + i) * 3);
      }
    }
    const changed = land.setPlaceGround(lunar.id, { x0, z0, step, n, heights, rgb });
    expect(changed.maxX - changed.minX).toBeGreaterThan(lunar.reach * 2);
    expect(land.heightAt(lunar.x + 20, lunar.z)).toBeLessThan(WATER);
    expect(land.heightAt(lunar.x - 20, lunar.z)).toBeCloseTo(1.5, 1);
    const out = [0, 0, 0];
    land.colorAt(lunar.x - 20, lunar.z, 1.5, out);
    expect(out[0]).toBeGreaterThan(out[1] + 0.3);
    // Every lane, and every green, is where it was, and level.
    for (const road of land.roads) for (const point of road.points) expect(land.heightAt(point.x, point.z)).toBeCloseTo(0.3, 1);
    for (const green of land.greens) expect(land.heightAt(green.x, green.z)).toBeGreaterThan(WATER + 0.5);
    // A province that is not open has no ground to take in.
    expect(land.setPlaceGround(fresh.provinces.find((p) => p.state === "locked").id, { x0, z0, step, n, heights })).toBeNull();
  });

  it("lays country lanes that wander, keep clear of every place and stay on open, dry land", () => {
    const open = ground.zones.filter((zone) => zone.state === "open");
    expect(ground.roads.length).toBeGreaterThan(open.length);
    let wandering = 0;
    let long = 0;
    for (const road of ground.roads) {
      for (const point of road.points) {
        for (const zone of open) expect(Math.hypot(point.x - zone.x, point.z - zone.z), `${road.id} near ${zone.id}`).toBeGreaterThan(zone.reach + 5.5);
        expect(ground.zoneAt(point.x, point.z).state, road.id).toBe("open");
        expect(ground.heightAt(point.x, point.z), road.id).toBeGreaterThan(WATER + 0.6);
      }
      // How far the lane strays from a straight line between its ends.
      const a = road.points[0];
      const b = road.points[road.points.length - 1];
      const chord = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const stray = Math.max(...road.points.map((p) => Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / chord));
      if (road.length > 60) {
        long += 1;
        if (stray > 3) wandering += 1;
      }
    }
    expect(wandering).toBeGreaterThan(long * 0.7);
    // No ring: no lane goes all the way round a place.
    for (const zone of open) {
      const angles = new Set();
      for (const road of ground.roads) for (const p of road.points) if (Math.hypot(p.x - zone.x, p.z - zone.z) < zone.reach + 30) angles.add(Math.floor(((Math.atan2(p.z - zone.z, p.x - zone.x) + Math.PI) / (Math.PI * 2)) * 12));
      expect(angles.size, zone.id).toBeLessThan(12);
    }
  });

  it("stands each province's landmark out in its own country, seen from a lane but clear of it", () => {
    const open = fresh.provinces.filter((province) => province.state === "open" && province.landmark);
    expect(open.length).toBeGreaterThanOrEqual(4);
    for (const province of open) {
      const mark = ground.landmarks.find((entry) => entry.zoneId === province.id);
      expect(mark, province.id).toBeTruthy();
      expect(ground.zoneAt(mark.x, mark.z).id).toBe(province.id);
      const road = ground.distRoad(mark.x, mark.z);
      expect(road, province.id).toBeGreaterThan(mark.radius + ROAD_HALF_WIDTH + 2);
      expect(road, province.id).toBeLessThan(mark.radius + ROAD_HALF_WIDTH + 30 * MAP_SCALE);
      for (const green of ground.greens) expect(Math.hypot(green.x - mark.x, green.z - mark.z)).toBeGreaterThan(GREEN_RADIUS + mark.radius + 6);
      for (const rest of ground.roadside.rests) expect(Math.hypot(rest.x - mark.x, rest.z - mark.z)).toBeGreaterThan(rest.radius + mark.radius);
      if (mark.pond) expect(ground.heightAt(mark.x + mark.pond * 0.6, mark.z)).toBeLessThan(WATER);
      else expect(ground.heightAt(mark.x, mark.z)).toBeGreaterThan(WATER + 0.5);
    }
    // Every built-in province has one in its theme; nothing sacred, nothing that is a weapon.
    for (const province of allProvinces({ now: november.now })) {
      if (province.id.startsWith("x-")) continue;
      expect(province.landmark?.asset, province.id).toMatch(/^[a-z0-9-]+$/);
      expect(province.landmark.asset).not.toMatch(/moai|ahu|shrine|altar|grave|cannon|sword|gun/);
    }
  });

  it("joins up the whole world once the frontier is open: a lane to every green, clear all the way", () => {
    // Once the province calendar's built-ins have all arrived (the last in October 2027), and with every tier played:
    // since the calendar (owner, 2026-11-20) the frontier's prices ask for replays.
    const settled = { now: new Date(Date.UTC(2028, 2, 10)) };
    let progress = emptyProgress();
    for (let round = 0; round < 16; round++) {
      const state = worldState(progress, settled);
      for (const province of state.provinces) {
        if (province.state !== "open") continue;
        for (const poi of province.pois) if (poi.state === "open" && poi.allStars === 0) for (const tier of [1, 2, 3]) progress = play(progress, poi.id, tier, 1, 3).progress;
      }
    }
    const later = mapOf(worldState(progress, settled));
    const opened = later.provinces.filter((province) => province.state === "open");
    expect(opened.length).toBeGreaterThan(10);
    const land = createGround(later);
    for (const green of land.greens) {
      const route = land.routeTo(land.townGate, { kind: "poi", id: green.id });
      expect(route?.length, green.id).toBeGreaterThan(3);
      for (const point of route) expect(land.blockedAt(point.x, point.z, 1.7), `${green.id} at ${Math.round(point.x)},${Math.round(point.z)}`).toBeNull();
      expect(Math.hypot(route[route.length - 1].x - green.x, route[route.length - 1].z - green.z)).toBeLessThan(NEAR_GREEN);
    }
    for (const province of opened) if (province.landmark) expect(land.landmarks.some((mark) => mark.zoneId === province.id), province.id).toBe(true);
  });

  it("stands a toll gate on the road to each locked province that is shown, and stops the car at it", () => {
    expect(ground.gates.map((gate) => gate.id).sort()).toEqual(fresh.provinces.filter((p) => p.state === "locked").map((p) => p.id).sort());
    for (const gate of ground.gates) {
      expect(ground.blockedAt(gate.x - gate.ux * 6, gate.z - gate.uz * 6), "before the gate").toBeNull();
      expect(ground.blockedAt(gate.x + gate.ux * 2, gate.z + gate.uz * 2)).toEqual({ kind: "locked", id: gate.id });
    }
  });

  it("finds a way by road from Puttington to every green and back, clear all the way", () => {
    for (const green of ground.greens) {
      const out = ground.routeTo(ground.townGate, { kind: "poi", id: green.id });
      expect(out?.length, green.id).toBeGreaterThan(3);
      for (const point of out) expect(ground.blockedAt(point.x, point.z, 1.7), `${green.id} at ${Math.round(point.x)},${Math.round(point.z)}`).toBeNull();
      for (let i = 1; i < out.length; i++) expect(Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z)).toBeLessThan(world_block(fresh));
      const last = out[out.length - 1];
      expect(Math.hypot(last.x - green.x, last.z - green.z)).toBeLessThan(NEAR_GREEN);
      const back = ground.routeTo(green, { kind: "town" });
      const home = back[back.length - 1];
      expect(Math.hypot(home.x - ground.townGate.x, home.z - ground.townGate.z)).toBeLessThan(1);
    }
    expect(ground.routeTo(ground.townGate, { kind: "poi", id: "nowhere:0" })).toBeNull();
  });

  it("opens the road, the greens and the gate beyond when a province is unlocked", () => {
    // Sixty stars, the first launch province's price since the six places (30 since the province calendar, owner
    // 2026-11-20): twenty holes, three stars each, in the founding provinces' order.
    let progress = emptyProgress();
    for (const id of ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"].flatMap((p) => [0, 1, 2, 3, 4, 5].map((n) => `${p}:${n}`)).slice(0, 20)) progress = play(progress, id, 1, 1, 3).progress;
    const later = worldFor(progress);
    const opened = later.provinces.find((p) => p.id === "cinder-parish");
    expect(opened.state).toBe("open");
    const land = createGround(later);
    expect(land.greens.filter((green) => green.zoneId === "cinder-parish")).toHaveLength(GREENS_PER_PROVINCE + 1);
    expect(land.gates.map((gate) => gate.id)).not.toContain("cinder-parish");
    const route = land.routeTo(land.townGate, { kind: "poi", id: "cinder-parish:0" });
    expect(route.every((point) => land.blockedAt(point.x, point.z, 1.7) === null)).toBe(true);
  });
});

describe("set dressing and lost balls", () => {
  const ground = createGround(mapOf(worldState(emptyProgress(), november)));

  it("stands props round every green, clear of the roads and on dry land", () => {
    expect(ground.dressing).toHaveLength(ground.greens.length);
    for (const entry of ground.dressing) {
      const green = ground.greens.find((g) => g.id === entry.id);
      const kinds = entry.slots.map((slot) => slot.kind);
      expect(kinds.filter((kind) => kind === "small").length, entry.id).toBeGreaterThanOrEqual(3);
      // No bunkers or tee markers (owner, 2026-11-16): a putt-putt green, not a golf course's.
      expect(kinds.filter((kind) => kind === "bunker" || kind === "marker"), entry.id).toEqual([]);
      for (const slot of entry.slots) {
        const d = Math.hypot(slot.x - green.x, slot.z - green.z);
        expect(d, `${entry.id} ${slot.kind}`).toBeGreaterThan(GREEN_RADIUS);
        expect(d).toBeLessThan(GREEN_RADIUS + 10 * MAP_SCALE);
        expect(ground.distRoad(slot.x, slot.z)).toBeGreaterThan(ROAD_HALF_WIDTH + 1.5);
        expect(ground.heightAt(slot.x, slot.z)).toBeGreaterThan(WATER + 0.5);
      }
    }
    // A grove beside each green.
    expect(ground.groves).toHaveLength(ground.greens.length);
  });

  it("lines the roads between provinces with signs, and sets roadside stops back from them in their own yards", () => {
    const { signs, rests } = ground.roadside;
    expect(signs.length).toBeGreaterThan(10);
    expect(new Set(signs.map((sign) => sign.id)).size).toBe(signs.length);
    expect(new Set(signs.map((sign) => sign.kind))).toEqual(new Set(["mileage", "shield", "speed", "billboard"]));
    for (const sign of signs) {
      const d = ground.distRoad(sign.x, sign.z);
      expect(d, sign.id).toBeGreaterThan(ROAD_HALF_WIDTH + 0.5);
      expect(d, sign.id).toBeLessThan(ROAD_HALF_WIDTH + 12 * MAP_SCALE);
      expect(ground.zoneAt(sign.x, sign.z).state, sign.id).toBe("open");
      expect(Number.isFinite(sign.yaw)).toBe(true);
    }
    expect(rests.length).toBeGreaterThanOrEqual(4);
    expect(new Set(rests.map((rest) => rest.kind)).size).toBe(rests.length);
    for (const rest of rests) {
      // Beside a road, but clear of it, of every green and of every place, on level dry ground.
      expect(ground.distRoad(rest.x, rest.z), rest.id).toBeGreaterThan(rest.radius + ROAD_HALF_WIDTH * 0.5);
      expect(ground.distRoad(rest.x, rest.z), rest.id).toBeLessThan(rest.radius + ROAD_HALF_WIDTH + 3 * MAP_SCALE);
      for (const green of ground.greens) expect(Math.hypot(green.x - rest.x, green.z - rest.z), `${rest.id} ${green.id}`).toBeGreaterThan(rest.radius + GREEN_RADIUS + 2);
      for (const zone of ground.zones.filter((z) => z.state === "open")) expect(Math.hypot(zone.x - rest.x, zone.z - rest.z), `${rest.id} ${zone.id}`).toBeGreaterThan(zone.ring + rest.radius);
      for (let a = 0; a < Math.PI * 2; a += 0.5) expect(ground.heightAt(rest.x + Math.cos(a) * rest.radius * 0.8, rest.z + Math.sin(a) * rest.radius * 0.8)).toBeCloseTo(0.3, 0);
      expect(ground.blockedAt(rest.x, rest.z)).toBeNull();
      // Its front faces the road.
      const fx = Math.sin(rest.yaw);
      const fz = Math.cos(rest.yaw);
      expect(ground.distRoad(rest.x + fx * rest.radius, rest.z + fz * rest.radius)).toBeLessThan(ground.distRoad(rest.x, rest.z));
    }
    // The same for everyone.
    expect(createGround(mapOf(worldState(emptyProgress(), november))).roadside).toEqual(ground.roadside);
  });

  it("stands a few of each province's own things out in its country, clear of the roads and the greens", () => {
    const open = ground.zones.filter((zone) => zone.state === "open" && !zone.isHub);
    for (const zone of open) {
      const mine = ground.countryProps.filter((prop) => prop.zoneId === zone.id);
      expect(mine.filter((prop) => prop.kind === "feature").length, zone.id).toBeGreaterThanOrEqual(3);
      for (const prop of mine) {
        expect(ground.distRoad(prop.x, prop.z)).toBeGreaterThan(ROAD_HALF_WIDTH + 2);
        expect(ground.heightAt(prop.x, prop.z)).toBeGreaterThan(WATER + 0.5);
        for (const green of ground.greens) expect(Math.hypot(green.x - prop.x, green.z - prop.z)).toBeGreaterThan(GREEN_RADIUS + 4);
        expect(ground.distRest(prop.x, prop.z)).toBeGreaterThan(1);
      }
    }
  });

  it("lays out the same lost balls for everyone on a day, different ones the next, all where a car can go", () => {
    const today = ground.ballSpots("2026-11-06");
    expect(today).toEqual(ground.ballSpots("2026-11-06"));
    const zones = 6; // Puttington and the five open provinces
    expect(today).toHaveLength(zones * BALLS_PER_PROVINCE);
    expect(today.filter((ball) => ball.golden)).toHaveLength(zones);
    expect(new Set(today.map((ball) => ball.id)).size).toBe(today.length);
    for (const ball of today) {
      expect(ground.blockedAt(ball.x, ball.z, 2), ball.id).toBeNull();
      expect(ground.distRest(ball.x, ball.z), ball.id).toBeGreaterThan(0);
      expect(ground.heightAt(ball.x, ball.z), ball.id).toBeGreaterThan(WATER + 0.5);
    }
    const tomorrow = ground.ballSpots("2026-11-07");
    expect(tomorrow.map((ball) => ball.id)).toEqual(today.map((ball) => ball.id));
    expect(tomorrow.filter((ball, i) => Math.hypot(ball.x - today[i].x, ball.z - today[i].z) > 5).length).toBeGreaterThan(today.length * 0.8);
    // Some are on the roads, for a passing car.
    expect(today.filter((ball) => ground.distRoad(ball.x, ball.z) < ROAD_HALF_WIDTH).length).toBeGreaterThanOrEqual(zones * 3);
  });

  it("counts a found ball once, a golden one for five, and forgets yesterday's finds but not the total", () => {
    const day = ballDay(new Date(Date.UTC(2026, 10, 6, 23, 59)));
    expect(day).toBe("2026-11-06");
    let state = sanitizeBalls(null, day);
    expect(state).toEqual({ day, found: [], total: 0 });
    state = withBall(state, "puttington#0");
    state = withBall(state, "puttington#0");
    state = withBall(state, "puttington#g", true);
    expect(state).toEqual({ day, found: ["puttington#0", "puttington#g"], total: 1 + GOLDEN_VALUE });
    expect(sanitizeBalls(state, "2026-11-07")).toEqual({ day: "2026-11-07", found: [], total: 1 + GOLDEN_VALUE });
    expect(sanitizeBalls({ day, found: "nonsense", total: -4 }, day)).toEqual({ day, found: [], total: 0 });
  });
});
