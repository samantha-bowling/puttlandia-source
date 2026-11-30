import { describe, expect, it } from "vitest";
import { LINEUP_BAND, LINEUP_BODY, LINEUP_GAP, featureSide, inTheOpen, lineupDistance, lineupInsets, lineupSlots, nearestOnScreen, pathClear, placeRow, sideStarts, slotsClear, walkPoint } from "@/game/lineup";
import { obstacleRadius } from "@/game/physics";
import { getEntryHole } from "@/lib/holes";
import { APPLICANT_BAND, APPLICANT_GAP } from "@/game/town/constants";
import { dealApplicants } from "@/game/citizens";
import { START_PICK, choiceNames, startPick } from "@/lib/citizen-choice";
import { dealNames } from "@/lib/names";

// The applicants' lineup (src/game/lineup.js), shared by Puttington's square and the entry hole's cup, and the one
// picker's choices (src/lib/citizen-choice.js).
describe("the lineup's arithmetic", () => {
  it("stands three in a row centred on the middle, the square's gap by default", () => {
    expect(lineupSlots(3)).toEqual([-LINEUP_GAP, 0, LINEUP_GAP]);
    expect(lineupSlots(2, 2)).toEqual([-1, 1]);
    expect(lineupSlots(0)).toEqual([]);
    expect(APPLICANT_GAP).toBe(LINEUP_GAP);
    expect(APPLICANT_BAND).toBe(LINEUP_BAND);
  });

  it("picks whoever a tap is nearest across the screen, and nobody too far off", () => {
    const points = [{ x: 100, y: 300 }, { x: 200, y: 300 }, null];
    expect(nearestOnScreen(points, 110, 300)).toBe(0);
    expect(nearestOnScreen(points, 190, 380)).toBe(1); // up and down counts for less: a body is tall
    expect(nearestOnScreen(points, 400, 300)).toBe(-1);
    expect(nearestOnScreen([], 0, 0)).toBe(-1);
  });

  it("frames the row in what the panels leave, not the whole screen", () => {
    // A phone: the dock covers the bottom half, so the picture slides up by half of it (less the top bar's half).
    const phone = lineupInsets({ width: 390, height: 844, top: 72, bottom: 420 });
    expect(phone.y).toBe(174);
    expect(phone.x).toBe(0);
    expect(phone.freeH).toBeCloseTo((844 - 72 - 420) / 844);
    // A computer: the panel at the lower left, so the picture slides right by half of it.
    const desk = lineupInsets({ width: 1280, height: 800, top: 64, left: 432 });
    expect(desk.x).toBe(-216);
    expect(desk.freeW).toBeCloseTo((1280 - 432) / 1280);
    // Never squeezed below 30% of the view.
    expect(lineupInsets({ width: 100, height: 100, top: 90, bottom: 90 }).freeH).toBe(0.3);
  });

  it("stands further back when there is less room, within its limits", () => {
    const wide = lineupDistance({ halfHFov: 0.9, fovDeg: 44 });
    const narrow = lineupDistance({ halfHFov: 0.4, fovDeg: 60 });
    const squeezed = lineupDistance({ halfHFov: 0.9, fovDeg: 44, freeH: 0.4 });
    expect(narrow.distance).toBeGreaterThan(wide.distance);
    expect(squeezed.distance).toBeGreaterThan(wide.distance);
    expect(lineupDistance({ halfHFov: 0.01, fovDeg: 5 }).distance).toBe(26);
    expect(wide.lookY).toBeCloseTo(LINEUP_BAND / 2 - 0.15);
  });

  it("walks in to a stop, stepping over a board on the way", () => {
    const from = { x: 0, z: -4 };
    const to = { x: 1, z: 0 };
    expect(walkPoint(from, to, 0)).toMatchObject({ x: 0, z: -4, y: 0, moving: true });
    expect(walkPoint(from, to, 1)).toMatchObject({ x: 1, z: 0, moving: false });
    // Never past the spot, and always closer as it goes.
    let last = -Infinity;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const point = walkPoint(from, to, t);
      expect(point.z).toBeGreaterThanOrEqual(last);
      expect(point.z).toBeLessThanOrEqual(0);
      last = point.z;
    }
    // A side board, crossed on the way in from the side.
    const side = [0.3, 0.5, 0.7].map((t) => walkPoint({ x: -4, z: 0 }, { x: 0, z: 0 }, t, { x: -2.5, height: 0.4 }).y);
    expect(Math.max(...side)).toBeGreaterThan(0.2);
    const board = { z: -2, height: 0.4 };
    const crossing = [0.3, 0.4, 0.5, 0.6].map((t) => walkPoint(from, to, t, board).y);
    expect(Math.max(...crossing)).toBeGreaterThan(0.2);
    expect(walkPoint(from, to, 1, board).y).toBe(0);
  });
});

