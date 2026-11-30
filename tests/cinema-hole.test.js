// The hole's cinematic moments (docs/cinema.md): which putt earns which moment, and where the camera goes. The rules
// are pure (src/game/hole/moment-rules.js); the forecast plays a copy of the world, so it has to agree with the ball
// that really rolls, to the last digit, and never touch it.
import { describe, expect, it } from "vitest";
import { PHYS, createWorld, puttWorld, stepWorld } from "@/game/physics";
import { cloneWorld } from "@/game/caddie";
import { LIP_REACH, MIN_PUTT_DISTANCE, birdiePose, createLookahead, forecast, isBirdie, isLipOut, isStakes, lipOutPose, mayEarn, onScreen, pipeExitPose, stakesPoses } from "@/game/hole/moment-rules";
import { holeCardEyebrow, showsLowerThird } from "@/components/game/play/hole-card";

const lane = (more = {}) => ({ width: 6, length: 20, tee: { x: 0, z: 8 }, cup: { x: 0, z: -8.5 }, walls: [], blocks: [], water: [], obstacles: [], ...more });
const flat = () => 0;

function struck(hole, vx, vz, from) {
  const world = createWorld(hole);
  if (from) Object.assign(world.ball, from);
  puttWorld(world, vx, vz);
  return world;
}

describe("the forecast", () => {
  it("agrees with the ball that really rolls, and leaves the world alone", () => {
    const hole = lane();
    for (const [vx, vz] of [[0, -0.3], [0.01, -0.26], [-0.02, -0.35], [0.004, -0.18]]) {
      const world = struck(hole, vx, vz);
      const before = JSON.stringify(world.ball);
      const cast = forecast(cloneWorld(world), hole.cup);
      expect(JSON.stringify(world.ball)).toBe(before);
      let tick = 0;
      while (world.moving && !world.sunk && tick < 4000) {
        stepWorld(world);
        tick += 1;
        expect(world.ball.x).toBe(cast.path[tick].x);
        expect(world.ball.z).toBe(cast.path[tick].z);
      }
      expect(world.sunk).toBe(cast.sinks);
      if (cast.sinks) expect(tick).toBe(cast.sinkTick);
    }
  });
});

// A busier hole: a windmill, a bumper on its rails, a pipe and a wall on a clock, for the forecast to keep time with.
const busy = () =>
  lane({
    pads: [{ id: "flat", x: 0, z: 0, w: 6, d: 20 }],
    obstacles: [
      { id: "w", type: "windmill", x: 0, z: 2 },
      { id: "b", type: "bumper", x: 1.5, z: -2, axis: "x", speed: 1 },
    ],
    pipes: [{ in: { x: -2, z: 5 }, out: { x: -2, z: -4 }, dir: { x: 0, z: -1 }, delay: 30 }],
    walls: [{ x1: -3, z1: -5.5, x2: 1.2, z2: -5.5, timed: { period: 5, share: 0.5 } }],
  });

describe("the forecast on a busy hole", () => {
  it("keeps time with windmills, bumpers, pipes and timed walls, tick for tick", () => {
    const hole = busy();
    const shots = [[0, -0.3], [0.03, -0.35], [-0.05, -0.12], [-0.02, -0.4], [0.01, -0.22], [-0.08, -0.12], [-0.1, -0.15], [-0.12, -0.18]];
    let pipes = 0;
    for (const [vx, vz] of shots) {
      const world = createWorld(hole);
      // Strike after the clock has run a while, so the windmill and the wall are mid-cycle.
      for (let i = 0; i < 97; i++) stepWorld(world);
      puttWorld(world, vx, vz);
      const cast = forecast(cloneWorld(world), hole.cup);
      pipes += cast.pipes.length;
      let tick = 0;
      while (world.moving && !world.sunk && tick < 4000) {
        stepWorld(world);
        tick += 1;
        expect(world.ball.x).toBe(cast.path[tick].x);
        expect(world.ball.z).toBe(cast.path[tick].z);
      }
      expect(world.sunk).toBe(cast.sinks);
    }
    expect(pipes).toBeGreaterThan(0);
  });
});

