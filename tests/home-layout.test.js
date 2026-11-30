import { describe, expect, it } from "vitest";
import { LOOKS } from "@/weather/weather";
import { COTTAGE, FENCES, GROUND, HOME, HOME_GIFT, HOME_PIECES, HOME_START, HOME_TABS, MAX_PIECES, blockedTiles, cottageParams, defaultLayout, nextPieceId, paintable, placeProblem, resolvePiece, sanitizeLayout, trayOf, clearLine, fixedTiles, homeAssetIds, homeRoute, inPond, layoutProblems, lightFor, phaseOf, pieceTiles, resolveHomeTap, tileAt, tileCentre, tileKey } from "@/game/home-layout";

// The cottage and garden (src/game/home-layout.js, docs/home.md): the Ministry's starting layout keeps the garden's
// promises, the citizen can walk everywhere there is room, and the hour sets the light.

const blocked = blockedTiles(HOME_START);

describe("the garden", () => {
  it("is 12 by 8 metres on a half-metre grid", () => {
    expect(HOME.cols * HOME.tile).toBe(HOME.width);
    expect(HOME.rows * HOME.tile).toBe(HOME.depth);
    expect(tileAt(tileCentre(0, 0).x, tileCentre(0, 0).z)).toEqual({ i: 0, j: 0 });
    expect(tileAt(tileCentre(23, 15).x, tileCentre(23, 15).z)).toEqual({ i: 23, j: 15 });
  });

  it("starts with the Ministry's layout, which keeps off the path and the pond and has nothing overlapping", () => {
    expect(layoutProblems(HOME_START)).toEqual([]);
    expect(new Set(HOME_START.map((piece) => piece.id)).size).toBe(HOME_START.length);
  });

  it("finds a layout's problems", () => {
    const onPath = { ...HOME_START[0], id: "x", at: [11, 2] };
    const onPond = { ...HOME_START[0], id: "y", at: [17, 10] };
    const off = { ...HOME_START[0], id: "z", at: [22, 15] };
    const over = { ...HOME_START[0], id: "w" };
    const problems = layoutProblems([...HOME_START, onPath, onPond, off, over]);
    expect(problems.some((p) => p.startsWith("x: on the path"))).toBe(true);
    expect(problems.some((p) => p.startsWith("y: on the pond"))).toBe(true);
    expect(problems.some((p) => p.startsWith("z: off the plot"))).toBe(true);
    expect(problems.some((p) => p.startsWith("w: over bench-1"))).toBe(true);
  });

  it("keeps the whole path from gate to door clear", () => {
    const fixed = fixedTiles();
    for (let j = 0; j < HOME.rows; j += 1) {
      for (let i = HOME.path.from; i <= HOME.path.to; i += 1) {
        expect(blocked.has(tileKey(i, j)), `${i},${j}`).toBe(false);
        expect(fixed.has(tileKey(i, j))).toBe(true);
      }
    }
  });

  it("asks for each Polyfork model once", () => {
    const ids = homeAssetIds();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(HOME.cottage.asset);
    for (const piece of HOME_START) expect(ids).toContain(resolvePiece(piece).asset);
  });
});

