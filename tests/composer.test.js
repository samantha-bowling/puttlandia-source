// Shaped holes, finished and rated (src/game/composer.js): the promises in docs/course-pieces.md, section 7, on
// a fixed sample of seeds in every band. The route grower's own rules are in tests/routes.test.js; the slow,
// thorough version of these checks is `npm run qa:courses`.
import { beforeAll, describe, expect, it } from "vitest";
import COSTS from "@/game/beat-costs.json";
import { BEATS, GREENS, beatVersions } from "@/game/beats";
import { routeCost, routeLine, surveyHole } from "@/game/caddie";
import { BANDS, composeHole, makeHole, regionsOf } from "@/game/composer";
import { growRoute, routeToCourse } from "@/game/routes";
import { courseOf, onCourse, padAt } from "@/game/course";
import { SHAPE_NAMES, generateHole } from "@/game/generator";
import { PHYS, createWorld, obstacleRadius, puttWorld, stepWorld } from "@/game/physics";
import { fewestStrokes } from "../qa/fewest";

const SAMPLE = { steady: 8, testing: 8, feature: 5, championship: 3 };
const made = [];

beforeAll(() => {
  for (const [band, count] of Object.entries(SAMPLE)) {
    for (let i = 0; i < count; i++) made.push({ band, seed: `COMPOSE-${band}-${i}`, result: composeHole(`COMPOSE-${band}-${i}`, { band }) });
  }
}, 600000);

const holes = () => made.filter((m) => m.result).map((m) => ({ ...m, hole: m.result.hole, rating: m.result.rating }));

describe("making shaped holes", () => {
  it("makes a hole for nearly every seed (the straight layouts cover the rest)", () => {
    expect(made.filter((m) => !m.result).length).toBeLessThanOrEqual(1);
  });

  it("is the same hole every time it is asked for", () => {
    for (const { band, seed, result } of made.slice(0, 2)) expect(composeHole(seed, { band })).toEqual(result);
  }, 120000);
});

describe("a fair par", () => {
  it("was finished by the robot every round, par 2 to 5, and a perfect round beats it (a championship's by two)", () => {
    for (const { band, hole, rating, seed } of holes()) {
      expect(rating.ok, seed).toBe(true);
      expect(rating.par).toBeGreaterThanOrEqual(2);
      expect(rating.par).toBeLessThanOrEqual(5);
      expect(rating.pro, seed).toBeLessThanOrEqual(rating.par - (band === "championship" ? 2 : 1));
      expect(rating.scores[rating.scores.length - 1], seed).toBeLessThanOrEqual(9);
      expect(hole.sections.length).toBeGreaterThan(0);
    }
  });

  it("is skill more than luck, and a hazard is a risk, not a certainty", () => {
    for (const { band, rating, seed } of holes()) {
      expect(rating.luck, seed).toBeLessThanOrEqual(band === "championship" ? 1.1 : 1.3);
      expect(rating.wet, seed).toBeLessThanOrEqual(0.5);
    }
  });

  it("lands in its difficulty band, nearly always, and never far outside it", () => {
    const list = holes();
    const inBand = list.filter(({ band, rating }) => rating.average >= BANDS[band][0] && rating.average < BANDS[band][1]);
    expect(inBand.length / list.length).toBeGreaterThanOrEqual(0.9);
    for (const { band, rating, seed } of list) {
      const [lo, hi] = BANDS[band];
      const outside = rating.average < lo ? lo - rating.average : rating.average >= hi ? rating.average - hi : 0;
      expect(outside, seed).toBeLessThanOrEqual(0.75);
    }
  });

  it("does not hide a short cut: par is never more than two over the fewest strokes possible", () => {
    for (const { hole, rating, seed } of holes().slice(0, 3)) expect(rating.par - fewestStrokes(hole), seed).toBeLessThanOrEqual(2);
  }, 300000);

  it("counts the strokes each section takes", () => {
    for (const { hole, rating } of holes()) {
      expect(rating.sections).toHaveLength(hole.sections.length);
      const total = rating.sections.reduce((a, b) => a + b, 0);
      // Every stroke is played from some section; penalty strokes are not played from anywhere.
      expect(total).toBeLessThanOrEqual(rating.average + 1e-9);
      expect(total).toBeGreaterThan(rating.average * 0.6);
    }
  });
});