describe("the lookahead (what the game uses)", () => {
  it("sees what the whole forecast sees, a step at a time, and never touches the world", () => {
    const hole = lane();
    for (let i = 0; i < 40; i++) {
      const world = struck(hole, 0.002 + i * 0.0006, -0.42 + (i % 5) * 0.02);
      const before = JSON.stringify(world.ball);
      const cast = forecast(cloneWorld(world), hole.cup);
      const ahead = createLookahead(cloneWorld(world), hole.cup, { lead: 45 });
      expect(ahead.ahead).toBeLessThanOrEqual(45);
      for (let t = 0; t < 4000 && !ahead.done; t++) ahead.advance();
      expect(JSON.stringify(world.ball)).toBe(before);
      expect(ahead.sinkTick).toBe(cast.sinkTick);
      if (!cast.sinks) expect(Boolean(ahead.lip)).toBe(isLipOut(cast, { x: world.ball.x, z: world.ball.z }, hole.cup));
    }
  });

  it("is not asked for at all from a tap-in", () => {
    expect(mayEarn({ x: 0, z: -7.2 }, { x: 0, z: -8.5 })).toBe(false);
    expect(mayEarn({ x: 0, z: -6.9 }, { x: 0, z: -8.5 })).toBe(true);
  });
});

describe("the lip-out", () => {
  it("is a putt that grazes the cup without dropping, struck from far enough out", () => {
    const hole = lane();
    // Look for a putt that passes the cup within the lip's reach, too fast or too wide to drop.
    let found = null;
    for (let i = 0; i < 60 && !found; i++) {
      const vx = 0.002 + i * 0.0004;
      const world = struck(hole, vx, -0.42);
      const cast = forecast(cloneWorld(world), hole.cup);
      if (!cast.sinks && cast.closest.d <= LIP_REACH) found = { cast, from: { x: world.ball.x, z: world.ball.z } };
    }
    expect(found).not.toBeNull();
    expect(isLipOut(found.cast, found.from, hole.cup)).toBe(true);
    // Never on a putt that drops, or one that misses by a mile.
    expect(isLipOut({ ...found.cast, sinks: true }, found.from, hole.cup)).toBe(false);
    expect(isLipOut({ ...found.cast, closest: { ...found.cast.closest, d: LIP_REACH + 0.5 } }, found.from, hole.cup)).toBe(false);
  });

  it("never on a ball that dies short of the cup", () => {
    const cup = { x: 0, z: -8.5 };
    expect(isLipOut({ sinks: false, closest: { tick: 60, d: 0.7, x: 0, z: -7.8 }, ticks: 62 }, { x: 0, z: 0 }, cup)).toBe(false);
    expect(isLipOut({ sinks: false, closest: { tick: 60, d: 0.7, x: 0, z: -7.8 }, ticks: 90 }, { x: 0, z: 0 }, cup)).toBe(true);
  });

  it("never on a tap-in (owner, 2026-11-27: at least 1.5 m out)", () => {
    const cast = { sinks: false, closest: { tick: 10, d: 0.7, x: 0, z: -8 }, ticks: 40 };
    const cup = { x: 0, z: -8.5 };
    expect(isLipOut(cast, { x: 0, z: -8.5 + MIN_PUTT_DISTANCE - 0.1 }, cup)).toBe(false);
    expect(isLipOut(cast, { x: 0, z: -8.5 + MIN_PUTT_DISTANCE + 0.1 }, cup)).toBe(true);
  });
});

describe("the stakes", () => {
  const cup = { x: 0, z: -8.5 };
  const from = { x: 0, z: 0 };
  const going = { sinks: true, closest: { tick: 0, d: 0 } };
  it("plays on a championship putt that would win the ball and is heading for the cup", () => {
    expect(isStakes(going, from, cup, { boss: true, card: 3, par: 3 })).toBe(true);
    expect(isStakes({ sinks: false, closest: { tick: 40, d: 0.8 } }, from, cup, { boss: true, card: 2, par: 3 })).toBe(true);
  });
  it("never off a championship, over par, going nowhere, or from a tap-in", () => {
    expect(isStakes(going, from, cup, { boss: false, card: 3, par: 3 })).toBe(false);
    expect(isStakes(going, from, cup, { boss: true, card: 4, par: 3 })).toBe(false);
    expect(isStakes({ sinks: false, closest: { tick: 40, d: 3 } }, from, cup, { boss: true, card: 3, par: 3 })).toBe(false);
    expect(isStakes(going, { x: 0, z: -8 }, cup, { boss: true, card: 3, par: 3 })).toBe(false);
  });
});

describe("the birdie", () => {
  it("is under par, never an ace, a gimme or a champion's parade", () => {
    expect(isBirdie({ strokes: 2, card: 2, par: 3 })).toBe(true);
    expect(isBirdie({ strokes: 1, card: 1, par: 3 })).toBe(false);
    expect(isBirdie({ strokes: 3, card: 3, par: 3 })).toBe(false);
    expect(isBirdie({ strokes: 2, card: 2, par: 3, given: true })).toBe(false);
    expect(isBirdie({ strokes: 2, card: 2, par: 3, parade: true })).toBe(false);
  });
});

