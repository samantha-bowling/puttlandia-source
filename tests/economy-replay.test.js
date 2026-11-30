// A hole finished again on the same day pays a token (docs/economy.md, decision 42; planning doc engines-review-plan, B1).
// The first finish of a hole on a UTC day pays in full on this device; after that it pays `coinsReplay`, whatever the
// score, the mode or the day's event. Everything else about a replay is counted as ever.
import { describe, expect, it } from "vitest";
import { ECONOMY_CONFIG } from "@/economy/config";
import { coinsForResult, mostOneHolePays } from "@/economy/sources";
import { LARGEST_EVENT_MULTIPLIER, golfCoins, wallet } from "@/economy/wallet";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { getDailyHole, getDuelHole, getQuickHole, quickSeed } from "@/lib/holes";
import { buildPassport, passportFromLinkCode, passportToLinkCode } from "@/lib/passport-file";
import { settleRound } from "@/lib/round";
import { MAX_PLAYED, emptySave, isReplay, mergeSaves, playedKey, recordRound, replayReason, sanitizeSave } from "@/lib/save";
import { emptyProgress } from "@/lib/world-progress";

const DAY = 86400000;
const T0 = Date.parse("2026-11-24T12:00:00Z"); // a Tuesday, after the shop opens
const TOKEN = ECONOMY_CONFIG.coinsReplay;
const round = (seed, more = {}) => ({ mode: "daily", seed, strokes: 3, par: 3, obstaclesHit: 0, coinMultiplier: 1, ...more });
const block = (save) => save.devices[save.device];

