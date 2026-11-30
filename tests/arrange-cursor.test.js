import { describe, expect, it } from "vitest";
import { HOME, defaultLayout } from "@/game/home-layout";
import { cursorStart, pieceUnder, putDown, stepCursor } from "@/rpg/arrange";

// The keyboard's cursor in Arrange (milestone 5 final review, M5F-04).
describe("the Arrange cursor", () => {
  it("steps a tile at a time and stays on the plot", () => {
    expect(stepCursor({ i: 3, j: 4 }, "ArrowRight")).toEqual({ i: 4, j: 4 });
    expect(stepCursor({ i: 3, j: 4 }, "ArrowUp")).toEqual({ i: 3, j: 3 });
    expect(stepCursor({ i: 0, j: 0 }, "ArrowLeft")).toEqual({ i: 0, j: 0 });
    expect(stepCursor({ i: HOME.cols - 1, j: HOME.rows - 1 }, "ArrowDown")).toEqual({ i: HOME.cols - 1, j: HOME.rows - 1 });
    expect(stepCursor({ i: 3, j: 4 }, "Enter")).toEqual({ i: 3, j: 4 });
  });

  it("starts a new piece on the free tile nearest the middle where it fits", () => {
    const draft = defaultLayout();
    const held = { rosetteboard: 1 };
    const at = cursorStart(draft, { kind: "placing", piece: "rosetteboard", turn: 0 }, held);
    expect(putDown(draft, "rosetteboard", at.i, at.j, 0, held).problem).toBeFalsy();
  });

  it("starts a move on the piece, and finds what stands on a tile", () => {
    const draft = defaultLayout();
    const bench = draft.pieces.find((p) => p.piece === "bench");
    const at = cursorStart(draft, { kind: "moving", id: bench.id });
    expect(pieceUnder(draft, at.i, at.j)?.id).toBe(bench.id);
    expect(pieceUnder(draft, -5, -5)).toBeNull();
  });
});
