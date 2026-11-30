// Heroes and ground pieces in the hole builder (src/lib/built-hero.js; owner, 2026-11-26).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUND_KINDS, LANE_VARIANTS, MAX_GROUND, cleanGround, cleanHero, groundProblem, heroesOffered, heroShape, placeHero } from "@/lib/built-hero";
import { MAX_HOLE_LINK_CHARS, builtHoleToHole, cleanBuiltHole, draftToHole, holeFromLinkCode, holeToLinkCode } from "@/lib/holes";
import { HEROES, LAUNCH } from "@/game/heroes";
import { hashString } from "@/game/rng";
import { rateHole } from "@/game/caddie";
import { PIECE_KINDS } from "@/lib/built-course";

const before = JSON.parse(readFileSync(new URL("./fixtures/built-links-before-v4.json", import.meta.url), "utf8"));

// A spot on the quick lane where every hero and variant fits (the twin castle is the longest).
const SPOT = -3;
const quickHero = (k, v, extra = {}) => ({ k, v, z: SPOT, ...extra });
// The first spot down the lane, from the tee, where a hero's checks pass (as a builder would slide it).
const spotFor = (k, v) => {
  for (let z = 5.5; z >= -5.5; z -= 0.25) if (!placeHero({ k, v, z }, null, []).problems.length) return z;
  return null;
};
const allVariants = Object.entries(LANE_VARIANTS).flatMap(([k, list]) => list.map((v) => [k, v]));

// A course: tee, three straights in a column, then the green; the hero on the middle straight.
const K = (id) => PIECE_KINDS.indexOf(id);
const COLUMN = { pieces: [[1, 4, K("tee"), 0, 0], [1, 3, K("straight"), 0, 0], [1, 2, K("straight"), 0, 0], [1, 1, K("straight"), 0, 0], [1, 0, K("green"), 0, 0]] };

describe("links made before heroes", () => {
  it("clean exactly as before, with the same seed and the same hole", async () => {
    expect(before.length).toBeGreaterThanOrEqual(10);
    for (const entry of before) {
      const arrived = await holeFromLinkCode(entry.code);
      expect(arrived, entry.name).toEqual(entry.clean);
      const hole = builtHoleToHole(arrived);
      expect(hole.seed, entry.name).toBe(entry.seed);
      expect(hashString(JSON.stringify(hole)), entry.name).toBe(entry.hole);
    }
  });
});

describe("the heroes on offer", () => {
  it("are the dated heroes that had arrived, with only the variants a straight band builds", () => {
    const offered = heroesOffered(LAUNCH);
    expect(offered.map((h) => h.id)).toEqual(HEROES.filter((h) => LANE_VARIANTS[h.id]).map((h) => h.id));
    for (const hero of offered) for (const v of hero.variants) expect(LANE_VARIANTS[hero.id]).toContain(v);
    expect(heroesOffered("2026-10-01")).toEqual([]);
    // The variants that need the composer's shaped holes are never offered.
    for (const v of ["guard", "green", "corner", "pipe", "helper"]) expect(Object.values(LANE_VARIANTS).flat()).not.toContain(v);
  });
});