describe("a hole finished again on the same day", () => {
  it("pays in full the first time and a token after, whatever the score or the day's event", () => {
    let save = emptySave("phone");
    const first = recordRound(save, round("HOLE-A", { coinMultiplier: 2 }), T0);
    expect(first.repeat).toBe(false);
    expect(first.coins).toBe(coinsForResult(3, 3, 2, "daily"));
    save = first.save;

    const again = recordRound(save, round("HOLE-A", { coinMultiplier: 2 }), T0 + 60000);
    expect(again.repeat).toBe(true);
    expect(again.coins).toBe(TOKEN);
    const ace = recordRound(again.save, round("HOLE-A", { strokes: 1, coinMultiplier: 2 }), T0 + 120000);
    expect(ace.repeat).toBe(true);
    expect(ace.coins).toBe(TOKEN);
    expect(block(ace.save).coins).toBe(first.coins + 2 * TOKEN);
  });

  it("is a small token: less than the plainest finish of a new hole", () => {
    expect(TOKEN).toBe(5);
    expect(TOKEN).toBeLessThan(ECONOMY_CONFIG.coinsPerHoleCompletion);
    expect(coinsForResult(1, 3, 3, "daily", true)).toBe(TOKEN);
    expect(coinsForResult(9, 3, 1, "custom", true)).toBe(TOKEN);
  });

  it("leaves a different hole alone, and pays the same hole in full again the next day", () => {
    let save = recordRound(emptySave("phone"), round("HOLE-A"), T0).save;
    const other = recordRound(save, round("HOLE-B"), T0 + 1000);
    expect(other.repeat).toBe(false);
    expect(other.coins).toBe(coinsForResult(3, 3, 1, "daily"));
    save = other.save;
    expect(block(save).played.keys).toHaveLength(2);

    const tomorrow = recordRound(save, round("HOLE-A"), T0 + DAY);
    expect(tomorrow.repeat).toBe(false);
    expect(tomorrow.coins).toBe(coinsForResult(3, 3, 1, "daily"));
    // Yesterday's list is gone: only today's hole is kept.
    expect(block(tomorrow.save).played).toEqual({ day: "2026-11-25", keys: [playedKey("HOLE-A")] });
  });

  it("goes by the hole, not the mode: a challenge link to today's hole is today's hole", () => {
    const calendar = getDeterministicCalendar(new Date(T0));
    const daily = getDailyHole(calendar);
    const linked = getDuelHole(daily.seed, calendar);
    expect(linked.seed).toBe(daily.seed);
    const save = recordRound(emptySave("phone"), round(daily.seed), T0).save;
    expect(recordRound(save, round(linked.seed, { mode: "duel" }), T0 + 1000).coins).toBe(TOKEN);
    // A new quick hole is a new hole: playing on is never a replay.
    const one = getQuickHole(quickSeed("phone", 1));
    const two = getQuickHole(quickSeed("phone", 2));
    const afterOne = recordRound(save, round(one.seed, { mode: "quick" }), T0 + 2000);
    expect(afterOne.repeat).toBe(false);
    expect(recordRound(afterOne.save, round(two.seed, { mode: "quick" }), T0 + 3000).repeat).toBe(false);
  });

  it("pays a built hole and the tester pack their flat sum once, then the token", () => {
    for (const mode of ["custom", "testpack"]) {
      const first = recordRound(emptySave("phone"), round("BUILT-ABC", { mode, strokes: 1 }), T0);
      expect(first.coins).toBe(ECONOMY_CONFIG.coinsPerHoleCompletion);
      expect(recordRound(first.save, round("BUILT-ABC", { mode, strokes: 1 }), T0 + 1000).coins).toBe(TOKEN);
    }
  });

  it("still counts everything else: the hole, the ace and its plaque, the best score, the day's bonus once", () => {
    const first = recordRound(emptySave("phone"), round("HOLE-A", { strokes: 4 }), T0);
    expect(first.bonus).toBe(ECONOMY_CONFIG.coinsDailyFirstPlay);
    const again = recordRound(first.save, round("HOLE-A", { strokes: 1, ace: { title: "A Hole", province: "fondant-hills" } }), T0 + 1000);
    expect(again.bonus).toBe(0);
    expect(block(again.save).holes).toBe(2);
    expect(block(again.save).aces).toBe(1);
    expect(again.save.results["HOLE-A"].best).toBe(1);
    expect(again.save.aces.map((plaque) => plaque.key)).toEqual(["HOLE-A"]);
    expect(again.earned).toContain("ach-ace");
  });

  it("counts nothing for a draft, so a test play never makes the real hole a replay", () => {
    const save = emptySave("phone");
    const draft = recordRound(save, round("HOLE-A", { mode: "draft" }), T0);
    expect(draft.save).toBe(save);
    expect(isReplay(draft.save, "HOLE-A", T0)).toBe(false);
  });

  it("pays a round that names no hole once: a second one the same day is a replay", () => {
    // No screen sends a round without a seed; this holds the save's answer if one ever does.
    for (const seed of [undefined, null, ""]) {
      const first = recordRound(emptySave("phone"), round(seed), T0);
      expect(first.repeat).toBe(false);
      expect(recordRound(first.save, round(seed), T0 + 1000).coins).toBe(TOKEN);
    }
  });

  it("pays every hole past a full day's list as a replay, and never lets the list grow past its limit", () => {
    let save = emptySave("phone");
    for (let n = 0; n < MAX_PLAYED; n++) {
      const out = recordRound(save, round(`HOLE-${n}`), T0 + n);
      expect(out.repeat, `hole ${n}`).toBe(false);
      save = out.save;
    }
    expect(block(save).played.keys).toHaveLength(MAX_PLAYED);
    const past = recordRound(save, round("HOLE-NEW"), T0 + MAX_PLAYED);
    expect(past.repeat).toBe(true);
    // The sheet must not say "played already" of a hole that was not: the save says which it is.
    expect(past.dayFull).toBe(true);
    expect(replayReason(save, "HOLE-NEW", T0)).toBe("full");
    expect(replayReason(save, "HOLE-7", T0)).toBe("played");
    expect(recordRound(save, round("HOLE-7"), T0 + MAX_PLAYED).dayFull).toBe(false);
    expect(past.coins).toBe(TOKEN);
    expect(block(past.save).played.keys).toHaveLength(MAX_PLAYED);
    // The next day starts again.
    expect(recordRound(past.save, round("HOLE-NEW"), T0 + DAY).repeat).toBe(false);
  });
});

