// Arrange's rules (docs/home.md 4.2), on a draft of the player's arrangement (src/game/home-layout.js): putting a piece
// down, turning, moving and storing it, painting the ground and the cottage, and the tiles to mark. PURE: each returns
// the next draft (the same one when nothing changes) and, when something cannot be done, why.
import { COTTAGE, FENCES, GROUND, HOME, HOME_PIECES, defaultLayout, nextPieceId, onPlot, paintable, parseTrayKey, pieceSize, pieceTiles, placeProblem, tileKey, trayKey } from "@/game/home-layout";

export const UNDO_STEPS = 30;

const withPieces = (draft, pieces) => ({ ...draft, pieces });
const others = (draft, id) => draft.pieces.filter((p) => p.id !== id);

// A footprint anchored on the tapped tile: the tile is the footprint's middle, as near as whole tiles allow, so a tap
// puts a piece where the finger is.
export function anchorFor(piece, turn, i, j) {
  const [w, d] = pieceSize({ piece, turn });
  return [i - Math.floor((w - 1) / 2), j - Math.floor((d - 1) / 2)];
}

// Put down a new piece from the tray at a tapped tile. `key` is its tray key (a piece's name, or "<piece>@<look>" for a
// bought look: trayKey in src/game/home-layout.js); `held` is how many of each the player has, by tray key.
export function putDown(draft, key, i, j, turn, held) {
  const { piece, look } = parseTrayKey(key);
  if (!HOME_PIECES[piece]) return { draft, problem: { reason: "unknown" } };
  const placed = draft.pieces.filter((p) => trayKey(p) === key).length;
  if (placed >= (held[key] || 0)) return { draft, problem: { reason: "none" } };
  const placement = { id: nextPieceId(draft.pieces, piece), piece, at: anchorFor(piece, turn, i, j), turn, ...(look ? { look } : {}) };
  const problem = placeProblem(placement, draft.pieces);
  if (problem) return { draft, problem };
  return { draft: withPieces(draft, [...draft.pieces, placement]), placed: placement.id };
}

// Move a placed piece so it is centred on a tapped tile.
export function moveTo(draft, id, i, j) {
  const was = draft.pieces.find((p) => p.id === id);
  if (!was) return { draft };
  const placement = { ...was, at: anchorFor(was.piece, was.turn, i, j) };
  const problem = placeProblem(placement, others(draft, id));
  if (problem) return { draft, problem };
  return { draft: withPieces(draft, draft.pieces.map((p) => (p.id === id ? placement : p))) };
}

// Turn a placed piece a quarter clockwise, about its middle. A piece that would not fit turned stays as it is.
export function turnPiece(draft, id) {
  const was = draft.pieces.find((p) => p.id === id);
  if (!was) return { draft };
  const [w, d] = pieceSize(was);
  const mi = was.at[0] + (w - 1) / 2;
  const mj = was.at[1] + (d - 1) / 2;
  const turn = (was.turn + 1) % 4;
  const [tw, td] = pieceSize({ piece: was.piece, turn });
  const placement = { ...was, turn, at: [Math.round(mi - (tw - 1) / 2), Math.round(mj - (td - 1) / 2)] };
  const problem = placeProblem(placement, others(draft, id));
  if (problem) return { draft, problem };
  return { draft: withPieces(draft, draft.pieces.map((p) => (p.id === id ? placement : p))) };
}

// Back in the tray.
export function store(draft, id) {
  return { draft: withPieces(draft, others(draft, id)) };
}

// Everything back in the tray; the ground, the cottage and the fence as they are.
export function putAllAway(draft) {
  return { draft: withPieces(draft, []) };
}

// The layout the cottage came with, its paint and fence too.
export function ministryLayout(draft) {
  return { draft: { ...defaultLayout(), at: draft.at } };
}

// Paint one tile of the ground ("grass" takes the paint off).
export function paintTile(draft, i, j, surface) {
  if (!paintable(i, j) || !GROUND[surface]) return { draft };
  const key = tileKey(i, j);
  const now = draft.ground[key] || "grass";
  if (now === surface) return { draft };
  const ground = { ...draft.ground };
  if (surface === "grass") delete ground[key];
  else ground[key] = surface;
  return { draft: { ...draft, ground } };
}

