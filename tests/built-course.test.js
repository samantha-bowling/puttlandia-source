// Course mode of the hole builder (src/lib/built-course.js): pieces on a grid become a shaped hole, the checks say
// what is wrong in a builder's words, a link carries only what the builder could have made, and the robot plays
// what comes out.
import { describe, expect, it } from "vitest";
import { courseOf } from "@/game/course";
import { rateHole } from "@/game/caddie";
import { PIECE_KINDS, checkCourse, cleanCourse, cleanCourseObstacles, courseHole, levelCourse, plotCentre } from "@/lib/built-course";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";

const K = Object.fromEntries(PIECE_KINDS.map((kind, i) => [kind, i]));
const TYPES = new Set(OBSTACLE_CATALOG.map((entry) => entry.id));

// Up the left column, a climb, round the top-left corner, along a straight and a sidehill into a pipe, out of the
// pipe at the bottom and onto an island green. The mockup's hole.
const MOCKUP = {
  pieces: [
    [0, 4, K.tee, 0, 0],
    [0, 3, K.climb, 0, 0],
    [0, 2, K.corner, 0, 2],
    [1, 2, K.straight, 1, 2],
    [2, 2, K.sidehill, 0, 1],
    [3, 2, K["pipe-in"], 1, 1],
    [2, 4, K["pipe-out"], 1, 0],
    [3, 4, K.island, 1, 0],
  ],
};
const COLUMN = { pieces: [[1, 4, K.tee, 0, 0], [1, 3, K.straight, 0, 0], [1, 2, K.green, 0, 0]] };

describe("checking a course", () => {
  it("passes a straight column and the mockup's hole", () => {
    expect(checkCourse(COLUMN)).toEqual({ ok: true, problems: [] });
    expect(checkCourse(MOCKUP)).toEqual({ ok: true, problems: [] });
  });

  it("names what is missing", () => {
    const codes = (course) => checkCourse(course).problems.map((p) => p.code);
    expect(codes({ pieces: [] })).toEqual(["no-tee", "no-cup"]);
    expect(codes({ pieces: [[1, 4, K.tee, 0, 0], [1, 3, K.straight, 0, 0]] })).toEqual(["no-cup"]);
    // A gap: the straight does not reach the green.
    expect(codes({ pieces: [[1, 4, K.tee, 0, 0], [1, 3, K.straight, 0, 0], [1, 1, K.green, 0, 0]] })).toEqual(["cut-off"]);
    // A pipe mouth with no exit.
    expect(codes({ pieces: [...COLUMN.pieces, [3, 0, K["pipe-in"], 0, 0]] })).toContain("pipe-pair");
  });

  it("marks two open pieces meeting at different heights, and levels them on request", () => {
    const stepped = { pieces: [[1, 4, K.tee, 0, 0], [1, 3, K.straight, 0, 2], [1, 2, K.green, 0, 2]] };
    const result = checkCourse(stepped);
    expect(result.problems.map((p) => p.code)).toEqual(["step", "cut-off"]);
    expect(result.problems[0].at).toEqual([[1, 3], [1, 4]]);
    const levelled = levelCourse(stepped);
    expect(checkCourse(levelled).ok).toBe(true);
    expect(levelled.pieces.map((row) => row[4])).toEqual([0, 0, 0]);
  });

  it("joins a sidehill on its level sides only", () => {
    // Flat into the sidehill's high side (left of play): it must stand one level above the sidehill's low side.
    const course = (level) => ({ pieces: [[0, 2, K.tee, 1, level], [1, 2, K.sidehill, 0, 0], [2, 2, K.green, 1, 0]] });
    expect(checkCourse(course(1)).ok).toBe(true);
    expect(checkCourse(course(0)).problems.map((p) => p.code)).toContain("step");
    // A flat piece can never meet a sidehill's sloping side.
    const sloping = { pieces: [[1, 4, K.tee, 0, 0], [1, 3, K.sidehill, 0, 0], [1, 2, K.green, 0, 0]] };
    for (const level of [0, 1, 2]) {
      sloping.pieces[0][4] = level;
      expect(checkCourse(sloping).problems.map((p) => p.code)).toContain("step");
    }
  });
});

