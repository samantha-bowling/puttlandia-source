// Keeping the town's building signs from piling up. Pure arithmetic, so it can be tested.
//
// Each sign is pinned over its building's door (TownViewport). Turn the camera, or use a short phone, and several
// land on top of each other. So, each frame: the signs are placed nearest building first, and a sign that would
// overlap one already placed shrinks to a pin: a small round button showing the building's icon, still there to
// tap or tab to, still named for screen readers. Full signs never overlap each other; a pin is small enough that
// it may sit by (or just over the edge of) another sign.
//
// A sign that has shrunk only grows back once there is clear room for it (a few pixels more than it needs), so
// one that sits on the edge does not flicker between the two.

export const PIN_SIZE = 34; // px across; the button's hit area is bigger (see TownViewport)
const GAP = 4; // px kept between signs
const REGROW = 10; // extra px of room a pin needs before it is a sign again
const BUBBLE_SLACK = 120; // px² the bubble's spot from last frame may cover beyond the best before it moves

const overlaps = (a, b, margin) =>
  a.left < b.right + margin && b.left < a.right + margin && a.top < b.bottom + margin && b.top < a.bottom + margin;

// signs: [{ id, x, y, width, height, depth, pinned }]: x and y are where the sign's bottom middle goes (pixels),
// width and height its full size, depth how far its building is (smaller is nearer), pinned whether it was a pin
// last frame. Returns Map id -> { pin: boolean }.
export function declutterSigns(signs) {
  const placed = [];
  const out = new Map();
  const order = [...signs].sort((a, b) => a.depth - b.depth);
  for (const sign of order) {
    const box = { left: sign.x - sign.width / 2, right: sign.x + sign.width / 2, top: sign.y - sign.height, bottom: sign.y };
    const margin = sign.pinned ? GAP + REGROW : GAP;
    const blocked = placed.some((other) => overlaps(box, other, margin));
    if (!blocked) {
      placed.push(box);
      out.set(sign.id, { pin: false });
    } else {
      out.set(sign.id, { pin: true });
    }
  }
  return out;
}

// Where the speech bubble goes. It is pinned over the speaker's head, but a keeper stands under their own door's sign,
// so the bubble would cover it. Tried in turn: where it belongs, lifted over each sign it touches, and moved to either
// side of it. The spot that covers the least sign wins; of equals, the one nearest the speaker. Never off the screen
// or under the title.
// bubble: { x, y, width, height } (x, y its bottom middle); boxes: the signs on screen, { left, right, top, bottom };
// bounds: { left, right, top, bottom } the bubble must stay inside (bottom: where its own bottom may go at most); last: how far it was moved last frame, { dx, dy }. While
// the bubble cannot sit over the speaker, that move is kept if it covers no more than the best spot, so the bubble
// does not hop between spots as the camera turns.
// Returns { x, y, dx, dy }.
export function placeBubble(bubble, boxes, bounds, last = null) {
  const { width: w, height: h } = bubble;
  const floor = bounds.bottom ?? Infinity;
  const fit = (x, y) => ({
    x: Math.max(bounds.left + w / 2, Math.min(bounds.right - w / 2, x)),
    y: Math.max(bounds.top + h, Math.min(floor, y)),
  });
  const covered = ({ x, y }) => {
    let area = 0;
    for (const box of boxes) {
      const across = Math.min(x + w / 2, box.right) - Math.max(x - w / 2, box.left);
      const down = Math.min(y, box.bottom) - Math.max(y - h, box.top);
      if (across > 0 && down > 0) area += across * down;
    }
    return area;
  };
  const home = fit(bubble.x, bubble.y);
  const tries = [home];
  for (const box of boxes) {
    // Just above the sign, or just below it (for a speaker near the top, the only clear spot), never past the buttons.
    tries.push(fit(bubble.x, box.top - GAP));
    tries.push(fit(bubble.x, box.bottom + GAP + h));
    tries.push(fit(box.left - GAP - w / 2, bubble.y));
    tries.push(fit(box.right + GAP + w / 2, bubble.y));
  }
  // Last frame's spot is a candidate too, and wins unless another covers more than a sliver less (BUBBLE_SLACK), so
  // the bubble does not hop about as the camera turns. Over the speaker always wins once that is clear.
  const kept = last ? fit(bubble.x + last.dx, bubble.y + last.dy) : null;
  let best = null;
  for (const spot of kept ? [kept, ...tries] : tries) {
    const area = covered(spot) - (spot === kept ? BUBBLE_SLACK : 0);
    const score = [area, Math.hypot(spot.x - bubble.x, spot.y - bubble.y)];
    if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && score[1] < best.score[1])) best = { spot, score };
  }
  if (covered(home) === 0) best = { spot: home };
  return { ...best.spot, dx: best.spot.x - bubble.x, dy: best.spot.y - bubble.y };
}

