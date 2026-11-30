// Stores the courses of the waters that arrive with their provinces: `npm run waters:courses`.
// src/lib/waters.js (`arrives`), src/lib/water-courses.js; planning doc waterways-2027-draft.
//
// Works each such water out as the map would draw it with every province there will be on the map and open (so its
// course keeps clear of all of them and their greens), and writes its course, and its landing: the lane-side spot,
// in blocks, a lane to its province passes closest to the water. A water whose month has come is never written
// again: it is drawn for players already and must not move. It is worked out afresh too, and the script stops if that
// no longer matches what is stored (the map round it changed: a person decides what to do, not this script).
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { BRIDGE_MODEL, bridgeScale, createGround } from "@/game/overworld-ground";
import { BUILT_IN_FRONTIER_IDS, emptyProgress, recordResult } from "@/lib/world-progress";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { WORLD_WATERS, outsideWater } from "@/lib/waters";
import { WATER_COURSES } from "@/lib/water-courses";
import { hasArrived, monthKey } from "@/lib/clock";
import { S } from "@/game/overworld/constants";
import { afloatAt } from "@/game/overworld/boat";

const r = (v, d = 100) => Math.round(v * d) / d;
const segmentDistance = (p, a, b) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
};
// The months a landing is checked in: each season's fair, and the arrivals of 2027 and 2028.
const checkMonths = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-10", "2027-11", "2027-12", "2028-03", "2028-06"];

