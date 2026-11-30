import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { rateHole } from "@/game/caddie";
import { COMPOSER_TRIES } from "@/game/composer";
import { BOSS_LAYOUT_IDS, BUILD_TRIES, CHAMPIONSHIP_UNDER_PAR_BY, FALLBACK_LANE, GENERATOR_VERSION, LAYOUTS_FOR_PAR, LAYOUT_IDS, LAYOUT_NAMES, UNDER_PAR_BY, generateHole } from "@/game/generator";
import { PHYS, ballHeight, createWorld, obstacleRadius, puttWorld, stepWorld, windmillOpen } from "@/game/physics";
import {
  ENTRY_HOLE_SEED,
  TEST_PACK_BANDS,
  TEST_PACK_SIZE,
  getDailyHole,
  getDuelHole,
  getEntryHole,
  getQuickHole,
  getRemixHole,
  getTestPackHole,
  getWeeklyHoles,
  layoutForDate,
  quickSeed,
  shapeForDate,
  testPackKey,
  weeklyHoleSeeds,
} from "@/lib/holes";
import { emptySave, hasFinished, recordPlay } from "@/lib/save";
import { REMIX_MODES, getDeterministicCalendar } from "@/lib/game-data/calendar";

// The generator's promises, checked on a few hundred holes every time the tests run.
// (`npm run qa:holes` checks more of them, more slowly, and draws pictures.)

// These tests make real holes, and a shaped event day takes far longer to make than a straight one.
vi.setConfig({ testTimeout: 900000 });

const day = (offset) => getDeterministicCalendar(new Date(Date.UTC(2026, 10, 6 + offset)));
const PROMISED = { windmill_friday: "windmill", extra_gnomes: "gnome", turbo_pads: "boost", bouncy_flamingos: "flamingo", extra_molasses: "molasses", carnival_bumpers: "bumper" };

function roll(world, vx, vz) {
  const events = [];
  puttWorld(world, vx, vz);
  for (let i = 0; i < 3000 && world.moving; i++) for (const event of stepWorld(world)) events.push(event.type);
  return events;
}

const lane = (extra) => ({ seed: "T", par: 3, width: 8, length: 18, tee: { x: 0, z: 6 }, cup: { x: 0, z: -7 }, walls: [], blocks: [], water: [], obstacles: [], ...extra });

// Every hole in the sample, built once.
const sample = [];
for (let d = 0; d < 120; d++) {
  const calendar = day(d);
  sample.push({ label: calendar.dailySeed, calendar, hole: getDailyHole(calendar) });
  if (d % 7 === 0) getWeeklyHoles(calendar).forEach((hole) => sample.push({ label: hole.seed, hole }));
  if (d % 5 === 0) REMIX_MODES.forEach((remix) => sample.push({ label: `${calendar.dailySeed} ${remix.id}`, calendar, hole: getRemixHole(calendar, remix) }));
  sample.push({ label: `duel ${d}`, hole: getDuelHole(`somebody's-cousin-${d}`) });
}

