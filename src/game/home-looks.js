// A bought furnishing's look in the garden (docs/design/home-garden-counter.md, phase 3): the shop piece a placement's
// `look` names, read from the Catalogue, drawn as the counter drew it (homePreview): its HOME_PIECES piece's model in the
// colourway or tinted part it sold in, and its finish. PURE.

import { HOME_PIECES } from "@/game/home-layout";
import { homePreview } from "@/game/home-preview";
import { catalogueItem } from "@/economy/catalogue";

// { piece, name, params, surface? } for a furnishing the Catalogue knows whose piece is `piece` (when given), or null.
export function lookOf(look, piece = null) {
  const item = catalogueItem(look);
  if (item?.kind !== "furnishing" || !HOME_PIECES[item.base] || (piece && item.base !== piece)) return null;
  const view = homePreview(item);
  if (view?.kind !== "model") return null;
  return { piece: item.base, name: item.name, params: view.params, ...(view.surface ? { surface: view.surface } : {}) };
}

// A placement's model knobs and finish: its look's, or its piece's own.
export function placementLook(placement) {
  const look = placement?.look ? lookOf(placement.look, placement.piece) : null;
  return look ? { params: look.params, surface: look.surface || null } : { params: null, surface: null };
}
