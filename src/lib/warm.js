// Warming up what the player is likely to need next, so that the loading curtain is up for less time.
//
// Every 3D screen already loads its engine on demand (`import("@/game/town")` and so on inside its viewer), and
// three.js is warm by the time the menu is up because the key art loads it. What is cold when a button is
// pressed is that screen's own engine chunk, and the one asset that matters most. These helpers fetch them in
// the background: one thing at a time, after the page has settled, only while the tab is visible, and never
// for a player on a data-saver connection, a slow one, or a low-end phone (the same test the engines use for
// their cheaper settings). Nothing here is needed for the game to work: a failed warm-up is forgotten, and the
// screen loads whatever it needs the ordinary way.
//
//   scheduleWarm([warm.engine], { delay: 2500 })   on a screen that has settled; returns a function that cancels it
//   warmNow(warm.town)                             when the player points at the way there

import { loadAssetModule } from "@/game/polyfork";

// Vite splits these into the same chunks the viewers import, so a warmed chunk is a cached one.
export const warm = {
  engine: () => import("@/game/engine"),
  town: () => import("@/game/town"),
  world: () => import("@/game/overworld"),
  confetti: () => import("canvas-confetti"),
  // One Polyfork asset module (a terrain, a car): loadAssetModule keeps the promise, so the real load is free.
  asset: (assetId) => () => loadAssetModule(assetId),
};

// Whether warming is welcome right now. `light` is for small downloads that keep the game working with no signal
// (a screen's code, not its 3D): those go ahead on a modest phone too, and only data saver or 2G holds them back.
export function canWarm({ light = false } = {}) {
  if (typeof document === "undefined" || typeof navigator === "undefined") return false;
  if (document.visibilityState !== "visible") return false;
  const connection = navigator.connection;
  if (connection?.saveData) return false;
  if (light) return !(connection && /(^|-)2g$/.test(String(connection.effectiveType || "")));
  if (connection && /(^|-)2g$|^3g$/.test(String(connection.effectiveType || ""))) return false;
  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches;
  if (coarse && (navigator.hardwareConcurrency || 4) <= 4) return false;
  return true;
}

function runQuietly(task) {
  try {
    return Promise.resolve(task()).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

// Right away, for a player who has just shown which way they are going (hovering or focusing a button).
export function warmNow(task) {
  if (typeof document === "undefined") return;
  runQuietly(task);
}

function whenIdle(callback) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(callback, { timeout: 4000 });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = setTimeout(callback, 300);
  return () => clearTimeout(id);
}

// After `delay` ms, when the browser is idle and warming is welcome: run the tasks one after another.
export function scheduleWarm(tasks, { delay = 0, light = false } = {}) {
  if (typeof window === "undefined") return () => {};
  let cancelled = false;
  let cancelIdle = () => {};
  const timer = setTimeout(() => {
    cancelIdle = whenIdle(async () => {
      if (cancelled || !canWarm({ light })) return;
      for (const task of tasks) {
        if (cancelled) return;
        await runQuietly(task);
      }
    });
  }, delay);
  return () => {
    cancelled = true;
    clearTimeout(timer);
    cancelIdle();
  };
}
