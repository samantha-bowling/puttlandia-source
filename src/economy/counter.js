// The prize counter's rules (docs/economy.md, sections 5 and 12): what can be redeemed on a day, at what price, and why
// not. Pure. The price a ticket shows is `priceFor`, and the price recorded is the same call, so the two never differ.

import { priceOfPiece } from "@/economy/prices";
import { KINDS } from "@/economy/kinds";
import { stockOn } from "@/economy/shop";
import { ownsPurchase, wallet } from "@/economy/wallet";
import { oddSeedProblem } from "@/economy/odd-seeds";

export function priceFor(piece) {
  return piece ? priceOfPiece(piece) : null;
}

// Every piece on sale on a day, once each: the collection, the refresh, the returns, the penny shelf and the Stock
// Room. Only kinds a player can use yet are sold.
export function onSale(stock) {
  if (!stock?.open) return [];
  const seen = new Map();
  const rows = [...(stock.collection?.items || []), ...stock.refresh, ...stock.returns, ...stock.penny, ...stock.stockRoom.flatMap((box) => box.items)];
  for (const piece of rows) if (!seen.has(piece.id) && KINDS[piece.kind]) seen.set(piece.id, piece);
  return [...seen.values()];
}

// Why a piece cannot be redeemed now, or null: "closed", "unknown" (not on sale today), "owned", or "short".
export function redeemProblem(save, id, day, options) {
  const stock = stockOn(day, options);
  if (!stock.open) return "closed";
  const piece = onSale(stock).find((row) => row.id === id);
  const price = priceFor(piece);
  if (!piece || !Number.isFinite(price)) return "unknown";
  if (ownsPurchase(save, id) || save.first_ace?.id === id) return "owned";
  if (wallet(save, undefined, day).balance < price) return "short";
  return null;
}

// The Home & Garden counter (docs/design/home-garden-counter.md, phase 2): every piece it sells on a day, once each:
// the month's new pieces, the season's furnishings, the rack (everyday and the season's), the Ministry Surprise and the
// pieces coming back. Furnishings and seed packets are bought any number of times (format 10's `bought`); an accessory
// is one each, as golf's pieces are.
export function homeOnSale(stock) {
  const home = stock?.home;
  if (!stock?.open || !home) return [];
  const seen = new Map();
  for (const piece of [...home.collection, ...home.season, ...home.rack, ...home.seasonRack, ...(home.surprise ? [home.surprise] : []), ...home.returns, ...(home.tonics || [])]) {
    if (piece && !seen.has(piece.id)) seen.set(piece.id, piece);
  }
  return [...seen.values()];
}

export const isCopyKind = (kind) => kind === "furnishing" || kind === "seed" || kind === "tonic";

// Why a Home & Garden piece cannot be bought now, or null: "closed", "unknown" (not on sale today), "owned" (an
// accessory held), "season" or "champion" (an Odd Seed out of its season, or its festival not won: `oddSeedProblem`,
// given `progress`, the player's world progress), or "short".
export function homeRedeemProblem(save, id, day, { progress = null, ...options } = {}) {
  const stock = stockOn(day, options);
  if (!stock.open) return "closed";
  const piece = homeOnSale(stock).find((row) => row.id === id);
  const price = priceFor(piece);
  if (!piece || !Number.isFinite(price)) return "unknown";
  if (!isCopyKind(piece.kind) && ownsPurchase(save, id)) return "owned";
  const odd = oddSeedProblem(piece, progress, day);
  if (odd) return odd;
  if (wallet(save, undefined, day).balance < price) return "short";
  return null;
}
