import { useSyncExternalStore } from "react";

// The player's own view of the world: an optional layer may change how a place looks for this player, before its
// engine is made (Ministry Permits hides Pink-Beak Atoll's flamingo float while it is missing, step 2.9). A filter
// takes a district and returns it, or a copy with less in it; one that throws is skipped. `refreshWorldView()` says
// the view changed, so a screen asks again (a district already on screen keeps what it drew until it is next made).

const filters = new Map();
const listeners = new Set();
let version = 0;

export function setWorldView(source, filter) {
  if (typeof filter === "function") filters.set(source, filter);
  else filters.delete(source);
  refreshWorldView();
  return () => {
    if (filters.get(source) === filter) {
      filters.delete(source);
      refreshWorldView();
    }
  };
}

export function refreshWorldView() {
  version += 1;
  for (const listener of listeners) listener();
}

export function viewDistrict(district) {
  let view = district;
  if (!view) return view;
  for (const filter of filters.values()) {
    try {
      const next = filter(view);
      if (next && typeof next === "object" && next.id === view.id) view = next;
    } catch {
      // A layer's mistake never stops a place being drawn.
    }
  }
  return view;
}

// A number that changes whenever the view might have, for a screen's memo.
export function useWorldViewVersion() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
    () => 0
  );
}
