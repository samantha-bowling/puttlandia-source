// Where the key art's island goes on the main menu. PURE ARITHMETIC: rectangles in, fractions out.
//
// The key art (src/game/keyart.js) fills the whole menu and the menu lies over part of it. The engine is
// told which part, as the fraction of the canvas covered on each side, and composes the island in what is
// left. There are two places the island can go, above the menu's block or beside it; this takes whichever
// is roomier, so a phone, a tablet held upright and a desktop each get the sensible one with no breakpoints.
//
//   view   the canvas
//   mark   the wordmark
//   sheet  the sheet with the Play button
//   stack  the wordmark and sheet together, where they are stacked as one block (wide screens). On a phone
//          the wordmark lies over the scene instead and `stack` has no size.
// Each is a DOMRect, or anything with left, right, top, bottom, width and height.

// The top bar's two round buttons are small and in the corners, so a stacked menu reserves only this much.
const TOP_BAR = 0.07;
// The wordmark is drawn to read over the scene, so on a short phone it may overlap the island: it never
// reserves more than this much of the canvas.
const MARK_LIMIT = 0.42;
// The island is wider than it is tall, so a tall clear area is worth less than its height suggests.
const TALL_WORTH = 1.3;

export function menuFrame({ view, mark, sheet, stack }) {
  if (!view || !view.width || !view.height) return { top: 0, right: 0, bottom: 0, left: 0 };
  const stacked = Boolean(stack && stack.width > 0);
  const block = stacked ? stack : sheet;
  const top = stacked ? TOP_BAR : Math.min((mark.bottom - view.top + 4) / view.height, MARK_LIMIT);
  const above = { top, right: 0, bottom: Math.max(0, view.bottom - block.top + 12) / view.height, left: 0 };
  const beside = { top, right: 0.02, bottom: 0.04, left: Math.min(0.9, (block.right - view.left + 8) / view.width) };
  const room = (f) => Math.min((1 - f.left - f.right) * view.width, (1 - f.top - f.bottom) * view.height * TALL_WORTH);
  return room(beside) > room(above) ? beside : above;
}

export function sameFrame(a, b) {
  if (!a || !b) return false;
  const near = (x, y) => Math.abs(x - y) < 0.002;
  return near(a.top, b.top) && near(a.right, b.right) && near(a.bottom, b.bottom) && near(a.left, b.left);
}