describe("walking in the garden", () => {
  const start = tileCentre(11, 15);
  it("reaches every free tile from the gate, round the pond and the pieces", () => {
    let reached = 0;
    for (let i = 0; i < HOME.cols; i += 1) {
      for (let j = 0; j < HOME.rows; j += 1) {
        if (blocked.has(tileKey(i, j))) continue;
        const goal = tileCentre(i, j);
        const way = homeRoute(start, goal, blocked);
        expect(way, `${i},${j}`).not.toBe(null);
        expect(way[0]).toEqual(start);
        expect(way[way.length - 1]).toEqual(goal);
        for (let n = 1; n < way.length; n += 1) expect(clearLine(way[n - 1], way[n], blocked), `${i},${j} leg ${n}`).toBe(true);
        reached += 1;
      }
    }
    expect(reached).toBeGreaterThan(250);
  });

  it("never walks through the pond", () => {
    const way = homeRoute(tileCentre(14, 2), tileCentre(14, 13), blocked);
    for (let n = 1; n < way.length; n += 1) {
      const a = way[n - 1];
      const b = way[n];
      for (let t = 0; t <= 1; t += 0.05) expect(inPond(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)).toBe(false);
    }
  });

  it("takes a tap on the pond, a piece or beyond the fence to the nearest free tile", () => {
    for (const point of [{ x: HOME.pond.x, z: HOME.pond.z }, { x: 3, z: -1 }, { x: 40, z: 40 }, { x: -40, z: -40 }]) {
      const to = resolveHomeTap(point, blocked);
      const tile = tileAt(to.x, to.z);
      expect(blocked.has(tileKey(tile.i, tile.j))).toBe(false);
      expect(tile.i >= 0 && tile.i < HOME.cols && tile.j >= 0 && tile.j < HOME.rows).toBe(true);
    }
  });

  it("refuses a way to a tile something stands on", () => {
    const [i, j] = pieceTiles(HOME_START[0])[0];
    expect(homeRoute(start, tileCentre(i, j), blocked)).toBe(null);
  });
});

describe("the light", () => {
  it("follows the hour on the player's own clock", () => {
    expect([0, 3, 4].map((h) => phaseOf(h).id)).toEqual(["night", "night", "night"]);
    expect([5, 7].map((h) => phaseOf(h).id)).toEqual(["dawn", "dawn"]);
    expect([8, 12, 16].map((h) => phaseOf(h).id)).toEqual(["day", "day", "day"]);
    expect([17, 18].map((h) => phaseOf(h).id)).toEqual(["golden", "golden"]);
    expect([19, 20].map((h) => phaseOf(h).id)).toEqual(["dusk", "dusk"]);
    expect([21, 23, 24, -1].map((h) => phaseOf(h).id)).toEqual(["night", "night", "night", "night"]);
  });

  it("lights the lamps and the windows from dusk to dawn, not by day", () => {
    for (let h = 0; h < 24; h += 1) {
      const light = lightFor(h, null);
      const dark = h >= 19 || h < 5;
      expect(light.lamps, `${h}`).toBe(dark);
      expect(light.windows, `${h}`).toBe(dark);
    }
  });

  it("takes the day's sky by day, and clouds the sun in bad weather", () => {
    const fair = lightFor(12, LOOKS.fair);
    expect(fair.top).toBe(LOOKS.fair.top);
    const rain = lightFor(12, LOOKS.downpour);
    expect(rain.top).toBe(LOOKS.downpour.top);
    expect(rain.sunStrength).toBeLessThan(fair.sunStrength);
    // A dark, wet evening lights the lamps a little early.
    expect(lightFor(18, LOOKS.downpour).lamps).toBe(true);
    expect(lightFor(18, LOOKS.fair).lamps).toBe(false);
  });

  it("is plain and bright in high contrast", () => {
    const light = lightFor(23, LOOKS.fog, { highContrast: true });
    expect(light.top).toBe("#f8fafc");
    expect(light.lamps).toBe(true);
  });
});

