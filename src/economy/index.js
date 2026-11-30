// The economy: one system for the whole game (docs/economy.md). Pure data and arithmetic: no three.js, no React, no
// network, no storage of its own.

export { ECONOMY_CONFIG, SHOP_OPENS, STAGE_2_OPENS, shopIsOpen, stageOn } from "@/economy/config";
export { COINS, CURRENCIES } from "@/economy/currencies";
export { KINDS, kindOf } from "@/economy/kinds";
export { PRICES, floorOf, priceOf } from "@/economy/prices";
export { CLAIM_SOURCES, DAILY_SOURCES, FLAT_MODES, coinsForResult, mostOneHolePays } from "@/economy/sources";
export { CATALOGUE, catalogueItem } from "@/economy/catalogue";
export { LARGEST_EVENT_MULTIPLIER, MOST_ONE_CLAIM, claimedCoins, golfCoins, ownsPurchase, spentPerDevice, wallet } from "@/economy/wallet";
export { STAGE_ON_SALE, allShopPieces, homeFixedPieces, shopPiece, stockOn } from "@/economy/shop";
export { RECIPE, addMonths, dealCollection, returnsFor } from "@/economy/dealer";
export { colourDistance, looksAlike, looksLikeWon } from "@/economy/looks";
