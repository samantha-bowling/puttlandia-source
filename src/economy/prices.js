// Every way to spend, as rows: a price by kind and tier (docs/economy.md, sections 7 and 11.6). The engine never sets a
// price; a piece is priced by its kind's row. Each kind's floor is never raised: the wallet counts a purchase at no
// less than it (section 6.2), so a tampered price of 0 still costs the floor.
import { FINISHED_PRICE, isSurface } from "@/economy/home-garden";

export const PRICES = Object.freeze({
  ball_skin: Object.freeze({ penny: 100, typical: 1000, grand: 5000, floor: 100 }),
  trail: Object.freeze({ penny: 150, typical: 1000, grand: 5000, floor: 100 }),
  celebration: Object.freeze({ typical: 1000, grand: 5000, floor: 100 }),
  ace_party: Object.freeze({ penny: 150, typical: 1000, grand: 5000, floor: 100 }),
  paint: Object.freeze({ penny: 100, typical: 2000, grand: 5000, floor: 100 }),
  // Decals and trims: the permanent shelf's Pinstripe and Whitewalls at the penny tier (owner, 2026-11-14).
  decal: Object.freeze({ penny: 150, typical: 1000, floor: 100 }),
  trim: Object.freeze({ penny: 150, typical: 1000, floor: 100 }),
  builder_piece: Object.freeze({ typical: 500, floor: 100 }),
  // Ministry Permits' permits (owner, 2026-11-14): comfort tools, so near the penny end; the floor is the price, so a
  // tampered purchase still costs what the window asked.
  permit: Object.freeze({ typical: 300, grand: 500, floor: 300 }),
  // The parts bench (docs/design/m3a-ground.md 3.4): level 2 of a stat 800 coins (and 4 parts), level 3 2,500 (and 8).
  // A few days of deliveries for a level 2; two to three weeks for all three at level 3.
  carstat: Object.freeze({ typical: 800, grand: 2500, floor: 800 }),
  // The Pro Shop's Home & Garden counter (owner, 2026-11-22; docs/design/home-garden-counter.md, decisions 1 and 4), on
  // golf's scale and never under the shop's floor of 100. The month's furnishing is golf's typical piece; the season's
  // stock is priced by size: a lamp, a watering can or a gnome `small`, a bench, a parasol, string lanterns or a birdbath
  // `everyday`, a bistro set or a hammock `large`, the pedestal's `centrepiece`.
  furnishing: Object.freeze({ small: 300, everyday: 500, typical: 1000, large: 1000, centrepiece: 2500, floor: 100 }),
  // A companion's accessory, priced with the permits (decision 1): its floor is its price, as theirs is.
  accessory: Object.freeze({ typical: 300, floor: 300 }),
  // A seed packet is one seed (decision 6), the month's varieties and the rack's everyday plants alike.
  // A Ministry Surprise (2026-11-23): one seed, the season's plants in any colour, two of them only from a Surprise.
  seed: Object.freeze({ typical: 100, surprise: 150, floor: 100 }),
  // A garden tonic (the Produce Show, phase 4c): a little under a seed, as it changes a seed's plant.
  tonic: Object.freeze({ typical: 75, floor: 75 }),
});

export function priceOf(kind, tier) {
  const row = PRICES[kind];
  if (!row) return null;
  return Number.isFinite(row[tier]) ? row[tier] : null;
}

// A piece's own price: its kind and tier's, and half as much again for a finished Home & Garden piece (owner,
// 2026-11-23; `surface`, src/economy/home-garden.js). The one place a shown and a charged price both come from.
export function priceOfPiece(piece) {
  const price = piece ? priceOf(piece.kind, piece.tier) : null;
  if (!Number.isFinite(price)) return null;
  return isSurface(piece.surface) ? Math.round(price * FINISHED_PRICE) : price;
}

export function floorOf(kind) {
  return PRICES[kind]?.floor ?? 100;
}