it("stores the courses of the waters that arrive with their provinces", () => {
  const later = new Date(Date.UTC(2028, 0, 15));
  const options = { now: later, extras: APPROVED_TERRAIN };
  // A beta player who kept every built-in province (src/lib/world-progress.js `kept`: only built-ins can be kept),
  // each on the block it had when the beta ended, open, before its month.
  const keptAll = { ...emptyProgress(), kept: { on: "2026-11-20", ids: [...BUILT_IN_FRONTIER_IDS] } };
  let all = emptyProgress();
  for (let round = 0; round < 20; round++) {
    const state = worldState(all, options);
    for (const province of state.all) if (province.state === "open") for (const poi of province.pois) if (poi.allStars === 0) for (const tier of [1, 2, 3]) all = recordResult(all, poi.id, tier, 1, 3).progress;
  }
  const world = mapOf(worldState(all, options));
  // The provinces' landmarks (their giant roadside attractions): a water still to come keeps clear of them, with room
  // for its bank (the 2027 review, 2026-11-25). A landmark never moves for a water.
  // Every place a landmark stands, in every month checked, for each kind of player: its place follows the lanes, which
  // grow as provinces settle.
  const landmarks = [];
  for (const m of checkMonths) {
    for (const progress of [emptyProgress(), all, keptAll]) {
      for (const mark of createGround(mapOf(worldState(progress, { now: new Date(`${m}-15T12:00:00Z`), extras: APPROVED_TERRAIN }))).landmarks) {
        if (!landmarks.some((c) => Math.hypot(c.x - mark.x, c.z - mark.z) < 1)) landmarks.push({ x: mark.x, z: mark.z, r: mark.radius + 6 * S });
      }
    }
  }
  // Worked out afresh: every arrival not yet come (those already come stay as stored).
  const today = new Date();
  // (`ONLY=a,b`: work out only those waters afresh, every other kept as stored, e.g. to move a landing that a later
  // change to the lanes put under a bridge, without touching waters the owner has signed off.)
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
  const kept = Object.fromEntries(Object.entries(WATER_COURSES).filter(([id]) => hasArrived(WORLD_WATERS.find((w) => w.id === id)?.arrives, today) || (only && !only.has(id))));
  // (`VARIANTS=millrace:3,...`: a water's meander at another phase, where its first lay had lanes crossing it at a slant
  // or running along it; the bridges review's follow-up, 2026-11-27. Only waters worked out afresh take one.)
  const variants = Object.fromEntries((process.env.VARIANTS || "").split(",").filter(Boolean).map((v) => [v.split(":")[0], Number(v.split(":")[1])]));
  const ground = createGround(world, { waterCourses: kept, waterAvoid: landmarks, waterVariants: variants });
  // A water already arrived is kept as stored, and checked: worked out afresh now, it must come out the same (else
  // something about the map round it has changed since it arrived, and a person must decide, never this script).
  const fresh = createGround(world, { waterCourses: {}, waterAvoid: landmarks });
  for (const id of Object.keys(kept).filter((id) => hasArrived(WORLD_WATERS.find((w) => w.id === id)?.arrives, today))) {
    const now = fresh.waters.shapes.find((shape) => shape.id === id);
    const was = kept[id];
    const same = now && (was.lobes ? JSON.stringify(now.lobes.map((l) => [r(l.x), r(l.z), r(l.r)])) === JSON.stringify(was.lobes) : JSON.stringify(now.points.map((p) => [r(p.x), r(p.z)])) === JSON.stringify(was.points.map(([x, z]) => [x, z])));
    if (!same) throw new Error(`${id} has arrived, and worked out afresh it would no longer be where it is: the map round it has changed. It stays as stored; tell the owner.`);
  }
  const out = { ...kept };
  for (const water of WORLD_WATERS.filter((w) => w.arrives)) {
    if (kept[water.id]) continue;
    const shape = ground.waters.shapes.find((s) => s.id === water.id);
    if (!shape) throw new Error(`${water.id}: not drawn`);
    // The landing: a point on a lane of its province (else any lane), a little way from the water and, on a river, along
    // its middle reaches; the first such spot the map actually makes a landing at (tried in turn). Failing every lane, a
    // boat-only jetty on the bank (stored `boatOnly: true`).
    const candidates = [];
    for (const road of ground.roads) {
      const own = road.zoneId === water.province || road.id.includes(water.province);
      for (const p of road.points) {
        const gap = outsideWater(shape, p.x, p.z);
        if (gap < 8 * S || gap > 34 * S) continue;
        if (shape.kind === "river") {
          let near = 0;
          let nd = Infinity;
          shape.points.forEach((q, i) => {
            const d = Math.hypot(q.x - p.x, q.z - p.z);
            if (d < nd) [nd, near] = [d, i];
          });
          const along = near / (shape.points.length - 1);
          if (along < 0.2 || along > 0.8) continue;
        }
        candidates.push({ score: gap + (own ? 0 : 1000), p });
      }
    }
    // And spots off the lanes beside the water, where a lane passes close enough to park on (the landing's walk then
    // crosses the verge).
    if (shape.kind === "river") {
      shape.points.forEach((q, i) => {
        const along = i / (shape.points.length - 1);
        if (along < 0.2 || along > 0.8 || i % 2) return;
        const a = shape.points[Math.max(0, i - 1)];
        const b = shape.points[Math.min(shape.points.length - 1, i + 1)];
        const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        for (const side of [-1, 1]) {
          for (const gap of [12, 16, 22]) {
            const p = { x: q.x + ((b.z - a.z) / len) * side * gap * S, z: q.z - ((b.x - a.x) / len) * side * gap * S };
            const road = ground.distRoad(p.x, p.z);
            if (road < 3 * S || road > 14 * S) continue;
            candidates.push({ score: 500 + road, p });
          }
        }
      });
    }
    // Last, a boat-only jetty (the owner, 2026-11-25): a spot on the bank with no lane beside it that everyone has,
    // where the boat lands and the car meets the player at the nearest lane. Only when no lane-side spot holds.
    const boatOnly = [];
    if (shape.kind === "river") {
      shape.points.forEach((q, i) => {
        const along = i / (shape.points.length - 1);
        if (along < 0.2 || along > 0.8 || i % 2) return;
        const a = shape.points[Math.max(0, i - 1)];
        const b = shape.points[Math.min(shape.points.length - 1, i + 1)];
        const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        for (const side of [-1, 1]) for (const gap of [10, 14]) boatOnly.push({ score: 5000 + Math.abs(along - 0.5) * 100 + gap, p: { x: q.x + ((b.z - a.z) / len) * side * gap * S, z: q.z - ((b.x - a.x) / len) * side * gap * S }, boatOnly: true });
      });
    } else {
      for (let k = 0; k < 24; k++) {
        const angle = (k / 24) * Math.PI * 2;
        for (const gap of [10, 14]) {
          // Out from the lake's middle until clear of its shore by `gap`.
          let t = 0;
          while (t < 400 * S && outsideWater(shape, shape.x + Math.sin(angle) * t, shape.z + Math.cos(angle) * t) < gap * S) t += 0.5 * S;
          boatOnly.push({ score: 5000 + gap + k * 0.01, p: { x: shape.x + Math.sin(angle) * t, z: shape.z + Math.cos(angle) * t }, boatOnly: true });
        }
      }
    }
    boatOnly.sort((a, b) => a.score - b.score);
    candidates.sort((a, b) => a.score - b.score);
    candidates.push(...boatOnly);
    const course = shape.kind === "lake" ? { lobes: shape.lobes.map((l) => [r(l.x), r(l.z), r(l.r)]) } : { points: shape.points.map((p) => [r(p.x), r(p.z), r(p.w ?? 1, 1000)]), joined: shape.joined };
    // A landing the same in every month from its water's own, for a player with nothing open and one with everything
    // (a lane that comes with a later province, or a season's fair, must not move it or leave its berth dry).
    // (And a beta player who kept every province: theirs are on the map, with their lanes, before their months.)
    const worlds = checkMonths.filter((m) => m >= water.arrives).flatMap((m) => [emptyProgress(), all, keptAll].map((progress) => mapOf(worldState(progress, { now: new Date(`${m}-15T12:00:00Z`), extras: APPROVED_TERRAIN }))));
    let landing = null;
    let landingBoatOnly = false;
    for (const { p, boatOnly: only } of [...candidates.filter((c) => !c.boatOnly).slice(0, 400), ...candidates.filter((c) => c.boatOnly)]) {
      const spot = [r(p.x / world.block, 10000), r(p.z / world.block, 10000)];
      const courses = { ...kept, ...out, [water.id]: { ...course, landing: spot, ...(only ? { boatOnly: true } : {}) } };
      let same = null;
      const ok = worlds.every((w) => {
        const trial = createGround(w, { waterCourses: courses });
        // (A landing, and a berth beside it with water under a boat.)
        const stop = trial.waters.stops.find((s) => s.water === water.id && s.kind === "landing");
        if (!stop?.berth || !afloatAt(trial, stop.berth.x, stop.berth.z)) {
          if (process.env.WHY) console.log(water.id, spot, "no landing or dry", w.month);
          return false;
        }
        // Clear of every bridge in that month (the bridges review, 2026-11-27: the Sound Channel's berth lay under its own
        // bridge): its jetty and its berth a deck's width and a boat's length from any deck.
        const underDeck = trial.waters.bridges.some((bridge) => {
          const half = (BRIDGE_MODEL.length * bridgeScale(bridge.span)) / 2 + 4 * S;
          const ux = Math.sin(bridge.yaw);
          const uz = Math.cos(bridge.yaw);
          const a = { x: bridge.x - ux * half, z: bridge.z - uz * half };
          const b = { x: bridge.x + ux * half, z: bridge.z + uz * half };
          return [stop.shore, stop.berth, stop.cast].filter(Boolean).some((q) => segmentDistance(q, a, b) < (BRIDGE_MODEL.width * bridgeScale(bridge.span)) / 2 + 6 * S);
        });
        if (underDeck) {
          if (process.env.WHY) console.log(water.id, spot, "by a bridge", w.month);
          return false;
        }
        // (Boat-only or not the same for every player too: tests/new-waters-fish.test.js, BOAT_ONLY_LANDINGS. A lane-side
        // spot is one the car reaches for every player; else the next is tried, and the boat-only spots come last.)
        if (!only && stop.boatOnly) return false;
        const key = JSON.stringify([...[stop.bank, stop.seat, stop.cast, stop.berth].map((q) => [r(q.x, 10), r(q.z, 10)]), Boolean(stop.boatOnly)]);
        same = same ?? key;
        if (key !== same && process.env.WHY) console.log(water.id, spot, "moved in", w.month);
        return key === same;
      });
      if (ok) {
        landing = spot;
        landingBoatOnly = Boolean(only);
        break;
      }
    }
    if (!landing) throw new Error(`${water.id}: no lane near it makes a landing`);
    out[water.id] = { ...course, landing, ...(landingBoatOnly ? { boatOnly: true } : {}) };
  }
  const head = `// The stored courses of the waters that arrive with their provinces (src/lib/waters.js, \`arrives\`): worked out once by
// \`npm run waters:courses\` (scripts/water-courses.build.js) and kept here, so a water never moves after it arrives,
// whatever arrives after it. GENERATED: do not edit by hand. A water already arrived is never written again (the
// script keeps it); one still to come may be, until its month. Written ${monthKey(today)}.
//   river  { points: [[x, z, w], ...], joined: [start, end], landing: [sx, sz] }   metres; a point's width share
//   lake   { lobes: [[x, z, r], ...], landing: [sx, sz] }                           landing in blocks
//   either, \`boatOnly: true\`: its landing a boat-only jetty, the car meeting the player at the nearest lane
`;
  const body = Object.entries(out)
    .map(([id, course]) => `  ${JSON.stringify(id)}: ${JSON.stringify(course)},`)
    .join("\n");
  writeFileSync("src/lib/water-courses.js", `${head}export const WATER_COURSES = {\n${body}\n};\n`);
});
