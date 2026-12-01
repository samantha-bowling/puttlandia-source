// The shop's pedestal as a model (owner, 2026-12-01): Polyfork's Golden Apple on a Pedestal with its apple taken off,
// lilac marble and gold trim, and a velvet cushion chosen for the prize on it (src/lib/cushion.js). The Pro Shop's grand
// prize and its ball pages, and the Home & Garden centrepiece. The drawn pedestal (Pedestal in shop/parts.jsx) stands in
// until it arrives, and for good if it cannot. PURE.
import { cushionFor } from "@/lib/cushion";
import { ROUND_NECK } from "@/game/wear-kinds";

export const STAND_ASSET = "golden-apple-on-a-4d77f1";
// The model's own part that is taken off.
export const STAND_APPLE = "apple";
export const STAND_LOOK = Object.freeze({ order: "doric", pedestalHeight: 0.55, paint: 0, marble: "#E5DCFF", moulding: "#E5B93A" });

export function standParams(colors) {
  return { ...STAND_LOOK, cushion: cushionFor(colors).hex };
}

const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

// A ball's colours: the two its skin is drawn from (src/game/ball-skin.js).
export function ballColors(item = {}) {
  return [item.color, item.emissive].filter(isHex);
}

// A Home & Garden piece's colours: an accessory's own two, else the colour the shop lists it in.
export function pieceColors(piece = {}) {
  if (Array.isArray(piece.colors) && piece.colors.some(isHex)) return piece.colors.filter(isHex);
  return isHex(piece.color) ? [piece.color] : [];
}

// A neck piece (a bandana, a collar) is laid down on the cushion, not stood on its point as it hangs on a neck.
export const liesFlat = (params) => ROUND_NECK.has(params?.kind);
