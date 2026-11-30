import { useSyncExternalStore } from "react";
import { getSave, subscribeSave, updateSave } from "@/lib/player-store";
import { MINISTRY_FORMAT, OPT_IN, emptyMinistry, isCurrentMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";

// The layer's record, kept in the player's save (`save.ministry`; its shape and its rules for cleaning and joining are
// src/lib/ministry-record.js): the player's answer, the day the invitation's letter arrived, the Ledger, the quests
// begun, and the letters. Being in the save, it goes wherever the save goes: to the account and back, between a
// player's devices, into a passport file; it is cleared on sign-out and by "Delete my data" with the rest of the save,
// and an older copy of the game will not write over it (the save's format guard).
//
// Reads come from the save store (src/lib/player-store.js), which already takes in another tab's writes; every write
// goes through `updateSave`, reading the latest save first and changing that, so two tabs never write over each other.
// Nothing is written until the layer changes something (the record is absent from a save until then), and a record
// this copy of the game cannot read is never written.

// Where the record was kept before it moved into the save (2026-11-10). Read once on start, taken into the save, and
// removed (`takeInDeviceStore`). Still registered in src/lib/device-stores.js, so sign-out and delete clear it.
export const MINISTRY_KEY = "puttlandia_ministry_v1";

export const STATE_FORMAT = MINISTRY_FORMAT;
export { OPT_IN };
export const emptyState = emptyMinistry;
export const sanitizeState = sanitizeMinistry;
export const isCurrent = isCurrentMinistry;

const NONE = Object.freeze(emptyMinistry());
let memo = { raw: undefined, state: NONE };

// The record as the save has it now (a fresh one, never written, until the layer first changes something). A record
// from a newer format is kept in the save untouched (ministry-record.js) but never read here: this copy plays nothing
// from it, so none of its readers meets a shape it does not know.
export function getState() {
  const raw = getSave()?.ministry;
  if (raw === memo.raw) return memo.state;
  memo = { raw, state: raw && isCurrentMinistry(raw) ? raw : NONE };
  return memo.state;
}

// Change the record: `change` gets the latest one and returns the next (or the same one for no change).
export function updateState(change) {
  updateSave((save) => {
    const current = save.ministry || emptyMinistry();
    if (!isCurrentMinistry(current)) return save;
    const next = change(current);
    if (!next || next === current) return save;
    return { ...save, ministry: next };
  });
  return getState();
}

// Every change to the save (this tab's, or another tab's taken in) may be a change to the record.
export function subscribeState(listener) {
  return subscribeSave(listener);
}

export function useMinistryState() {
  return useSyncExternalStore(subscribeSave, getState, () => NONE);
}

// The record a tester kept in this device's own store before it moved into the save: joined into the save once, then
// the old key removed. Returns whether there was one.
export function takeInDeviceStore(storage = typeof window !== "undefined" ? window.localStorage : null) {
  let text = null;
  try {
    text = storage?.getItem(MINISTRY_KEY) ?? null;
  } catch {
    return false;
  }
  if (!text) return false;
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    updateSave((save) => ({ ...save, ministry: mergeMinistry(save.ministry ?? null, sanitizeMinistry(parsed)) }));
  }
  // Removed only once the save holds it (a save that cannot be written keeps the old key for next time).
  if (!parsed || getSave()?.ministry) {
    try {
      storage.removeItem(MINISTRY_KEY);
    } catch {
      // Left for next time.
    }
  }
  return true;
}