describe("a hero on the quick lane", () => {
  it("round-trips through a link for every hero and variant, and plays where the robot can finish it", async () => {
    for (const [k, v] of allVariants) {
      const z = spotFor(k, v);
      expect(z, `${k} ${v} fits somewhere on the lane`).not.toBeNull();
      const raw = { title: `${k} ${v}`, par: 4, obstacles: [], hero: { k, v, z } };
      const clean = cleanBuiltHole(raw);
      expect(clean.hero, `${k} ${v}`).toEqual({ k, v, z });
      const arrived = await holeFromLinkCode(await holeToLinkCode(raw));
      expect(arrived, `${k} ${v}`).toEqual(clean);
      const hole = builtHoleToHole(arrived);
      expect(hole.hero.hero).toBe(k);
      expect(rateHole(hole).ok, `${k} ${v}`).toBe(true);
    }
  });

  it("is the generator's hero: its hazards are listed for the models, and it changes the seed", () => {
    const plain = builtHoleToHole({ title: "Moat", par: 4, obstacles: [] });
    const castle = builtHoleToHole({ title: "Moat", par: 4, obstacles: [], hero: quickHero("castle", "single") });
    expect(castle.seed).not.toBe(plain.seed);
    expect(castle.hazards.map((h) => h.kind)).toEqual(["drawbridge"]);
    expect(castle.water.length).toBeGreaterThan(0);
    expect(plain.hazards).toBeUndefined();
  });

  it("mirrors: the safe way round moves to the other side", () => {
    const right = placeHero(quickHero("castle", "single"), null, []);
    const left = placeHero(quickHero("castle", "single", { m: 1 }), null, []);
    const sides = (placed) => placed.parts.water.map((w) => w.x).sort((a, b) => a - b);
    expect(sides(left)).toEqual(sides(right).map((x) => -x).sort((a, b) => a - b));
    expect(sides(left)).not.toEqual(sides(right));
  });

  it("deals its timing from its own fields: the same deal is the same hole, a new deal a new timing", () => {
    const a = placeHero(quickHero("pendulum", "single", { d: 7 }), null, []);
    const b = placeHero(quickHero("pendulum", "single", { d: 7 }), null, []);
    const c = placeHero(quickHero("pendulum", "single", { d: 8 }), null, []);
    expect(a).toEqual(b);
    expect(c.parts.mechanisms[0].period === a.parts.mechanisms[0].period && c.parts.mechanisms[0].phase === a.parts.mechanisms[0].phase).toBe(false);
  });

  it("says what is wrong in the builder's words, and a link that fails plays as the plain lane", () => {
    const codes = (hero, obstacles = []) => placeHero(hero, null, obstacles).problems.map((p) => p.code);
    expect(codes(quickHero("castle", "twin", { z: 2 }))).toContain("hero-tee");
    expect(codes(quickHero("pendulum", "pond", { z: -5 }))).toContain("hero-cup");
    const gnome = { id: "obs-0", type: "gnome", x: 1.5, z: SPOT, rotation: 0, speed: 1 };
    const crowded = placeHero(quickHero("castle", "single"), null, [gnome]).problems.find((p) => p.code === "hero-crowded");
    expect(crowded.ids).toEqual(["obs-0"]);
    // Too near the tee for its band.
    expect(codes(quickHero("frog", "pair", { z: 4 }))).toContain("hero-tee");
    // A pipe end on an obstacle.
    const frog = placeHero(quickHero("frog", "straight"), null, []);
    const out = frog.parts.pipes[0].out;
    expect(codes(quickHero("frog", "straight"), [{ id: "obs-0", type: "flamingo", x: out.x, z: out.z }])).toContain("hero-exit");
    // Each of those arrives as the lane without a hero.
    for (const hero of [quickHero("castle", "twin", { z: 2 }), quickHero("frog", "pair", { z: 4 })]) expect(cleanBuiltHole({ title: "x", obstacles: [], hero }).hero).toBeUndefined();
    expect(cleanBuiltHole({ title: "x", obstacles: [{ type: "gnome", x: 1.5, z: SPOT }], hero: quickHero("castle", "single") }).hero).toBeUndefined();
  });
});

describe("a hero on a course", () => {
  it("stands on a run of straights, turns with them, and round-trips", async () => {
    for (const [k, v] of allVariants) {
      const raw = { title: "Course hero", par: 4, course: COLUMN, obstacles: [], hero: { k, v, c: 1, r: 2, s: 0 } };
      const clean = cleanBuiltHole(raw);
      const placed = placeHero({ k, v, c: 1, r: 2, s: 0 }, COLUMN, []);
      if (placed.problems.length) {
        expect(clean.hero, `${k} ${v}`).toBeUndefined();
        continue;
      }
      expect(clean.hero, `${k} ${v}`).toEqual({ k, v, c: 1, r: 2, s: 0 });
      expect(await holeFromLinkCode(await holeToLinkCode(raw))).toEqual(clean);
      expect(rateHole(builtHoleToHole(clean)).ok, `${k} ${v}`).toBe(true);
    }
    // Most heroes fit the middle of three straights.
    const fits = allVariants.filter(([k, v]) => cleanBuiltHole({ title: "x", course: COLUMN, obstacles: [], hero: { k, v, c: 1, r: 2, s: 0 } }).hero);
    expect(fits.length).toBeGreaterThan(allVariants.length / 2);
  });

  it("is never on a bend, a climb or the tee, and a pair needs straights enough", () => {
    const codes = (hero, course = COLUMN) => placeHero(hero, course, []).problems.map((p) => p.code);
    expect(codes({ k: "castle", v: "single", c: 1, r: 4, s: 0 })).toContain("hero-straight");
    const short = { pieces: [[1, 4, K("tee"), 0, 0], [1, 3, K("straight"), 0, 0], [1, 2, K("green"), 0, 0]] };
    expect(codes({ k: "castle", v: "twin", c: 1, r: 3, s: 0 }, short)).toContain("hero-run");
  });
});

