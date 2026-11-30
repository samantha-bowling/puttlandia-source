// The economy's numbers, in one place that imports nothing, so every economy module and the old
// src/lib/game-data/economy.js can read them without importing each other (docs/economy.md, section 4).
// No emoji in this file.

export const ECONOMY_CONFIG = Object.freeze({
  maxStreakFreezes: 2,
  streakWindowHours: 24,
  coinsPerHoleCompletion: 25,
  coinsBonusAce: 75,
  coinsBonusUnderPar: 35,
  coinsDailyFirstPlay: 50,
  // A hole finished again on the same day (docs/economy.md, decision 42).
  coinsReplay: 5,
});

// The day the shop opens (UTC, "YYYY-MM-DD"), set when stage 1 is done (docs/economy.md, decisions 13 and 17). Until then
// nothing a player sees changes, and nothing they earn but two things, both from the first day: built holes and the
// tester pack pay their flat 25, and a hole finished again on the same day pays a token (src/economy/sources.js).
// `null` means not yet.
export const SHOP_OPENS = "2026-11-23";

// Whether the shop is open on a given day key. Pure: the day comes from the caller (src/lib/clock.js).
export function shopIsOpen(day, opens = SHOP_OPENS) {
  return typeof opens === "string" && typeof day === "string" && day >= opens;
}

// The day stage 2 opens (Cheers, Ace Parties and paint on sale; docs/economy.md, section 15): the same day as the shop
// (owner, 2026-11-12, decision 43). Before it nothing of stage 2 is sold or shown to players; `null` would keep it shut.
export const STAGE_2_OPENS = "2026-11-23";

// The day decals and trims (the car's Finish past paint, stage 3's first part) go on sale at the Garage: with the shop and
// stage 2 (owner, 2026-11-14), ahead of the rest of stage 3, whose builder pieces keep stage 3's own day. `null` keeps
// them shut.
export const FINISH_OPENS = "2026-11-23";

export function finishIsOpen(day, opens = FINISH_OPENS) {
  return typeof opens === "string" && typeof day === "string" && day >= opens;
}

// The stage on sale on a day: 1 once the shop is open, 2 from STAGE_2_OPENS.
export function stageOn(day, stage2 = STAGE_2_OPENS) {
  return typeof stage2 === "string" && typeof day === "string" && day >= stage2 ? 2 : 1;
}
