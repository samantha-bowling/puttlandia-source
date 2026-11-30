// Lending a companion's accessory to a vegetable (the Produce Show, phase 4b; docs/design/produce-show.md 2.5). PURE.
//
// The garden spot keeps only the accessory's held id (`dress: { id, at }`, src/game/home-layout.js); what is drawn comes
// from what the player holds now (src/rpg/ui/useHeld.js), so an accessory no longer held is simply not drawn. Lending
// costs nothing and uses nothing up: the same accessory may be on a companion and a vegetable at once.
import { WEAR_KIND } from "@/game/crop-dress";

// Only the ones that sit on top of something or in front of it: hats, a bow, a bow tie.
export const canLend = (held) => Boolean(held && WEAR_KIND[held.accessory]);
export const lendable = (held = []) => held.filter(canLend);

// What a spot is wearing, to draw: { accessory, colours } or null.
export function dressOf(entry, held = []) {
  const id = entry?.dress?.id;
  if (!id) return null;
  const thing = held.find((h) => h.id === id);
  return canLend(thing) ? { accessory: thing.accessory, colours: Array.isArray(thing.colours) ? thing.colours.slice(0, 2) : [] } : null;
}
