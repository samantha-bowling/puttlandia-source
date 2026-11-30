// How much the 3D scenes draw: two tiers, chosen by the player's Graphics setting or, on "auto", by
// measuring. Pure, no three.js and no DOM: the engines (src/game/overworld.js, src/game/engine.js) ask it
// which tier to start on and feed it frame times; it says when to step. See docs/world-map-mobile.md.
//
//   "light"  phones by default: lower pixel ratio, no antialias, no real shadows, coarser ground, less
//            scatter, no kit people. A phone screen is millions of pixels; this is most of the cost.
//   "full"   what a desktop gets.
//
// On "auto" a touch screen starts light and a mouse starts full. While playing, a steady run of fast frames
// steps light up to full; a steady run of slow frames steps full down to light, and after a step down it
// never steps up again that visit. The tier reached is kept for the session, so the next scene starts on it.

export const GRAPHICS_SETTINGS = ["auto", "smooth", "detailed"];

export const TIERS = Object.freeze({
  light: Object.freeze({ id: "light", pixelRatio: 1.25, antialias: false, shadows: false, shadowMap: 1024, groundStep: 7, scatter: { trees: 34, low: 56 }, smallProps: 5, people: "none" }),
  full: Object.freeze({ id: "full", pixelRatio: 2, antialias: true, shadows: true, shadowMap: 2048, groundStep: 5, scatter: { trees: 96, low: 180 }, smallProps: 8, people: "idle" }),
});

// Milliseconds a frame may average to step up, and must stay under to avoid stepping down.
export const STEP_UP_MS = 14;
export const STEP_DOWN_MS = 28;
// Frames measured at a time, and how long after starting (or a pause) to wait before measuring at all:
// the first second of a scene is models arriving, not the scene's steady cost.
export const WINDOW = 90;
export const WARM_UP_MS = 2000;

const SESSION_KEY = "puttlandia_graphics_tier";

export function readSessionTier(storage) {
  try {
    const saved = storage?.getItem(SESSION_KEY);
    return saved === "light" || saved === "full" ? saved : null;
  } catch {
    return null;
  }
}

export function saveSessionTier(storage, tier) {
  try {
    storage?.setItem(SESSION_KEY, tier);
  } catch {
    // Storage off: the next scene measures again.
  }
}

// The tier a scene starts on.
export function startTier({ setting = "auto", coarsePointer = false, sessionTier = null } = {}) {
  if (setting === "smooth") return "light";
  if (setting === "detailed") return "full";
  if (sessionTier === "light" || sessionTier === "full") return sessionTier;
  return coarsePointer ? "light" : "full";
}

// Watches frame times on "auto" and says when to change tier. `feed(ms, now)` returns the new tier id when
// it changes, otherwise null. Frames longer than a quarter of a second (a hidden tab, a long load) are not
// counted; `rest(now)` starts the warm-up again after a pause.
export function createTierMeter({ setting = "auto", tier = "full", now = 0 } = {}) {
  let current = tier;
  let steppedDown = false;
  let from = now + WARM_UP_MS;
  let sum = 0;
  let count = 0;
  const auto = setting === "auto";
  return {
    get tier() {
      return current;
    },
    get average() {
      return count ? sum / count : null;
    },
    rest(at) {
      from = at + WARM_UP_MS;
      sum = 0;
      count = 0;
    },
    feed(ms, at) {
      if (!auto || at < from || !(ms > 0) || ms > 250) return null;
      sum += ms;
      count += 1;
      if (count < WINDOW) return null;
      const average = sum / count;
      sum = 0;
      count = 0;
      if (current === "light" && !steppedDown && average < STEP_UP_MS) {
        current = "full";
        from = at + WARM_UP_MS;
        return current;
      }
      if (current === "full" && average > STEP_DOWN_MS) {
        current = "light";
        steppedDown = true;
        from = at + WARM_UP_MS;
        return current;
      }
      return null;
    },
  };
}
