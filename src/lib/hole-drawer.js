import { useSyncExternalStore } from "react";
import { cleanBuiltHole } from "@/lib/holes";

// Citizen-built holes kept on this device: the ones the player built and shared, and the ones sent to them.
// There is no shared gallery (players never read each other's records; docs/player-data.md): a hole goes
// from one player to another inside its link, and lands here.
//   [{ code, hole: { title, par, themeId, obstacles }, mine, at }]
const STORAGE_KEY = "puttlandia_holes_v1";
const MAX_HOLES = 30;
const EMPTY = Object.freeze([]);
const listeners = new Set();
let cached = null;

function read() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return (Array.isArray(raw) ? raw : [])
      .map((row) => ({ code: String(row?.code || ""), hole: cleanBuiltHole(row?.hole), mine: Boolean(row?.mine), at: Math.max(0, Number(row?.at) || 0) }))
      .filter((row) => row.hole && /^[A-Za-z0-9_-]{1,2000}$/.test(row.code))
      .slice(0, MAX_HOLES);
  } catch {
    return [];
  }
}

export function getDrawer() {
  if (typeof window === "undefined") return EMPTY;
  if (!cached) cached = read();
  return cached;
}

// Keep a hole, newest first. The same hole again moves to the top (and stays "mine" if it ever was).
export function keepHole(code, hole, mine = false) {
  const clean = cleanBuiltHole(hole);
  if (!clean || !code) return;
  const before = getDrawer();
  const old = before.find((row) => row.code === code);
  cached = [{ code, hole: clean, mine: mine || Boolean(old?.mine), at: Date.now() }, ...before.filter((row) => row.code !== code)].slice(0, MAX_HOLES);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // Kept for this visit only.
  }
  listeners.forEach((fn) => fn());
}

// Forget the holes held for this visit, after "Delete my data" has cleared what was saved.
export function forgetDrawer() {
  cached = null;
  listeners.forEach((fn) => fn());
}

export function useDrawer() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getDrawer,
    () => EMPTY
  );
}