describe("cleaning a course from a link", () => {
  it("keeps only pieces the builder could have made", () => {
    const raw = {
      pieces: [
        [0, 4, K.tee, 0, 0],
        [0, 4, K.straight, 0, 0], // the same plot twice
        [9, 0, K.straight, 0, 0], // off the grid
        [1, 1, 99, 0, 0], // no such piece
        [1, 1, K.climb, 0, 3], // a climb whose top would be above the highest level
        [1, 1, K.straight, 5, 0], // a turn that is not a quarter turn
        [1, 2, K.straight, 0, 1.5], // half a level
        "nonsense",
        [2, 2, K.tee, 0, 0], // a second tee
        [3, 3, K.green, 0, 0],
        [3, 2, K.island, 0, 0], // a second cup
      ],
    };
    expect(cleanCourse(raw).pieces).toEqual([[0, 4, K.tee, 0, 0], [3, 3, K.green, 0, 0]]);
    expect(cleanCourse(null).pieces).toEqual([]);
    expect(cleanCourse({ pieces: Array.from({ length: 30 }, (_, i) => [i % 4, Math.floor(i / 4) % 5, K.straight, 0, 0]) }).pieces).toHaveLength(12);
  });

  it("keeps obstacles only on the turf, clear of the tee, cup, pipe and water", () => {
    const centre = plotCentre(1, 3);
    const kept = cleanCourseObstacles(
      [
        { type: "gnome", x: centre.x, z: centre.z },
        { type: "gnome", x: plotCentre(3, 0).x, z: plotCentre(3, 0).z }, // no piece there
        { type: "windmill", x: plotCentre(1, 2).x, z: plotCentre(1, 2).z - 1.1 }, // on the cup
        { type: "laser", x: centre.x, z: centre.z }, // no such obstacle
        { type: "gnome", x: Infinity, z: 0 },
      ],
      COLUMN,
      TYPES,
      12
    );
    expect(kept.map((obs) => obs.type)).toEqual(["gnome"]);
  });
});

describe("obstacles on a course still being built", () => {
  it("can stand on its pieces before it has a cup, or a tee (owner's report, 2026-11-17)", () => {
    const noCup = { pieces: [[1, 4, K.tee, 0, 0], [1, 3, K.straight, 0, 0], [1, 2, K.straight, 0, 0]] };
    const noTee = { pieces: [[1, 3, K.straight, 0, 0], [1, 2, K.green, 0, 0]] };
    const on = (c, r) => ({ type: "gnome", ...plotCentre(c, r) });
    expect(cleanCourseObstacles([on(1, 2)], noCup, TYPES, 12)).toHaveLength(1);
    expect(cleanCourseObstacles([on(1, 3)], noTee, TYPES, 12)).toHaveLength(1);
    // Still nowhere off the pieces, and a course with no pieces holds nothing.
    expect(cleanCourseObstacles([on(3, 0)], noCup, TYPES, 12)).toHaveLength(0);
    expect(cleanCourseObstacles([on(1, 2)], { pieces: [] }, TYPES, 12)).toHaveLength(0);
    // Unfinished, it is still no hole to play or share.
    expect(courseHole(noCup, [])).toBeNull();
  });
});

describe("a course as a hole", () => {
  it("is a shaped hole the physics and the robot can play", () => {
    const hole = courseHole(MOCKUP, []);
    expect(hole.pads).toHaveLength(8);
    expect(hole.pipes).toHaveLength(1);
    expect(hole.water).toHaveLength(3);
    const course = courseOf(hole);
    expect(course.shaped).toBe(true);
    expect(course.tilted).toBe(true);
    const verdict = rateHole(hole, { quick: true });
    expect(verdict.ok).toBe(true);
    expect(verdict.par).toBeGreaterThanOrEqual(2);
  });

  it("boards off two pieces that touch without opening onto each other", () => {
    // Two straights side by side at one height: without a board the ball would roll from one lane to the other.
    const course = { pieces: [[1, 4, K.tee, 0, 0], [1, 3, K.straight, 0, 0], [1, 2, K.green, 0, 0], [2, 3, K.straight, 0, 0]] };
    const hole = courseHole(course, []);
    expect(hole.walls).toHaveLength(1);
  });

  it("plays a plain column at a gentle par", () => {
    const verdict = rateHole(courseHole(COLUMN, []));
    expect(verdict.ok).toBe(true);
    expect(verdict.par).toBeLessThanOrEqual(3);
  });
});

