import { useSyncExternalStore } from "react";
import { getSave } from "@/lib/player-store";
import { emptyProgress, mergeProgress, sanitizeProgress, withBetaKept, withPriceKept } from "@/lib/world-progress";
import { papersOf } from "@/lib/papers";
import { dayKey } from "@/lib/clock";

// The player's world progress, kept on this device so it works for a guest and offline. A signed-in player's
// account keeps a copy (src/lib/player-session.js); whenever one arrives the two are merged, keeping the
// better of each, so signing in on a second device brings the stars along.
//
// The server render and the first client render both use an empty world; saved progress arrives right
// after hydration, like the settings.

const STORAGE_KEY = "puttlandia_world_v1";
const EMPTY = emptyProgress();

let state = EMPTY;
let loaded = false;
// Whose world this tab holds: the save's device id when this tab last read or wrote the world. A tab that finds the
// stored save has another id by the time it writes takes the stored world, not its own (`takeInStoredWorld`).
let belongsTo = null;
const whose = (save) => save?.device || "";
const listeners = new Set();
const changeListeners = new Set();

// A beta player's frontier at the old prices, recorded once (the province calendar, owner 2026-11-20;
// `withBetaKept` in src/lib/world-progress.js): on the first load after the change, or when the account's copy brings
// the stars in.
// And the launch provinces the calendar's prices had opened, once the six places doubled them (`withPriceKept`).
function keepBeta(progress) {
  const save = getSave();
  const seen = { days: save?.days || [], papers: papersOf(save), today: dayKey() };
  return withPriceKept(withBetaKept(progress, seen), seen);
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) state = sanitizeProgress(JSON.parse(saved));
  } catch {
    // Private browsing or corrupt data: start from an empty world.
  }
  belongsTo = whose(getSave());
  const kept = keepBeta(state);
  if (kept !== state) {
    state = kept;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Not saved: worked out again next visit, from the same stars.
    }
  }
}

function subscribe(listener) {
  listeners.add(listener);
  if (!loaded) {
    ensureLoaded();
    if (state !== EMPTY) queueMicrotask(() => listeners.forEach((fn) => fn()));
  }
  return () => listeners.delete(listener);
}

export function getWorldProgress() {
  ensureLoaded();
  return state;
}

function publish(changed) {
  belongsTo = whose(getSave());
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Not saved; still counts for this visit.
  }
  listeners.forEach((fn) => fn());
  if (changed) changeListeners.forEach((fn) => fn(state));
}

// What another tab of this device has stored since this one loaded, taken in; returns the progress to build on. This
// store reads storage once, so without this a tab about to write would put back the world as it last saw it and lose
// the stars another tab had won since. `save` is the player's save as stored now (`refreshSave`): its device id says
// whose world this is.
//   The same device id as when this tab last read or wrote the world: the stored world and this tab's are merged,
//   keeping the better of each, and the result is stored if it holds more than storage did.
//   Another device id: this device has been handed to someone else since (another tab signed out, signed in to a
//   different account, or deleted the player's data: each takes a new id; a guest signing in keeps theirs). Storage is
//   the newer truth and the stored world replaces this tab's, an empty one if nothing is stored. So nothing a tab held
//   from before reaches the next player; the save store does the same (player-store.js). The round the tab is
//   finishing is another matter: it is kept for whoever the device belongs to now.
export function takeInStoredWorld(save) {
  ensureLoaded();
  if (typeof window === "undefined") return state;
  const now = whose(save || getSave());
  const same = now === belongsTo;
  belongsTo = now;
  let stored = null;
  let text = null;
  try {
    text = window.localStorage.getItem(STORAGE_KEY);
    stored = text ? sanitizeProgress(JSON.parse(text)) : null;
  } catch {
    return state;
  }
  // Nothing stored and still this player's (storage is blocked, or was cleared by hand): this visit's progress is all
  // there is.
  if (!stored && same) return state;
  const next = same ? mergeProgress(state, stored) : stored || emptyProgress();
  const changed = JSON.stringify(next) !== JSON.stringify(state);
  state = next;
  // This tab held something storage lacked (a write of its own that failed, or another tab's write that left it out).
  if (same && JSON.stringify(next) !== text) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Not saved; still counts for this visit.
    }
  }
  if (changed) listeners.forEach((fn) => fn());
  return state;
}

export function saveWorldProgress(next) {
  ensureLoaded();
  const clean = sanitizeProgress(next);
  if (JSON.stringify(clean) === JSON.stringify(state)) return;
  state = clean;
  publish(true);
}

// Fold in another copy of this player's progress (their account's, or a passport file's), keeping the
// better of each. Returns the merged progress.
export function mergeWorldProgress(remote) {
  ensureLoaded();
  // What another tab stored is taken in first, so folding a copy in never drops it.
  takeInStoredWorld();
  const merged = keepBeta(mergeProgress(state, remote));
  if (JSON.stringify(merged) !== JSON.stringify(state)) saveWorldProgress(merged);
  return state;
}

// Start the world over (signing out, deleting the player's data).
export function resetWorldProgress() {
  ensureLoaded();
  state = emptyProgress();
  publish(false);
}

export function onWorldChange(listener) {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

export function useWorldProgress() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY
  );
}