import { describe, expect, it } from "vitest";
import { CITIZEN_POOL, citizenParams } from "@/game/citizens";
import { ATOLL } from "@/game/districts/pink-beak-atoll";
import {
  DISTRICTS,
  buildingFootprint,
  crossesLagoon,
  residentParams,
  districtFor,
  districtObstacles,
  districtRoute,
  doorPoint,
  fencePieces,
  gatePathPoints,
  gateOn,
  gatePoint,
  gateSpawn,
  inWater,
  insideDistrict,
  previewPlacements,
  propPosition,
  resolveDistrictTap,
  shoreCircles,
  shorePath,
  sideToward,
  standable,
} from "@/game/district-layout";
import { insideCoast } from "@/game/coast";
import { createGround } from "@/game/overworld-ground";
import { legClearance } from "@/game/town-path";
import { applyWorldResult, mapOf, worldState } from "@/lib/world";
import { emptyProgress } from "@/lib/world-progress";
import { TRANSLATIONS } from "@/lib/strings";
import catalogue from "./fixtures/district-catalogue.json";

// Pink-Beak Atoll as a walkable district: its layout (docs/province-continuity.md, step 3). Pure arithmetic.

const november = { now: new Date(Date.UTC(2026, 10, 6)) };
const visitor = { now: november.now, extras: [{ assetId: "coast-and-boardwalk-terrain-bbbbbb", title: "Coast and Boardwalk Terrain", slotIndex: 0, releases: "2026-11" }] };
const obstacles = districtObstacles(ATOLL);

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

