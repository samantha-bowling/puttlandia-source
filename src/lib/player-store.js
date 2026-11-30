import { useSyncExternalStore } from "react";
import { startingName } from "@/lib/names";
import { emptySave, hasProgress, isNewerSave, mergeSaves, newDeviceId, sanitizeSave, withCitizen, withForgiven } from "@/lib/save";
import { wallet } from "@/economy/wallet";
import { getSettings, setCitizenSetting } from "@/lib/settings";

// The player's save on this device (src/lib/save.js has its shape and rules). One store, shared by every
// screen, saved in localStorage. The server render and the first client render both use an empty save;
// the saved one arrives right after hydration, like the settings.
//
// Every change goes through `updateSave`, which also tells the account mirror (src/lib/player-session.js)
// there is something new to send.
//
// Two tabs share this device's save and its block. Before every change, and whenever another tab saves, the store takes
// in what is stored first, so one tab never writes over the other's coins, purchases or spending.
//
// A save written by a newer format of the game (`isNewerSave`) is never written over: this build would drop the fields
// it does not know. The store then stops writing for the rest of the visit (`saveIsFrozen`), the game shows the
// newer-save notice, and a reload brings in the newer build. Found on load, before any write (another tab may have a
// newer build), or in a copy being merged in (an account, a passport file, a transfer link).

export const SAVE_KEY = "puttlandia_save_v1";
const SSR_SAVE = Object.freeze(emptySave("server"));

let state = SSR_SAVE;
let loaded = false;
let frozen = false;
const listeners = new Set();
const changeListeners = new Set();
const frozenListeners = new Set();

// Stop writing for the rest of this visit. Says so once.
export function freezeSave() {
  if (frozen) return;
  frozen = true;
  frozenListeners.forEach((fn) => fn());
}

export function saveIsFrozen() {
  return frozen;
}

// This page has been left behind: another tab changed whose passport this device holds, and the account session has
// stood down (src/lib/player-session.js, `standDown`). Said once; the page asks to be loaded again.
let outOfDate = false;
export function markOutOfDate() {
  if (outOfDate) return;
  outOfDate = true;
  frozenListeners.forEach((fn) => fn());
}

// Whether this device's stored save is now from a newer build (another tab saved it): checked right before the account
// is written, since that write does not go through this store.
export function checkStoredNewer() {
  if (typeof window !== "undefined" && isNewerSave(storedSave())) freezeSave();
  return frozen;
}

// How many times this tab has found that the passport in storage is no longer the one it was working on: a different
// one (below; another tab signed out, signed in as someone else, or adopted a guest's passport for an account), or none
// where this tab had stored one (`removed`; another tab's "Delete my data", or the browser's storage cleared). A tab
// this has happened to no longer knows who is signed in, and the account session stands down (player-session.js).
let handedOn = 0;
export const timesHandedOn = () => handedOn;
// This tab has stored its passport, and the last time it tried, storage took it. (Private browsing takes nothing, and a
// full store stops taking: neither is another tab's doing.)
let wrote = false;
let unsaved = false;
// The stored passport was removed under this tab. It is not put back, on the device (`write`) or in any account, and
// the page asks to be loaded again: the player who deleted their data meant it.
let removed = false;
export const passportRemoved = () => removed;
// This tab removed the stored passport itself ("Delete my data": src/lib/device-stores.js), so its absence is no news.
export function passportCleared() {
  wrote = false;
}

// What another tab of this device has saved since this one last wrote, taken in. The same passport is merged; a
// different one (the other tab signed in or out) replaces this tab's, since storage is the newer truth. True if changed.
function takeInStored() {
  if (frozen || typeof window === "undefined") return false;
  const stored = storedSave();
  if (!stored) {
    if (wrote && !removed && nothingStored()) {
      removed = true;
      handedOn += 1;
      markOutOfDate();
    }
    return false;
  }
  if (isNewerSave(stored)) {
    freezeSave();
    return false;
  }
  const clean = sanitizeSave(stored);
  if (JSON.stringify(clean) === JSON.stringify(state)) return false;
  const same = clean.device === state.device && clean.owner === state.owner;
  // Storage refused this tab's last write, so what is there is this tab's own older passport, not another tab's doing:
  // this visit's is kept ("still counts for this visit").
  if (!same && unsaved) return false;
  if (!same) handedOn += 1;
  state = same ? mergeSaves(state, clean) : clean;
  return true;
}

