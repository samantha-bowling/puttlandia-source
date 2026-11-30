// The replay and the ghost ball (docs/cinema.md, moments 2 and 3): both are the physics played again on copies, and
// must roll exactly as the live ball did, tick for tick, or they would show a putt that never happened.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createWorld, puttWorld, resetBall } from "@/game/physics";
import { cloneWorld } from "@/game/caddie";
import { ballFrame, createRoll, layoutOf, playStroke, rebuildGhost, rebuildGhostSteps, replayWorthy, restKey, REBUILD_SLICE, REPLAY_MIN_ROLL } from "@/game/hole/replay";
import { MAX_GHOSTS, GHOST_MAX_SHOTS, GHOST_MAX_TICK, betterGhost, cleanGhost, cleanGhosts, mergeGhosts, withGhost } from "@/lib/ghosts";
import { emptySave, mergeSaves, sanitizeSave } from "@/lib/save";

const lane = (more = {}) => ({ width: 6, length: 20, tee: { x: 0, z: 8 }, cup: { x: 0, z: -8.5 }, walls: [], blocks: [], water: [], obstacles: [], ...more });

// Real booked holes: one with windmills or bumpers (things that keep time), one shaped (pads, maybe pipes).
const book = JSON.parse(readFileSync("src/game/hole-book/days-2026-11.json", "utf8"));
const booked = Object.values(book.holes).map((entry) => entry.hole || entry);
const timed = booked.find((hole) => (hole.obstacles || []).some((obs) => obs.type === "windmill" || obs.type === "bumper"));
const shaped = booked.find((hole) => Array.isArray(hole.pads) && hole.pads.length > 1);

// The engine's own way through a round: a tick counter from the hole being made, waits between strokes, each stroke
// rolled with the engine's tick (createRoll: the safety stop, then the physics).
function liveRound(hole, plan, { world = createWorld(hole), steps = 0 } = {}) {
  const shots = [];
  const strokes = [];
  for (const [wait, vx, vz] of plan) {
    const roll = createRoll(world);
    for (let i = 0; i < wait; i++) {
      roll.step();
      steps += 1;
    }
    if (world.sunk) break;
    const before = cloneWorld(world);
    if (!puttWorld(world, vx, vz)) continue;
    shots.push([steps, vx, vz]);
    const frames = [];
    while (world.moving && !world.sunk) {
      roll.step();
      steps += 1;
      frames.push(ballFrame(world));
    }
    strokes.push({ before, vx, vz, frames, rest: { x: world.ball.x, z: world.ball.z, sunk: world.sunk } });
  }
  return { world, shots, strokes, steps };
}