// Repaint the cottage: `change` is { colorway } | { gableTrim } | { [part]: colour | null (the scheme's own) }.
export function paintCottage(draft, change) {
  const cottage = { ...draft.cottage };
  for (const [key, value] of Object.entries(change)) {
    if (key === "colorway" && COTTAGE.colorways.includes(value)) cottage.colorway = value;
    else if (key === "gableTrim" && COTTAGE.trims.includes(value)) cottage.gableTrim = value;
    else if (COTTAGE.parts.includes(key)) {
      if (value && COTTAGE.swatches[key].includes(value)) cottage[key] = value;
      else delete cottage[key];
    }
  }
  return JSON.stringify(cottage) === JSON.stringify(draft.cottage) ? { draft } : { draft: { ...draft, cottage } };
}

export function setFence(draft, fence) {
  return FENCES[fence] && fence !== draft.fence ? { draft: { ...draft, fence } } : { draft };
}

// The tiles to mark: a picked-up piece's footprint in gold; where a piece being placed or moved would go, green where
// it fits and pink where it does not.
export function marksFor(draft, selection, hover) {
  if (!selection) return [];
  if (selection.kind === "picked") {
    const placement = draft.pieces.find((p) => p.id === selection.id);
    return placement ? pieceTiles(placement).map(([i, j]) => ({ i, j, tone: "chosen" })) : [];
  }
  if ((selection.kind === "placing" || selection.kind === "moving") && hover) {
    const was = selection.kind === "moving" ? draft.pieces.find((p) => p.id === selection.id) : null;
    const piece = was ? was.piece : parseTrayKey(selection.piece).piece;
    const turn = was ? was.turn : selection.turn || 0;
    const placement = { id: was ? was.id : "new", piece, turn, at: anchorFor(piece, turn, hover.i, hover.j) };
    const tone = placeProblem(placement, was ? others(draft, was.id) : draft.pieces) ? "clash" : "fit";
    return pieceTiles(placement).map(([i, j]) => ({ i, j, tone }));
  }
  return [];
}

// Undo: the drafts before, newest last, at most UNDO_STEPS.
export function remember(history, draft) {
  return [...history, draft].slice(-UNDO_STEPS);
}

// --- The keyboard's cursor (milestone 5 final review, M5F-04; the owner's mockup "Arrange with a tile cursor") ---------
// One tile the arrow keys (or the phone's buttons) move about the plot; what Enter does there is what a tap there does.

const STEPS = Object.freeze({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] });
// The cursor one tile on, kept on the plot. `key` is an arrow key's name.
export function stepCursor(cursor, key) {
  const step = STEPS[key];
  if (!cursor || !step) return cursor;
  const next = { i: cursor.i + step[0], j: cursor.j + step[1] };
  return onPlot(next.i, next.j) ? next : cursor;
}

// The placed piece standing on a tile, or null.
export function pieceUnder(draft, i, j) {
  return draft.pieces.find((p) => pieceTiles(p).some(([a, b]) => a === i && b === j)) || null;
}

// Where the cursor starts: on the piece being moved; for a new piece, the free tile nearest the plot's middle where
// it fits (the middle itself when nowhere does).
export function cursorStart(draft, selection, held = {}) {
  const was = selection?.kind === "moving" || selection?.kind === "picked" ? draft.pieces.find((p) => p.id === selection.id) : null;
  if (was) {
    const [w, d] = pieceSize(was);
    return { i: was.at[0] + Math.floor((w - 1) / 2), j: was.at[1] + Math.floor((d - 1) / 2) };
  }
  const middle = { i: Math.floor(HOME.cols / 2), j: Math.floor(HOME.rows / 2) };
  if (selection?.kind !== "placing") return middle;
  const tiles = [];
  for (let i = 0; i < HOME.cols; i += 1) for (let j = 0; j < HOME.rows; j += 1) tiles.push({ i, j });
  tiles.sort((a, b) => Math.hypot(a.i - middle.i, a.j - middle.j) - Math.hypot(b.i - middle.i, b.j - middle.j));
  return tiles.find(({ i, j }) => !putDown(draft, selection.piece, i, j, selection.turn || 0, { ...held, [selection.piece]: Infinity }).problem) || middle;
}
