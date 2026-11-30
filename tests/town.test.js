import { describe, expect, it } from "vitest";
import { APPLICANTS_PER_ROUND, CITIZEN_POOL, citizenById, dealApplicants, standInLook } from "@/game/citizens";
import { createSeededRng } from "@/game/rng";
import { DETERMINISTIC_EVENTS } from "@/lib/game-data/calendar";
import {
  TOWN,
  TOWN_BALL,
  buildingPosition,
  buntingSpans,
  landmarkPosition,
  landmarkReach,
  keeperSpot,
  clampToWalkable,
  doorPoint,
  onPaving,
  onRoad,
  propPosition,
  townAssetIds,
  townBallSpot,
  townBallStep,
  townObstacles,
  villagePieces,
  villageSpurs,
} from "@/game/town-layout";
import { legClearance, planRoute } from "@/game/town-path";
import { createWalkerMind, isPlaza, nearestOnNetwork, planWalk, resolveTap, shortestPath, townNetwork, townStops } from "@/game/town-nav";
import { TRANSLATIONS } from "@/lib/strings";
import { CAST } from "@/people/cast";
import { townHouseholds, townPeople } from "@/people/registry";

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]|\u{FE0F}|\u{200D}/u;
const obstacles = townObstacles();
const distance = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));
const standable = (point) => (onPaving(point) || onRoad(point)) && obstacles.every((o) => distance(point, o) >= o.r + TOWN.citizenRadius);
// Beyond the square a citizen walks the paths: a point on one counts as standing room too.
const onAPath = (point) => nearestOnNetwork(point).distance < 1e-6;

// A walk is sound if every leg of it stays clear of the fountain and the furniture.
function walk(from, to) {
  const route = planRoute(from, to, obstacles);
  let at = from;
  let worst = Infinity;
  for (const next of route) {
    worst = Math.min(worst, legClearance(at, next, obstacles));
    at = next;
  }
  return { route, worst, end: at };
}

describe("Puttington's layout", () => {
  it("gives every building a name, an understudy and a door a citizen can stand at", () => {
    const ids = TOWN.buildings.map((building) => building.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const building of TOWN.buildings) {
      expect(TRANSLATIONS.en[building.label], building.label).toBeTruthy();
      expect(building.asset).toMatch(/^[a-z0-9-]+$/);
      expect(building.standIn.w).toBeGreaterThan(0);
      expect(building.standIn.w).toBeLessThanOrEqual(building.maxWidth);
      expect(standable(doorPoint(building)), `${building.id} door`).toBe(true);
    }
  });

  it("stands the buildings off the paving, and clear of one another", () => {
    const footprints = TOWN.buildings.map((building) => ({ ...buildingPosition(building), r: building.maxWidth / 2, id: building.id }));
    for (const plot of footprints) {
      expect(Math.sqrt(plot.x * plot.x + plot.z * plot.z) - TOWN.buildings.find((b) => b.id === plot.id).standIn.d / 2).toBeGreaterThan(TOWN.plazaRadius);
    }
    for (let i = 0; i < footprints.length; i++) {
      for (let j = i + 1; j < footprints.length; j++) {
        expect(distance(footprints[i], footprints[j]), `${footprints[i].id} and ${footprints[j].id}`).toBeGreaterThan(footprints[i].r + footprints[j].r);
      }
    }
  });

  it("leaves room to walk between the fountain and every piece of furniture", () => {
    const gap = TOWN.citizenRadius * 2 + 0.5;
    for (let i = 0; i < obstacles.length; i++) {
      for (let j = i + 1; j < obstacles.length; j++) {
        expect(distance(obstacles[i], obstacles[j]) - obstacles[i].r - obstacles[j].r).toBeGreaterThan(gap);
      }
    }
  });

  it("gives every prop an understudy the engine knows how to draw, and names no emoji", () => {
    const kinds = new Set(["bench", "lamp", "planter", "tree", "bush", "signpost", "mailbox", "decor"]);
    for (const prop of TOWN.props) {
      expect(kinds.has(prop.kind), prop.kind).toBe(true);
      expect(prop.height || prop.width, prop.kind).toBeGreaterThan(0);
      const at = propPosition(prop);
      expect(Number.isFinite(at.x) && Number.isFinite(at.z)).toBe(true);
    }
    expect(townAssetIds().length).toBeGreaterThan(8);
    expect(EMOJI.test(JSON.stringify([TOWN, CITIZEN_POOL]))).toBe(false);
  });

  it("starts the citizen somewhere they can stand", () => {
    expect(standable(TOWN.spawn)).toBe(true);
  });
});

