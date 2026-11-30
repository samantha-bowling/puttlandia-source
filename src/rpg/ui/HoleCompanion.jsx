import { useEffect, useMemo, useRef } from "react";
import { soundFX } from "@/lib/sound";
import { flourishOf, paradeCompanion, teeCompanion } from "@/rpg/companions/care";
import { BOND_STEPS } from "@/rpg/companions/pool";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { bondOf, companionSpec } from "@/rpg/ui/Companion";
import { useHeld } from "@/rpg/ui/useHeld";
import { wornOf } from "@/rpg/companions/accessories";

// The companion on a hole (Ministry Permits milestone 6, step 6.17): the slot "hole.overlay" draws nothing; it asks
// the hole engine, through the round object's `spectator(spec)`, for the companion by the tee (when its switch is
// on) and the one in the ace parade (always, decision 16), and plays its cheer when the hole is holed. Drawing only:
// the hole is the hole's. With no companion, or the layer off, it asks for nothing and the hole is today's.

// The spec for the hole engine (src/game/hole/spectator.js): its model and coat, whether it sits by the tee, and its
// Bond 5 flourish in the parade. PURE.
// `held`: the accessories the player holds (useHeld), so it wears what it wears in the garden.
export function spectatorSpec(state, held = []) {
  if (!isPlaying(state)) return null;
  const entry = paradeCompanion(state);
  const spec = entry && companionSpec(entry);
  if (!spec) return null;
  const atTee = teeCompanion(state)?.id === entry.id;
  const top = bondOf(state.ledger, entry.id).step >= BOND_STEPS.length - 1;
  const worn = wornOf(entry, held);
  return { asset: spec.asset, params: spec.params, size: spec.size, standIn: spec.standIn, atTee, pose: top ? flourishOf(entry.id) : null, ...(worn.length ? { worn } : {}) };
}

export function HoleCompanion({ round }) {
  const state = useMinistryState();
  const { held } = useHeld(state);
  const spec = useMemo(() => spectatorSpec(state, held), [state, held]);
  const key = JSON.stringify(spec);
  const drawn = useRef(false);
  useEffect(() => {
    if (!round?.spectator) return;
    drawn.current = round.spectator(key === "null" ? null : JSON.parse(key));
  }, [round, key]);
  // The layer going (the slot emptied, the flag off): the hole is today's again.
  useEffect(() => () => round?.spectator?.(null), [round]);
  useEffect(() => {
    if (!round?.onEvent || !spec?.atTee) return undefined;
    const asset = spec.asset;
    return round.onEvent("complete", (result) => {
      // Its cheer, only when it is there to be seen (not on the light setting, nor with nowhere to sit).
      if (result && result.finished !== false && (drawn.current || round.spectator(JSON.parse(key)))) soundFX.playCompanion(asset);
    });
  }, [round, spec?.atTee, spec?.asset, key]);
  return null;
}
