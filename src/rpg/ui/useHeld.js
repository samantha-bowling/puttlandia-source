import { getSave, useSave } from "@/lib/player-store";
import { papersOf } from "@/lib/papers";
import { useMemo } from "react";
import { worldState } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";
import { heldAccessories } from "@/rpg/companions/accessories";
import { progressOf } from "@/rpg/progress";
import { provincesOf } from "@/rpg/provinces";
import { boughtAccessories } from "@/rpg/home-shop";

// The provinces for Standing (their stars) and their colours (a Freedom scarf's): milestone 3's shared reading of the
// map's own data (src/rpg/provinces/index.js).
export function useProvinces() {
  const world = useWorldProgress();
  return useMemo(() => {
    try {
      return provincesOf(worldState(world, { papers: papersOf(getSave()) }));
    } catch {
      return [];
    }
  }, [world]);
}

// The player's progress with Standing in, and the accessories they hold (milestone 6, step 6.15): the earned ones, and
// those bought at the Pro Shop's Home & Garden counter (src/rpg/home-shop.js).
export function useHeld(state) {
  const provinces = useProvinces();
  const save = useSave();
  return useMemo(() => {
    const progress = progressOf(state, { provinces });
    return { progress, held: [...heldAccessories(progress, provinces), ...boughtAccessories(save)] };
  }, [state, provinces, save]);
}