describe("the townsfolk and the daily touch", () => {
  const approved = new Set(CITIZEN_POOL.map((entry) => entry.id));

  it("casts only approved citizens, each with lines that exist in English", () => {
    const people = townPeople();
    expect(people.length).toBe(TOWN.buildings.length + TOWN.walkers.length);
    expect(new Set(people.map((person) => person.key)).size).toBe(people.length);
    for (const person of people) {
      expect(approved.has(person.id), person.id).toBe(true);
      expect(person.quips.length, person.key).toBeGreaterThan(0);
      for (const quip of person.quips) expect(TRANSLATIONS.en[quip], quip).toBeTruthy();
    }
  });

  it("stands every keeper beside their door, not in front of it", () => {
    for (const building of TOWN.buildings) {
      const spot = keeperSpot(building);
      expect(spot, building.id).toBeTruthy();
      const door = doorPoint(building);
      expect(distance(spot, door), building.id).toBeGreaterThan(TOWN.citizenRadius * 2 + 0.38);
      expect(distance(spot, door), building.id).toBeLessThan(4);
    }
  });

  it("gives the walkers lines that exist", () => {
    for (const walker of TOWN.walkers) for (const quip of CAST.walkers[walker.who].quips) expect(TRANSLATIONS.en[quip], quip).toBeTruthy();
    expect(TOWN.walkers.length).toBeGreaterThanOrEqual(14);
  });

  it("puts something on show for every day's event, and tints only with a province's colours", () => {
    for (const event of Object.values(DETERMINISTIC_EVENTS)) {
      const shown = TOWN.daily.events[event.modifier];
      expect(shown, event.modifier).toBeTruthy();
      expect(TOWN.daily.models[shown].show, shown).toBeGreaterThan(0);
    }
    const tinted = [...TOWN.buildings, ...TOWN.props].filter((spec) => spec.tint);
    expect(tinted.length).toBeGreaterThan(0);
    for (const spec of tinted) for (const colour of Object.values(spec.tint)) expect(["wall", "accent", "flag"]).toContain(colour);
  });

  it("keeps the daily exhibit on the grass, clear of the road and every building", () => {
    const ex = TOWN.daily.exhibit;
    expect(ex.x - ex.plinth.radius).toBeGreaterThan(TOWN.road.halfWidth + 0.3);
    expect(Math.hypot(ex.x, ex.z) - ex.plinth.radius).toBeGreaterThan(TOWN.plazaRadius + 0.3);
    for (const building of TOWN.buildings) {
      const at = buildingPosition(building);
      expect(distance(at, ex), building.id).toBeGreaterThan(building.maxWidth / 2 + ex.plinth.radius);
    }
  });
});

describe("walking about", () => {
  it("puts a tap anywhere onto ground a citizen can stand on", () => {
    const rng = createSeededRng("taps");
    for (let i = 0; i < 3000; i++) {
      const tap = { x: (rng() - 0.5) * 60, z: (rng() - 0.5) * 60 };
      const spot = resolveTap(tap, obstacles);
      expect(standable(spot) || onAPath(spot), `tap ${tap.x.toFixed(2)}, ${tap.z.toFixed(2)}`).toBe(true);
    }
  });

  it("gets from the arrival point to every door, and from every door to every other", () => {
    const doors = TOWN.buildings.map((building) => doorPoint(building));
    for (const door of doors) {
      const result = walk(TOWN.spawn, door);
      expect(result.worst).toBeGreaterThanOrEqual(-1e-6);
      expect(distance(result.end, door)).toBeLessThan(1e-9);
    }
    for (const a of doors) {
      for (const b of doors) {
        if (a !== b) expect(walk(a, b).worst).toBeGreaterThanOrEqual(-1e-6);
      }
    }
  });

  it("never walks through the fountain or the furniture, wherever the taps are", () => {
    const rng = createSeededRng("walks");
    let at = TOWN.spawn;
    for (let i = 0; i < 4000; i++) {
      const to = clampToWalkable({ x: (rng() - 0.5) * 30, z: (rng() - 0.5) * 34 + 2 }, obstacles);
      const result = walk(at, to);
      expect(result.worst, `walk ${i}`).toBeGreaterThanOrEqual(-1e-6);
      expect(result.route.length).toBeLessThan(40);
      at = result.end;
    }
  });

  it("goes by the road's mouth between the road and the square, not across the grass", () => {
    const onTheRoad = { x: 1.2, z: TOWN.plazaRadius + 4 };
    const result = walk(onTheRoad, doorPoint(TOWN.buildings[1]));
    expect(Math.abs(result.route[0].x)).toBeLessThan(TOWN.road.halfWidth);
    expect(result.worst).toBeGreaterThanOrEqual(-1e-6);
  });
});

