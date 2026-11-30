// Which green a place stands at, by its id alone. PURE and without imports, so the map's ground
// (src/game/overworld-ground.js, which build scripts load without the "@/" alias) and the RPG layer can both ask it;
// src/lib/world.js re-exports it with the rest of the register.
//
// A province's six places share its three greens (version 4, owner 2026-11-24: "two holes per green"): place i and
// place i + 3 stand at green i, and the map knows each green by its front place's id (`<province>:0` to `:2`). The
// championship (`<province>:boss`) has a green of its own.

// Greens a province has on the map: three, each holding two places (`greenOf`).
export const GREENS_PER_PROVINCE = 3;
// The green a place stands at: its own for the front three, the one it shares for the back three.
export const greenOf = (index) => index % GREENS_PER_PROVINCE;

// The id the map knows a place's green by: a back place's (`<province>:3` to `:5`) is its front place's; any other
// id comes back as it is (a front place, a championship, anything that is not a place's).
export function greenIdOf(poiId) {
  const id = String(poiId ?? "");
  const cut = id.lastIndexOf(":");
  if (cut <= 0) return poiId;
  const tail = id.slice(cut + 1);
  if (!/^[0-9]{1,2}$/.test(tail)) return poiId;
  const index = Number(tail);
  return index < GREENS_PER_PROVINCE ? poiId : `${id.slice(0, cut)}:${greenOf(index)}`;
}

// Whether two places stand at the same green (a front place and its back place, or one place and itself).
export const atSameGreen = (a, b) => typeof a === "string" && typeof b === "string" && greenIdOf(a) === greenIdOf(b);