// Whether the save's key is truly absent (not unreadable, and not there but damaged).
function nothingStored() {
  try {
    return window.localStorage.getItem(SAVE_KEY) === null;
  } catch {
    return false;
  }
}

// Purchases an overspend has made free are recorded once (src/economy/wallet.js), so the balance never drops when the
// player earns more.
function settleOverspend(save) {
  const { toForgive } = wallet(save);
  return toForgive.length ? sanitizeSave(withForgiven(save, toForgive), save.device) : save;
}

function storedSave() {
  try {
    const text = window.localStorage.getItem(SAVE_KEY);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function fresh() {
  const save = emptySave(newDeviceId());
  save.name = startingName(save.device);
  return save;
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  // Private browsing or corrupt data: start a new passport.
  const saved = storedSave();
  if (isNewerSave(saved)) freezeSave();
  state = saved ? sanitizeSave(saved) : fresh();
  if (!state.name) state = { ...state, name: startingName(state.device) };
  state = adoptSettingsCitizen(saved, state);
  write();
  mirrorCitizen();
  // Another tab saving: a newer build stops this one at once; the same build's save is taken in.
  try {
    window.addEventListener("storage", (event) => {
      if (event.key !== SAVE_KEY || !event.newValue) return;
      try {
        if (isNewerSave(JSON.parse(event.newValue))) freezeSave();
        else if (takeInStored()) {
          mirrorCitizen();
          tell();
        }
      } catch {
        // Not a save.
      }
    });
  } catch {
    // No window events here.
  }
}

// Before format 8 the chosen citizen lived in this browser's settings only, so each browser (and the Base44 preview,
// which is another browser as far as storage goes) kept its own. A save stored before then takes that browser's choice
// once, dated at the very start of time (1), so a choice made anywhere since, on any device, wins the merge. A save that
// already has the field (even empty: a fresh passport after signing out) never takes it: the settings follow the save.
// Only a passport someone has played or signed in with takes it: older builds kept the setting through a sign-out, so
// the unplayed guest passport left behind would otherwise hand the last player's citizen to whoever signs in next.
function adoptSettingsCitizen(saved, save) {
  if (!saved || typeof saved !== "object" || "citizen_at" in saved || save.citizen) return save;
  if (!save.owner && !hasProgress(save)) return save;
  const chosen = getSettings().citizen;
  return chosen ? withCitizen(save, chosen, 1) : save;
}

// The settings' `citizen` is a copy of the save's, for the screens and engines that read it there. The save decides.
function mirrorCitizen() {
  if (typeof window === "undefined" || state === SSR_SAVE) return;
  if (getSettings().citizen !== state.citizen) setCitizenSetting(state.citizen);
}

// The player chooses a citizen (the papers, Puttington's applicants). Kept in the save, so it goes to the account and
// every other device; the settings' copy follows.
export function chooseCitizen(id) {
  return updateSave((save) => withCitizen(save, id));
}

function write() {
  if (frozen || removed) return;
  // Another tab may have saved from a newer build since this one loaded.
  if (isNewerSave(storedSave())) {
    freezeSave();
    return;
  }
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    wrote = true;
    unsaved = false;
  } catch {
    // Not saved (storage full or blocked): still counts for this visit.
    unsaved = true;
  }
}

function subscribe(listener) {
  listeners.add(listener);
  if (!loaded) {
    ensureLoaded();
    queueMicrotask(tell);
  }
  return () => listeners.delete(listener);
}

// Each listener on its own: one that throws (an optional layer reading a record it cannot understand) must never
// stop the others, the account's sync among them, or reach the golf that saved.
function each(set, ...args) {
  for (const fn of [...set]) {
    try {
      fn(...args);
    } catch (error) {
      console.warn("[save] a listener failed", error);
    }
  }
}
function tell() {
  each(listeners);
}

function publish(changed) {
  write();
  mirrorCitizen();
  tell();
  if (changed) each(changeListeners, state);
}

export function getSave() {
  ensureLoaded();
  return state;
}

// The save as it is stored now: what another tab of this device has saved is taken in first. For a caller about to
// work something out from the save and keep the answer (a finished round), where `getSave` alone would hand back what
// this tab last saw: a tab that slept through another tab's write has missed its storage event.
export function refreshSave() {
  ensureLoaded();
  if (takeInStored()) {
    mirrorCitizen();
    tell();
  }
  return state;
}

// Change the save: `change` gets the current save and returns the next one. The save it gets is the stored one (what
// another tab saved is taken in first), so build the next save from it and never from a copy read earlier.
export function updateSave(change) {
  ensureLoaded();
  if (frozen) return state;
  const tookIn = takeInStored();
  if (frozen) return state;
  const raw = change(state);
  if (isNewerSave(raw)) {
    freezeSave();
    return state;
  }
  const next = settleOverspend(sanitizeSave(raw, state.device));
  if (tookIn && JSON.stringify(next) === JSON.stringify(state)) {
    publish(false);
    return state;
  }
  if (JSON.stringify(next) === JSON.stringify(state)) return state;
  state = next;
  publish(true);
  if (hasProgress(state)) askToKeepStorage();
  return state;
}

// Fold in another copy of this player's save (their account's, or a passport file).
// `unless(save)`: asked of the save as it is stored at that moment; true leaves it exactly as it is.
export function mergeIntoSave(other, unless) {
  ensureLoaded();
  if (isNewerSave(other)) freezeSave();
  return updateSave((save) => (unless?.(save) ? save : mergeSaves(save, other)));
}

// Replace the save outright: used when the account copy belongs to a different player than this device's
// (`fromAccount`), and to start over. Not announced as a change: nothing new to send.
export function replaceSave(next) {
  ensureLoaded();
  if (isNewerSave(next)) freezeSave();
  if (frozen) return state;
  state = sanitizeSave(next, newDeviceId());
  if (!state.name) state = { ...state, name: startingName(state.device) };
  publish(false);
  return state;
}

// A new, empty guest passport on a new device id: after signing out, or deleting the player's data.
export function resetSave() {
  return replaceSave(fresh());
}

// Why this page must be loaded again before play goes on, or "" when it need not be (src/components/game/
// NewerSaveNotice.jsx): "newer" when a newer build's save was found and this visit has stopped writing, "elsewhere"
// when another tab changed whose passport this device holds.
export function usePageStopped() {
  return useSyncExternalStore(
    (fn) => {
      frozenListeners.add(fn);
      return () => frozenListeners.delete(fn);
    },
    () => (frozen ? "newer" : outOfDate ? "elsewhere" : ""),
    () => ""
  );
}

// Every change to the save, this tab's or another tab's taken in, for code outside React (an optional layer's record).
export function subscribeSave(listener) {
  return subscribe(listener);
}

export function onSaveChange(listener) {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

export function useSave() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SSR_SAVE
  );
}

// Whether the store has read this device's save yet (false during the server render and hydration).
export function useSaveLoaded() {
  return useSave() !== SSR_SAVE;
}

// Ask the browser not to clear the game's storage when space runs low. Chrome and Safari decide on their own
// from how much the site is used; Firefox asks the player. Asked once per visit, once there is progress.
let askedToKeep = false;
function askToKeepStorage() {
  if (askedToKeep || typeof navigator === "undefined" || !navigator.storage?.persist) return;
  askedToKeep = true;
  navigator.storage
    .persisted()
    .then((already) => already || navigator.storage.persist())
    .catch(() => {
      // Best effort.
    });
}
