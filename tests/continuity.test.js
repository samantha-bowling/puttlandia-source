import { describe, expect, it } from "vitest";
import { BLOCK, applyWorldResult, mapOf, worldState } from "@/lib/world";
import { ROAD_Y, WATER, createGround } from "@/game/overworld-ground";
import { emptyProgress } from "@/lib/world-progress";

// The world-wide continuity standard (docs/province-continuity.md, sections 1 and 2), checked on every border
// of every open province, not just one: in a fresh world, a fully opened one, and one with a province visiting
// the Border Crossing. Pure arithmetic over src/game/overworld-ground.js; no three.js.
//
//   - Every border crossing joins one lane from each side, at the same point, running on in the same direction.
//   - Lanes are level (ROAD_Y) where they cross, and every lane is dry land the car may drive.
//   - The only dead ends are a green's stop and a toll gate (an intentional one: the road to a locked province).
//   - The ground neither steps nor dips anywhere along a border between two open provinces.

const november = { now: new Date(Date.UTC(2026, 10, 6)) };
const visitor = { now: november.now, extras: [{ assetId: "coast-and-boardwalk-terrain-bbbbbb", title: "Coast and Boardwalk Terrain", slotIndex: 0, releases: "2026-11" }] };

function openedWorld(options) {
  let progress = emptyProgress();
  for (let round = 0; round < 12; round++) {
    for (const province of worldState(progress, options).provinces) {
      if (province.state !== "open") continue;
      for (const poi of province.pois) if (poi.state === "open" && poi.allStars === 0) progress = applyWorldResult(progress, poi.id, 1, 1, 3, options).progress;
    }
  }
  return progress;
}

const WORLDS = [
  ["a fresh world", () => mapOf(worldState(emptyProgress(), november))],
  ["a fully opened world", () => mapOf(worldState(openedWorld(november), november))],
  ["a world with a province at the Border Crossing", () => mapOf(worldState(emptyProgress(), visitor))],
];

// Gaps this check found that are not fixed yet, each with its reason. Every entry is a to-do: fixing it
// removes it from here (docs/province-continuity.md, Findings). None at present.
const KNOWN_GAPS = new Set();

const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(...a) * Math.hypot(...b)) || 1))));
// The direction a lane leaves `end` of itself ("a" or "b"): its first step, which follows the node's own
// direction (the lane may bend after that, as a country lane does).
function leaving(road, end) {
  const pts = end === "a" ? road.points : [...road.points].reverse();
  const far = pts[1];
  return [far.x - pts[0].x, far.z - pts[0].z];
}