describe("the replay", () => {
  it("is tested on booked holes that keep time and that turn", () => {
    expect(timed?.obstacles?.length).toBeGreaterThan(0);
    expect(shaped?.pads?.length).toBeGreaterThan(1);
  });

  it("rolls exactly as the live ball did, tick for tick", () => {
    for (const hole of [lane(), timed, shaped].filter(Boolean)) {
      const plan = [
        [37, 0.02, -0.33],
        [11, -0.05, -0.4],
        [90, 0.03, -0.5],
      ];
      const { strokes } = liveRound(hole, plan);
      expect(strokes.length).toBeGreaterThan(0);
      for (const stroke of strokes) {
        const played = playStroke(stroke.before, stroke.vx, stroke.vz, cloneWorld);
        expect(played.frames.length).toBe(stroke.frames.length);
        stroke.frames.forEach((frame, i) => {
          expect(played.frames[i].x).toBe(frame.x);
          expect(played.frames[i].z).toBe(frame.z);
        });
        expect(played.stats.sunk).toBe(stroke.rest.sunk);
        // Played again: the same again (the copy is copied once more each time).
        expect(playStroke(stroke.before, stroke.vx, stroke.vz, cloneWorld).frames.length).toBe(stroke.frames.length);
      }
    }
  });

  it("never touches the world it was copied from", () => {
    const hole = timed || lane();
    const world = createWorld(hole);
    const before = cloneWorld(world);
    const snapshot = JSON.stringify({ ball: before.ball, obstacles: before.obstacles, time: before.time });
    playStroke(before, 0.01, -0.4, cloneWorld);
    expect(JSON.stringify({ ball: before.ball, obstacles: before.obstacles, time: before.time })).toBe(snapshot);
  });

  it("is offered as the owner ruled: an ace, a long roll, a wall, or through the hero", () => {
    const sunk = { sunk: true, rolled: 2, walls: 0, hits: 0, pipes: 0, launches: 0 };
    expect(replayWorthy({ ...sunk, sunk: false, rolled: 30 })).toBe(false);
    expect(replayWorthy(sunk)).toBe(false);
    expect(replayWorthy(sunk, { ace: true })).toBe(true);
    expect(replayWorthy({ ...sunk, rolled: REPLAY_MIN_ROLL })).toBe(true);
    expect(replayWorthy({ ...sunk, walls: 1 })).toBe(true);
    expect(replayWorthy({ ...sunk, pipes: 1 })).toBe(false);
    expect(replayWorthy({ ...sunk, pipes: 1 }, { hero: true })).toBe(true);
    expect(replayWorthy({ ...sunk, launches: 1 }, { hero: true })).toBe(true);
    expect(replayWorthy({ ...sunk, hits: 1 }, { hero: true })).toBe(true);
  });
});

describe("the ghost ball", () => {
  it("rebuilds a whole round from its strokes, exactly, windmills and waits included", () => {
    for (const hole of [lane(), timed, shaped].filter(Boolean)) {
      const live = liveRound(hole, [
        [120, 0.03, -0.31],
        [45, -0.02, -0.28],
        [200, 0.01, -0.45],
      ]);
      const rebuilt = rebuildGhost(hole, live.shots);
      expect(rebuilt.strokes.length).toBe(live.strokes.length);
      live.strokes.forEach((stroke, n) => {
        const ghost = rebuilt.strokes[n];
        expect(ghost.frames.length).toBe(stroke.frames.length);
        stroke.frames.forEach((frame, i) => {
          expect(ghost.frames[i].x).toBe(frame.x);
          expect(ghost.frames[i].z).toBe(frame.z);
        });
        expect(restKey(ghost.rest)).toBe(restKey(stroke.rest));
      });
    }
  });

  it("rebuilds a round played after a restart (the hole's clock never starts again)", () => {
    const hole = timed || lane();
    const first = liveRound(hole, [[30, 0.04, -0.3]]);
    resetBall(first.world);
    const second = liveRound(hole, [[77, -0.01, -0.36], [20, 0.02, -0.3]], { world: first.world, steps: first.steps });
    const rebuilt = rebuildGhost(hole, second.shots);
    const last = second.strokes[second.strokes.length - 1];
    expect(restKey(rebuilt.strokes[rebuilt.strokes.length - 1].rest)).toBe(restKey(last.rest));
  });

  it("rebuilds in slices, each a bounded number of ticks, to the same round", () => {
    const hole = timed || lane();
    // A long wait before the first stroke: many slices, the same result as all at once.
    const shots = [[REBUILD_SLICE * 3 + 17, 0.03, -0.31]];
    const all = rebuildGhost(hole, shots);
    const steps = rebuildGhostSteps(hole, shots);
    let yields = 0;
    let last = 0;
    let next = steps.next();
    while (!next.done) {
      // A slice never steps more than REBUILD_SLICE ticks of waiting (a stroke's own roll is its own slice).
      if (next.value <= shots[0][0]) expect(next.value - last).toBeLessThanOrEqual(REBUILD_SLICE);
      last = next.value;
      yields += 1;
      next = steps.next();
    }
    expect(yields).toBeGreaterThanOrEqual(3);
    expect(restKey(next.value.strokes[0].rest)).toBe(restKey(all.strokes[0].rest));
    expect(next.value.strokes[0].frames.length).toBe(all.strokes[0].frames.length);
  });

  it("keys the hole's layout, so a round of another layout is known", () => {
    const a = lane();
    expect(layoutOf(a)).toMatch(/^[0-9a-z]{1,8}$/);
    expect(layoutOf(a)).toBe(layoutOf(JSON.parse(JSON.stringify(a))));
    expect(layoutOf({ ...a, tee: { ...a.tee, x: a.tee.x + 0.5 } })).not.toBe(layoutOf(a));
  });

  it("refuses what cannot be a round", () => {
    const hole = lane();
    expect(rebuildGhost(hole, [])).toBeNull();
    expect(rebuildGhost(hole, [[5, 0, 0]])).toBeNull(); // too soft to be a putt
    expect(rebuildGhost(hole, [[10, 0, -0.3], [12, 0, -0.3]])).toBeNull(); // struck while the ball still rolled
    expect(rebuildGhost(hole, [[-1, 0, -0.3]])).toBeNull();
    expect(rebuildGhost(hole, Array.from({ length: GHOST_MAX_SHOTS + 1 }, (_, i) => [i * 2000, 0, -0.05]))).toBeNull();
  });
});

