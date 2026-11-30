// Every district, hand-made or generated, walkable end to end: the checks Pink-Beak Atoll was built against
// (tests/district.test.js), run over them all. Pure arithmetic.
import { describe, expect, it } from "vitest";
import { DISTRICTS, allDistricts, buildingFootprint, crossesLagoon, districtObstacles, districtRoute, doorPoint, fairDistricts, gateSpawn, insideDistrict, inWater, propPosition, resolveDistrictTap, shoreCircles, shorePath, standable } from "@/game/district-layout";
import { legClearance } from "@/game/town-path";
import catalogue from "./fixtures/district-catalogue.json";

const november = { now: new Date(Date.UTC(2026, 10, 8)) };
// Every season's fair, not only the one on now.
const districts = [...new Set([...Object.values(DISTRICTS), ...allDistricts(november), ...fairDistricts(2026)])];

describe.each(districts.map((d) => [d.id, d]))("%s on foot", (_, district) => {
  const obstacles = districtObstacles(district);

  it("uses only models from the catalogue, with knobs they really have", () => {
    for (const item of [district.fence, district.landmark, ...district.buildings, ...district.props, ...district.residents, ...district.creatures]) {
      const entry = catalogue.assets[item.asset];
      expect(entry, `${item.asset} is not in tests/fixtures/district-catalogue.json`).toBeTruthy();
      for (const [knob, value] of Object.entries(item.params || {})) {
        expect(entry.knobs, `${item.asset} has no knob "${knob}"`).toHaveProperty(knob);
        const kind = entry.knobs[knob];
        if (Array.isArray(kind)) expect(kind, `${item.asset}.${knob}`).toContain(String(value));
        else if (kind === "color") expect(value).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it("keeps every building inside the fence, out of the water, off the others, with a door to stand at", () => {
    const circles = district.buildings.flatMap((b) => buildingFootprint(b).map((c) => ({ id: b.id, ...c })));
    for (const building of district.buildings) {
      const [w, h, d] = catalogue.assets[building.asset].size_m;
      expect(building.standIn, building.id).toMatchObject({ w: expect.closeTo(w, 1), h: expect.closeTo(h, 1), d: expect.closeTo(d, 1) });
      for (const c of buildingFootprint(building)) {
        expect(Math.max(Math.abs(c.x), Math.abs(c.z)) + c.r, `${building.id} inside`).toBeLessThan(district.walkHalf);
        for (const s of shoreCircles(district)) expect(Math.hypot(c.x - s.x, c.z - s.z), `${building.id} dry`).toBeGreaterThan(c.r + s.r);
      }
      expect(standable(district, doorPoint(district, building), obstacles), `${building.id} door`).toBe(true);
    }
    const solid = [...circles, ...district.props.filter((p) => p.solid).map((p, i) => ({ id: `${p.kind}${i}`, ...propPosition(p), r: p.solid })), ...district.features.filter((f) => f.solid).map((f) => ({ id: f.id, ...f }))];
    for (let i = 0; i < solid.length; i++) {
      for (const b of solid.slice(i + 1)) {
        if (solid[i].id === b.id) continue;
        expect(Math.hypot(solid[i].x - b.x, solid[i].z - b.z), `${solid[i].id} and ${b.id}`).toBeGreaterThan(solid[i].r + b.r);
      }
    }
    for (const prop of district.props) {
      expect(Math.max(Math.abs(prop.x), Math.abs(prop.z)), `${prop.asset} inside`).toBeLessThan(district.fence.inset);
      if (prop.solid) expect(inWater(district, prop), `${prop.asset} dry`).toBe(false);
    }
  });

  it("has a bank or shore path round its water with dry feet", () => {
    const ring = shorePath(district);
    expect(ring.length === 0).toBe(district.lagoon.lobes.length === 0);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      expect(crossesLagoon(district, a, b), `path ${i}`).toBe(false);
      expect(legClearance(a, b, obstacles, district.citizenRadius), `path ${i}`).toBeGreaterThanOrEqual(-1e-6);
      expect(insideDistrict(district, a), `path ${i} inside`).toBe(true);
    }
  });

  it("puts a tap anywhere somewhere a citizen can stand", () => {
    for (let x = -district.half - 2; x <= district.half + 2; x += 1.7) {
      for (let z = -district.half - 2; z <= district.half + 2; z += 1.7) {
        expect(standable(district, resolveDistrictTap(district, { x, z }, obstacles), obstacles), `tap at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
    }
  });

  it("walks from every gate to every door and every open place, without bumping into anything", () => {
    const places = [
      ...district.gates.map((g) => ({ id: g.side, at: gateSpawn(district, g) })),
      ...district.buildings.map((b) => ({ id: b.id, at: doorPoint(district, b) })),
      ...district.features.filter((f) => !f.solid && standable(district, f, obstacles)).map((f) => ({ id: f.id, at: { x: f.x, z: f.z } })),
    ];
    for (const { id, at } of places) expect(standable(district, at, obstacles), id).toBe(true);
    for (const from of places) {
      for (const to of places) {
        if (from === to) continue;
        let here = from.at;
        for (const next of districtRoute(district, from.at, to.at, obstacles)) {
          expect(legClearance(here, next, obstacles, district.citizenRadius), `${from.id} to ${to.id}`).toBeGreaterThanOrEqual(-1e-6);
          expect(insideDistrict(district, next), `${from.id} to ${to.id} inside`).toBe(true);
          here = next;
        }
        expect(here).toEqual(to.at);
      }
    }
  });
});