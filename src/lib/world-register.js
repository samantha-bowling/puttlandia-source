import { APPROVED_TERRAIN } from "@/lib/approved-terrain";

// Terrain approved since launch, as the map reads it. It comes from the code (src/lib/approved-terrain.js),
// so it is there from the first render, the same for everyone, with no network.
export const EXTRAS = Object.freeze(APPROVED_TERRAIN.map((entry, slotIndex) => Object.freeze({ ...entry, slotIndex })));

export function loadWorldExtras() {
  return Promise.resolve(EXTRAS);
}

export function useWorldExtras() {
  return { extras: EXTRAS, loaded: true };
}
