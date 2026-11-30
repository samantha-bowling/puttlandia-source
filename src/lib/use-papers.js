import { useMemo } from "react";
import { useSave } from "@/lib/player-store";
import { papersOf } from "@/lib/papers";

// The sets of survey papers this player holds, kept current with the save: for worldState's `papers` option on every
// screen that draws the map's gates (src/lib/papers.js).
export function usePapers() {
  const save = useSave();
  return useMemo(() => papersOf(save), [save]);
}
