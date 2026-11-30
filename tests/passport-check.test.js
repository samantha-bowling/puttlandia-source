// Whether a passport from outside could have come from the game (src/lib/passport-check.js). The second line behind
// the rule that a restore is only accepted on a device with nobody signed in and nothing played
// (tests/account.test.js, "restoring a passport"). An honest passport must never be turned away: that is a player who
// cannot move to their new phone.
import { describe, expect, it } from "vitest";
import { wallet } from "@/economy/wallet";
import { MAX_SAVE_JSON } from "@/lib/desk";
import { MAX_RESTORE_DEVICES, MAX_RESTORE_JSON, passportProblem } from "@/lib/passport-check";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { buildPassport, readPassport } from "@/lib/passport-file";
import { emptySave, recordRound, sanitizeSave, withPurchase } from "@/lib/save";
import { emptyProgress, recordResult } from "@/lib/world-progress";

const DAY = 86400000;
const NOW = Date.parse("2026-11-24T12:00:00Z");
const dayOf = (at) => new Date(at).toISOString().slice(0, 10);

// A passport as the game saves and reads it: `days` days of play ending today (by the clock of the device that saved
// it), a few holes a day and the week's first hole, across `devices` devices, with something bought from what was
// earned. Its newest day, its newest daily bonus and its newest weekly hole are all dated `now`.
function honest({ days = 30, devices = 2, now = NOW } = {}) {
  let save = emptySave("device0");
  for (let d = days - 1; d >= 0; d--) {
    const at = now - d * DAY;
    save = { ...save, device: `device${d % devices}` };
    for (let h = 0; h < 4; h++) save = recordRound(save, { mode: "daily", seed: `HOLE-${dayOf(at)}-${h}`, strokes: h === 0 ? 1 : 3, par: 3, coinMultiplier: 1, ace: h === 0 ? { title: "A Hole", province: "fondant-hills" } : undefined }, at + h * 60000).save;
    const weekly = getDeterministicCalendar(new Date(at)).weeklySeed;
    save = recordRound(save, { mode: "weekly", seed: `${weekly}-HOLE-1`, strokes: 3, par: 3, coinMultiplier: 1 }, at + 5 * 60000).save;
  }
  save = withPurchase(save, { key: "shop-2026-11-1", price: Math.min(1000, wallet(save, undefined, dayOf(now)).balance) }, now - DAY);
  save = { ...sanitizeSave(save), name: [3, 4], name_at: now - 2 * DAY, owner: "sam" };
  let world = emptyProgress();
  for (let p = 0; p < 40; p++) world = recordResult(world, `fondant-hills:${p}`, 1 + (p % 3), 2, 3).progress;
  return readPassport(JSON.stringify(buildPassport({ save, world, balls: 12 }, now)));
}
// An honest passport, spoiled by hand, as it is read.
function spoiled(change, now = NOW) {
  const file = JSON.parse(JSON.stringify(honest({ now })));
  const raw = { kind: "puttlandia-passport", v: 1, saved_at: file.savedAt, save: file.save, world: file.world, balls: file.balls };
  change(raw.save, raw);
  return readPassport(JSON.stringify(raw));
}

describe("a passport handed over without going through the reader", () => {
  it("is turned away when one of its maps is not a plain object", () => {
    const file = honest({});
    expect(passportProblem(file, NOW)).toBe("");
    const results = Object.assign(Object.create({ inherited: 1 }), file.save.results);
    expect(passportProblem({ ...file, save: { ...file.save, results } }, NOW)).toBe("shape");
    const pois = Object.assign(Object.create(null), file.world?.pois);
    expect(passportProblem({ ...file, world: { ...file.world, pois } }, NOW)).toBe("shape");
  });
});