describe("hostile links", () => {
  it("unknown heroes, variants and shapes are dropped, never repaired", () => {
    const lane = (hero) => cleanBuiltHole({ title: "x", obstacles: [], hero }).hero;
    for (const hero of [
      { k: "dragon", v: "single", z: SPOT },
      { k: "castle", v: "guard", z: SPOT },
      { k: "frog", v: "guard", z: SPOT },
      { k: "castle", v: "single", z: "1" },
      { k: "castle", v: "single", z: 1e9 },
      { k: "castle", v: "single", z: Number.NaN },
      { k: "__proto__", v: "single", z: SPOT },
      { k: "toString", v: "single", z: SPOT },
      ["castle", "single", SPOT],
      "castle",
      null,
    ])
      expect(lane(hero)).toBeUndefined();
    // Extra fields are not carried; a bad mirror or deal is left out.
    expect(lane({ k: "castle", v: "single", z: SPOT, m: 5, d: 400, evil: "<script>" })).toEqual({ k: "castle", v: "single", z: SPOT });
    // A course hero off the grid, or on a lane hole.
    expect(cleanBuiltHole({ title: "x", course: COLUMN, obstacles: [], hero: { k: "castle", v: "single", c: 9, r: 2, s: 0 } }).hero).toBeUndefined();
    expect(cleanBuiltHole({ title: "x", course: COLUMN, obstacles: [], hero: { k: "castle", v: "single", c: 1, r: 2, s: 40 } }).hero).toBeUndefined();
    expect(cleanBuiltHole({ title: "x", obstacles: [], hero: { k: "castle", v: "single", c: 1, r: 2, s: 0 } }).hero).toBeUndefined();
  });

  it("huge counts are cut to what the builder allows, quickly", () => {
    const flood = Array.from({ length: 100000 }, (_, i) => ({ type: "ice", x: 0, z: -2 + (i % 3) }));
    const started = Date.now();
    const clean = cleanBuiltHole({ title: "x", obstacles: [], ground: flood });
    expect(Date.now() - started).toBeLessThan(500);
    expect(clean.ground.length).toBeLessThanOrEqual(MAX_GROUND);
  });

  it("a pipe end in a pond: an island green's water takes a frog's exit, so the frog is dropped", () => {
    // The frog's exit beside the cup lands in the island's water.
    const island = { pieces: [[1, 4, K("tee"), 0, 0], [1, 3, K("straight"), 0, 0], [1, 2, K("straight"), 0, 0], [1, 1, K("island"), 0, 0]] };
    const placed = placeHero({ k: "frog", v: "straight", c: 1, r: 2, s: 0 }, island, []);
    if (placed.problems.some((p) => p.code === "hero-exit")) expect(cleanBuiltHole({ title: "x", course: island, obstacles: [], hero: { k: "frog", v: "straight", c: 1, r: 2, s: 0 } }).hero).toBeUndefined();
    // However a pipe end is reached, it never lands in water.
    for (const [k, v] of allVariants) {
      const hole = cleanBuiltHole({ title: "x", course: island, obstacles: [], hero: { k, v, c: 1, r: 2, s: 0 } });
      if (!hole.hero) continue;
      const played = builtHoleToHole(hole);
      for (const pipe of played.pipes) for (const w of played.water) expect(Math.abs(pipe.out.x - w.x) < w.w / 2 && Math.abs(pipe.out.z - w.z) < w.d / 2).toBe(false);
    }
  });
});