describe("a sound shape", () => {
  it("puts the tee, the cup and every obstacle on turf, clear of the edges", () => {
    for (const { hole, seed } of holes()) {
      const course = courseOf(hole);
      expect(onCourse(course, hole.tee.x, hole.tee.z, PHYS.wallInset), `${seed} tee`).toBe(true);
      expect(onCourse(course, hole.cup.x, hole.cup.z, PHYS.cupRadius), `${seed} cup`).toBe(true);
      for (const obs of hole.obstacles) expect(onCourse(course, obs.x, obs.z, obstacleRadius(obs.type) + 0.3), `${seed} ${obs.type}`).toBe(true);
      for (const pond of hole.water) {
        for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) expect(padAt(course, pond.x + (dx * pond.w) / 2, pond.z + (dz * pond.d) / 2), `${seed} pond`).not.toBe(null);
      }
    }
  });

  it("visits every section on the way to the cup, without needing a pipe", () => {
    for (const { hole, seed } of holes()) {
      const dry = { ...hole, pipes: [] };
      const course = courseOf(dry);
      const owner = new Map();
      hole.sections.forEach((section, index) => section.pads.forEach((id) => owner.set(id, index)));
      const visited = new Set();
      for (const point of routeLine(dry)) {
        const pad = padAt(course, point.x, point.z);
        if (pad) visited.add(owner.get(pad.id));
      }
      hole.sections.forEach((section, index) => {
        if (section.role !== "detour") expect(visited.has(index), `${seed} section ${index + 1}`).toBe(true);
      });
    }
  });

  it("keeps set pieces and other dressing ground off the turf", () => {
    const overlaps = (a, pad) => Math.abs(a.x - pad.x) < (a.w + pad.w) / 2 - 1e-6 && Math.abs(a.z - pad.z) < (a.d + pad.d) / 2 - 1e-6;
    for (const { hole, seed } of holes()) {
      for (const spot of [hole.setPiece, ...hole.offCourse].filter(Boolean)) {
        for (const pad of hole.pads) expect(overlaps(spot, pad), seed).toBe(false);
      }
    }
  });

  it("makes every pipe a real short cut: the robot's route is cheaper with it than without", () => {
    // Every grown route with a pipe, made as a plain hole (no robot needed), and the rated ones in the sample.
    const piped = holes().filter(({ hole }) => hole.pipes.length);
    for (let i = 0; i < 200 && piped.length < 12; i++) {
      const seed = `PIPED-${i}`;
      const route = growRoute(seed, "feature");
      if (!route || !route.pipe) continue;
      const course = routeToCourse(route);
      const regions = regionsOf(route, course);
      const deal = regions.map((region) => (region ? { id: region.forced ? `beat:${region.forced}` : "beat:open", level: 0 } : null));
      deal.push({ id: "green:plain", level: 0 });
      deal.greenIndex = regions.length;
      const built = makeHole(seed, route, course, regions, deal, 0);
      if (built.hole) piped.push({ hole: built.hole, seed });
    }
    expect(piped.length).toBeGreaterThanOrEqual(6);
    for (const { hole, seed } of piped) {
      const dry = { ...hole, pipes: [] };
      expect(routeCost(surveyHole(hole), hole.tee.x, hole.tee.z), seed).toBeLessThan(routeCost(surveyHole(dry), hole.tee.x, hole.tee.z));
    }
  });

  it("lands every pipe's exit on turf, pointing the way the lane goes", () => {
    const piped = holes().filter(({ hole }) => hole.pipes.length);
    for (const { hole, seed } of piped) {
      const course = courseOf(hole);
      for (const pipe of hole.pipes) {
        expect(onCourse(course, pipe.out.x, pipe.out.z, PHYS.wallInset), seed).toBe(true);
        expect(onCourse(course, pipe.out.x + pipe.dir.x, pipe.out.z + pipe.dir.z, PHYS.wallInset), seed).toBe(true);
      }
    }
  });
});