// Where every label over a 3D scene goes this frame: building signs, name tags and the speech bubble ("talk"). Shared
// by Puttington and the districts, which write the result straight to each element's style.
//
// items: [{ id, x, y, visible, depth, width, height, pinned }]: the engine's projected point (the label's bottom
// middle), whether it is in view, how far its building is, its full size and whether it was a pin last frame.
// view: { width, height, top, bottom, keepOut }: the scene's size, how much the title and the buttons at the bottom cover,
// and any keys below the title that signs must not cover (boxes in the scene's pixels).
// options: pinSize (px); quiet, ids of signs that show only their icon; hovered, the id the mouse or keyboard is on;
// bubble, whether the speech bubble keeps off the signs (placeBubble), and lastBubble, its move last frame.
// Returns { labels: [{ id, x, y, pin, shown }], bubbleMove } where y is where the element's bottom goes.
export function placeSigns(items, view, { pinSize, quiet = new Set(), hovered = null, bubble = false, lastBubble = null }) {
  const { width, height, top, bottom, keepOut = [] } = view;
  const placed = items.map((item) => {
    // A sign never leaves the screen sideways: one whose building is out of view is pinned to that edge, and
    // tapping it walks there. Nor does it slide under the title or the buttons at the bottom: it stops at their edge.
    const half = item.width / 2;
    const x = Math.max(half + 8, Math.min(width - half - 8, item.x));
    const y = Math.max(top + item.height + 6, Math.min(height - bottom - 6, item.y));
    // A building well behind the buttons at the bottom is out of sight: its sign goes too, rather than piling up
    // with the others along the buttons' edge (on a short phone, several would).
    const buried = bottom > 0 && item.y - item.height > height - bottom;
    return { item, x, y, shown: item.visible && !buried };
  });
  // A quiet sign is its icon only. Of those showing their names, any that would land on each other: the nearest
  // building keeps its sign, the others shrink to pins. The applicants' name tags are left be.
  const isQuiet = (id) => quiet.has(id) && hovered !== id;
  const crowd = placed.filter((p) => p.shown && p.item.id.startsWith("building:") && !isQuiet(p.item.id));
  const verdict = declutterSigns(
    crowd.map((p) => ({ id: p.item.id, x: p.x, y: p.y, width: p.item.width, height: p.item.height, depth: p.item.depth ?? 0, pinned: p.item.pinned }))
  );
  const labels = [];
  const boxes = [];
  let talk = null;
  const chats = [];
  for (const p of placed) {
    const { item, x, y, shown } = p;
    if (bubble && item.id === "talk") {
      talk = p;
      continue;
    }
    // A chatting pair's little bubble steps round the signs as the speech bubble does (below).
    if (item.id.startsWith("chat:")) {
      chats.push(p);
      continue;
    }
    // The one the mouse or keyboard is on always shows its name.
    const pin = isQuiet(item.id) || (Boolean(verdict.get(item.id)?.pin) && hovered !== item.id);
    // A pin sits where the bottom of its sign would be, over the door. A quiet sign stays anchored there when it
    // opens, or it would slide out from under the mouse.
    let py = pin || quiet.has(item.id) ? y - pinSize / 2 + 4 : y;
    const w = pin ? pinSize : item.width;
    const h = pin ? pinSize : item.height;
    // Nor under a key that stands below the title (view.keepOut: { left, right, top, bottom } boxes, such as the
    // town's legend key): a sign or pin that would cover one drops to just below it. Tested on what is drawn (a pin's
    // own small box once decluttered), so only a label that really touches the key moves (mobile review T1, and its
    // review, 2026-11-20: on a 320px phone the Post Office's pin sat under the legend key).
    if (item.id.startsWith("building:")) {
      for (const box of keepOut) {
        const across = x - w / 2 < box.right + GAP && box.left - GAP < x + w / 2;
        const down = py - h < box.bottom + GAP && box.top - GAP < py;
        if (!(across && down)) continue;
        // A key in the lower half (a phone's thumb keys and hint over the dock, owner 2026-11-30) has no room below it:
        // the sign rises to just above it instead.
        if (box.top > height / 2) py = Math.max(top + h + 6, Math.min(py, box.top - GAP));
        else py = Math.min(height - bottom - 6, Math.max(py, box.bottom + GAP + h));
      }
    }
    labels.push({ id: item.id, x, y: py, pin, shown });
    if (shown && item.id.startsWith("building:")) {
      // A cued sign's arrow and its close key stick out above and to the right (ActivityCue).
      boxes.push({ left: x - w / 2, right: x + w / 2 + (item.cued ? 8 : 0), top: py - h - (item.cued ? 12 : 0), bottom: py });
    }
  }
  // The keys under the title count as signs for the bubbles: they keep off them too.
  boxes.push(...keepOut);
  // The speech bubble goes last, where it covers no sign, as near the speaker as it can.
  let bubbleMove = null;
  if (talk) {
    const spot = placeBubble({ x: talk.x, y: talk.y, width: talk.item.width, height: talk.item.height }, boxes, { left: 8, right: width - 8, top: top + 6, bottom: height - bottom - 6 }, lastBubble);
    bubbleMove = { dx: spot.dx, dy: spot.dy };
    labels.push({ id: "talk", x: spot.x, y: spot.y, pin: false, shown: talk.shown });
  }
  const bounds = { left: 8, right: width - 8, top: top + 6, bottom: height - bottom - 6 };
  for (const chat of chats) {
    if (!chat.shown) {
      labels.push({ id: chat.item.id, x: chat.x, y: chat.y, pin: false, shown: false });
      continue;
    }
    const spot = placeBubble({ x: chat.item.x, y: chat.item.y, width: chat.item.width, height: chat.item.height }, boxes, bounds);
    labels.push({ id: chat.item.id, x: spot.x, y: spot.y, pin: false, shown: true });
    boxes.push({ left: spot.x - chat.item.width / 2, right: spot.x + chat.item.width / 2, top: spot.y - chat.item.height, bottom: spot.y });
  }
  return { labels, bubbleMove };
}