describe("the paths and the Big Loop", () => {
  const { nodes, edges } = townNetwork();
  const clearOf = (point) => {
    for (const o of obstacles) if (distance(point, o) < o.r + 0.3) return `obstacle at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`;
    for (const landmark of TOWN.landmarks) {
      if (distance(point, landmarkPosition(landmark)) < landmarkReach(landmark) + 0.3) return landmark.id;
    }
    for (const building of TOWN.buildings) {
      const at = buildingPosition(building);
      if (distance(point, at) < Math.min(building.standIn.w, building.standIn.d) / 2) return building.id;
    }
    return null;
  };

  it("joins every path into one network", () => {
    const seen = new Set([0]);
    const queue = [0];
    while (queue.length) {
      const id = queue.pop();
      for (const e of edges.get(id)) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push(e.to);
        }
      }
    }
    expect(seen.size).toBe(nodes.length);
  });

  it("keeps every path clear of the furniture, the buildings and the attractions", () => {
    for (const n of nodes) expect(clearOf(n), `node ${n.x}, ${n.z}`).toBe(null);
  });

  it("can get from any stop to any other", () => {
    const stops = townStops();
    expect(stops.filter((stop) => stop.where === "loop").length).toBeGreaterThanOrEqual(8);
    for (const a of stops) for (const b of stops) expect(shortestPath(a.node, b.node), `${a.id} to ${b.id}`).toBeTruthy();
  });

  it("sends walkers out to the Big Loop as well as round the square, the same way every time", () => {
    let loop = 0;
    let square = 0;
    TOWN.walkers.forEach((walker, i) => {
      const mind = createWalkerMind({ seed: `${walker.id}|${i}`, roams: walker.roams });
      const again = createWalkerMind({ seed: `${walker.id}|${i}`, roams: walker.roams });
      let at = mind.start().stop.node;
      again.start();
      for (let step = 0; step < 12; step++) {
        const leg = mind.next(at);
        expect(again.next(at).stop.id).toBe(leg.stop.id);
        expect(leg.points[0].node).toBe(at);
        for (const point of leg.points) expect(clearOf(point)).toBe(null);
        if (leg.stop.where === "loop") loop++;
        else square++;
        at = leg.stop.node;
      }
    });
    expect(loop).toBeGreaterThan(20);
    expect(square).toBeGreaterThan(20);
  });

  it("walks the citizen out to every attraction and back to every door", () => {
    for (const landmark of TOWN.landmarks.filter((l) => l.stop !== false)) {
      const spot = nearestOnNetwork(landmarkPosition(landmark)).point;
      const out = planWalk(TOWN.spawn, spot, obstacles);
      expect(distance(out[out.length - 1], spot), landmark.id).toBeLessThan(1e-6);
      for (const point of out) expect(clearOf(point), landmark.id).toBe(null);
      for (const building of TOWN.buildings) {
        const back = planWalk(spot, doorPoint(building), obstacles);
        expect(distance(back[back.length - 1], doorPoint(building))).toBeLessThan(1e-6);
        // The leg inside the square goes round the furniture.
        let at = back.findIndex((point) => isPlaza(point));
        expect(at, building.id).toBeGreaterThanOrEqual(0);
        for (let i = at + 1; i < back.length; i++) expect(legClearance(back[i - 1], back[i], obstacles)).toBeGreaterThanOrEqual(-1e-6);
      }
    }
  });

  it("strings the bunting between lamp posts, never across the open air", () => {
    const lamps = TOWN.props.filter((prop) => prop.kind === "lamp");
    const spans = buntingSpans();
    expect(spans.length).toBe(lamps.length - 1);
    // Polyfork builds a run up to 6 m; the engine stretches the rest, and much past a fifth would show.
    for (const span of spans) {
      expect(span.length).toBeGreaterThan(2);
      expect(span.length).toBeLessThan(6 * 1.2);
    }
    // The deep "swag" piece hangs to shoulder height between lamps that stand over the doorways.
    expect(TOWN.bunting.params.piece).toBe("straight");
  });

  it("paints the benches green", () => {
    const benches = TOWN.props.filter((prop) => prop.kind === "bench");
    expect(benches.length).toBeGreaterThan(0);
    for (const bench of benches) expect(bench.params?.colorway || bench.colorway, bench.bearing).toBe("park-green");
  });

  it("names every attraction's model, and keeps no two on top of each other", () => {
    for (const landmark of TOWN.landmarks) expect(landmark.asset || landmark.shape, landmark.id).toBeTruthy();
    for (let i = 0; i < TOWN.landmarks.length; i++) {
      for (let j = i + 1; j < TOWN.landmarks.length; j++) {
        const a = TOWN.landmarks[i];
        const b = TOWN.landmarks[j];
        expect(distance(landmarkPosition(a), landmarkPosition(b)), `${a.id} and ${b.id}`).toBeGreaterThan(landmarkReach(a) + landmarkReach(b));
      }
    }
  });
});

