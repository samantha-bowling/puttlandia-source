// Aids an optional layer may draw on a hole (Ministry Permits' survey permits, milestone 3 step 3.3): while the player
// aims, a guide (a line of points on the turf). The hole's engine asks `aimGuide` each time the aim changes; with
// nothing registered it is null and nothing is drawn. An aid only reads: it is handed a copy of the world, never the
// world itself, so it cannot change where a ball goes (docs/rpg-design.md 7: the ball is sacred). One that throws or
// returns nonsense is skipped.

const guides = new Map();

// `guide(world, { angle, power }) -> [{ x, z }]`: points to draw, in the hole's own coordinates.
export function setAimGuide(source, guide) {
  if (typeof guide === "function") guides.set(source, guide);
  else guides.delete(source);
  return () => {
    if (guides.get(source) === guide) guides.delete(source);
  };
}

export const hasAimGuide = () => guides.size > 0;

// How far the aim arrow reaches from the ball at a power (0 to 1), in the hole's units: the overlay draws it, and a
// guide uses it to start its line past the arrowhead.
export const aimArrowLength = (power) => 0.9 + power * 4.3;

// --- Dress: what an optional layer asks the hole to draw differently (Ministry Permits' flavour permits, step 3.6) ---
//
// Drawing only, never the ball, the card or what can be seen of the hole: an iced cup, a windmill's bow, applause, moon
// dust (src/game/hole/flavours.js). The hole reads `holeDress()` when it is built. Ids it does not know are ignored.

const dresses = new Map();
const DRESS_ID = /^[a-z][a-z-]{1,39}$/;

export function setHoleDress(source, ids) {
  const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string" && DRESS_ID.test(id)).slice(0, 16) : [];
  if (list.length) dresses.set(source, list);
  else dresses.delete(source);
  return () => {
    if (dresses.get(source) === list) dresses.delete(source);
  };
}

export function holeDress() {
  return new Set([...dresses.values()].flat());
}

const MAX_POINTS = 120;
export function aimGuide(copyWorld, aim) {
  for (const guide of guides.values()) {
    try {
      const points = guide(copyWorld(), aim);
      if (!Array.isArray(points)) continue;
      const clean = points.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z)).slice(0, MAX_POINTS);
      if (clean.length) return clean;
    } catch {
      // A layer's mistake never stops a putt.
    }
  }
  return null;
}