describe("ground pieces", () => {
  it("are the weather's own grounds, placed, and round-trip", async () => {
    expect(GROUND_KINDS).toEqual(["gust", "ice"]);
    const raw = { title: "Weather Permitting", par: 3, obstacles: [], ground: [{ type: "gust", x: 0, z: 0, turn: 1 }, { type: "ice", x: 1.5, z: 3 }, { type: "gust", x: 0, z: -3, turn: 3 }] };
    const clean = cleanBuiltHole(raw);
    expect(clean.ground).toEqual([{ type: "gust", x: 0, z: 0, turn: 1 }, { type: "ice", x: 1.5, z: 3 }, { type: "gust", x: 0, z: -3, turn: 3 }]);
    expect(await holeFromLinkCode(await holeToLinkCode(raw))).toEqual(clean);
    const hole = builtHoleToHole(clean);
    expect(hole.mechanisms.map((m) => m.kind)).toEqual(["wind", "surface", "wind"]);
    expect(rateHole(hole).ok).toBe(true);
  });

  it("keep off the tee, the cup, the hero and the edges, and say why in the builder", () => {
    const hero = quickHero("castle", "single");
    expect(cleanGround([{ type: "ice", x: 0, z: 6.8 }], null, [], null)).toEqual([]);
    expect(cleanGround([{ type: "ice", x: 3.5, z: 0 }], null, [], null)).toEqual([]);
    expect(cleanGround([{ type: "puddle", x: 0, z: 0 }], null, [], null)).toEqual([]);
    expect(cleanGround([{ type: "ice", x: 0, z: SPOT }], null, [], hero)).toEqual([]);
    expect(groundProblem({ type: "ice", x: 0, z: SPOT }, null, [], hero)).toBe("ground-hero");
    expect(groundProblem({ type: "ice", x: 0, z: 6.8 }, null, [], null)).toBe("ground-tee");
    expect(groundProblem({ type: "ice", x: 3.5, z: 0 }, null, [], null)).toBe("ground-off");
    expect(groundProblem({ type: "ice", x: 0, z: 3 }, null, [], hero)).toBeNull();
  });
});

describe("the link", () => {
  it("still fits with a hero, four ground pieces and twelve obstacles", async () => {
    const types = ["windmill", "gnome", "flamingo", "boost", "molasses", "bumper", "ramp"];
    const obstacles = Array.from({ length: 12 }, (_, i) => ({ type: types[i % 7], x: -2.5 + (i % 6) * 1, z: i < 6 ? 2.5 + (i % 2) * 1.2 : -0.5 + (i % 2) * 0.9, turn: i % 4, speed: 1.37 }));
    const raw = {
      title: "A".repeat(40),
      par: 7,
      obstacles: obstacles.map((o) => ({ ...o, z: o.z })),
      hero: { k: "castle", v: "single", z: -4, m: 1, d: 99 },
      ground: [{ type: "ice", x: -2.5, z: 0.5 }, { type: "ice", x: 2.5, z: 0.5 }, { type: "gust", x: 0, z: 4.75, turn: 3 }, { type: "gust", x: 0, z: 2, turn: 0 }],
    };
    const clean = cleanBuiltHole(raw);
    const code = await holeToLinkCode(clean);
    expect(code).not.toBeNull();
    expect(code.length).toBeLessThanOrEqual(MAX_HOLE_LINK_CHARS);
    expect(code.length).toBeLessThan(MAX_HOLE_LINK_CHARS / 2);
  });
});

describe("a draft", () => {
  it("plays its hero in Test play only when its checks pass", () => {
    expect(draftToHole({ title: "d", obstacles: [], hero: quickHero("frog", "straight") }).hero.hero).toBe("frog");
    expect(draftToHole({ title: "d", obstacles: [], hero: quickHero("frog", "straight", { z: 6 }) }).hero).toBeUndefined();
  });
});

describe("hero shapes", () => {
  it("clean twice to the same thing", () => {
    const shaped = heroShape({ k: "loop", v: "terrace", z: -1.13, m: 1, d: 3 }, false);
    expect(shaped).toEqual({ k: "loop", v: "terrace", z: -1.25, m: 1, d: 3 });
    expect(heroShape(shaped, false)).toEqual(shaped);
    expect(cleanHero(shaped, null, [])).toEqual(shaped);
  });
});

describe("the builder's words and pictures", () => {
  it("name every hero, variant and ground piece, and picture every hero", async () => {
    const { TRANSLATIONS } = await import("@/lib/strings");
    const { existsSync } = await import("node:fs");
    const en = TRANSLATIONS.en;
    for (const [k, list] of Object.entries(LANE_VARIANTS)) {
      expect(en[`hero_${k}`], k).toBeTruthy();
      expect(en[`heroLine_${k}`], k).toBeTruthy();
      expect(existsSync(`public/builder/heroes/${k}.webp`), k).toBe(true);
      for (const v of list) {
        expect(en[`heroVariant_${k}_${v}`], `${k} ${v}`).toBeTruthy();
        expect(en[`heroWhat_${k}_${v}`], `${k} ${v}`).toBeTruthy();
      }
    }
    for (const type of GROUND_KINDS) expect(en[`ground_${type}`] && en[`groundWhat_${type}`], type).toBeTruthy();
  });
});