describe("an honest passport", () => {
  it("is never turned away: a month on two devices, a year, five years across a dozen devices", () => {
    expect(honest()).not.toBeNull();
    expect(passportProblem(honest(), NOW)).toBe("");
    expect(passportProblem(honest({ days: 400, devices: 3 }), NOW)).toBe("");
    const long = honest({ days: 1800, devices: 12, now: Date.parse("2031-11-24T12:00:00Z") });
    expect(passportProblem(long, Date.parse("2031-11-24T12:00:00Z"))).toBe("");
    // And well inside the size the check allows.
    expect(JSON.stringify(long.save).length).toBeLessThan(MAX_RESTORE_JSON / 2);
    // They carry what the checks look at: days, daily bonuses and weekly holes up to the day they were saved.
    const passport = honest();
    expect(passport.save.days.at(-1)).toBe(dayOf(NOW));
    expect(passport.save.weekly_seeds.length).toBeGreaterThan(3);
    expect(Object.keys(passport.save.claim_days)).toContain("daily:2026-11");
  });

  it("is taken whenever it is restored: at once, a year later, and on a device whose clock is a day behind", () => {
    const passport = honest();
    expect(passportProblem(passport, NOW)).toBe("");
    expect(passportProblem(passport, NOW + 365 * DAY)).toBe("");
    // Saved "today" by a device a day ahead of this one: its newest day, bonus and weekly hole are this device's
    // tomorrow, and nothing is later.
    const ahead = honest({ now: NOW + DAY });
    expect(ahead.save.days.at(-1)).toBe(dayOf(NOW + DAY));
    expect(passportProblem(ahead, NOW)).toBe("");
    // The same at the turn of a month, of a year, and in the last ISO week of a long year.
    for (const at of ["2026-11-30T23:30:00Z", "2026-12-31T23:30:00Z", "2027-01-01T00:30:00Z", "2032-12-31T12:00:00Z", "2028-02-29T12:00:00Z"]) {
      const when = Date.parse(at);
      expect(passportProblem(honest({ days: 12, now: when + DAY }), when), at).toBe("");
      expect(passportProblem(honest({ days: 12, now: when }), when), at).toBe("");
    }
  });

  it("is turned away when everything in it is from two days ahead: no real device was there", () => {
    expect(passportProblem(honest({ now: NOW + 3 * DAY }), NOW)).toBe("future");
  });

  it("adds up: nothing is waiting to be forgiven and nothing was spent that was not earned", () => {
    expect(wallet(honest().save, undefined, "9999-12-31").short).toBe(0);
  });
});