describe("every generated hole", () => {
  it("was finished by the caddie, and never needed the emergency empty lane", () => {
    for (const { label, hole } of sample) {
      expect(hole.rating.fallback, label).toBe(false);
      // Twenty club rounds, or forty when twenty leave par in doubt.
      expect([20, 40], label).toContain(hole.rating.scores.length);
      // A shaped hole (src/game/composer.js) may have a worst club round of 9 on a par 5 (tests/composer.test.js).
      expect(hole.rating.scores[hole.rating.scores.length - 1], label).toBeLessThanOrEqual(hole.layout === "route" ? 9 : 8);
      // Within the tries it is allowed: a straight hole's (BUILD_TRIES; it was twelve until a hole had to be one a
      // perfect round can beat, 2026-11-10), or a shaped hole's own count (every route, every try on it).
      expect(hole.rating.attempts, label).toBeLessThanOrEqual(hole.layout === "route" ? COMPOSER_TRIES : BUILD_TRIES);
    }
  });

  it("has a par between 2 and 5 that matches how the club player scored", () => {
    for (const { label, hole, calendar } of sample) {
      const gift = calendar?.specialEvent.modifier === "forgiving_par" ? 1 : 0;
      const par = hole.par - gift;
      expect(par, label).toBeGreaterThanOrEqual(2);
      expect(par, label).toBeLessThanOrEqual(5);
      // Par is the club average rounded up a little, so the average sits within a stroke below it.
      if (!hole.bounce) expect(Math.abs(hole.rating.average - par), label).toBeLessThanOrEqual(1.2);
      // A round with every shot hit exactly as advised beats par: the third star is always there to be earned
      // (planning doc engines-adversarial-review, A2).
      expect(hole.rating.pro, label).toBeLessThanOrEqual(par - UNDER_PAR_BY);
    }
  });

  it("keeps the tee, the cup and every obstacle on open turf", () => {
    for (const { label, hole } of sample) {
      const inside = (p, room) => Math.abs(p.x) < hole.width / 2 - room && Math.abs(p.z) < hole.length / 2 - room;
      const inRect = (p, r, room) => Math.abs(p.x - r.x) < r.w / 2 + room && Math.abs(p.z - r.z) < r.d / 2 + room;
      expect(inside(hole.tee, 1), label).toBe(true);
      expect(inside(hole.cup, 1), label).toBe(true);
      for (const rect of [...hole.blocks, ...hole.water]) {
        expect(inRect(hole.tee, rect, 0.5), label).toBe(false);
        expect(inRect(hole.cup, rect, 0.5), label).toBe(false);
      }
      for (const obs of hole.obstacles) {
        const radius = obstacleRadius(obs.type);
        expect(inside(obs, radius), `${label} ${obs.type}`).toBe(true);
        for (const rect of [...hole.blocks, ...hole.water]) expect(inRect(obs, rect, radius), `${label} ${obs.type}`).toBe(false);
        expect(Math.hypot(obs.x - hole.tee.x, obs.z - hole.tee.z), `${label} ${obs.type}`).toBeGreaterThan(radius + 1.5);
      }
    }
  });

  it("is the same hole every time it is asked for", () => {
    for (const offset of [0, 9, 33]) {
      expect(getDailyHole(day(offset))).toEqual(getDailyHole(day(offset)));
    }
    const a = generateHole("anything at all");
    expect(generateHole("anything at all")).toEqual(a);
    expect(generateHole("anything else")).not.toEqual(a);
    // The caddie reaches the same verdict when asked again.
    const again = rateHole(a);
    expect(again.scores).toEqual(a.rating.scores);
    expect(again.par).toBe(a.par);
  });
});