describe("starter mixes", () => {
  it("deal from the generator's leans: known obstacles, at most two of a kind", async () => {
    const { BUILDER_MIXES, dealTypes, mixPreview } = await import("@/lib/game-data/builder-mixes");
    const { OBSTACLE_CATALOG } = await import("@/lib/game-data/obstacles");
    const known = new Set(OBSTACLE_CATALOG.map((e) => e.id));
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const { id } of BUILDER_MIXES) {
      for (let round = 0; round < 50; round++) {
        const types = dealTypes(id, 5, random);
        expect(types.length).toBe(5);
        for (const type of types) expect(known.has(type)).toBe(true);
        for (const type of types) expect(types.filter((x) => x === type).length).toBeLessThanOrEqual(2);
      }
      expect(mixPreview(id).length).toBe(5);
    }
    // Each lean shows in its mix: Full throttle leads with ramps, Windmill row with windmills.
    expect(mixPreview("fast")[0]).toBe("ramp");
    expect(mixPreview("mills")[0]).toBe("windmill");
  });
});

describe("a link made by hand (adversarial review, 2026-11-26)", () => {
  it("plays without its hero when the caddie cannot finish the hole with it", async () => {
    const { heroChecked } = await import("@/lib/holes");
    const island = { pieces: [[1, 4, K("tee"), 0, 0], [1, 3, K("straight"), 0, 0], [1, 2, K("straight"), 0, 0], [1, 1, K("straight"), 0, 0], [1, 0, K("island"), 0, 0]] };
    const raw = { title: "Doors to Nowhere", par: 3, course: island, obstacles: [], hero: { k: "tunnels", v: "fair", c: 1, r: 1, s: -2 } };
    const clean = cleanBuiltHole(raw);
    const ask = async (hole) => rateHole(hole);
    const checked = await heroChecked(clean, ask);
    if (clean.hero && !rateHole(builtHoleToHole(clean)).ok) expect(checked.hero).toBeUndefined();
    expect(rateHole(builtHoleToHole(checked)).ok).toBe(true);
    // An honest hole keeps its hero, and its seed.
    const fine = cleanBuiltHole({ title: "Fine", par: 3, obstacles: [], hero: quickHero("castle", "single") });
    expect(await heroChecked(fine, ask)).toBe(fine);
  });

  it("never stacks one ground piece on another", () => {
    const stack = Array.from({ length: 4 }, () => ({ type: "ice", x: 0, z: 0 }));
    expect(cleanGround(stack, null, [], null)).toEqual([{ type: "ice", x: 0, z: 0 }]);
    expect(groundProblem({ type: "gust", x: 0, z: 0 }, null, [], null, [{ type: "ice", x: 0, z: 0 }])).toBe("ground-over");
  });
});

describe("the obstacle tray (owner, 2026-11-27)", () => {
  it("pictures every obstacle and says what each does", async () => {
    const { TRANSLATIONS } = await import("@/lib/strings");
    const { OBSTACLE_CATALOG } = await import("@/lib/game-data/obstacles");
    const { existsSync } = await import("node:fs");
    for (const entry of OBSTACLE_CATALOG) {
      expect(TRANSLATIONS.en[`obstacleWhat_${entry.id}`], entry.id).toBeTruthy();
      expect(existsSync(`public/builder/obstacles/${entry.id}.webp`), entry.id).toBe(true);
    }
  });

  it("offers no Rotate on a boost pad, while links that turned one keep their seed", async () => {
    const { ROTATABLE, TURNABLE } = await import("@/lib/built-course");
    expect(ROTATABLE.has("boost")).toBe(false);
    expect(TURNABLE.has("boost")).toBe(true);
    const turned = builtHoleToHole({ title: "Pad", par: 3, obstacles: [{ type: "boost", x: 0, z: 0, turn: 1 }] });
    const plain = builtHoleToHole({ title: "Pad", par: 3, obstacles: [{ type: "boost", x: 0, z: 0 }] });
    expect(turned.seed).not.toBe(plain.seed);
  });
});
