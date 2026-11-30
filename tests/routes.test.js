// The route grower (src/game/routes.js): shapes grown by rule. These checks need no robot, so they run over
// hundreds of seeds. tests/composer.test.js rates finished holes. docs/course-pieces.md, section 7.
import { describe, expect, it } from "vitest";
import { courseOf, heightOn, onCourse, padAt } from "@/game/course";
import { routeCost, surveyHole } from "@/game/caddie";
import { PHYS } from "@/game/physics";
import { DIRS, ROUTE_LIMIT, ROUTE_PLANS, SHAPES, classifyRoute, growRoute, routeToCourse } from "@/game/routes";

const BANDS = Object.keys(ROUTE_PLANS);
const sample = [];
for (const band of BANDS) for (let i = 0; i < 120; i++) sample.push({ band, seed: `ROUTE-${band}-${i}` });
const grown = sample.map(({ band, seed }) => ({ band, seed, route: growRoute(seed, band) }));
const chebyshev = (a, b) => Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j));

describe("growing a route", () => {
  it("always grows one, for every band", () => {
    expect(grown.filter((g) => !g.route)).toEqual([]);
  });

  it("is the same route every time it is asked for", () => {
    for (const { band, seed, route } of grown.slice(0, 40)) expect(growRoute(seed, band)).toEqual(route);
  });

  it("keeps to its band's plan: legs, and the size limit", () => {
    for (const { band, route } of grown) {
      const plan = ROUTE_PLANS[band];
      expect(route.legs.length).toBeGreaterThanOrEqual(plan.legs[0]);
      expect(route.legs.length).toBeLessThanOrEqual(plan.legs[1]);
      const all = [...route.cells, ...(route.fork ? route.fork.cells : [])];
      const across = Math.max(...all.map((c) => c.i)) - Math.min(...all.map((c) => c.i)) + 1;
      const along = Math.max(...all.map((c) => c.j)) - Math.min(...all.map((c) => c.j)) + 1;
      expect(Math.min(across, along)).toBeLessThanOrEqual(ROUTE_LIMIT.across);
      expect(Math.max(across, along)).toBeLessThanOrEqual(ROUTE_LIMIT.along);
    }
  });

  it("never crosses or touches itself: each plot meets only the plots before and after it", () => {
    for (const { route } of grown) {
      const { cells } = route;
      for (let a = 0; a < cells.length; a++) {
        for (let b = a + 1; b < cells.length; b++) {
          const d = chebyshev(cells[a], cells[b]);
          expect(d, `cells ${a} and ${b}`).toBeGreaterThan(0);
          if (b - a === 1) expect(Math.abs(cells[a].i - cells[b].i) + Math.abs(cells[a].j - cells[b].j)).toBe(1);
          // Two apart: in a line, or round a corner (diagonal). Further apart: never touching.
          else if (b - a > 2) expect(d, `cells ${a} and ${b}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("turns at every corner, left or right, never back on itself", () => {
    for (const { route } of grown) {
      for (let k = 1; k < route.legs.length; k++) {
        const a = DIRS[route.legs[k - 1].dir];
        const b = DIRS[route.legs[k].dir];
        expect(a.di * b.di + a.dj * b.dj + 0).toBe(0);
      }
    }
  });
});

describe("from a route to a course", () => {
  const courses = grown.map(({ route, band, seed }) => ({ route, band, seed, course: routeToCourse(route) }));

  it("is centred on the origin, and its width and length are its bounds", () => {
    for (const { course } of courses) {
      const shape = courseOf({ ...course, pads: course.pads });
      expect(shape.minX + shape.maxX).toBeCloseTo(0, 9);
      expect(shape.minZ + shape.maxZ).toBeCloseTo(0, 9);
      expect(shape.maxX - shape.minX).toBeCloseTo(course.width, 9);
      expect(shape.maxZ - shape.minZ).toBeCloseTo(course.length, 9);
    }
  });

  it("joins every plot to the next with no wall between, at the same height", () => {
    for (const { course, route } of courses) {
      const shape = courseOf({ width: course.width, length: course.length, pads: course.pads });
      for (let index = 1; index < course.cellAt.length; index++) {
        const a = course.cellAt[index - 1];
        const b = course.cellAt[index];
        // The middle of the side the two share is on the course, clear of every edge.
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        expect(onCourse(shape, mx, mz, PHYS.wallInset), `between plots ${index - 1} and ${index}`).toBe(true);
        const padA = padAt(shape, mx - (b.x - a.x) * 0.01, mz - (b.z - a.z) * 0.01);
        const padB = padAt(shape, mx + (b.x - a.x) * 0.01, mz + (b.z - a.z) * 0.01);
        expect(Math.abs(heightOn(padA, mx, mz) - heightOn(padB, mx, mz))).toBeLessThan(0.011);
      }
      // A fork's detour joins too, at both ends.
      if (route.fork) {
        const detour = course.sections.find((s) => s.role === "detour");
        expect(detour.pads).toHaveLength(3);
      }
    }
  });

  it("leaves a way from the tee's plot to the green's for the robot", () => {
    for (const { course } of courses.slice(0, 120)) {
      const first = course.cellAt[0];
      const last = course.cellAt[course.cellAt.length - 1];
      const hole = { width: course.width, length: course.length, pads: course.pads, tee: { x: first.x, z: first.z }, cup: { x: last.x, z: last.z }, walls: [], blocks: [], water: [], obstacles: [] };
      expect(routeCost(surveyHole(hole), first.x, first.z)).toBeLessThan(1e8);
    }
  });

  it("keeps climbs to slopes a ball cannot rest on, and sidehills to ones it can", () => {
    for (const { course } of courses) {
      for (const pad of course.pads) {
        if (!pad.tilt) continue;
        const grade = Math.sqrt(pad.tilt.x * pad.tilt.x + pad.tilt.z * pad.tilt.z);
        if (pad.slope) expect(grade).toBeGreaterThan(PHYS.restTilt);
        else expect(grade).toBeLessThanOrEqual(PHYS.restTilt);
      }
    }
  });

  it("finds ground for a set piece inside most routes that turn back on themselves", () => {
    const turning = courses.filter(({ route }) => ["hairpin", "switchback", "fork"].includes(classifyRoute(route).shape));
    expect(turning.length).toBeGreaterThan(10);
    const withSpot = turning.filter(({ course }) => course.offCourse.some((spot) => spot.around >= 3));
    expect(withSpot.length / turning.length).toBeGreaterThan(0.9);
  });
});

describe("naming the shape", () => {
  const named = grown.map(({ route }) => classifyRoute(route));

  it("names every route with one of the shapes", () => {
    for (const { shape } of named) expect(SHAPES).toContain(shape);
  });

  it("grows every shape the classifier knows, except a plain straight (the straight layouts' job)", () => {
    const seen = new Set(named.map((n) => n.shape));
    for (const shape of SHAPES.filter((s) => s !== "straight")) expect(seen, shape).toContain(shape);
  });

  it("grows every extra: climbs, sidehills, pipes and forks", () => {
    const tags = new Set(named.flatMap((n) => n.tags));
    for (const tag of ["climb", "sidehill", "pipe", "fork"]) expect(tags, tag).toContain(tag);
  });

  it("does not let one shape take over (championships, always three legs, aside)", () => {
    const ordinary = grown.filter((g) => g.band !== "championship").map(({ route }) => classifyRoute(route));
    const counts = {};
    for (const { shape } of ordinary) counts[shape] = (counts[shape] || 0) + 1;
    for (const [shape, count] of Object.entries(counts)) expect(count / ordinary.length, shape).toBeLessThan(0.4);
  });
});