describe("a passport made to do harm", () => {
  const FAR = 8.64e15;
  const cases = {
    "days in the year 9999": ["future", (save) => (save.days = [...save.days, "9999-12-31"])],
    "one day, the day after tomorrow": ["future", (save) => (save.days = [...save.days, dayOf(NOW + 2 * DAY)])],
    "a result dated 9999": ["future", (save) => (save.results["FAKE-1"] = { best: 1, par: 3, day: "9999-12-31", mode: "daily" })],
    "an ace dated 9999": ["future", (save) => save.aces.push({ key: "FAKE-1", mode: "daily", day: "9999-12-31", par: 3, title: "Sam is a cheat" })],
    "a challenge dated 9999": ["future", (save) => (save.challenges = { x: { seed: "FAKE-1", from: [1, 2], target: 3, day: "9999-12-31" } })],
    "a purchase at the end of time": ["future", (save) => save.purchases.push({ key: "shop-fake-1", price: 0, at: FAR })],
    "a refund of something it never bought": ["shape", (save) => (save.refunds = [`shop-fake-1@${NOW - DAY}`])],
    "a purchase forgiven that it never made": ["shape", (save) => (save.forgiven = [`shop-fake-1@${NOW - DAY}`])],
    "five hundred refunds of nothing": ["shape", (save) => (save.refunds = Array.from({ length: 500 }, (_, n) => `shop-fake-${n}@${NOW - n}`))],
    "a week's hole named like no week's hole": ["shape", (save) => (save.weekly_seeds = [...save.weekly_seeds, "ZZZ-01"])],
    "a once-a-day reward from a source the game does not have": ["shape", (save) => (save.claim_days["z1:2026-01"] = Array(31).fill(1))],
    "a once-a-day reward under a name every object answers to": ["shape", (save) => (save.claim_days["constructor:2026-01"] = Array(31).fill(1))],
    "a week's hole with something after its number": ["shape", (save) => (save.weekly_seeds = [...save.weekly_seeds, "WEEKLY-2026-W46x"])],
    "five thousand one-off rewards nobody offers": ["shape", (save) => (save.claimed = Object.fromEntries(Array.from({ length: 5000 }, (_, n) => [`zz:${String(n).padStart(4, "0")}`, 0])))],
    "a device block named __proto__": ["shape", (save) => Object.defineProperty(save.devices, "__proto__", { value: { seq: 1, holes: 9 }, enumerable: true, configurable: true, writable: true })],
    "a device block named constructor": ["shape", (save) => (save.devices.constructor = { seq: 1, holes: 9 })],
    "a result named toString": ["shape", (save) => (save.results.toString = { best: 1, par: 3, day: "2026-11-01", mode: "daily" })],
    "a weekly hole from the week after next": ["future", (save) => (save.weekly_seeds = [...save.weekly_seeds, `${getDeterministicCalendar(new Date(NOW + 15 * DAY)).weeklySeed}-HOLE-1`])],
    "a name changed far in the future": ["future", (save) => (save.name_at = FAR)],
    "a citizen chosen far in the future": ["future", (save) => Object.assign(save, { citizen: "villager-40255c", citizen_at: FAR })],
    "a wardrobe changed far in the future": ["future", (save) => (save.equip_at = FAR)],
    "a first ace chosen far in the future": ["future", (save) => (save.first_ace = { id: "shop-penny-9", at: FAR })],
    "a daily bonus slot in a month to come": ["future", (save) => (save.claim_days["daily:2027-03"] = Array(31).fill(1))],
    "a daily bonus slot later this month": ["future", (save) => (save.claim_days["daily:2026-11"] = Array(31).fill(1))],
    "a day's finished holes dated 9999": ["future", (save) => (Object.values(save.devices)[0].played = { day: "9999-12-31", keys: ["abc"] })],
    "a weekly hole from a year to come": ["future", (save) => (save.weekly_seeds = ["WEEKLY-2031-W05-HOLE-1"])],
    "one block with a fortune spent": ["overspent", (save) => (save.devices.zzfake = { seq: 1, spent: 9999999 })],
    "purchases costing more than was ever earned": ["overspent", (save) => {
      for (let n = 0; n < 50; n++) save.purchases.push({ key: `shop-fake-${n}`, price: 100000, at: NOW - DAY - n });
    }],
    "more device blocks than a passport gathers": ["devices", (save) => {
      for (let n = 0; n <= MAX_RESTORE_DEVICES; n++) save.devices[`fake${n}`] = { seq: 1, holes: 5 };
    }],
    "a save swollen with long keys": ["size", (save) => {
      for (let n = 0; n < 60; n++) save.devices[`pad${n}`] = { seq: 1, holes: 1, telemetry: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [`layout-${"x".repeat(60)}-${k}`, {}])) };
    }],
    "a world swollen with places": ["size", (save, file) => {
      file.world = { v: 1, welcomed: [], pois: Object.fromEntries(Array.from({ length: 2000 }, (_, n) => [`${"p".repeat(60)}:${n}`, { 1: { stars: 3, best: 1 }, 2: { stars: 3, best: 1 }, 3: { stars: 3, best: 1 } }])) };
    }],
  };

  for (const [what, [why, change]] of Object.entries(cases)) {
    it(`is turned away: ${what}`, () => {
      const passport = spoiled(change);
      // The reader has kept what was put in (or there is nothing here to check), and the check says why not.
      expect(passport, what).not.toBeNull();
      expect(passportProblem(passport, NOW), what).toBe(why);
    });
  }

  it("is not turned away for what the game itself would have saved by tomorrow", () => {
    const tomorrow = dayOf(NOW + DAY);
    const allowed = {
      "a day played tomorrow": (save) => (save.days = [...save.days, tomorrow]),
      "a result dated tomorrow": (save) => (save.results["HOLE-NEXT"] = { best: 2, par: 3, day: tomorrow, mode: "daily" }),
      "next week's first hole": (save) => (save.weekly_seeds = [...save.weekly_seeds, `${getDeterministicCalendar(new Date(NOW + 7 * DAY)).weeklySeed}-HOLE-1`]),
      "a name changed an hour from now": (save) => (save.name_at = NOW + 3600000),
      "a refund of something it did buy": (save) => (save.refunds = [`${save.purchases[0].key}@${save.purchases[0].at}`]),
    };
    for (const [what, change] of Object.entries(allowed)) expect(passportProblem(spoiled(change), NOW), what).toBe("");
  });

  it("is turned away whatever else it is: nothing that is not a passport passes", () => {
    for (const junk of [null, undefined, {}, { save: null }, { save: "words" }]) expect(passportProblem(junk, NOW)).not.toBe("");
  });
});

describe("the limits", () => {
  it("leave room: a restored passport is at most half of what the owner's desk will read, and half the device blocks a save keeps", () => {
    expect(MAX_RESTORE_JSON).toBe(MAX_SAVE_JSON / 2);
    expect(MAX_RESTORE_DEVICES).toBe(100);
    // Just inside is taken and just outside is not, by what the cleaned save weighs.
    const pad = (blocks) => spoiled((save) => {
      for (let n = 0; n < blocks; n++) save.devices[`pad${n}`] = { seq: 1, holes: 1, telemetry: Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`layout-${"x".repeat(60)}-${k}`, {}])) };
    });
    const sizeOf = (passport) => JSON.stringify(passport.save).length;
    let inside = 0;
    for (let blocks = 1; blocks <= 90; blocks++) if (sizeOf(pad(blocks)) <= MAX_RESTORE_JSON) inside = blocks;
    expect(inside).toBeGreaterThan(5);
    expect(inside).toBeLessThan(90);
    expect(passportProblem(pad(inside), NOW)).toBe("");
    expect(passportProblem(pad(inside + 1), NOW)).toBe("size");
  });
});
