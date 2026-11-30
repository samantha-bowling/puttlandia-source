import { claimDueOn } from "@/economy/sources";
import { dayKey } from "@/lib/clock";

// Pieces won, never sold (docs/design/m5-pastimes.md 7.10): the car show's prize decals, one a month for First Prize
// or better, each a Puttington sight. Held once the month's First Prize claim is filed (src/lib/save.js `won`), never
// bought, so they are never Catalogue rows and never on a shelf for sale; the Garage hangs them on the decals' rail with
// a pink tag. Data only. APPEND-ONLY: ids are stored on devices.
//
// A month without its own design here gives the two Spare Parts alone (the show says so).
export const SHOW_PRIZES = Object.freeze(
  [
    { month: "2026-11", design: "bandstand", name: "The Bandstand", color: "#FFC533" },
    { month: "2026-12", design: "duck-pond", name: "The Duck Pond", color: "#9CC9E8" },
  ].map((row) => Object.freeze({ ...row, id: `show-prize-${row.month}`, kind: "decal", tier: "prize", stage: 3, source: "show" }))
);

// The month's prize piece, or null.
export function showPrizeFor(month) {
  return SHOW_PRIZES.find((piece) => piece.month === month) || null;
}

// Lost and found (owner, 2026-11-22): pieces for the lost balls returned from the map (src/lib/lost-balls.js; a golden
// one counts five), so balls keep their worth after the kei van. Held as soon as the running total reaches `balls`
// (src/lib/save.js `won`), never bought; the Garage hangs them on their rail with their own tag. A day's full sweep of
// a new player's map is 89, and each province opened adds 14. Data only. APPEND-ONLY: ids are stored on devices, and a
// milestone is never raised (a piece once held stays held).
export const BALL_PRIZES = Object.freeze(
  [
    { balls: 100, kind: "decal", name: "Finders Keepers", motif: "polka-dots", colors: ["#FFFFFF", "#1F1B4D"] },
    { balls: 500, kind: "trim", name: "Ball Hawk Brass", part: "strip", finish: "brass", colors: [] },
    { balls: 1000, kind: "decal", name: "The Golden Find", motif: "stars", colors: ["#FFC533", "#B8860B"] },
  ].map((row) => Object.freeze({ ...row, colors: Object.freeze(row.colors), id: `found-${row.balls}`, color: row.kind === "trim" ? "#E2B84A" : row.colors[0], tier: "prize", stage: 3, source: "balls" }))
);

// The lost-ball pieces held at a running total of `balls`, lowest first; and the next one still to come, or null.
export function ballPrizesAt(balls) {
  const n = Math.max(0, Number(balls) || 0);
  return BALL_PRIZES.filter((piece) => n >= piece.balls);
}
export function nextBallPrize(balls) {
  const n = Math.max(0, Number(balls) || 0);
  return BALL_PRIZES.find((piece) => n < piece.balls) || null;
}

// Pieces the story earns (docs/design/m8-volume-two.md 6.3), never sold: held once the chapter that earns it has paid
// its coins, the claim "quest:<id>" in the save (src/rpg/rewards.js files it when the chapter is done), so the piece
// travels with the account and main needs nothing of the layer to know it. Data only. APPEND-ONLY: ids are stored.
export const STORY_PRIZES = Object.freeze(
  [{ claim: "quest:v2-race", design: "marshal", name: "The Marshal", color: "#FFC533" }].map((row) =>
    Object.freeze({ ...row, id: `story-${row.design}`, kind: "decal", tier: "prize", stage: 3, source: "ministry" })
  )
);

// The story's pieces held, from a save's claims: each only once its claim is due by the reading device's clock
// (`today`), as the wallet counts it (claimDueOn: The Marshal's "quest:v2-race" from Volume Two's opening day; m8 14b).
export function storyPrizesIn(claimed, today = dayKey()) {
  return STORY_PRIZES.filter((piece) => {
    if (!claimed || !Object.hasOwn(claimed, piece.claim)) return false;
    const [source, ...rest] = piece.claim.split(":");
    const due = claimDueOn(source, rest.join(":"));
    return !due || due <= today;
  });
}
