import { useSyncExternalStore } from "react";

// A visit to a scene under way at a business (mobile sweep #3; not scene-hold.js, which pauses the 3D behind a
// moment): an optional layer's scene card holds its place from the player's first "Go on" until the visit's last
// beat, so the business keeps its scene slot filled while a reply plays after the step has moved on. (Close no longer
// stands aside while it runs: owner, 2026-11-20, decision 4.) Memory only: nothing is stored, and a dialog closed by
// Escape or the scrim lets go as the card unmounts.
//
//   holdVisit(slot)     a card holds the scene slot it plays in ("business.scene.town.records"); returns the release
//   visitSlots()        the slot names held now, for the layer that fills them
//   useVisitRunning()   whether a visit is under way among the holds named from a prefix ("spot.": a story place's)
//   subscribeVisits(fn) told when a hold starts or ends
//   parkVisit(slot, progress, release)   a card taken down mid-visit by its dialog being redrawn (a window crossing to a
//                       computer's width and back, an iPad turned) leaves where it was and its hold for a moment
//   peekParked(slot), takeParked(slot)   the card drawn again in the new dialog reads that, and takes the hold back, so
//                       the scene carries on where it was instead of starting over (the merged tracks' review, E)

const holds = new Map();
const listeners = new Set();
let names = Object.freeze([]);

function changed() {
  names = Object.freeze([...new Set(holds.values())].sort());
  for (const listener of [...listeners]) listener();
}

export function holdVisit(slot) {
  const token = {};
  holds.set(token, String(slot || ""));
  changed();
  return () => {
    if (holds.delete(token)) changed();
  };
}

export const visitSlots = () => names;

export function subscribeVisits(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Whether a visit is under way among the holds named from `prefix`: by default a business's counter; "spot." for the
// story places' cards.
export function useVisitRunning(prefix = "business.scene.") {
  return useSyncExternalStore(subscribeVisits, () => names.some((name) => name.startsWith(prefix)), () => false);
}

// --- A card redrawn mid-visit ---
// How long a parked visit waits to be taken back: the same commit and the portal's own redraw take a frame or two. A
// dialog closed and opened again within it (Escape, then Enter on the sign at once) carries on where it was, which is
// harmless; any later opening starts the scene over.
export const PARK_GRACE_MS = 400;
const parked = new Map();

export function parkVisit(slot, progress, release, grace = PARK_GRACE_MS) {
  const name = String(slot || "");
  const before = parked.get(name);
  if (before) {
    clearTimeout(before.timer);
    if (before.release !== release) before.release?.();
  }
  const timer = setTimeout(() => {
    if (parked.get(name)?.timer !== timer) return;
    parked.delete(name);
    release?.();
  }, grace);
  parked.set(name, { progress, release, timer });
}

// What a parked visit left (for a card's first render; reads only).
export const peekParked = (slot) => parked.get(String(slot || ""))?.progress ?? null;

// The parked visit, taken back: its progress and its hold's release (the hold is not let go), or null.
export function takeParked(slot) {
  const name = String(slot || "");
  const entry = parked.get(name);
  if (!entry) return null;
  clearTimeout(entry.timer);
  parked.delete(name);
  return { progress: entry.progress, release: entry.release };
}
