import { useSyncExternalStore } from "react";
import { WEAR } from "@/game/wear";

// What the player's own citizen wears (src/game/wear.js): an optional layer may say (Ministry Permits' satchel, once
// Volume One is filed). A source returns a list of names; one that throws is skipped, and a name the game cannot draw
// is dropped. `refreshCitizenWear()` says it changed. With no layer, the citizen wears nothing extra.

const sources = new Map();
const listeners = new Set();
let version = 0;
let cached = { version: -1, list: [] };

export function setCitizenWear(source, give) {
  if (typeof give === "function") sources.set(source, give);
  else sources.delete(source);
  refreshCitizenWear();
  return () => {
    if (sources.get(source) === give) {
      sources.delete(source);
      refreshCitizenWear();
    }
  };
}

export function refreshCitizenWear() {
  version += 1;
  for (const listener of listeners) listener();
}

// The names, sorted, one of each. The same list object until something changes, so a screen can memo on it.
export function citizenWear() {
  if (cached.version === version) return cached.list;
  const names = new Set();
  for (const give of sources.values()) {
    try {
      const list = give();
      if (Array.isArray(list)) for (const name of list) if (WEAR.includes(name)) names.add(name);
    } catch {
      // A layer's mistake never stops the citizen being drawn.
    }
  }
  cached = { version, list: Object.freeze([...names].sort()) };
  return cached.list;
}

// The citizen spec with what they wear: the same object back when they wear nothing extra.
const WORN = new WeakMap();
export function withWear(spec, wear) {
  if (!spec || !wear?.length) return spec;
  const key = wear.join(",");
  const known = WORN.get(spec);
  if (known?.key === key) return known.spec;
  const worn = { ...spec, wear };
  WORN.set(spec, { key, spec: worn });
  return worn;
}

export function useCitizenWear() {
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
    () => 0
  );
  return citizenWear();
}
