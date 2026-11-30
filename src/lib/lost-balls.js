import { useSyncExternalStore } from "react";
import { dayKey } from "@/lib/clock";

// Lost balls: golf balls lying about the map for the car to collect. They are laid out afresh every day
// (src/game/overworld-ground.js, `ballSpots`), and what has been found is kept on this device:
//   { day, found: [ball ids found today], total: balls returned in all, lifetime }
// A golden ball counts for five. The running total is one of the ways cars are earned (src/lib/garage.js).
const STORAGE_KEY = "puttlandia_balls_v1";
export const GOLDEN_VALUE = 5;
const listeners = new Set();
const changeListeners = new Set();
let cached;

// The day the balls belong to: the UTC date, so everyone's balls move at the same moment.
export function ballDay(now = new Date()) {
  return dayKey(now);
}

// Whatever was saved, made safe, and emptied of yesterday's finds.
export function sanitizeBalls(raw, day = ballDay()) {
  const total = Math.max(0, Math.min(1e7, Math.floor(Number(raw?.total) || 0)));
  const found = raw?.day === day && Array.isArray(raw.found) ? raw.found.filter((id) => typeof id === "string" && id.length < 80).slice(0, 2000) : [];
  return { day, found, total };
}

// What finding a ball changes. Finding the same ball twice changes nothing.
export function withBall(state, id, golden = false) {
  if (state.found.includes(id)) return state;
  return { day: state.day, found: [...state.found, id], total: state.total + (golden ? GOLDEN_VALUE : 1) };
}

// The line a find on the map is told with (keys in src/lib/strings.js): the first ball ever and the last of the
// day each have their own, and a golden ball always says it counts as five, whichever of them it is.
export function ballFoundLine({ golden = false, first = false, left = 1 } = {}) {
  if (left === 0) return golden ? "worldBallsAllGolden" : "worldBallsAll";
  if (first) return golden ? "worldBallFirstGolden" : "worldBallFirst";
  return golden ? "worldBallGolden" : null;
}

function read() {
  try {
    return sanitizeBalls(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    return sanitizeBalls(null);
  }
}

export function getLostBalls() {
  if (!cached || cached.day !== ballDay()) cached = read();
  return cached;
}

export function collectBall(id, golden = false) {
  const next = withBall(getLostBalls(), id, golden);
  if (next === cached) return cached;
  cached = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Not saved: still counted for this visit.
  }
  for (const listener of listeners) listener();
  for (const listener of changeListeners) listener(cached);
  return cached;
}

// Bring the running total up to at least `total` (from the player's account or a passport file). The
// total only ever goes up.
export function raiseBallTotal(total) {
  const current = getLostBalls();
  const next = Math.max(0, Math.min(1e7, Math.floor(Number(total) || 0)));
  if (next <= current.total) return current;
  cached = { ...current, total: next };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // Not saved: still counted for this visit.
  }
  for (const listener of listeners) listener();
  for (const listener of changeListeners) listener(cached);
  return cached;
}

// Forget every ball found (signing out, deleting the player's data).
export function resetLostBalls() {
  cached = sanitizeBalls(null);
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
  for (const listener of listeners) listener();
}

export function onBallsChange(listener) {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const EMPTY = { day: "", found: [], total: 0 };

export function useLostBalls() {
  return useSyncExternalStore(subscribe, getLostBalls, () => EMPTY);
}