describe("a course in a link", () => {
  it("travels whole, and a course that cannot be finished arrives as the plain lane", async () => {
    const { cleanBuiltHole, holeFromLinkCode, holeToLinkCode, builtHoleToHole } = await import("@/lib/holes");
    const sent = { title: "The Sidehill Swindle", par: 4, themeId: "fondant-hills", obstacles: [], course: MOCKUP };
    const code = await holeToLinkCode(sent);
    expect(code.length).toBeLessThan(2000);
    const back = await holeFromLinkCode(code);
    expect(back.course).toEqual(cleanCourse(MOCKUP));
    expect(builtHoleToHole(back).pads).toHaveLength(8);
    const cut = cleanBuiltHole({ ...sent, course: { pieces: [[1, 4, K.tee, 0, 0], [1, 1, K.green, 0, 0]] } });
    expect(cut.course).toBeUndefined();
    expect(builtHoleToHole(cut).pads).toBeUndefined();
    // A quick hole cleans as it always did: no course key, so its seed is unchanged.
    expect(Object.keys(cleanBuiltHole({ title: "Plain", par: 3, obstacles: [] }))).toEqual(["title", "par", "themeId", "obstacles"]);
  });
});

describe("turning obstacles (owner, 2026-11-17)", () => {
  it("turns a quick hole's windmill, bumper, boost and ramp, and leaves an unturned hole exactly as it was", async () => {
    const { builtHoleToHole, cleanBuiltHole } = await import("@/lib/holes");
    const plain = { title: "Plain", par: 3, obstacles: [{ type: "windmill", x: 0, z: 0 }] };
    expect(cleanBuiltHole(plain)).toEqual(cleanBuiltHole({ ...plain, obstacles: [{ ...plain.obstacles[0], turn: 0 }] }));
    const turned = cleanBuiltHole({
      ...plain,
      obstacles: [
        { type: "windmill", x: 0, z: -3, turn: 1 },
        { type: "bumper", x: 0, z: 0, turn: 3 },
        { type: "boost", x: 0, z: 3, turn: 2 },
        { type: "gnome", x: 2, z: 3, turn: 1 }, // a gnome has no way round
        { type: "ramp", x: -2, z: 3, turn: 7 }, // not a quarter turn
      ],
    });
    expect(turned.obstacles.map((obs) => obs.turn)).toEqual([1, 3, 2, undefined, undefined]);
    const hole = builtHoleToHole(turned);
    expect(hole.obstacles[0].axis).toBe("x");
    expect(hole.obstacles[1].axis).toBe("z");
    expect(hole.obstacles[2].facing).toEqual({ x: 0, z: 1 });
    expect(rateHole(hole).ok).toBe(true);
  });

  it("keeps a course obstacle's turn, north included, and points an old one along its piece", () => {
    // A straight that plays east, with a windmill on it.
    const course = { pieces: [[0, 2, K.tee, 1, 0], [1, 2, K.straight, 1, 0], [2, 2, K.green, 1, 0]] };
    const at = plotCentre(1, 2);
    const kept = cleanCourseObstacles([{ type: "windmill", ...at, turn: 0 }], course, TYPES, 12);
    expect(kept[0].turn).toBe(0);
    expect(courseHole(course, kept).obstacles[0].axis).toBeUndefined();
    const old = cleanCourseObstacles([{ type: "windmill", ...at }], course, TYPES, 12);
    expect(old[0].turn).toBeUndefined();
    expect(courseHole(course, old).obstacles[0].axis).toBe("x");
  });
});