describe("the pieces and the tray", () => {
  it("knows every piece's footprint, tab and model", () => {
    for (const [id, piece] of Object.entries(HOME_PIECES)) {
      expect(HOME_TABS, id).toContain(piece.tab);
      expect(["furnishing", "keepsake", "seed"], id).toContain(piece.kind);
      expect(piece.size.every((n) => Number.isInteger(n) && n >= 1), id).toBe(true);
      // A model, or several on one footprint; a keepsake stands as its understudy until its model is made.
      if (piece.kind === "keepsake" && piece.asset === null) expect(piece.parts, id).toBeUndefined();
      else expect(Boolean(piece.asset) !== Boolean(piece.parts), id).toBe(true);
    }
  });

  it("hands over what the starting layout stands on, and more", () => {
    const placed = {};
    for (const p of HOME_START) placed[p.piece] = (placed[p.piece] || 0) + 1;
    for (const [piece, n] of Object.entries(placed)) expect(HOME_GIFT[piece], piece).toBeGreaterThanOrEqual(n);
    const tray = trayOf(HOME_START);
    expect(tray.find((row) => row.piece === "bench")).toEqual({ key: "bench", piece: "bench", tab: "seating", held: 2, spare: 1 });
    expect(tray.find((row) => row.piece === "stone").spare).toBe(10);
    expect(tray.some((row) => row.piece === "hammock")).toBe(false);
  });

  it("says why a piece cannot stand somewhere", () => {
    const others = HOME_START.filter((p) => p.id !== "gnome");
    expect(placeProblem({ id: "gnome-1", piece: "gnome", at: [3, 14], turn: 0 }, others)).toBe(null);
    expect(placeProblem({ id: "gnome-1", piece: "gnome", at: [11, 3], turn: 0 }, others)).toEqual({ reason: "path" });
    expect(placeProblem({ id: "gnome-1", piece: "gnome", at: [18, 10], turn: 0 }, others)).toEqual({ reason: "pond" });
    // One tile past the east fence (the garden widened to 30 columns, owner 2026-11-28).
    expect(placeProblem({ id: "gnome-1", piece: "gnome", at: [HOME.cols, 3], turn: 0 }, others)).toEqual({ reason: "off" });
    expect(placeProblem({ id: "gnome-1", piece: "gnome", at: [16, 5], turn: 0 }, others)).toEqual({ reason: "over", over: "bench" });
    // A turned piece takes its turned footprint: the bench across is 4 by 2, along it 2 by 4.
    // At the east fence (30 columns since 2026-11-28): across it runs off the garden, along it fits.
    expect(placeProblem({ id: "bench-2", piece: "bench", at: [HOME.cols - 3, 4], turn: 0 }, others)).toEqual({ reason: "off" });
    expect(placeProblem({ id: "bench-2", piece: "bench", at: [HOME.cols - 2, 2], turn: 1 }, others)).toBe(null);
    const full = Array.from({ length: MAX_PIECES }, (_, n) => ({ id: `stone-${n + 1}`, piece: "stone", at: [100, n], turn: 0 }));
    expect(placeProblem({ id: "gnome-1", piece: "gnome", at: [3, 14], turn: 0 }, full)).toEqual({ reason: "full" });
  });

  it("numbers new pieces after the ones in use", () => {
    expect(nextPieceId(HOME_START, "bench")).toBe("bench-2");
    expect(nextPieceId(HOME_START, "gnome")).toBe("gnome-1");
  });

  it("keeps the Ministry's layout as it is, and paints the cottage from its own knobs", () => {
    const layout = defaultLayout();
    expect(sanitizeLayout(layout)).toEqual(layout);
    expect(sanitizeLayout(layout, HOME_GIFT)).toEqual(layout);
    expect(cottageParams({ colorway: "brick-red", gableTrim: "fretwork", roof: "#2A3F8F" })).toMatchObject({ colorway: "brick-red", gableTrim: "fretwork", roof: "#2A3F8F", dormer: false });
    for (const part of COTTAGE.parts) for (const colour of COTTAGE.swatches[part]) expect(colour).toMatch(/^#[0-9A-F]{6}$/);
    expect(Object.keys(FENCES)).toEqual(["picket", "board", "hedge"]);
    expect(GROUND.grass).toBeTruthy();
    expect(paintable(11, 3)).toBe(false);
    expect(paintable(3, 3)).toBe(true);
  });

  it("never holds more of a piece than the player has", () => {
    const greedy = { at: 1, pieces: HOME_START.concat([{ id: "apple-2", piece: "apple", at: [5, 13], turn: 0 }]), ground: {}, cottage: {}, fence: "picket" };
    expect(sanitizeLayout(greedy, HOME_GIFT).pieces.some((p) => p.id === "apple-2")).toBe(false);
    expect(sanitizeLayout(greedy).pieces.some((p) => p.id === "apple-2")).toBe(true);
  });
});
