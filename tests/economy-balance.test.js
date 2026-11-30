// The balance check (docs/economy.md, sections 1 and 7; docs/economy-build.md, phase 5): simulated players over 90 days
// against the owner's pacing bands. A price or a source that pushes a band out fails here, so pacing is kept by tests.
import { describe, expect, it } from "vitest";
import { coinsForResult } from "@/economy/sources";
import { ECONOMY_CONFIG } from "@/economy/config";
import { PRICES } from "@/economy/prices";
import { FIXED } from "@/economy/collections";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";

const START = Date.UTC(2027, 0, 4);
const DAY = 86400000;

// A player: holes a day, and how often they make par or better (aces rare). Deterministic, so the test never flickers.
// `fresh`: how many of the day's holes are finished for the first time that day; the rest are replays, which pay a
// token (decision 42). `aceRate`: a player replaying a line they know aces far more often than one in twenty-five.
function earnings({ holes, fresh = holes, parRate, aceRate = 0.04, days = 90, start = START }) {
  const daily = [];
  let total = 0;
  for (let d = 0; d < days; d++) {
    const multiplier = getDeterministicCalendar(new Date(start + d * DAY)).specialEvent.coinMultiplier;
    let today = ECONOMY_CONFIG.coinsDailyFirstPlay;
    for (let h = 0; h < holes; h++) {
      const roll = ((d * 31 + h * 17) % 100) / 100;
      const strokes = roll < aceRate ? 1 : roll < parRate ? 3 : 4;
      today += coinsForResult(strokes, 3, multiplier, "daily", h >= fresh);
    }
    total += today;
    daily.push(total);
  }
  return daily;
}

const daysUntil = (curve, price) => curve.findIndex((total) => total >= price) + 1;
const daily = earnings({ holes: 10, parRate: 0.6 });
const casual = earnings({ holes: 3, parRate: 0.6 });

// An hour a day, at about a hole a minute (docs/economy.md, decision 42).
// The replayer plays what the day offers once (the daily, its remix, the week's three, a few places on the map: eight
// holes) and then the same holes again and again. How well they score on a replay no longer matters: it pays a token.
const HOUR = 60;
const DAYS_HOLES = 8;
const replayer = earnings({ holes: HOUR, fresh: DAYS_HOLES, parRate: 0.75 });
// The same player with every line learned in practice first (practice pays nothing and marks nothing): the day's
// eight holes all aced. The most an hour of the day's own holes can honestly be worth.
const sharpshooter = earnings({ holes: HOUR, fresh: DAYS_HOLES, parRate: 1, aceRate: 1 });
// The marathon player never plays a hole twice: an hour of new quick holes, every one paid in full.
const marathon = earnings({ holes: HOUR, parRate: 0.75 });
// The most the rules allow in an hour: sixty different holes whose line is already known, every one aced. The map's
// holes never change, so a player who has learned them can do this for as long as there are holes they have not
// played that day (there are over four hundred on the map).
const learned = earnings({ holes: HOUR, parRate: 1, aceRate: 1 });
const stage1 = (pieces) => pieces.filter((p) => p.stage === 1).reduce((sum, p) => sum + (PRICES[p.kind][p.tier] || 0), 0);
const MONTHS_SUPPLY = stage1(FIXED.frost) + stage1(FIXED.refresh);

describe("the pacing bands", () => {
  it("lets every player buy from the penny shelf in their first session", () => {
    expect(daysUntil(daily, PRICES.ball_skin.penny)).toBe(1);
    expect(daysUntil(casual, PRICES.ball_skin.penny)).toBe(1);
  });

  it("puts a typical piece one to two days away for a daily player and about four for a casual one", () => {
    expect(daysUntil(daily, PRICES.ball_skin.typical)).toBeGreaterThanOrEqual(1);
    expect(daysUntil(daily, PRICES.ball_skin.typical)).toBeLessThanOrEqual(2);
    expect(daysUntil(casual, PRICES.ball_skin.typical)).toBeGreaterThanOrEqual(3);
    expect(daysUntil(casual, PRICES.ball_skin.typical)).toBeLessThanOrEqual(5);
  });

  it("puts the grand prize about a week away for a daily player and about three weeks for a casual one", () => {
    expect(daysUntil(daily, PRICES.ball_skin.grand)).toBeGreaterThanOrEqual(5);
    expect(daysUntil(daily, PRICES.ball_skin.grand)).toBeLessThanOrEqual(9);
    expect(daysUntil(casual, PRICES.ball_skin.grand)).toBeGreaterThanOrEqual(16);
    expect(daysUntil(casual, PRICES.ball_skin.grand)).toBeLessThanOrEqual(24);
  });

  it("lets a daily player buy most of a month's collection within its month", () => {
    const month = FIXED.frost.filter((p) => p.stage === 1).reduce((sum, p) => sum + (PRICES[p.kind][p.tier] || 0), 0);
    expect(daily[29]).toBeGreaterThanOrEqual(month * 0.8);
  });

  it("records a golf-only player's surplus by the third month, to watch (decision 34)", () => {
    const supply = FIXED.frost.concat(FIXED.refresh).filter((p) => p.stage === 1).reduce((sum, p) => sum + (PRICES[p.kind][p.tier] || 0), 0);
    const surplus = daily[89] - supply * 3;
    expect(surplus).toBeGreaterThan(0);
    expect(surplus).toBeLessThan(60000);
  });

  it("gives a launch player's stock no more than a few months of shopping at once (decision 14)", () => {
    const stock = earnings({ holes: 10, parRate: 0.6, days: 46, start: Date.UTC(2026, 10, 16) })[45] - 46 * ECONOMY_CONFIG.coinsDailyFirstPlay;
    const month = FIXED.opening.filter((p) => p.stage === 1).reduce((sum, p) => sum + (PRICES[p.kind][p.tier] || 0), 0);
    expect(stock / month).toBeLessThan(6);
  });

  // Decision 42. Before it, this player earned what the marathon player does, and more with an ace line learned.
  it("pays an hour of replays little more than the day's own holes: under two and a half months of shop a month", () => {
    const once = earnings({ holes: DAYS_HOLES, parRate: 0.75 });
    expect(replayer[29] - once[29]).toBe(30 * (HOUR - DAYS_HOLES) * ECONOMY_CONFIG.coinsReplay);
    expect(replayer[29] / MONTHS_SUPPLY).toBeLessThan(2.5);
    // The hour of replays is worth less than playing the day's holes once.
    expect(replayer[29] - once[29]).toBeLessThan(once[29]);
    // And with every one of the day's holes aced first time, still under four.
    expect(sharpshooter[29] / MONTHS_SUPPLY).toBeLessThan(4);
  });

  // Decision 42 leaves this alone on purpose (a new hole is never a replay), so it is recorded, not held to the band:
  // an hour of new holes a day earns about a year of shop in a month. To judge on real play, as decision 34 is. A
  // change that moves it either way fails here and must say so in docs/economy.md.
  it("records what an hour of new holes a day earns, to watch (decision 42)", () => {
    const months = marathon[29] / MONTHS_SUPPLY;
    expect(months).toBeGreaterThan(9);
    expect(months).toBeLessThan(14);
    expect(marathon[29]).toBeGreaterThan(4 * replayer[29]);
    // And the ceiling, every one of the sixty a learned ace: about twenty-two months of shop a month.
    const most = learned[29] / MONTHS_SUPPLY;
    expect(most).toBeGreaterThan(19);
    expect(most).toBeLessThan(24);
  });
});
