import { useMemo } from "react";
import { papersOf } from "@/lib/papers";
import { useSave } from "@/lib/player-store";
import { worldState } from "@/lib/world";
import { provincesOf } from "@/rpg/provinces/index";
import { useWorldExtras } from "@/lib/world-register";
import { useWorldProgress } from "@/lib/world-store";

// The world as the map sees it, for the layer's screens: the player's progress, the survey papers they hold, and the
// monthly provinces (extras), on one reading of the date per visit, so the passport, the almanac and Standing never
// disagree with the map about which gate a set opened or which provinces there are.
const VISIT = new Date();

export function useLayerWorld() {
  const progress = useWorldProgress();
  const save = useSave();
  const { extras } = useWorldExtras();
  const papers = papersOf(save);
  return useMemo(() => worldState(progress, { now: VISIT, extras, papers }), [progress, extras, papers]);
}

// The provinces as Standing reads them (src/rpg/provinces/index.js provincesOf), under their short names.
export function useLayerProvinces() {
  const world = useLayerWorld();
  return useMemo(() => provincesOf({ all: (world.all || []).map((p) => ({ ...p, name: p.shortName || p.name })) }), [world]);
}
