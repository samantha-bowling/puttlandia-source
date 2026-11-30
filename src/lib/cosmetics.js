// Every cosmetic there is: the catalogue in src/lib/game-data/cosmetics.js, and the championship ball of every province
// approved since launch, from the kit dealt at its approval (src/lib/province-kit.js). Screens that look a
// cosmetic up by id use this list, so a new province's ball is worn and shown like any other.
import { COSMETICS_CATALOG } from "@/lib/game-data/cosmetics";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { EXTRA_PALETTES, cleanKit, kitBallName, kitBallPattern } from "@/lib/province-kit";
import { EXTRAS } from "@/lib/world-register";
import { allShopPieces } from "@/economy/shop";
import { BALL_PRIZES, SHOW_PRIZES, STORY_PRIZES } from "@/economy/prizes";

function extraBalls(extras) {
  const out = [];
  extras.forEach((entry, i) => {
    const deal = cleanKit(entry.deal);
    if (!deal) return;
    const palette = EXTRA_PALETTES[i % EXTRA_PALETTES.length];
    const where = String(entry.name || entry.title || "a new province").replace(/\s+terrain$/i, "").slice(0, 40);
    out.push({
      id: `ball-x-${entry.assetId}`,
      category: "ball_skin",
      name: kitBallName(deal),
      rarity: "champion",
      color: palette.accentColor,
      emissive: palette.wallColor,
      pattern: kitBallPattern(deal),
      unlockHint: `Win the championship in ${where}`,
      champion: true,
    });
  });
  return out;
}

// A cosmetic a stamp gives is earned however that stamp is, so its hint is the stamp's: the two can never say
// different things.
function withHint(item) {
  const stamp = ACHIEVEMENT_RULES.find((rule) => rule.rewardCosmeticId === item.id);
  return stamp ? { ...item, unlockHint: stamp.lockedHint } : item;
}

export const ALL_COSMETICS = Object.freeze([...COSMETICS_CATALOG.map(withHint), ...extraBalls(EXTRAS)]);

// Pieces bought at the Pro Shop (src/economy/collections.js), shaped as cosmetics: worn like any other, but kept out of
// ALL_COSMETICS so the wardrobe shows only the ones a player has redeemed. Cheers (`celebration`) and Ace Parties are
// worn from stage 2; paint is the car's (src/lib/garage.js).
const WORN_KINDS = new Set(["ball_skin", "trail", "celebration", "ace_party"]);
export const SHOP_COSMETICS = Object.freeze(
  allShopPieces()
    .filter((piece) => WORN_KINDS.has(piece.kind))
    .map((piece) => Object.freeze({ ...piece, category: piece.kind, rarity: "shop", shop: true }))
);

// A cosmetic by id, from everything a player can wear: earned, won or bought.
export function cosmeticById(id) {
  return ALL_COSMETICS.find((item) => item.id === id) || SHOP_COSMETICS.find((item) => item.id === id) || null;
}

export { extraBalls };

// The Pro Shop's paints (src/economy/collections.js), for the Garage's Finish tab and the car: a paint is the car's, not
// a cosmetic the wardrobe shows.
export const SHOP_PAINTS = Object.freeze(allShopPieces().filter((piece) => piece.kind === "paint"));

export function paintById(id) {
  return (id && SHOP_PAINTS.find((piece) => piece.id === id)) || null;
}

// Its decals and trims (from FINISH_OPENS, src/economy/config.js): each piece carries a `design` from the vetted set
// (src/economy/finish.js), which is what the car draws.
// The car show's prize decals (src/economy/prizes.js) come after the shop's: won, never sold, worn the same way.
// The lost balls' pieces (BALL_PRIZES, same file) after them, decals and trims alike.
// The story's pieces (STORY_PRIZES: Volume Two's Marshal) last.
export const SHOP_DECALS = Object.freeze([...allShopPieces().filter((piece) => piece.kind === "decal"), ...SHOW_PRIZES, ...BALL_PRIZES.filter((piece) => piece.kind === "decal"), ...STORY_PRIZES]);
export const SHOP_TRIMS = Object.freeze([...allShopPieces().filter((piece) => piece.kind === "trim"), ...BALL_PRIZES.filter((piece) => piece.kind === "trim")]);

export function decalById(id) {
  return (id && SHOP_DECALS.find((piece) => piece.id === id)) || null;
}

export function trimById(id) {
  return (id && SHOP_TRIMS.find((piece) => piece.id === id)) || null;
}
