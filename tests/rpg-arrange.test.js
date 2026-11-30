import { describe, expect, it } from "vitest";
import { HOME, HOME_GIFT, defaultLayout, layoutProblems, sanitizeLayout } from "@/game/home-layout";
import { UNDO_STEPS, anchorFor, marksFor, ministryLayout, moveTo, paintCottage, paintTile, putAllAway, putDown, remember, setFence, store, turnPiece } from "@/rpg/arrange";

// Arrange's rules (src/rpg/arrange.js, docs/home.md 4.2): whatever the player does, the draft stays a garden the
// save keeps as it is, and anything refused says why.

const start = defaultLayout();
const kept = (draft) => expect(sanitizeLayout(draft, HOME_GIFT)).toEqual(draft);

describe("putting pieces down", () => {
  it("centres a piece on the tapped tile and numbers it", () => {
    expect(anchorFor("bench", 0, 10, 12)).toEqual([9, 12]);
    const { draft, placed } = putDown(start, "gnome", 4, 14, 0, HOME_GIFT);
    expect(placed).toBe("gnome-1");
    expect(draft.pieces.at(-1)).toEqual({ id: "gnome-1", piece: "gnome", at: [4, 14], turn: 0 });
    kept(draft);
  });

  it("refuses the path, the pond, the fence, another piece, and more than the player holds", () => {
    expect(putDown(start, "gnome", 11, 4, 0, HOME_GIFT).problem).toEqual({ reason: "path" });
    expect(putDown(start, "gnome", 18, 10, 0, HOME_GIFT).problem).toEqual({ reason: "pond" });
    // A bench four tiles wide starting at the last column runs past the east fence (30 columns since 2026-11-28).
    expect(putDown(start, "bench", HOME.cols - 1, 14, 0, HOME_GIFT).problem).toEqual({ reason: "off" });
    expect(putDown(start, "gnome", 17, 5, 0, HOME_GIFT).problem).toEqual({ reason: "over", over: "bench" });
    const one = putDown(start, "apple", 4, 14, 0, HOME_GIFT);
    expect(one.problem).toEqual({ reason: "none" });
    expect(putDown(start, "hammock", 4, 14, 0, HOME_GIFT).problem).toEqual({ reason: "none" });
  });
});

describe("a placed piece", () => {
  it("turns about its middle, or stays put when turned it would not fit", () => {
    const { draft } = turnPiece(start, "bench-1");
    const bench = draft.pieces.find((p) => p.id === "bench-1");
    expect(bench.turn).toBe(1);
    expect(layoutProblems(draft.pieces)).toEqual([]);
    // The lamp beside the path: one tile, turning is free.
    expect(turnPiece(start, "lamp-1").draft.pieces.find((p) => p.id === "lamp-1").turn).toBe(1);
    // Hard against the fence, a long piece cannot turn.
    const edge = { ...start, pieces: [{ id: "bench-1", piece: "bench", at: [20, 15], turn: 0 }] };
    expect(turnPiece(edge, "bench-1").problem).toEqual({ reason: "off" });
  });

  it("moves, and goes back to the tray", () => {
    const moved = moveTo(start, "bench-1", 4, 14).draft;
    expect(moved.pieces.find((p) => p.id === "bench-1").at).toEqual([3, 14]);
    kept(moved);
    expect(moveTo(start, "bench-1", 11, 4).problem).toEqual({ reason: "path" });
    expect(store(start, "bench-1").draft.pieces.some((p) => p.id === "bench-1")).toBe(false);
    expect(putAllAway(start).draft.pieces).toEqual([]);
    expect(ministryLayout(putAllAway(start).draft).draft.pieces).toEqual(start.pieces);
  });
});

describe("paint", () => {
  it("paints the ground off the path, and grass takes it off", () => {
    let { draft } = paintTile(start, 3, 3, "gravel");
    expect(draft.ground).toEqual({ "3,3": "gravel" });
    expect(paintTile(draft, 3, 3, "gravel").draft).toBe(draft);
    expect(paintTile(draft, 11, 3, "gravel").draft).toBe(draft);
    draft = paintTile(draft, 3, 3, "grass").draft;
    expect(draft.ground).toEqual({});
  });

  it("paints the cottage from its own lists only, and changes the fence", () => {
    const { draft } = paintCottage(start, { colorway: "brick-red", roof: "#2A3F8F", gableTrim: "fretwork" });
    expect(draft.cottage).toEqual({ colorway: "brick-red", gableTrim: "fretwork", roof: "#2A3F8F" });
    expect(paintCottage(draft, { roof: null }).draft.cottage.roof).toBe(undefined);
    expect(paintCottage(draft, { roof: "#123456" }).draft.cottage.roof).toBe(undefined);
    expect(setFence(start, "hedge").draft.fence).toBe("hedge");
    expect(setFence(start, "laser").draft).toBe(start);
    kept(draft);
  });
});

describe("marks and undo", () => {
  it("marks a picked piece in gold, and where a piece would go in green or pink", () => {
    expect(marksFor(start, { kind: "picked", id: "lamp-1" }, null)).toEqual([{ i: 9, j: 14, tone: "chosen" }]);
    expect(marksFor(start, { kind: "placing", piece: "gnome", turn: 0 }, { i: 4, j: 14 })).toEqual([{ i: 4, j: 14, tone: "fit" }]);
    expect(marksFor(start, { kind: "placing", piece: "gnome", turn: 0 }, { i: 11, j: 3 })).toEqual([{ i: 11, j: 3, tone: "clash" }]);
    expect(marksFor(start, null, { i: 1, j: 1 })).toEqual([]);
  });

  it("keeps the last thirty steps", () => {
    let history = [];
    for (let n = 0; n < UNDO_STEPS + 5; n += 1) history = remember(history, { n });
    expect(history.length).toBe(UNDO_STEPS);
    expect(history.at(-1)).toEqual({ n: UNDO_STEPS + 4 });
  });
});