describe("Pink-Beak Atoll on foot", () => {
  it("is the district for Pink-Beak Atoll, and only that", () => {
    expect(districtFor("pink-beak-atoll")).toBe(ATOLL);
    expect(districtFor("fondant-hills")).not.toBe(ATOLL);
  });

  // Districts and the map share Polyfork models on purpose (owner, 2026-11-10: the map should look like the
  // district, and the holes may use the same beach things). Until then each district had to use models of its
  // own, none the map or its holes drew; that rule is retired. Sharing is checked the other way round now: a
  // shared model is still one the catalogue has recorded (below).
  it("uses only models recorded from the catalogue, with knobs and options they really have", () => {
    for (const item of [ATOLL.fence, ...ATOLL.buildings, ...ATOLL.props, ...ATOLL.residents]) {
      const entry = catalogue.assets[item.asset];
      expect(entry, `${item.asset} is not in tests/fixtures/district-catalogue.json`).toBeTruthy();
      for (const [knob, value] of Object.entries(item.params || {})) {
        expect(entry.knobs, `${item.asset} has no knob "${knob}"`).toHaveProperty(knob);
        const kind = entry.knobs[knob];
        if (Array.isArray(kind)) expect(kind, `${item.asset}.${knob}`).toContain(String(value));
        else if (kind === "color") expect(value, `${item.asset}.${knob}`).toMatch(/^#[0-9A-Fa-f]{6}$/);
        else if (kind === "toggle") expect(typeof value).toBe("boolean");
        else expect(typeof value, `${item.asset}.${knob}`).toBe("number");
      }
    }
    for (const resident of ATOLL.residents) expect(catalogue.assets[resident.asset].skeleton, resident.id).toBe(true);
  });

  // AGENTS.md, "Citizens are an approved pool": everyone in the game is a pool body, built adult.
  it("has only residents from the citizen pool, built with the pool's params", () => {
    for (const district of Object.values(DISTRICTS)) {
      for (const resident of district.residents) {
        const entry = CITIZEN_POOL.find((c) => c.id === resident.asset);
        expect(entry, `${district.id} ${resident.id}: ${resident.asset} is not in CITIZEN_POOL`).toBeTruthy();
        const built = residentParams(resident);
        for (const [knob, value] of Object.entries(citizenParams(resident.asset))) {
          expect(built[knob], `${resident.id}.${knob}`).toBe(value);
        }
        const ages = catalogue.assets[resident.asset]?.knobs?.age;
        if (Array.isArray(ages) && ages.some((age) => age === "kid" || age === "teen")) {
          // Grown, never a kid or a teen: adult, or old (the owner, 2026-11-24, giving people who shared a body
          // their own faces).
          expect(["adult", "old"], `${resident.id} can load as a kid or teen`).toContain(built.age);
        }
      }
    }
  });

  it("gives every building its real size, a place inside the fence and a door to stand at", () => {
    const ids = ATOLL.buildings.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const building of ATOLL.buildings) {
      const [w, h, d] = catalogue.assets[building.asset].size_m;
      expect(building.standIn, building.id).toMatchObject({ w: expect.closeTo(w, 1), h: expect.closeTo(h, 1), d: expect.closeTo(d, 1) });
      if (building.label) {
        expect(TRANSLATIONS.en[building.label], building.label).toBeTruthy();
        expect(TRANSLATIONS.en[`${building.label}Sub`], `${building.label}Sub`).toBeTruthy();
      }
      for (const c of buildingFootprint(building)) {
        expect(Math.max(Math.abs(c.x), Math.abs(c.z)) + c.r, `${building.id} inside the fence`).toBeLessThan(ATOLL.walkHalf);
        for (const s of shoreCircles(ATOLL)) expect(Math.hypot(c.x - s.x, c.z - s.z), `${building.id} out of the lagoon`).toBeGreaterThan(c.r + s.r);
      }
      expect(standable(ATOLL, doorPoint(ATOLL, building), obstacles), `${building.id} door`).toBe(true);
    }
  });

  it("keeps buildings and furniture off each other", () => {
    const solid = [
      ...ATOLL.buildings.flatMap((b) => buildingFootprint(b).map((c) => ({ id: b.id, ...c }))),
      ...ATOLL.props.filter((p) => p.solid).map((p, i) => ({ id: `${p.kind}${i}`, ...propPosition(p), r: p.solid })),
    ];
    for (let i = 0; i < solid.length; i++) {
      for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i];
        const b = solid[j];
        if (a.id === b.id) continue;
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} and ${b.id}`).toBeGreaterThan(a.r + b.r);
      }
    }
    for (const prop of ATOLL.props) {
      const at = propPosition(prop);
      expect(Math.max(Math.abs(at.x), Math.abs(at.z)), `${prop.asset} inside the fence`).toBeLessThan(ATOLL.fence.inset);
      expect(inWater(ATOLL, at), `${prop.asset} on dry land`).toBe(false);
    }
    for (const resident of ATOLL.residents) expect(inWater(ATOLL, propPosition(resident)), resident.id).toBe(false);
  });

  // Puttington is a circle; the Atoll must not be one.
  it("has some personality: an off-centre lagoon, buildings at different distances, gates off the middle", () => {
    const lobes = ATOLL.lagoon.lobes;
    expect(lobes.length).toBeGreaterThan(1);
    const area = lobes.reduce((sum, l) => sum + l.r * l.r, 0);
    const cx = lobes.reduce((sum, l) => sum + l.x * l.r * l.r, 0) / area;
    const cz = lobes.reduce((sum, l) => sum + l.z * l.r * l.r, 0) / area;
    expect(Math.hypot(cx, cz)).toBeGreaterThan(2);
    const distances = ATOLL.buildings.filter((b) => b.label).map((b) => Math.hypot(b.x - cx, b.z - cz));
    expect(Math.max(...distances) - Math.min(...distances)).toBeGreaterThan(3);
    expect(ATOLL.gates.filter((g) => g.offset !== 0).length).toBeGreaterThanOrEqual(3);
  });

  it("has a shore path that goes all the way round the lagoon with dry feet", () => {
    const ring = shorePath(ATOLL);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      expect(crossesLagoon(ATOLL, a, b), `shore path ${i}`).toBe(false);
      expect(legClearance(a, b, obstacles, ATOLL.citizenRadius), `shore path ${i}`).toBeGreaterThanOrEqual(-1e-6);
    }
    // It goes round: the turning adds up to a whole circle.
    let turn = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const c = ring[(i + 2) % ring.length];
      let d = Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x);
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      turn += d;
    }
    expect(Math.abs(turn)).toBeCloseTo(2 * Math.PI, 3);
  });

  // Since 2026-11-08 the Atoll's edge is a natural coastline (src/game/coast.js, docs/province-builder.md), and
  // the fence follows it: this replaces the square edge's count of runs per side.
  it("leaves a gap in the fence at every gate, and none anywhere else", () => {
    const pieces = fencePieces(ATOLL);
    const { length, gap } = ATOLL.fence;
    const gates = ATOLL.gates.map((gate) => gatePoint(ATOLL, gate));
    for (const [i, at] of gates.entries()) {
      for (const piece of pieces) expect(Math.hypot(piece.x - at.x, piece.z - at.z) - length / 2, `${ATOLL.gates[i].side} gate`).toBeGreaterThanOrEqual(gap / 2 - 1e-6);
    }
    // Round the coast, each run meets the next, except across a gate.
    for (let i = 0; i < pieces.length; i++) {
      const a = pieces[i];
      const b = pieces[(i + 1) % pieces.length];
      const apart = Math.hypot(b.x - a.x, b.z - a.z);
      const gateBetween = gates.some((g) => Math.hypot(g.x - a.x, g.z - a.z) < apart && Math.hypot(g.x - b.x, g.z - b.z) < apart);
      if (!gateBetween) expect(apart, `run ${i}`).toBeLessThan(length * 1.1);
    }
    expect(pieces.every((p) => !insideDistrict(ATOLL, p) && insideCoast(ATOLL.coast, p))).toBe(true);
  });

  // The edge contract: wherever a road on the map crosses into the Atoll, the district has a gate on that side.
  it.each([
    ["a fresh world", () => mapOf(worldState(emptyProgress(), november))],
    ["a fully opened world", () => mapOf(worldState(openedWorld(november), november))],
    ["a world with a province at the Border Crossing", () => mapOf(worldState(emptyProgress(), visitor))],
  ])("has a gate for every road into the Atoll in %s", (_, build) => {
    const world = build();
    const ground = createGround(world);
    const atoll = world.provinces.find((p) => p.id === ATOLL.id);
    const places = new Map([[world.hub.id, world.hub], ...world.provinces.map((p) => [p.id, p])]);
    const sides = new Set();
    for (const road of ground.roads) {
      for (const node of road.id.split(">")) {
        const pair = node.split("~");
        if (pair.length !== 2 || !pair.includes(ATOLL.id)) continue;
        const other = places.get(pair.find((id) => id !== ATOLL.id));
        if (other) sides.add(sideToward(atoll, other));
      }
    }
    expect(sides.has("east"), "the road from Puttington").toBe(true);
    for (const side of sides) expect(gateOn(ATOLL, side), side).toBeTruthy();
  });

  // A gate's path leads somewhere: on from where a visitor arrives to the shore path or Main Street, never
  // through a building, and always inside the district.
  it("draws every gate's path on to the nearest path, round the buildings", () => {
    for (const district of Object.values(DISTRICTS)) {
      for (const gate of district.gates) {
        const points = gatePathPoints(district, gate);
        expect(points.length, `${district.id} ${gate.side}`).toBeGreaterThanOrEqual(2);
        expect(points[1]).toEqual(gateSpawn(district, gate));
        for (const p of points.slice(1)) expect(insideDistrict(district, p), `${district.id} ${gate.side}`).toBe(true);
      }
    }
    // On the Atoll every way in joins a path.
    for (const gate of ATOLL.gates) expect(gatePathPoints(ATOLL, gate).length, gate.side).toBe(3);
  });

  it("puts a tap anywhere, sea and lagoon included, somewhere a citizen can stand", () => {
    for (let x = -32; x <= 32; x += 0.9) {
      for (let z = -32; z <= 32; z += 0.9) {
        const at = resolveDistrictTap(ATOLL, { x, z }, obstacles);
        expect(standable(ATOLL, at, obstacles), `tap at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
    }
    // A tap on dry, open sand is taken as it is.
    const open = gateSpawn(ATOLL, ATOLL.gates[0]);
    expect(resolveDistrictTap(ATOLL, open, obstacles)).toEqual(open);
  });

  it("walks from every gate to every door, and between gates, without bumping into anything", () => {
    const places = [...ATOLL.gates.map((g) => ({ id: g.side, at: gateSpawn(ATOLL, g) })), ...ATOLL.buildings.filter((b) => b.label).map((b) => ({ id: b.id, at: doorPoint(ATOLL, b) }))];
    for (const { id, at } of places) expect(standable(ATOLL, at, obstacles), id).toBe(true);
    for (const from of places) {
      for (const to of places) {
        if (from === to) continue;
        const route = districtRoute(ATOLL, from.at, to.at, obstacles);
        let here = from.at;
        for (const next of route) {
          expect(legClearance(here, next, obstacles, ATOLL.citizenRadius), `${from.id} to ${to.id}`).toBeGreaterThanOrEqual(-1e-6);
          expect(insideDistrict(ATOLL, next), `${from.id} to ${to.id} stays inside`).toBe(true);
          here = next;
        }
        expect(here).toEqual(to.at);
      }
    }
  });
});