describe("the picker's choices", () => {
  it("starts on the middle applicant, or the one the Records Office showed", () => {
    expect(START_PICK).toBe(1);
    expect(startPick(null)).toBe(1);
    expect(startPick(2)).toBe(2);
    expect(startPick(0)).toBe(0);
    expect(startPick(5)).toBe(1);
    expect(startPick("1")).toBe(1);
    // The Records Office's previews are the lineup's first three, so its index means the same applicant.
    expect(dealApplicants("device-1").slice(0, 3)).toEqual(dealApplicants("device-1", 0));
  });

  it("deals names, offering a player's own name first so changing citizen never renames them", () => {
    expect(choiceNames("device-1")).toEqual(dealNames("device-1", 0));
    const current = [3, 7];
    const offered = choiceNames("device-1", 0, current);
    expect(offered).toHaveLength(3);
    expect(offered[0]).toEqual(current);
    // Three more deals fresh ones.
    expect(choiceNames("device-1", 1, current)).toEqual(dealNames("device-1", 1));
    // A name that is already among the dealt is not offered twice.
    const dealt = dealNames("device-1", 0);
    expect(choiceNames("device-1", 0, dealt[2])).toEqual([dealt[2], dealt[0], dealt[1]]);
  });
});

describe("where a row stands by the cup", () => {
  // In the hole's units, as the engine asks: the gap and body scaled from metres (src/game/engine.js).
  const SCALE = 2.35 / 1.75;
  const offsets = lineupSlots(3, LINEUP_GAP * SCALE);
  const body = LINEUP_BODY * SCALE;
  const solidsOf = (hole) => ({
    circles: hole.obstacles.map((obs) => ({ x: obs.x, z: obs.z, r: obstacleRadius(obs.type) })),
    segments: hole.walls,
    rects: [],
  });

  it("checks every slot against obstacles, boards and blocks", () => {
    expect(slotsClear({ x: 0, z: 0, offsets: [0], body: 0.5 })).toBe(true);
    expect(slotsClear({ x: 0, z: 0, offsets: [0, 3], body: 0.5, circles: [{ x: 3, z: 0.6, r: 0.4 }] })).toBe(false);
    expect(slotsClear({ x: 0, z: 0, offsets: [0], body: 0.5, segments: [{ x1: -1, z1: 0.6, x2: 1, z2: 0.6, t: 0.3 }] })).toBe(false);
    expect(slotsClear({ x: 0, z: 0, offsets: [0], body: 0.5, segments: [{ x1: -1, z1: 1, x2: 1, z2: 1, t: 0.3 }] })).toBe(true);
    expect(slotsClear({ x: 0, z: 0, offsets: [-2], body: 0.5, rects: [{ minX: -2.2, maxX: -1.8, minZ: -0.2, maxZ: 0.2 }] })).toBe(false);
  });

  it("keeps a front row out from behind a board, in sight of the tee end", () => {
    const funnel = [{ x1: 3.2, z1: -2.3, x2: 0.95, z2: -4.55, t: 0.3 }];
    expect(inTheOpen({ x: 0, z: -3.9, offsets: [3.08], toward: 6, segments: funnel })).toBe(false);
    expect(inTheOpen({ x: 0, z: -1.5, offsets: [3.08], toward: 6, segments: funnel })).toBe(true);
    expect(inTheOpen({ x: 0, z: -3.9, offsets: [0], toward: 6, segments: funnel })).toBe(true);
  });

  it("stands behind the cup when that is clear", () => {
    const hole = { width: 7.5, length: 16, tee: { z: 6 }, cup: { x: 0, z: -6 }, walls: [], obstacles: [{ type: "windmill", x: 0, z: -0.5 }] };
    const row = placeRow({ cup: hole.cup, halfL: 8, teeZ: 6, offsets, body, solids: solidsOf(hole) });
    expect(row.side).toBe("back");
    expect(row.z).toBeLessThan(hole.cup.z);
    expect(row.z).toBeGreaterThan(-8);
  });

  it("steps out in front of the cup when something stands behind it, clear of the funnel and the flamingos", () => {
    // The entry hole as re-cut (src/lib/holes.js, ENTRY_LAYOUT, 2026-11-28): the windmill behind the cup, a funnel in front.
    const hole = getEntryHole();
    const solids = solidsOf(hole);
    const row = placeRow({ cup: hole.cup, halfL: hole.length / 2, teeZ: hole.tee.z, offsets, body, solids });
    expect(row.side).toBe("front");
    expect(row.z).toBeGreaterThan(hole.cup.z);
    expect(row.z).toBeGreaterThanOrEqual(-1.7);
    expect(row.z).toBeLessThanOrEqual(-1.0);
    expect(slotsClear({ x: row.x, z: row.z, offsets, body, ...solids })).toBe(true);
  });

  it("walks a front row in from the sides, each by a way clear of the hole and of the others", () => {
    const hole = getEntryHole();
    const solids = solidsOf(hole);
    const row = placeRow({ cup: hole.cup, halfL: hole.length / 2, teeZ: hole.tee.z, offsets, body, solids });
    const slots = offsets.map((dx) => row.x + dx);
    const walkBody = 0.35 * SCALE;
    const halfW = hole.width / 2;
    const starts = sideStarts({ slots, z: row.z, left: -halfW - 2.1, right: halfW + 2.1, body: walkBody, solids });
    expect(starts).toHaveLength(3);
    starts.forEach((from, i) => {
      // From beyond a side board, or straight up the lane.
      expect(Math.abs(from.x) > halfW || from.z > row.z).toBe(true);
      const others = slots.filter((_, j) => j !== i).map((x) => ({ x, z: row.z, r: walkBody * 0.6 }));
      expect(pathClear({ from, to: { x: slots[i], z: row.z }, body: walkBody, solids: { ...solids, circles: [...solids.circles, ...others] } }), `applicant ${i}`).toBe(true);
    });
    // The left one from the left, the right one from the right.
    expect(starts[0].x).toBeLessThan(0);
    expect(starts[2].x).toBeGreaterThan(0);
  });

  it("steps the granted citizen aside when the standing pin would rise out of their head", () => {
    const eye = { x: 0, z: 12 };
    const base = { eye, halfHFov: 0.6, viewW: 390 };
    // The pin straight behind them: half a step aside, the first clear way.
    expect(Math.abs(featureSide({ ...base, pin: { x: 0, z: -4.9 } }))).toBe(0.6);
    expect(featureSide({ ...base, pin: { x: 0, z: -4.9 }, clear: (dx) => dx < 0 })).toBe(-0.6);
    // Off to one side, it steps away from it.
    expect(featureSide({ ...base, pin: { x: 0.2, z: -4.9 } })).toBe(-0.6);
    // Well clear across the screen, or no pin (lifted): no change.
    expect(featureSide({ ...base, pin: { x: 3, z: -4.9 } })).toBe(0);
    expect(featureSide({ ...base, pin: null })).toBe(0);
    // Nowhere clear: no change.
    expect(featureSide({ ...base, pin: { x: 0, z: -4.9 }, clear: () => false })).toBe(0);
  });
});