describe("variety", () => {
  it("deals every layout once before repeating any, and never the same one two days running", () => {
    const seen = new Set();
    let previous = null;
    for (let d = 0; d < 400; d++) {
      const layout = layoutForDate(day(d).dateKey);
      expect(layout).not.toBe(previous);
      previous = layout;
      seen.add(layout);
    }
    expect([...seen].sort()).toEqual([...LAYOUT_IDS].sort());
    const fortnight = Array.from({ length: LAYOUT_IDS.length * 2 - 1 }, (_, d) => layoutForDate(day(d).dateKey));
    expect(new Set(fortnight).size).toBe(LAYOUT_IDS.length);
  });

  it("never puts the same layout on the same day of two weeks running, for decades", () => {
    const layouts = Array.from({ length: 365 * 20 }, (_, d) => layoutForDate(day(d).dateKey));
    for (let d = 1; d < layouts.length; d++) {
      expect(layouts[d], day(d).dateKey).not.toBe(layouts[d - 1]);
      if (d >= 7) expect(layouts[d], day(d).dateKey).not.toBe(layouts[d - 7]);
    }
  });

  it("has at least seven titles for every layout, none used twice", () => {
    for (const id of LAYOUT_IDS) expect(LAYOUT_NAMES[id]?.length || 0, id).toBeGreaterThanOrEqual(7);
    const all = Object.values(LAYOUT_NAMES).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it("uses the day's layout for the daily hole and its remixes", () => {
    for (let d = 0; d < 30; d++) {
      const calendar = day(d);
      // Shaped days (shapeForDate) are grown routes; every other day is the rota's straight layout.
      const shaped = shapeForDate(calendar.dateKey);
      // Since version 4 a straight day may end on the open lane after nine tries on its layout (tests/modes.test.js).
      const hole = getDailyHole(calendar);
      if (!shaped && hole.layout === "promenade" && hole.rating.attempts > 9) continue;
      // And a shaped day the composer could not grow a route for is a straight hole, as it always could be.
      if (shaped && hole.layout !== "route") continue;
      expect(hole.layout).toBe(shaped ? "route" : layoutForDate(calendar.dateKey));
    }
  });

  it("gives the weekly tour three different layouts, easiest first", { timeout: 600000 }, () => {
    for (let week = 0; week < 12; week++) {
      const holes = getWeeklyHoles(day(week * 7));
      expect(new Set(holes.map((hole) => hole.layout)).size).toBe(3);
      expect(holes[0].par).toBeLessThanOrEqual(holes[1].par);
      expect(holes[1].par).toBeLessThanOrEqual(holes[2].par);
      expect(holes.map((hole) => hole.seed.slice(-7))).toEqual(["-HOLE-1", "-HOLE-2", "-HOLE-3"]);
    }
  });

  it("has a real mix of pars", () => {
    const counts = {};
    for (const { hole } of sample) counts[Math.min(5, hole.par)] = (counts[Math.min(5, hole.par)] || 0) + 1;
    for (const par of [2, 3, 4]) expect(counts[par] / sample.length, `par ${par}`).toBeGreaterThan(0.1);
    expect((counts[5] || 0) / sample.length).toBeLessThan(0.2);
  });

  it("keeps each daily event's promise on every layout", () => {
    for (const { hole, calendar, label } of sample) {
      const promised = calendar && PROMISED[calendar.specialEvent.modifier];
      if (promised) expect(hole.obstacles.some((obs) => obs.type === promised), `${label} ${hole.layout}`).toBe(true);
    }
  });
});

describe("version 3 rules", () => {
  it("never lets a sliding bumper's beat cross the cup", () => {
    const reach = obstacleRadius("bumper") + PHYS.cupRadius + 0.1;
    for (const { hole, label } of sample) {
      for (const obs of hole.obstacles) {
        if (obs.type !== "bumper") continue;
        const beat = obs.travel === undefined ? PHYS.bumperTravel : obs.travel;
        // A bumper slides along x, or along z when it says so (a shaped hole's lane may run either way).
        const along = obs.axis === "z" ? Math.abs(obs.z - hole.cup.z) : Math.abs(obs.x - hole.cup.x);
        const across = obs.axis === "z" ? Math.abs(obs.x - hole.cup.x) : Math.abs(obs.z - hole.cup.z);
        const crosses = across < reach && along - beat < reach;
        expect(crosses, label).toBe(false);
      }
    }
  });

  it("keeps out holes that are mostly luck", () => {
    for (const { hole, label } of sample) {
      if (hole.rating.fallback) continue;
      expect(hole.rating.luck, label).toBeLessThanOrEqual(1.3);
    }
  });

  it("crowds the lane with the day's obstacle only a little", () => {
    // The promise is at least one; the scatter adds at most a few more, never a flock.
    for (const { hole, calendar, label } of sample) {
      const promised = calendar && PROMISED[calendar.specialEvent.modifier];
      if (!promised || calendar.activeRemix?.options?.dense) continue;
      if (label.includes("gnome-gauntlet")) continue;
      // Five since version 4: a hole too easy for a club player is made again a little more crowded.
      expect(hole.obstacles.filter((obs) => obs.type === promised).length, label).toBeLessThanOrEqual(5);
    }
  });

  it("plays a looking-glass hole as the exact mirror of the original", () => {
    for (let d = 0; d < 21; d++) {
      const calendar = day(d);
      const daily = getDailyHole(calendar);
      const mirror = getRemixHole(calendar, REMIX_MODES.find((mode) => mode.id === "looking-glass"));
      for (const [vx, vz] of [
        [0.05, -0.3],
        [-0.12, -0.4],
        [0.2, -0.25],
      ]) {
        const a = createWorld(daily);
        const b = createWorld(mirror);
        for (let i = 0; i < 40 + d; i++) {
          stepWorld(a);
          stepWorld(b);
        }
        puttWorld(a, vx, vz);
        puttWorld(b, -vx, vz);
        for (let i = 0; i < 1500 && (a.moving || b.moving); i++) {
          stepWorld(a);
          stepWorld(b);
          // Within a billionth of a metre: a mirrored hole measures a wall from its other end, which can round differently.
          expect(Math.abs(b.ball.x + a.ball.x), `${calendar.dateKey} tick ${i}`).toBeLessThan(1e-9);
          expect(Math.abs(b.ball.z - a.ball.z), `${calendar.dateKey} tick ${i}`).toBeLessThan(1e-9);
        }
        expect(b.sunk).toBe(a.sunk);
      }
    }
  });

  it("has an emergency lane the robot can always play", () => {
    for (const bounce of [undefined, 1.25]) {
      const verdict = rateHole({ ...FALLBACK_LANE, walls: [], blocks: [], water: [], obstacles: [], ...(bounce ? { bounce } : {}) });
      expect(verdict.ok).toBe(true);
      expect(verdict.par).toBeGreaterThanOrEqual(2);
    }
  });

  it("lets a ball that stopped inside a windmill's tunnel out again, whichever way it is hit", () => {
    const hole = lane({ obstacles: [{ id: "w", type: "windmill", x: 0, z: 0, speed: 1 }] });
    for (const [vx, vz] of [
      [0, -0.2],
      [0, 0.2],
      [0.2, 0],
      [-0.2, -0.05],
    ]) {
      const world = createWorld(hole);
      world.ball = { x: 0.1, z: 0.2, vx: 0, vz: 0, air: 0 };
      world.obstacles[0].inside = true;
      roll(world, vx, vz);
      expect(world.moving, `${vx},${vz}`).toBe(false);
      // It comes to rest clear of the mill's body, not inside it.
      expect(Math.hypot(world.ball.x, world.ball.z), `${vx},${vz}`).toBeGreaterThan(0.5);
    }
  });
});

describe("terrain", () => {
  it("stops a ball at an interior wall, at any angle", () => {
    const straight = createWorld(lane({ walls: [{ x1: -4, z1: 0, x2: 4, z2: 0 }] }));
    roll(straight, 0, -0.4);
    expect(straight.ball.z).toBeGreaterThan(0.5);

    // A ball rolling straight up the lane into a 45 degree board leaves it travelling sideways.
    const diagonal = createWorld(lane({ walls: [{ x1: -4, z1: 2, x2: 4, z2: -6 }] }));
    puttWorld(diagonal, 0, -0.4);
    let bounced = false;
    for (let i = 0; i < 200 && !bounced; i++) bounced = stepWorld(diagonal).some((event) => event.type === "wall");
    expect(bounced).toBe(true);
    expect(Math.abs(diagonal.ball.vx)).toBeGreaterThan(Math.abs(diagonal.ball.vz) * 3);
  });

  it("never lets even the fastest ball through a wall", () => {
    for (let i = 0; i < 40; i++) {
      const world = createWorld(lane({ walls: [{ x1: -4, z1: 0, x2: 4, z2: 0 }] }));
      roll(world, (i - 20) * 0.011, -PHYS.maxPuttSpeed);
      expect(world.ball.z, `angle ${i}`).toBeGreaterThan(0);
    }
  });

  it("keeps a ball out of a planter", () => {
    const world = createWorld(lane({ blocks: [{ x: 0, z: 0, w: 4, d: 3 }] }));
    for (let i = 0; i < 400; i++) {
      if (!world.moving) puttWorld(world, ((i % 7) - 3) * 0.05, -0.3 + (i % 5) * 0.12);
      stepWorld(world);
      const inside = Math.abs(world.ball.x) < 2 && Math.abs(world.ball.z) < 1.5;
      expect(inside).toBe(false);
    }
  });

  it("charges a stroke for a ball in the pond and puts it back", () => {
    const world = createWorld(lane({ water: [{ x: 0, z: 0, w: 6, d: 3 }] }));
    const events = roll(world, 0, -0.2);
    expect(events).toContain("water");
    expect(world.strokes).toBe(2);
    expect(world.penalties).toBe(1);
    expect(world.ball).toMatchObject({ x: 0, z: 6, vx: 0, vz: 0 });
    expect(world.moving).toBe(false);
  });

  it("launches a fast ball off a ramp, over water and planters, and lets a slow one roll", () => {
    const hole = lane({ water: [{ x: 0, z: 0, w: 6, d: 3 }], obstacles: [{ id: "r", type: "ramp", x: 0, z: 3.5 }] });
    const fast = createWorld(hole);
    let peak = 0;
    puttWorld(fast, 0, -0.4);
    const events = [];
    for (let i = 0; i < 3000 && fast.moving; i++) {
      for (const event of stepWorld(fast)) events.push(event.type);
      peak = Math.max(peak, ballHeight(fast));
    }
    expect(events).toContain("launch");
    expect(events).toContain("land");
    expect(events).not.toContain("water");
    expect(peak).toBeGreaterThan(1);
    expect(fast.ball.z).toBeLessThan(-1.5);

    const slow = createWorld(hole);
    const slowEvents = roll(slow, 0, -0.1);
    expect(slowEvents).not.toContain("launch");
  });

  it("lets a ball through a windmill only at the mouth, and only while the shutters are up", () => {
    const hole = lane({ obstacles: [{ id: "w", type: "windmill", x: 0, z: 0, speed: 1 }] });
    const through = { open: 0, shut: 0 };
    for (let wait = 0; wait < 60; wait++) {
      const world = createWorld(hole);
      for (let i = 0; i < wait; i++) stepWorld(world);
      roll(world, 0, -0.3);
      if (world.ball.z < -1.5) through.open += 1;
      else through.shut += 1;
    }
    // Some moments let it through and some do not: it is a timing puzzle, not a wall and not a hole.
    expect(through.open).toBeGreaterThan(5);
    expect(through.shut).toBeGreaterThan(5);

    // From the side there is no tunnel: it always bounces.
    for (let wait = 0; wait < 30; wait++) {
      const world = createWorld({ ...hole, tee: { x: -3, z: 0 } });
      for (let i = 0; i < wait; i++) stepWorld(world);
      roll(world, 0.3, 0);
      expect(world.ball.x).toBeLessThan(0);
    }
    expect(windmillOpen(0)).toBe(true);
    expect(windmillOpen(Math.PI / 4)).toBe(false);
  });
});

describe("the same on every device", () => {
  it("keeps browser-dependent maths out of everything that decides a hole", () => {
    // Math.sin and friends may differ in the last digit between browsers; one digit is enough to turn a
    // sunk putt into a lip-out, and then two players would not have the same hole or the same par. `**` is
    // Math.pow by another name.
    const banned = /Math\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|hypot|pow|exp|expm1|log|log1p|log2|log10|cbrt|fround|random)\b|\*\*/;
    const raw = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
    const stripped = (text) => text.replace(/\/\/.*$/gm, "");
    const read = (path) => stripped(raw(path));
    for (const file of ["game/generator.js", "game/caddie.js", "game/rng.js", "lib/holes.js", "game/course.js", "game/routes.js", "game/beats.js", "game/composer.js", "game/mechanisms.js", "game/hazards.js", "game/heroes.js", "game/hero-holes.js", "game/weather-twist.js", "weather/twists.js", "lib/built-course.js", "lib/built-hero.js"]) expect(banned.test(read(file)), file).toBe(false);
    // The weather decides the day's holes (version 4); only where the weather system is drawn on the map may it use
    // trigonometry.
    const weather = read("weather/weather.js");
    expect(banned.test(weather.slice(0, weather.indexOf("export function frontAt")))).toBe(false);
    // The physics may use them only in dragToVelocity, which turns a finger drag into a putt.
    const physics = read("game/physics.js");
    expect(banned.test(physics.slice(0, physics.indexOf("export function dragToVelocity")))).toBe(false);
    // The world places its signs with trigonometry, which is fine; choosing a world hole must not use it.
    const world = raw("lib/world.js");
    const holes = stripped(world.slice(world.indexOf("// --- Holes")));
    expect(holes.length).toBeGreaterThan(100);
    expect(banned.test(holes)).toBe(false);
  });

  it("has a version number to bump when holes change", () => {
    expect(GENERATOR_VERSION).toBeGreaterThanOrEqual(3);
  });
});

describe("the entry hole", () => {
  const hole = getEntryHole();

  it("is a gentle par 2 the robot has played, the same for everyone", () => {
    expect(hole.seed).toBe(ENTRY_HOLE_SEED);
    expect(hole.rating.ok).toBe(true);
    expect(hole.par).toBe(2);
    // A first-timer's worst club round stays short, and most make it in two.
    expect(hole.rating.scores[hole.rating.scores.length - 1]).toBeLessThanOrEqual(5);
    expect(hole.rating.average).toBeLessThan(2.3);
    // A fresh rating agrees with every pinned field (it also carries the newer measures: water, par margin).
    expect(rateHole(getEntryHole())).toMatchObject(hole.rating);
  });

  it("shows off the classics: the windmill behind the cup, a gnome and flamingos", () => {
    const types = hole.obstacles.map((obs) => obs.type);
    expect(types).toContain("windmill");
    expect(types).toContain("gnome");
    expect(types).toContain("flamingo");
    for (const obs of hole.obstacles) {
      expect(Math.abs(obs.x) + obstacleRadius(obs.type)).toBeLessThan(hole.width / 2);
      expect(Math.abs(obs.z)).toBeLessThan(hole.length / 2);
    }
  });

  it("is a fresh copy each time, so a restart cannot carry state over", () => {
    const a = getEntryHole();
    a.obstacles[0].x = 99;
    expect(getEntryHole().obstacles[0].x).not.toBe(99);
  });
});

describe("this week's seeds", () => {
  it("are the seeds of this week's three holes, worked out without making them", () => {
    const calendar = day(0);
    expect(weeklyHoleSeeds(calendar)).toEqual(getWeeklyHoles(calendar).map((hole) => hole.seed));
  });
});

describe("reduced motion", () => {
  it("never freezes the windmills or bumpers the robot rated moving", () => {
    const engine = readFileSync(new URL("../src/game/engine.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
    expect(engine).toMatch(/stepWorld\(world\)/);
    expect(engine).not.toMatch(/animate:\s*!?reducedMotion/);
    expect(engine).not.toMatch(/animate:\s*false/);
  });
});

describe("the tester pack", () => {
  it("is three of every layout and every shaped band, the first round one of each, the same every time", { timeout: 900000 }, () => {
    const pack = Array.from({ length: TEST_PACK_SIZE }, (_, i) => getTestPackHole(i + 1));
    expect(TEST_PACK_SIZE).toBe((LAYOUT_IDS.length + TEST_PACK_BANDS.length) * 3);
    const firstRound = pack.slice(0, LAYOUT_IDS.length + TEST_PACK_BANDS.length);
    expect(new Set(firstRound.filter((hole) => hole.layout !== "route").map((hole) => hole.layout)).size).toBe(LAYOUT_IDS.length);
    expect(new Set(firstRound.filter((hole) => hole.layout === "route").map((hole) => hole.band)).size).toBe(TEST_PACK_BANDS.length);
    for (const id of LAYOUT_IDS) expect(pack.filter((hole) => hole.layout === id)).toHaveLength(3);
    for (const band of TEST_PACK_BANDS) expect(pack.filter((hole) => hole.layout === "route" && hole.band === band)).toHaveLength(3);
    expect(new Set(pack.map((hole) => hole.seed)).size).toBe(TEST_PACK_SIZE);
    for (const hole of pack) {
      expect(hole.rating.fallback, hole.seed).toBe(false);
      expect(testPackKey(hole, GENERATOR_VERSION)).toMatch(/^[A-Za-z0-9:_@.-]{1,100}$/);
    }
    expect(getTestPackHole(4)).toEqual(getTestPackHole(4));
    expect(getTestPackHole(4).title.startsWith(`4/${TEST_PACK_SIZE} `)).toBe(true);
  });

  it("files only a tester's first finished round on each hole", () => {
    const key = testPackKey(getTestPackHole(1), GENERATOR_VERSION);
    let save = emptySave("device-a");
    expect(hasFinished(save, key)).toBe(false);
    save = recordPlay(save, { key, par: 3, strokes: 4, finished: false });
    expect(hasFinished(save, key)).toBe(false);
    save = recordPlay(save, { key, par: 3, strokes: 4, finished: true });
    expect(hasFinished(save, key)).toBe(true);
  });
});

describe("asking for a par", () => {
  it("gets the par it asks for on a layout that can carry it, most of the time, and never misses by more than one", () => {
    let exact = 0;
    let total = 0;
    for (const par of [2, 3, 4, 5]) {
      const layouts = LAYOUTS_FOR_PAR[par];
      for (let i = 0; i < 4; i++) {
        const layout = layouts[i % layouts.length];
        const hole = generateHole(`ASK-${par}-${i}`, { layout, targetPar: par });
        expect(hole.layout).toBe(layout);
        expect(Math.abs(hole.par - par), `${layout} asked ${par}`).toBeLessThanOrEqual(1);
        total += 1;
        if (hole.par === par) exact += 1;
      }
    }
    expect(exact / total).toBeGreaterThan(0.75);
  }, 300000);

  it("lists only real layouts for each par, and a layout for every par", () => {
    for (const par of [2, 3, 4, 5]) {
      expect(LAYOUTS_FOR_PAR[par].length).toBeGreaterThan(0);
      for (const id of LAYOUTS_FOR_PAR[par]) expect(LAYOUT_IDS).toContain(id);
    }
  });
});

describe("quick play", () => {
  it("gives each player an endless run of their own holes, and a challenge link rebuilds the same one", () => {
    expect(quickSeed("abc123def456ghi", 7)).toBe("QUICK-abc123def4-7");
    expect(quickSeed("", 0)).toBe("QUICK-citizen-1");
    expect(quickSeed("a<b>c", 2.9)).toBe("QUICK-abc-2");
    const seed = quickSeed("device-a", 3);
    const quick = getQuickHole(seed);
    const duel = getDuelHole(seed);
    for (const field of ["layout", "par", "width", "length", "tee", "cup", "walls", "blocks", "water", "obstacles"]) expect(duel[field], field).toEqual(quick[field]);
    expect(getQuickHole(quickSeed("device-a", 4)).seed).not.toBe(quick.seed);
  });
});

describe("championship holes", () => {
  const seeds = Array.from({ length: 6 }, (_, i) => `BOSS-test-${i}`);
  const holes = seeds.map((seed) => generateHole(seed, { layout: "championship", targetPar: 5 }));

  it("are never dealt by the rota or the world: only asked for by name", () => {
    expect(BOSS_LAYOUT_IDS).toEqual(["championship"]);
    expect(LAYOUT_IDS).not.toContain("championship");
    for (const ids of Object.values(LAYOUTS_FOR_PAR)) expect(ids).not.toContain("championship");
  });

  it("are long, par 5, and all three sections are there", () => {
    for (const hole of holes) {
      expect(hole.layout).toBe("championship");
      expect(hole.rating.fallback).toBe(false);
      expect(hole.par).toBe(5);
      // Its best finish, two under par, is a round that can be played.
      expect(hole.rating.pro).toBeLessThanOrEqual(5 - CHAMPIONSHIP_UNDER_PAR_BY);
      expect(hole.length).toBeGreaterThanOrEqual(27);
      expect(hole.water.length).toBe(1);
      const types = hole.obstacles.map((obs) => obs.type);
      expect(types.slice(0, 3)).toEqual(["ramp", "windmill", "bumper"]);
      // Nothing scattered flies or speeds the ball past a section.
      expect(types.slice(3).some((type) => type === "ramp" || type === "boost" || type === "windmill")).toBe(false);
    }
  });

  it("are won by skill: the club rounds stay close together", () => {
    for (const hole of holes) expect(hole.rating.luck).toBeLessThanOrEqual(1.1);
  });
});