describe("the ghosts in the save", () => {
  const round = (n, f = 1, day = "2026-11-20", extra = {}) => ({ s: Array.from({ length: n }, (_, i) => [i * 100 + 5, 0.01 * (i + 1), -0.3]), n, f, e: "12,-850", day, ...extra });

  it("are cleaned to their shape, and anything else is dropped", () => {
    expect(cleanGhost(round(2))).toEqual(round(2));
    expect(cleanGhost({ ...round(2), f: 2 })).toBeNull();
    expect(cleanGhost({ ...round(2), e: "here" })).toBeNull();
    expect(cleanGhost({ ...round(2), day: "soon" })).toBeNull();
    expect(cleanGhost({ ...round(2), s: [[5, 0.1, -0.3], [5, 0.1, -0.3]] })).toBeNull(); // ticks must rise
    expect(cleanGhost({ ...round(2), s: [[5, Infinity, -0.3]] })).toBeNull();
    expect(cleanGhost({ ...round(2), s: [[5.5, 0.1, -0.3]] })).toBeNull();
    expect(cleanGhost(round(GHOST_MAX_SHOTS + 1))).toBeNull();
    expect(cleanGhosts({ "bad seed!": round(2), "DAILY-2026-11-20": round(2), junk: 4 })).toEqual({ "DAILY-2026-11-20": round(2) });
    // The card: a round kept without it reads as its swings; never fewer than the swings, nor a card no round holds.
    const { n: _n, ...noCard } = round(2);
    expect(cleanGhost(noCard).n).toBe(2);
    expect(cleanGhost({ ...round(2), n: 4 }).n).toBe(4);
    expect(cleanGhost({ ...round(2), n: 1 })).toBeNull();
    expect(cleanGhost({ ...round(2), n: 2.5 })).toBeNull();
    expect(cleanGhost({ ...round(2), n: 99 })).toBeNull();
    // The layout: a short key, or none.
    expect(cleanGhost(round(2, 1, "2026-11-20", { h: "1abc9z" })).h).toBe("1abc9z");
    expect(cleanGhost(round(2, 1, "2026-11-20", { h: "NOT A KEY" }))).toBeNull();
    expect(cleanGhost({ ...round(2), s: [[GHOST_MAX_TICK + 1, 0.1, -0.3]] })).toBeNull();
  });

  it("rank by the card, water's penalty strokes included", () => {
    // Two swings and two drops in the water (a card of 4) is no better than three clean swings.
    const wet = { ...round(2), n: 4 };
    const clean = round(3);
    expect(betterGhost(wet, clean)).toEqual(clean);
    expect(betterGhost(clean, wet)).toEqual(clean);
    let save = withGhost(emptySave("a"), "DAILY-2026-11-20", wet);
    save = withGhost(save, "DAILY-2026-11-20", clean);
    expect(save.ghosts["DAILY-2026-11-20"].n).toBe(3);
  });

  it("let a round of the hole's new layout, or one that can't be played again, take over", () => {
    const old = round(2, 1, "2026-11-20", { h: "aaa" });
    let save = withGhost(emptySave("a"), "WORLD-poi-T3", old);
    // Same layout, worse: kept as it was.
    expect(withGhost(save, "WORLD-poi-T3", round(5, 1, "2026-11-22", { h: "aaa" }))).toBe(save);
    // Another layout of the same seed: the new round is the one to beat, worse or not.
    const relaid = withGhost(save, "WORLD-poi-T3", round(5, 1, "2026-11-22", { h: "bbb" }));
    expect(relaid.ghosts["WORLD-poi-T3"].h).toBe("bbb");
    // The engine could not play the kept round again: the next round takes over.
    const replaced = withGhost(save, "WORLD-poi-T3", round(5, 1, "2026-11-22", { h: "aaa" }), { replace: true });
    expect(replaced.ghosts["WORLD-poi-T3"].n).toBe(5);
    // Joining two devices with rounds of two layouts: the newer.
    expect(betterGhost(old, round(6, 1, "2026-11-25", { h: "bbb" })).h).toBe("bbb");
    expect(betterGhost(round(6, 1, "2026-11-25", { h: "bbb" }), old).h).toBe("bbb");
  });

  it("keep the score to beat: finished first, then fewer strokes, then the older", () => {
    expect(betterGhost(round(3, 0), round(5, 1))).toEqual(round(5, 1));
    expect(betterGhost(round(3), round(2))).toEqual(round(2));
    expect(betterGhost(round(2, 1, "2026-11-21"), round(2, 1, "2026-11-20")).day).toBe("2026-11-20");
    let save = emptySave("a");
    save = withGhost(save, "DAILY-2026-11-20", round(4));
    save = withGhost(save, "DAILY-2026-11-20", round(5));
    expect(save.ghosts["DAILY-2026-11-20"].s.length).toBe(4);
    save = withGhost(save, "DAILY-2026-11-20", round(3));
    expect(save.ghosts["DAILY-2026-11-20"].s.length).toBe(3);
    expect(withGhost(save, "DAILY-2026-11-20", { s: "nope" })).toBe(save);
  });

  it("keep only the newest holes", () => {
    const raw = {};
    for (let i = 0; i < MAX_GHOSTS + 10; i++) raw[`H-${i}`] = round(2, 1, `2026-10-${String(1 + (i % 28)).padStart(2, "0")}`);
    raw["H-new"] = round(2, 1, "2026-11-27");
    const kept = cleanGhosts(raw);
    expect(Object.keys(kept).length).toBe(MAX_GHOSTS);
    expect(kept["H-new"]).toBeTruthy();
  });

  it("survive the save's cleaning and are joined across devices", () => {
    const phone = withGhost(emptySave("phone"), "DAILY-2026-11-20", round(3));
    const laptop = withGhost(withGhost(emptySave("laptop"), "DAILY-2026-11-20", round(2)), "WEEKLY-2026-W47-TOUR-A", round(4, 0));
    expect(sanitizeSave(JSON.parse(JSON.stringify(phone))).ghosts).toEqual(phone.ghosts);
    const both = mergeSaves(sanitizeSave(phone), sanitizeSave(laptop));
    expect(both.ghosts["DAILY-2026-11-20"].s.length).toBe(2);
    expect(both.ghosts["WEEKLY-2026-W47-TOUR-A"].f).toBe(0);
    expect(mergeSaves(sanitizeSave(laptop), sanitizeSave(phone)).ghosts).toEqual(both.ghosts);
    expect(mergeGhosts(undefined, phone.ghosts)).toEqual(phone.ghosts);
  });
});