describe("variety", () => {
  it("uses many shapes, beats and greens across the sample", () => {
    const list = holes();
    expect(new Set(list.map(({ hole }) => hole.shape)).size).toBeGreaterThanOrEqual(4);
    const beats = new Set(list.flatMap(({ hole }) => hole.sections.map((s) => s.beat)));
    expect([...beats].filter((b) => BEATS[b]).length).toBeGreaterThanOrEqual(5);
    const greens = new Set(list.flatMap(({ hole }) => hole.sections.filter((s) => s.green).map((s) => s.green)));
    expect(greens.size).toBeGreaterThanOrEqual(4);
  });

  it("never deals the same beat twice in one hole", () => {
    for (const { hole, seed } of holes()) {
      const beats = hole.sections.map((s) => s.beat).filter((b) => BEATS[b] && b !== "open");
      expect(new Set(beats).size, seed).toBe(beats.length);
    }
  });
});

describe("the beat cost table", () => {
  it("was measured, for the beats as they are now", () => {
    expect(COSTS.measured).toBe(true);
    expect(COSTS.versions, "a beat changed: rebuild the table with npm run qa:courses").toEqual(beatVersions());
    for (const id of Object.keys(BEATS)) expect(COSTS.costs[`beat:${id}`], id).toBeTruthy();
    for (const id of Object.keys(GREENS)) expect(COSTS.costs[`green:${id}`], id).toBeTruthy();
  });
});

describe("through the generator", () => {
  it("makes a shaped hole when asked for one by name, titled by its shape", () => {
    const hole = generateHole("GENERATOR-ROUTE-1", { layout: "route", targetPar: 4 });
    expect(hole.layout).toBe("route");
    expect(hole.pads.length).toBeGreaterThan(1);
    expect(SHAPE_NAMES[hole.shape]).toContain(hole.title);
    expect(hole.rating.fallback).toBe(false);
  }, 120000);

  it("plays a looking-glass shaped hole as the exact mirror of the original", () => {
    const original = generateHole("GENERATOR-ROUTE-2", { layout: "route", band: "testing" });
    const mirrored = generateHole("GENERATOR-ROUTE-2", { layout: "route", band: "testing", mirror: true });
    expect(mirrored.par).toBe(original.par);
    const a = createWorld(original);
    const b = createWorld(mirrored);
    for (const [vx, vz] of [[0.1, -0.2], [-0.15, -0.12]]) {
      puttWorld(a, vx, vz);
      puttWorld(b, -vx, vz);
      for (let i = 0; i < 1500 && (a.moving || b.moving); i++) {
        stepWorld(a);
        stepWorld(b);
        expect(b.ball.x).toBe(-a.ball.x + 0);
        expect(b.ball.z).toBe(a.ball.z);
      }
    }
  }, 120000);
});

// A daily event's promise (src/game/generator.js) on a shaped hole: the composer puts the promised obstacle on it.
describe("a shaped hole on an event day", () => {
  for (const promise of ["windmill", "gnome", "boost", "flamingo", "molasses", "bumper"]) {
    it(`has its ${promise}, on open ground`, () => {
      const made = composeHole(`PROMISE-${promise}`, { band: "steady", promise });
      expect(made).toBeTruthy();
      const found = made.hole.obstacles.filter((obs) => obs.type === promise);
      expect(found.length).toBeGreaterThan(0);
      for (const obs of found) {
        if (obs.type === "boost") expect(Math.abs(obs.facing.x) + Math.abs(obs.facing.z)).toBe(1);
        if (obs.type === "bumper") {
          // Its whole slide stays on the course, clear of the rail.
          const shape = courseOf(made.hole);
          for (const end of [-1, 1]) {
            const x = obs.axis === "z" ? obs.x : obs.x + end * obs.travel;
            const z = obs.axis === "z" ? obs.z + end * obs.travel : obs.z;
            expect(onCourse(shape, x, z, obstacleRadius("bumper")), "bumper reaches the rail").toBe(true);
          }
        }
        for (const r of [...made.hole.water, ...made.hole.blocks]) {
          expect(Math.abs(obs.x - r.x) < r.w / 2 && Math.abs(obs.z - r.z) < r.d / 2, `${promise} inside a pond or planter`).toBe(false);
        }
      }
    }, 300000);
  }
});