describe("the village round the Big Loop", () => {
  const pieces = villagePieces();

  it("stands everything outside the Big Loop, clear of the road and of every attraction", () => {
    for (const piece of pieces) {
      const r = Math.hypot(piece.x, piece.z);
      expect(r, piece.id).toBeGreaterThan(TOWN.loop.radius + TOWN.loop.width / 2 + 0.5);
      expect(piece.z > 20 && Math.abs(piece.x) < TOWN.road.halfWidth + 1, piece.id).toBe(false);
      // A fence run is 4 m long: neither end may reach the road out of town either.
      if (piece.kind === "fence" && piece.z > 20) expect(Math.abs(piece.x) - TOWN.yard.fence.run / 2, piece.id).toBeGreaterThan(TOWN.road.halfWidth);
      for (const landmark of TOWN.landmarks) {
        expect(distance(piece, landmarkPosition(landmark)), `${piece.id} and ${landmark.id}`).toBeGreaterThan(landmarkReach(landmark) + 0.5);
      }
    }
  });

  it("keeps every home a single storey", () => {
    const homes = TOWN.village.filter((spot) => spot.kind === "home");
    expect(homes.length).toBeGreaterThanOrEqual(6);
    for (const home of homes) {
      expect(["two-storey-family-house-c63c4a", "single-storey-ranch-house-3880ea", "porch-front-cottage-620c29", "mushroom-cottage-1135d1"], home.id).toContain(home.asset);
      if (home.asset === "two-storey-family-house-c63c4a") expect(home.params.storeys, home.id).toBe(1);
      if (home.params.dormer !== undefined) expect(home.params.dormer, home.id).toBe(false);
    }
  });

  it("gives every home, the school and the park a garden path walkers use", () => {
    const stops = new Set(townStops().map((stop) => stop.id));
    for (const spur of villageSpurs()) expect(stops.has(`${spur.kind}:${spur.id}`), spur.id).toBe(true);
    expect([...stops].some((id) => id.startsWith("park:"))).toBe(true);
    expect([...stops].some((id) => id.startsWith("school:"))).toBe(true);
  });

  it("leaves the small things off on a phone, but never a home", () => {
    for (const piece of pieces) if (["home", "school", "park"].includes(piece.kind)) expect(piece.detail, piece.id).toBe(false);
    expect(pieces.filter((piece) => piece.detail).length).toBeGreaterThan(10);
  });
});