// When the town's signs may first be shown (mobile sweep #6): not through the loading curtain, and not while the
// camera is still moving into place, when they jostle as they are decluttered. Fed every frame's labels (as the engine
// emits them: { id, x, y, visible }), the time in ms and whether the curtain still covers the screen; answers true from
// the frame the visible labels have held still (within `still` px) for `hold` ms after the curtain went, or `cap` ms
// after it went whatever the camera is doing, and true for good after that. The time comes in, so it can be tested.
export function createSignSettle({ still = 1, hold = 350, cap = 3000 } = {}) {
  let last = null;
  let stillSince = null;
  let uncoveredAt = null;
  let done = false;
  return (labels, now, covered) => {
    if (done) return true;
    if (covered) {
      last = null;
      stillSince = null;
      uncoveredAt = null;
      return false;
    }
    if (uncoveredAt === null) uncoveredAt = now;
    const points = new Map((labels || []).filter((label) => label.visible).map((label) => [label.id, [label.x, label.y]]));
    let moved = last === null;
    if (!moved) {
      for (const [id, [x, y]] of points) {
        const before = last.get(id);
        if (!before || Math.abs(before[0] - x) > still || Math.abs(before[1] - y) > still) {
          moved = true;
          break;
        }
      }
    }
    last = points;
    if (moved) stillSince = null;
    else if (stillSince === null) stillSince = now;
    if ((stillSince !== null && now - stillSince >= hold) || now - uncoveredAt >= cap) done = true;
    return done;
  };
}