describe("the camera's poses", () => {
  const cup = { x: 0, z: -8.5 };
  it("the lip-out sits low behind the ball on its line, looking at the cup", () => {
    const pose = lipOutPose({ x: 0, z: 0 }, { x: 0.3, z: -8 }, cup, flat);
    expect(pose.eye.y).toBeCloseTo(1.3);
    expect(pose.eye.z).toBeCloseTo(-4);
    expect(pose.look).toMatchObject({ x: 0, z: -8.5 });
  });
  it("the birdie settles about 5.5 off and low, on the camera's side, looking up at the flag", () => {
    const pose = birdiePose(cup, { x: 0, z: 2 }, flat);
    expect(Math.hypot(pose.eye.x - cup.x, pose.eye.z - cup.z)).toBeCloseTo(5.5, 1);
    expect(pose.eye.y).toBe(1.6);
    expect(pose.eye.z).toBeGreaterThan(cup.z);
    expect(pose.look.y).toBeGreaterThan(pose.eye.y);
  });
  it("the pipe's exit looks back at the mouth from past it", () => {
    const pose = pipeExitPose({ out: { x: 2, z: -3 }, dir: { x: 0, z: -1 } }, flat);
    expect(pose.eye).toEqual({ x: 2, y: 5, z: -10 });
    expect(pose.look).toEqual({ x: 2, y: 0.3, z: -3 });
  });
  it("the stakes go behind the ball, then low to the side of the cup", () => {
    const { via, to } = stakesPoses({ x: 0, z: 0 }, cup, flat);
    expect(via.eye.z).toBeCloseTo(5);
    expect(via.eye.y).toBeCloseTo(1.5);
    expect(Math.abs(to.eye.x)).toBeCloseTo(4);
  });
  it("tells on screen from off", () => {
    expect(onScreen({ x: 0.2, y: -0.4, z: 0.9 })).toBe(true);
    expect(onScreen({ x: 1.2, y: 0, z: 0.9 })).toBe(false);
    expect(onScreen({ x: 0, y: 0, z: 1.2 })).toBe(false);
  });
  it("keeps a ball's reach and a cup the physics' own", () => {
    expect(LIP_REACH).toBeCloseTo(PHYS.cupRadius + PHYS.ballRadius);
  });
});

describe("the hole card", () => {
  const lang = "en";
  it("says where the hole is, by mode", () => {
    expect(holeCardEyebrow({ mode: "world", hole: { world: { provinceName: "Fondant Hills", number: 5 } }, lang })).toBe("Fondant Hills · Hole 5");
    expect(holeCardEyebrow({ mode: "daily", hole: {}, dateKey: "2026-11-27", lang })).toBe("Daily hole · Friday");
    expect(holeCardEyebrow({ mode: "weekly", hole: {}, weeklyAct: 2, lang })).toBe("Weekly tour · Hole 2 of 3");
    expect(holeCardEyebrow({ mode: "quick", hole: {}, lang })).toBe("A quick hole");
  });
  it("names the act on a first round's world hole, not its place in the province", () => {
    const hole = { world: { provinceName: "Province of Fondant Hills", number: 3 } };
    expect(holeCardEyebrow({ mode: "world", hole, roundAct: 2, lang })).toBe("First round, Act\u00a0II");
    expect(holeCardEyebrow({ mode: "world", hole, roundAct: 3, lang })).toBe("First round, Act\u00a0III");
    expect(holeCardEyebrow({ mode: "world", hole, roundAct: null, lang })).toBe("Province of Fondant Hills · Hole 3");
  });
  it("has none on the entry hole or a championship", () => {
    expect(holeCardEyebrow({ mode: "entry", hole: {}, lang })).toBeNull();
    expect(holeCardEyebrow({ mode: "world", hole: { world: { boss: true, provinceName: "X" } }, lang })).toBeNull();
  });
  it("is a lower-third only on a hole without a fly-over (owner, 2026-11-27)", () => {
    expect(showsLowerThird({ mode: "daily", hole: {}, shaped: false, eyebrow: "Daily hole" })).toBe(true);
    expect(showsLowerThird({ mode: "daily", hole: {}, shaped: true, eyebrow: "Daily hole" })).toBe(false);
    expect(showsLowerThird({ mode: "daily", hole: {}, shaped: false, eyebrow: null })).toBe(false);
  });
});