describe("the day's list in the save", () => {
  it("is the player's, not the device's: a second device that has met the first knows the hole was played", () => {
    const phone = recordRound(emptySave("phone"), round("HOLE-A"), T0).save;
    // A laptop that has never seen the phone's save cannot know, and pays in full (two devices offline, accepted).
    expect(isReplay(emptySave("laptop"), "HOLE-A", T0)).toBe(false);
    // Once it has the phone's block, the same hole is a replay there too, and its own list takes the hole in.
    const laptop = mergeSaves(emptySave("laptop"), phone);
    expect(laptop.device).toBe("laptop");
    expect(isReplay(laptop, "HOLE-A", T0)).toBe(true);
    const out = recordRound(laptop, round("HOLE-A"), T0 + 1000);
    expect(out.coins).toBe(TOKEN);
    expect(out.dayFull).toBe(false);
    expect(out.save.devices.laptop.played.keys).toEqual([playedKey("HOLE-A")]);
    // Yesterday's list on the phone says nothing about today.
    expect(isReplay(laptop, "HOLE-A", T0 + DAY)).toBe(false);
  });

  // Found by the review: signing out and in, or deleting the device's data and restoring a passport, gives the device
  // a new block. With only its own block read, every such round trip paid the same hole in full again.
  it("is not forgotten when the device gets a new block: signing out and in, or deleting and restoring", () => {
    let save = recordRound(emptySave("first"), round("HOLE-A", { strokes: 1 }), T0).save;
    let paid = block(save).coins;
    for (const id of ["second", "third", "fourth"]) {
      // What a sign-in or a restore does: a fresh save for a new device id, with the old save merged in.
      save = mergeSaves(emptySave(id), save);
      const out = recordRound(save, round("HOLE-A", { strokes: 1 }), T0 + 1000);
      expect(out.repeat, id).toBe(true);
      expect(out.coins, id).toBe(TOKEN);
      save = out.save;
      paid += TOKEN;
    }
    expect(Object.values(save.devices).reduce((sum, each) => sum + each.coins, 0)).toBe(paid);
  });

  it("reads a list as it would be cleaned, so a block that has not been cleaned cannot break a round", () => {
    const raw = { ...emptySave("phone"), devices: { phone: { seq: 1, holes: 1, played: { day: "2026-11-24" } }, other: { played: "junk" }, third: null } };
    expect(() => isReplay(raw, "HOLE-A", T0)).not.toThrow();
    expect(isReplay(raw, "HOLE-A", T0)).toBe(false);
    expect(isReplay({ device: "phone" }, "HOLE-A", T0)).toBe(false);
    expect(isReplay(null, "HOLE-A", T0)).toBe(false);
  });

  it("merges to the same save in either order, and changes nothing the second time", () => {
    let phone = recordRound(emptySave("phone"), round("HOLE-A"), T0).save;
    phone = recordRound(phone, round("HOLE-B"), T0 + 1000).save;
    let laptop = recordRound({ ...emptySave("laptop") }, round("HOLE-A"), T0 + 2000).save;
    laptop = recordRound(laptop, round("HOLE-A"), T0 + 3000).save;
    // An older copy of the phone's own block, as an account might hold it.
    const stale = recordRound(emptySave("phone"), round("HOLE-A"), T0).save;

    const ab = mergeSaves(phone, laptop);
    const ba = { ...mergeSaves(laptop, phone), device: "phone" };
    expect(ba).toEqual(ab);
    expect(mergeSaves(ab, laptop)).toEqual(ab);
    expect(mergeSaves(ab, ab)).toEqual(ab);
    // The newer copy of a block wins whole, its list with it.
    expect(block(mergeSaves(stale, phone)).played.keys).toHaveLength(2);
    expect(block(mergeSaves(phone, stale)).played.keys).toHaveLength(2);
    expect(ab.devices.laptop.played.keys).toEqual([playedKey("HOLE-A")]);
    expect(ab.devices.laptop.coins).toBe(coinsForResult(3, 3, 1, "daily") + TOKEN);
  });

  it("survives anything storage or an account can hold", () => {
    const junk = (played) => sanitizeSave({ ...emptySave("phone"), devices: { phone: { seq: 3, holes: 3, played } } }).devices.phone.played;
    const empty = { day: "", keys: [] };
    for (const bad of [null, 7, "today", [], { day: 20261124, keys: [] }, { day: "tomorrow", keys: ["abc"] }, { day: "2026-11-24" }, { day: "2026-11-24", keys: "abc" }]) {
      expect(junk(bad)).toEqual(empty);
    }
    const cleaned = junk({ day: "2026-11-24", keys: ["zz9", "abc", "abc", "", "TOO-LOUD", "waytoolongakey", 12, null, { a: 1 }, "<script>"], extra: "dropped" });
    expect(cleaned).toEqual({ day: "2026-11-24", keys: ["abc", "zz9"] });
    const many = junk({ day: "2026-11-24", keys: Array.from({ length: 5000 }, (_, n) => n.toString(36)) });
    expect(many.keys).toHaveLength(MAX_PLAYED);
    // Cleaning twice changes nothing, so a merge's tie-break never flips.
    const once = sanitizeSave(recordRound(emptySave("phone"), round("HOLE-A"), T0).save);
    expect(sanitizeSave(once)).toEqual(once);
    expect(sanitizeSave(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it("goes in a transfer link for the day the link was made, and only for that day", async () => {
    let save = emptySave("phone");
    for (let n = 0; n < 60; n++) save = recordRound(save, round(`QUICK-phone-${n}`, { mode: "quick" }), T0 + n).save;
    const bare = recordRound(emptySave("phone"), round("QUICK-phone-0", { mode: "quick" }), T0).save;
    const today = await passportToLinkCode(buildPassport({ save, world: {}, balls: 0 }, T0));
    const tomorrow = await passportToLinkCode(buildPassport({ save, world: {}, balls: 0 }, T0 + DAY));
    const one = await passportToLinkCode(buildPassport({ save: bare, world: {}, balls: 0 }, T0 + DAY));
    // A list from another day costs the link nothing.
    expect(tomorrow.length - one.length).toBeLessThan(120);
    expect((await passportFromLinkCode(tomorrow)).save.devices.phone.played).toEqual({ day: "", keys: [] });
    // Today's goes along: deleting the device's data and restoring the link does not make today's holes new again.
    const back = await passportFromLinkCode(today);
    expect(back.save.devices.phone.played.keys).toHaveLength(60);
    const restored = mergeSaves(emptySave("phone-again"), back.save);
    expect(recordRound(restored, round("QUICK-phone-7", { mode: "quick" }), T0 + 5000).coins).toBe(TOKEN);
    // A file keeps the list whatever the day.
    expect(buildPassport({ save, world: {}, balls: 0 }, T0 + DAY).save.devices.phone.played.keys).toHaveLength(60);
  });

  it("never costs a player their link: lists too long for it are left behind, and the link is still made", async () => {
    // Twelve devices with a full day each, all today: far more than a link holds.
    let save = emptySave("d0");
    for (let d = 0; d < 12; d++) {
      save = mergeSaves(emptySave(`d${d}`), save);
      for (let n = 0; n < MAX_PLAYED; n++) save = recordRound(save, round(`HOLE-${d}-${n}`), T0 + n).save;
    }
    const link = await passportToLinkCode(buildPassport({ save, world: {}, balls: 0 }, T0));
    expect(link).toBeTruthy();
    const back = await passportFromLinkCode(link);
    expect(Object.values(back.save.devices).every((each) => each.played.keys.length === 0)).toBe(true);
    expect(Object.values(back.save.devices).reduce((sum, each) => sum + each.holes, 0)).toBe(12 * MAX_PLAYED);
    // Restored on the device it came from, the device's own newer copy of its block is kept, list and all.
    expect(block(mergeSaves(save, back.save)).played.keys).toHaveLength(MAX_PLAYED);
    expect(mergeSaves(back.save, save).devices[save.device].played.keys).toHaveLength(MAX_PLAYED);
  });

  it("stays small: a full day's list is a few kilobytes", () => {
    let save = emptySave("phone");
    for (let n = 0; n < MAX_PLAYED; n++) save = recordRound(save, round(`QUICK-phone-${n}`, { mode: "quick" }), T0 + n).save;
    expect(JSON.stringify(block(save).played).length).toBeLessThan(5000);
  });
});

describe("the wallet, with replays", () => {
  it("still holds a device's golf coins under its ceiling, and a replay never lifts the balance by more than the token", () => {
    let save = emptySave("phone");
    for (let n = 0; n < 40; n++) save = recordRound(save, round(n % 4 ? "HOLE-A" : `HOLE-${n}`, { strokes: 1, coinMultiplier: LARGEST_EVENT_MULTIPLIER }), T0 + n).save;
    expect(golfCoins(save)).toBe(block(save).coins);
    expect(block(save).coins).toBeLessThanOrEqual(block(save).holes * mostOneHolePays(LARGEST_EVENT_MULTIPLIER));
    const before = wallet(save, undefined, "2026-11-24").balance;
    const after = wallet(recordRound(save, round("HOLE-A", { strokes: 1, coinMultiplier: 3 }), T0 + 100).save, undefined, "2026-11-24").balance;
    expect(after - before).toBe(TOKEN);
  });

  it("makes an hour of one easy hole worth less than three new holes at par", () => {
    let save = recordRound(emptySave("phone"), round("EASY", { strokes: 1, coinMultiplier: 2 }), T0).save;
    const start = block(save).coins;
    for (let n = 1; n <= 90; n++) save = recordRound(save, round("EASY", { strokes: 1, coinMultiplier: 2 }), T0 + n * 40000).save;
    const farmed = block(save).coins - start;
    expect(farmed).toBe(90 * TOKEN);
    expect(farmed).toBeLessThan(3 * coinsForResult(3, 3, 2, "daily") + 100);
  });
});

describe("a settled round", () => {
  const settle = (save, strokes = 3) => {
    const calendar = getDeterministicCalendar(new Date(T0));
    const hole = getDailyHole(calendar);
    return settleRound({ mode: "daily", hole, strokes, par: hole.par, seed: hole.seed, obstaclesHit: 0, calendar, province: "fondant-hills", save, worldProgress: emptyProgress(), now: T0 });
  };

  it("says on its result and in its fact whether the hole was a replay, and shows the coins the save counted", () => {
    const first = settle(emptySave("phone"));
    expect(first.result.repeat).toBe(false);
    expect(first.facts[0].data.repeat).toBe(false);
    expect(first.result.coins).toBeGreaterThan(TOKEN);

    const again = settle(first.save, 1);
    expect(again.result.repeat).toBe(true);
    expect(again.result.coins).toBe(TOKEN);
    expect(again.coins).toBe(TOKEN);
    expect(again.facts[0].kind).toBe("round.finished");
    expect(again.facts[0].data.repeat).toBe(true);
    expect(again.facts[0].data.ace).toBe(true);
    expect(block(again.save).coins).toBe(first.result.coins + TOKEN);
  });

  it("marks nothing for practice: a practice round is not a round played", () => {
    const calendar = getDeterministicCalendar(new Date(T0));
    const hole = getDailyHole(calendar);
    const save = emptySave("phone");
    const out = settleRound({ mode: "daily", hole, strokes: 2, par: hole.par, seed: hole.seed, obstaclesHit: 0, practice: true, calendar, save, worldProgress: emptyProgress(), now: T0 });
    expect(out.save).toBe(save);
    expect(out.result.repeat).toBe(false);
    expect(out.facts).toEqual([]);
  });
});
