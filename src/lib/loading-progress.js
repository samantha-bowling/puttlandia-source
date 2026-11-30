// The loading curtain's arithmetic and timings. PURE: nothing here touches the screen or the network, so it is
// tested on its own (tests/loading.test.js). The curtain itself is src/components/game/LoadingCurtain.jsx.
//
// How far along a load is: three.js is 15%, the engine's own code 25%, the models 60% of the way. The models
// are counted from the `assets` events the engines already send ({ total, loaded, failed }); a model that
// failed counts as done, because the engine keeps its stand-in and carries on.

export const SHOW_DELAY_MS = 200; // a load quicker than this never shows the curtain at all
export const MIN_CELEBRATE_VISIBLE_MS = 700; // shown for less than this: lift without the celebration
export const CELEBRATE_MS = 500; // from "ready" until the curtain starts to lift (the celebration runs on into the lift)
// The lift is unhurried: the scene is already playable underneath (the curtain lets taps through from the
// moment it starts to lift), so a slow, soft rise costs the player nothing.
export const LIFT_MS = 900;
// How high the curtain has drifted before it lifts: it starts to rise as the ball nears the cup, up to this
// share of its height, so the lift itself is the end of a movement already under way.
export const RISE_SHARE = 0.06;
export const RELEASE_CAP_MS = 4000; // after the engine is ready, wait at most this long for the models
export const QUIP_COUNT = 10; // loadQuip1 to loadQuip10 in strings.js

export const WEIGHTS = { three: 0.15, engine: 0.25, models: 0.6 };

// Until the scene is ready the ball stops just short of the cup, so the drop is always the last thing it does.
const SHORT_OF_CUP = 0.96;

const clamp01 = (n) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

function counts(assets) {
  const total = Math.max(0, Number(assets?.total) || 0);
  const done = (Number(assets?.loaded) || 0) + (Number(assets?.failed) || 0);
  return { total, done };
}

// Where the ball is, from 0 (the tee) to 1 (in the cup). `three` and `engine` are whether each has arrived.
export function loadProgress({ three = false, engine = false, assets = null, ready = false } = {}) {
  if (ready) return 1;
  let progress = 0;
  if (three) progress += WEIGHTS.three;
  if (engine) {
    progress += WEIGHTS.engine;
    const { total, done } = counts(assets);
    // No models to wait for counts as all of them; no report yet counts as none.
    const share = total > 0 ? clamp01(done / total) : assets ? 1 : 0;
    progress += WEIGHTS.models * share;
  }
  return Math.min(SHORT_OF_CUP, clamp01(progress));
}

// The ball never rolls back.
export function nextProgress(previous, value) {
  return Math.max(clamp01(previous), clamp01(value));
}

// Whether every model has either arrived or failed. No report at all counts as settled.
export function isSettled(assets) {
  const { total, done } = counts(assets);
  return total === 0 || done >= total;
}

// How much longer to hold the curtain once the engine is ready: not at all if the models are in, otherwise
// until the cap. The engines show stand-ins and let models pop in, so waiting for every one is never needed.
export function releaseDelay({ assets = null, readyFor = 0 } = {}) {
  if (isSettled(assets)) return 0;
  return Math.max(0, RELEASE_CAP_MS - Math.max(0, Number(readyFor) || 0));
}

// What happens when the load finishes. `shownFor` is how long the curtain has been up, or null if it never
// appeared. "none": remove it; "lift": raise it without ceremony; "celebrate": the ball drops, then it lifts.
export function exitPlan({ shownFor = null, reducedMotion = false } = {}) {
  if (reducedMotion || shownFor === null) return "none";
  return shownFor < MIN_CELEBRATE_VISIBLE_MS ? "lift" : "celebrate";
}

// Which of the quips to show, from a number in [0, 1) (Math.random() in the browser).
export function pickQuip(random) {
  const n = Number(random);
  return 1 + Math.min(QUIP_COUNT - 1, Math.floor((Number.isFinite(n) ? Math.max(0, n) : 0) * QUIP_COUNT));
}

// How far the curtain has begun to rise, 0 to 1, from where the ball is. Nothing until the ball is three
// quarters of the way, then an easing rise to 1 as it reaches the cup.
export function riseFor(progress) {
  const t = clamp01((progress - 0.72) / (SHORT_OF_CUP - 0.72));
  return t * t * (3 - 2 * t);
}
