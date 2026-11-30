import { useSyncExternalStore } from "react";

// The Welcome Gate as this player sees it (docs/design/m4-volume-one.md 8.3). Everyone sees the spare bicycle by the
// gatehouse, with its sign ("Gone to count something. Back presently."): shared world flavour, on main's map. An
// optional layer may change that for its own player: `spare: false` moves the spare away (Ministry Permits, once the
// Census is filed), `peregrine: true` stands Peregrine and his mended bicycle at the gate (while the finale's gate and
// home are open). With no layer, the gate is as it always is: { spare: true, peregrine: false }.

export const BORDER_DEFAULT = Object.freeze({ spare: true, peregrine: false });

const sources = new Map();
const listeners = new Set();
let version = 0;
let cached = { version: -1, view: BORDER_DEFAULT };

export function setBorderView(source, give) {
  if (typeof give === "function") sources.set(source, give);
  else sources.delete(source);
  refreshBorderView();
  return () => {
    if (sources.get(source) === give) {
      sources.delete(source);
      refreshBorderView();
    }
  };
}

export function refreshBorderView() {
  version += 1;
  for (const listener of listeners) listener();
}

// The view now: a layer may only take the spare away and bring Peregrine in; one that throws is skipped.
export function borderView() {
  if (cached.version === version) return cached.view;
  let spare = true;
  let peregrine = false;
  for (const give of sources.values()) {
    try {
      const view = give() || {};
      if (view.spare === false) spare = false;
      if (view.peregrine === true) peregrine = true;
    } catch {
      // A layer's mistake never changes the gate.
    }
  }
  cached = { version, view: spare && !peregrine ? BORDER_DEFAULT : Object.freeze({ spare, peregrine }) };
  return cached.view;
}

export function useBorderView() {
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
    () => 0
  );
  return borderView();
}