// The silly-seaside look (docs/province-lookdev.md): follies on the district, and the district in miniature
// round its landmark on the map. Pure arithmetic, like the rest of this file.
describe("Pink-Beak Atoll's look", () => {
  it("keeps every folly where it belongs: floats in the lagoon, the rest on dry sand clear of everything", () => {
    const others = [
      ...ATOLL.buildings.flatMap((b) => buildingFootprint(b)),
      ...ATOLL.props.filter((p) => p.solid).map((p) => ({ ...propPosition(p), r: p.solid })),
      ...ATOLL.residents.map((r) => ({ ...propPosition(r), r: 0.38 })),
    ];
    for (const folly of ATOLL.follies) {
      if (folly.kind === "flamingo-float") {
        const across = (1.7 + 0.6) * folly.scale;
        expect(ATOLL.lagoon.lobes.some((l) => Math.hypot(folly.x - l.x, folly.z - l.z) + across < l.r), `${folly.kind} at ${folly.x},${folly.z} afloat`).toBe(true);
        continue;
      }
      expect(folly.solid, folly.kind).toBeGreaterThan(0);
      expect(inWater(ATOLL, folly), `${folly.kind} on dry land`).toBe(false);
      expect(Math.max(Math.abs(folly.x), Math.abs(folly.z)) + folly.solid).toBeLessThan(ATOLL.walkHalf);
      for (const o of others) expect(Math.hypot(folly.x - o.x, folly.z - o.z), `${folly.kind} at ${folly.x},${folly.z}`).toBeGreaterThan(folly.solid + o.r);
    }
    for (const pool of ATOLL.tidePools) expect(inWater(ATOLL, pool)).toBe(false);
  });

  it("walks round the follies on the sand", () => {
    const solid = ATOLL.follies.filter((f) => f.solid);
    expect(obstacles.filter((o) => solid.some((f) => f.x === o.x && f.z === o.z && f.solid === o.r)).length).toBe(solid.length);
  });

  it("fits its miniature round the landmark's pond on the map, every building copied from the district", () => {
    const world = mapOf(worldState(emptyProgress(), november));
    const mark = createGround(world).landmarks.find((entry) => entry.zoneId === ATOLL.id);
    expect(mark?.pond).toBeGreaterThan(0);
    const placed = previewPlacements(ATOLL, mark.pond);
    expect(placed.length).toBe(ATOLL.preview.pieces.length);
    for (const piece of ATOLL.preview.pieces) if (piece.of) expect(ATOLL.buildings.some((b) => b.id === piece.of), piece.of).toBe(true);
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      expect(Math.hypot(a.x, a.z) - a.r, "outside the kerb").toBeGreaterThan(mark.pond + 0.7);
      expect(Math.hypot(a.x, a.z) + a.r, "inside the landmark's ground").toBeLessThan(mark.radius);
      for (const b of placed.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r);
    }
  });
});