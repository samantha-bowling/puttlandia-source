// Tiered day pay: "the best of the day, pay only the difference" (docs/design/reconciliation.md, 4.2). PURE.
//
// A tiered payment is a list of [source, coins], worst tier first, where each tier's coins are what it adds on top
// of the tier below. A day's first finish pays every tier up to the one earned; a later finish the same day pays only
// the tiers it adds. Each source is a day claim, written once a day (src/lib/save.js, withDayClaim), so two devices
// never pay a tier twice.
//
// Used by Deliveries' classes (src/rpg/pastimes/deliveries.js) and, later, the car show's rosettes and the customs'
// fee and top-up.

// The tiers from each tier's total pay: tiersFrom(["a", "b"], [150, 200]) is [["a", 150], ["b", 50]].
export function tiersFrom(sources, totals) {
  return Object.freeze(sources.map((source, i) => Object.freeze([source, totals[i] - (i ? totals[i - 1] : 0)])));
}

// The claims to write when a finish earns tier `earned` and the day has already paid up to tier `best` (-1 for
// nothing yet): the tiers between, [source, coins] each. Nothing when the finish is no better, or earned nothing.
export function tierClaims(tiers, best, earned) {
  if (earned == null || earned < 0 || earned <= best) return [];
  return tiers.slice(Math.max(-1, best) + 1, earned + 1).map(([source, coins]) => [source, coins]);
}
