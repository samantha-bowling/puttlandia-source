// Every thing that can be held, worn, bought or given, one entry each, looked up by id (docs/economy.md, section 4).
// It extends ALL_COSMETICS: every cosmetic there is, by the same id. Shop pieces join it from the collections
// (src/economy/collections.js) when the shop engine is built. Ids are append-only: they are stored on devices.

import { ALL_COSMETICS } from "@/lib/cosmetics";
import { allShopPieces, homeFixedPieces } from "@/economy/shop";
import { MINISTRY_ITEMS } from "@/economy/ministry-items";

const CATEGORY_KIND = { ball_skin: "ball_skin", trail: "trail", celebration: "celebration" };

function fromCosmetic(item) {
  return Object.freeze({ ...item, kind: CATEGORY_KIND[item.category] || item.category, source: item.champion ? "championship" : "earned" });
}

// Shop pieces are bought; their category is their kind, so the wardrobe and the 3D ball read them like any cosmetic.
const fromShop = (piece) => Object.freeze({ ...piece, category: piece.kind, source: "shop" });

// The Home & Garden counter's standing stock (2026-11-22) sits with the shop's pieces; Ministry Permits' things come last,
// so every earlier id keeps its place.
export const CATALOGUE = Object.freeze([...ALL_COSMETICS.map(fromCosmetic), ...allShopPieces().map(fromShop), ...homeFixedPieces().map(fromShop), ...MINISTRY_ITEMS]);

const BY_ID = new Map(CATALOGUE.map((item) => [item.id, item]));

export function catalogueItem(id) {
  return BY_ID.get(id) || null;
}
