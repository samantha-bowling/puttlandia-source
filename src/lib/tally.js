// The result sheet's tally (owner, 2026-11-16): after every hole the sheet counts up what the round earned, so it
// reads as an accomplishment rather than a grade. The coins count up from nothing, the streak from what it was, each
// star the round holds lands one by one (the crown last, for an ace), and the map's star total ticks up with every
// star this round added.
//
// Pure: a plan in, and for any moment the numbers on screen and the beats (sounds, buzzes) passed. The sheet's hook
// (src/components/game/play/Tally.jsx) runs the clock; a test checks the timing here (tests/tally.test.js).
//
// Nothing here changes what a round earns. The final numbers are always the round's own (src/lib/round.js).

const LEAD = 380; // the sheet slides up first
const GAP = 160;
const STAR_GAP = 300;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const ease = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
const whole = (n) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);

// `round`: { coins, bonus, streak, streakFrom, stars, starsFrom, starCount, aced } (stars and starCount only on a
// world hole: the map's total, and the stars this hole holds). Returns the plan: segments with start and length, ms.
export function tallyPlan(round) {
  const coins = whole(round.coins);
  const bonus = whole(round.bonus);
  const streak = whole(round.streak);
  const streakFrom = Math.min(streak, whole(round.streakFrom ?? streak));
  const world = Number.isFinite(round.stars);
  const stars = whole(round.stars);
  const starsFrom = world ? Math.min(stars, whole(round.starsFrom ?? stars)) : 0;
  const starCount = world ? clamp(whole(round.starCount), 0, 3) : 0;
  const aced = world && Boolean(round.aced);

  let at = LEAD;
  const plan = { coins, bonus, streak, streakFrom, world, stars, starsFrom, starCount, aced };
  // Coins: longer for more, never so long it drags.
  plan.coinsAt = at;
  plan.coinsFor = coins > 0 ? Math.round(clamp(450 + Math.sqrt(coins) * 45, 600, 1300)) : 250;
  at += plan.coinsFor;
  // The day's first-hole bonus, on its own line.
  if (bonus > 0) {
    at += GAP;
    plan.bonusAt = at;
    plan.bonusFor = 450;
    at += plan.bonusFor;
  }
  // The streak: a day added ticks over; the same day lands as it is.
  at += GAP;
  plan.streakAt = at;
  plan.streakFor = streak > streakFrom ? 520 : 200;
  at += plan.streakFor;
  // The stars land one by one; the last ones are this round's new stars, and the total ticks up with each.
  if (world) {
    at += GAP;
    plan.starTimes = Array.from({ length: starCount }, (_, i) => at + i * STAR_GAP);
    at += starCount * STAR_GAP;
    if (aced) {
      at += 80;
      plan.crownAt = at;
      at += 360;
    }
    // New stars past the hole's three (a championship's tiers) still count: they tick in after the row.
    const fresh = stars - starsFrom;
    plan.freshTimes = Array.from({ length: fresh }, (_, i) => {
      const slot = starCount - fresh + i;
      return slot >= 0 && slot < starCount ? plan.starTimes[slot] : at + (slot - starCount + 1) * 140;
    });
    if (fresh > starCount) at += (fresh - starCount) * 140;
  }
  plan.end = at + 200;
  return plan;
}

// The numbers on screen at `t` ms (Infinity for the end), and which parts have landed.
export function tallyAt(plan, t) {
  const coinsP = ease((t - plan.coinsAt) / plan.coinsFor);
  const bonusP = plan.bonusAt === undefined ? 1 : ease((t - plan.bonusAt) / plan.bonusFor);
  const streakP = ease((t - plan.streakAt) / plan.streakFor);
  const starsShown = plan.world ? plan.starTimes.filter((at) => t >= at).length : 0;
  const freshShown = plan.world ? plan.freshTimes.filter((at) => t >= at).length : 0;
  return {
    coins: Math.round(plan.coins * coinsP),
    bonus: Math.round(plan.bonus * bonusP),
    streak: plan.streakFrom + Math.round((plan.streak - plan.streakFrom) * streakP),
    stars: plan.starsFrom + freshShown,
    starsShown,
    crown: plan.aced && t >= plan.crownAt,
    started: t >= plan.coinsAt,
    // The bonus line shows once its count begins.
    bonusOn: plan.bonusAt !== undefined && t >= plan.bonusAt,
    landed: {
      coins: t >= plan.coinsAt + plan.coinsFor,
      bonus: plan.bonusAt !== undefined && t >= plan.bonusAt + plan.bonusFor,
      streak: t >= plan.streakAt + plan.streakFor,
      stars: plan.world && t >= (plan.freshTimes.length ? Math.max(...plan.freshTimes) : plan.streakAt + plan.streakFor),
    },
    // Which of the hole's stars are new this round (they land with a bigger burst).
    freshFrom: plan.world ? Math.max(0, plan.starCount - (plan.stars - plan.starsFrom)) : 0,
    done: t >= plan.end,
  };
}

// The beats between `from` and `to` ms: [{ kind, i? }], for sounds and buzzes. Kinds: "land" (a number lands),
// "streak" (a day added), "star" (i: which star, fresh: new this round), "crown".
export function tallyBeats(plan, from, to) {
  const beats = [];
  const passed = (at) => at !== undefined && at > from && at <= to;
  if (plan.coins > 0 && passed(plan.coinsAt + plan.coinsFor)) beats.push({ kind: "land" });
  if (passed(plan.bonusAt === undefined ? undefined : plan.bonusAt + plan.bonusFor)) beats.push({ kind: "land" });
  if (plan.streak > plan.streakFrom && passed(plan.streakAt + plan.streakFor)) beats.push({ kind: "streak" });
  if (plan.world) {
    const freshFrom = Math.max(0, plan.starCount - (plan.stars - plan.starsFrom));
    plan.starTimes.forEach((at, i) => passed(at) && beats.push({ kind: "star", i, fresh: i >= freshFrom }));
    if (plan.aced && passed(plan.crownAt)) beats.push({ kind: "crown" });
  }
  return beats;
}