describe.each(WORLDS)("continuity in %s", (_, build) => {
  const world = build();
  const ground = createGround(world);
  const open = ground.zones.filter((zone) => zone.state === "open");
  const roads = ground.roads;
  // Ends of every lane, by the node id at that end.
  const ends = new Map();
  for (const road of roads) {
    const [a, b] = road.id.split(">");
    for (const [id, end] of [[a, "a"], [b, "b"]]) {
      if (!ends.has(id)) ends.set(id, []);
      ends.get(id).push({ road, end });
    }
  }

  it("joins one lane from each side at every crossing, at the same point, running straight on", () => {
    const crossings = [...ends.keys()].filter((id) => id.includes("~"));
    expect(crossings.length).toBeGreaterThan(0);
    for (const id of crossings) {
      const [left, right] = id.split("~");
      const here = ends.get(id).filter((entry) => !entry.road.highway);
      const fromLeft = here.filter((entry) => entry.road.zoneId === left);
      const fromRight = here.filter((entry) => entry.road.zoneId === right);
      // A crossing may also be a junction inside a province (other lanes branch off it), but there is
      // always at least one lane on each side.
      if (KNOWN_GAPS.has(id) && !(fromLeft.length && fromRight.length)) continue;
      expect(fromLeft.length, `${id}: lanes from ${left}`).toBeGreaterThan(0);
      expect(fromRight.length, `${id}: lanes from ${right}`).toBeGreaterThan(0);
      const at = (entry) => (entry.end === "a" ? entry.road.points[0] : entry.road.points.at(-1));
      for (const l of fromLeft) {
        for (const r of fromRight) {
          const pa = at(l);
          const pb = at(r);
          expect(Math.hypot(pa.x - pb.x, pa.z - pb.z), `${id}: ends meet`).toBeLessThan(0.01);
          // Leaving the crossing, lanes on either side go opposite ways: one road running on over the border.
          const turn = Math.PI - angleBetween(leaving(l.road, l.end), leaving(r.road, r.end));
          expect(turn, `${id}: bend at the border, ${l.road.id} and ${r.road.id}`).toBeLessThan(0.35);
        }
      }
      expect(ground.heightAt(at(fromLeft[0]).x, at(fromLeft[0]).z), `${id}: level`).toBeCloseTo(ROAD_Y, 1);
    }
  });

  it("keeps every lane on dry, open land the car may drive, with no step along it", () => {
    for (const road of roads) {
      for (let i = 0; i < road.points.length; i++) {
        const p = road.points[i];
        expect(ground.zoneAt(p.x, p.z).state, road.id).toBe("open");
        expect(ground.heightAt(p.x, p.z), road.id).toBeGreaterThan(WATER + 0.6);
        if (i) expect(Math.hypot(p.x - road.points[i - 1].x, p.z - road.points[i - 1].z), `${road.id} gap`).toBeLessThan(6);
      }
    }
  });

  it("ends lanes only at a green, a toll gate, Puttington or the Border Crossing's yard", () => {
    for (const [id, list] of ends) {
      if (list.length > 1) continue;
      const kind = list[0].road.ends[list[0].end === "a" ? 0 : 1];
      expect(["stop", "gate", "town", "yard"], `${id} is a dead end`).toContain(kind);
    }
  });

  it("runs the road on into the Border Crossing between arrivals, to a yard the car can reach", () => {
    if (!ground.byId.get("border-crossing")) return;
    const lane = roads.find((road) => road.ends.includes("yard"));
    expect(lane, "a lane into the Border Crossing").toBeTruthy();
    expect(lane.zoneId).toBe("border-crossing");
    const yard = lane.ends[0] === "yard" ? lane.points[0] : lane.points.at(-1);
    expect(ground.zoneAt(yard.x, yard.z).id).toBe("border-crossing");
    for (const p of lane.points) expect(ground.blockedAt(p.x, p.z, 1.7), `${Math.round(p.x)},${Math.round(p.z)}`).toBeNull();
  });

  // A seam would show as a jump in height across the border line itself. (The ground may slope along a
  // border, and banks rise either side of a lane cut level through the hills: neither is a seam.)
  it("has no seam, step or water across any border between two open provinces", () => {
    let borders = 0;
    const problems = [];
    for (let i = 0; i < open.length; i++) {
      for (let j = i + 1; j < open.length; j++) {
        const a = open[i];
        const b = open[j];
        const dx = Math.round((b.x - a.x) / BLOCK);
        const dz = Math.round((b.z - a.z) / BLOCK);
        if (Math.abs(dx) + Math.abs(dz) !== 1) continue;
        borders += 1;
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        for (let t = -BLOCK * 0.4; t <= BLOCK * 0.4; t += 3) {
          const x = dx ? mx : mx + t;
          const z = dx ? mz + t : mz;
          // The nation's waters (src/lib/waters.js) run between provinces on purpose, banks and all.
          if (ground.outsideWaters(x, z) < 8 * (world.scale || 1)) continue;
          const h = ground.heightAt(x, z);
          if (h <= WATER + 0.6) problems.push(`${a.id}|${b.id} wet at ${Math.round(t)}`);
          // A hand's width either side of the line: a slope barely changes over that, a seam does.
          const near = ground.heightAt(x - dx * 0.25, z - dz * 0.25);
          const far = ground.heightAt(x + dx * 0.25, z + dz * 0.25);
          if (Math.abs(far - near) >= 0.3) problems.push(`${a.id}|${b.id} seam ${(far - near).toFixed(2)} m at ${Math.round(t)}`);
        }
      }
    }
    expect(borders).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  });
  it("never stands two roadside signs on the same bit of verge", () => {
    const { signs } = ground.roadside;
    const crowded = [];
    for (let i = 0; i < signs.length; i++) {
      for (let j = i + 1; j < signs.length; j++) {
        const d = Math.hypot(signs[i].x - signs[j].x, signs[i].z - signs[j].z);
        if (d <= 12 * (world.scale || 1)) crowded.push(`${signs[i].id} ~ ${signs[j].id} (${d.toFixed(1)})`);
      }
    }
    expect(crowded).toEqual([]);
  });
});