describe("the people indoors, and the golden ball", () => {
  it("has someone at home in every home, with a name and lines", () => {
    const homes = TOWN.village.filter((spot) => spot.kind === "home");
    const households = townHouseholds();
    // Every home is a founding household's or one of the Chronicle's (whose residents come and go).
    expect([...households.map((h) => h.id), ...Object.keys(TOWN.chronicleHomes)].sort()).toEqual(homes.map((h) => h.id).sort());
    for (const household of households) {
      expect(household.key).toBe(`home:${household.id}`);
      expect(household.quips.length, household.id).toBeGreaterThanOrEqual(3);
      for (const key of [household.name, ...household.quips]) {
        expect(TRANSLATIONS.en[key], key).toBeTruthy();
        expect(EMOJI.test(TRANSLATIONS.en[key]), key).toBe(false);
      }
      // The box a tap is tested against stays off the Big Loop, so tapping the trail still walks there.
      expect(Math.hypot(household.x, household.z) - household.half * Math.SQRT2, household.id).toBeGreaterThan(TOWN.loop.radius + TOWN.loop.width / 2);
    }
    // No two households share a name, or a line.
    const names = households.map((h) => TRANSLATIONS.en[h.name]);
    expect(new Set(names).size).toBe(names.length);
    const lines = households.flatMap((h) => h.quips.map((key) => TRANSLATIONS.en[key]));
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("loses the ball in the same place for everyone on the same day, by a different attraction from day to day", () => {
    expect(townBallSpot("2026-11-06")).toEqual(townBallSpot("2026-11-06"));
    expect(townBallSpot("2026-11-06").id).toBe("town:2026-11-06");
    const seen = new Set();
    for (let d = 1; d <= 60; d++) seen.add(townBallSpot(new Date(Date.UTC(2026, 0, d)).toISOString().slice(0, 10)).landmark);
    expect(seen.size).toBeGreaterThanOrEqual(8);
    for (const id of seen) expect(TOWN.landmarks.find((l) => l.id === id).stop).not.toBe(false);
  });

  it("puts every possible ball on the grass on the town side of the trail, where walking the trail finds it", () => {
    for (let d = 0; d < 400; d++) {
      const spot = townBallSpot(new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10));
      const r = Math.hypot(spot.x, spot.z);
      expect(r, spot.landmark).toBeLessThan(TOWN.loop.radius - TOWN.loop.width / 2 - TOWN_BALL.radius);
      expect(r, spot.landmark).toBeGreaterThan(TOWN.plazaRadius + 1);
      expect(onRoad(spot), spot.landmark).toBe(false);
      expect(distance(spot, townBallStep(spot)), spot.landmark).toBeLessThan(TOWN_BALL.reach);
      for (const o of obstacles) expect(distance(spot, o), `${spot.landmark} and an obstacle`).toBeGreaterThan(o.r * 0.9 + TOWN_BALL.radius);
    }
  });
});

describe("citizens", () => {
  it("are an approved pool of distinct Polyfork humanoids", () => {
    const ids = CITIZEN_POOL.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(APPLICANTS_PER_ROUND * 6);
    for (const entry of CITIZEN_POOL) {
      expect(entry.id).toMatch(/^[a-z0-9-]+-[0-9a-f]{6}$/);
      expect(entry.title.length).toBeGreaterThan(2);
      expect(citizenById(entry.id)).toBe(entry);
    }
    expect(citizenById("")).toBeNull();
    expect(citizenById("infantry-rifleman-c1c0a5")).toBeNull();
  });

  it("are dealt three at a time, the same for the same player and round", () => {
    const first = dealApplicants("CITIZEN-ABC123", 0);
    expect(first).toHaveLength(APPLICANTS_PER_ROUND);
    expect(new Set(first.map((entry) => entry.id)).size).toBe(APPLICANTS_PER_ROUND);
    expect(dealApplicants("CITIZEN-ABC123", 0)).toEqual(first);
    expect(dealApplicants("CITIZEN-XYZ789", 0)).not.toEqual(first);
  });

  it("show the whole pool before anyone comes up twice", () => {
    const rounds = Math.floor(CITIZEN_POOL.length / APPLICANTS_PER_ROUND);
    const seen = new Set();
    for (let round = 0; round < rounds; round++) {
      for (const entry of dealApplicants("CITIZEN-ABC123", round)) {
        expect(seen.has(entry.id), `${entry.id} in round ${round}`).toBe(false);
        seen.add(entry.id);
      }
    }
    expect(seen.size).toBe(rounds * APPLICANTS_PER_ROUND);
    // And then round again from the top.
    expect(dealApplicants("CITIZEN-ABC123", rounds)).toEqual(dealApplicants("CITIZEN-ABC123", 0));
  });

  it("each keep one look for their understudy", () => {
    for (const entry of CITIZEN_POOL) {
      const look = standInLook(entry.id);
      expect(standInLook(entry.id)).toEqual(look);
      expect(look.height).toBeGreaterThan(1.5);
      expect(look.height).toBeLessThan(1.9);
      for (const colour of [look.skin, look.shirt, look.trousers, look.hat]) expect(colour).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });
});