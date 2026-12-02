import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { ECONOMY_CONFIG, coinsForResult } from "@/lib/game-data/economy";
import { buildPassport, passportFromLinkCode, passportToLinkCode, readPassport } from "@/lib/passport-file";
import {
  aceFrontPage,
  aceNews,
  dayKey,
  emptySave,
  withDayClaims,
  dayClaimed,
  hasProgress,
  mergeSaves,
  playerView,
  recordAnswer,
  recordBuilderAction,
  recordPlay,
  recordRound,
  sanitizeSave,
  streakFor,
  telemetryRows,
  totals,
  withChallenge,
  withEquip,
  withGazetteRead,
  withName,
  worthAsking,
} from "@/lib/save";

const DAY = 86400000;
const T0 = Date.parse("2026-11-02T12:00:00Z");
const round = (strokes, par = 3, extra = {}) => ({ mode: "daily", seed: "DAILY-2026-11-02", strokes, par, obstaclesHit: 0, ...extra });

// A player who plays `holes` rounds on `device`, one a day starting at `start`.
function played(device, holes, start = T0, extra = {}) {
  let save = emptySave(device);
  for (let i = 0; i < holes; i++) {
    const now = start + i * DAY;
    save = recordRound(save, round(3, 3, { seed: `DAILY-${dayKey(now)}`, ...extra }), now).save;
  }
  return save;
}

// Everything that should match whichever order two saves were merged in (the device and account a merge
// belongs to come from its first argument, by design).
const content = (save) => {
  const { device, owner, ...rest } = save;
  return rest;
};

describe("a save", () => {
  it("counts a round: coins, holes, aces, days, results, stamps", () => {
    const { save, coins, earned } = recordRound(emptySave("dev1"), round(1, 3, { obstaclesHit: 2 }), T0);
    const view = playerView(save, dayKey(T0));
    expect(coins).toBe(coinsForResult(1, 3));
    expect(view.coins).toBe(coins);
    expect(view.holes_played).toBe(1);
    expect(view.aces).toBe(1);
    expect(view.obstacles_hit).toBe(2);
    expect(view.current_streak).toBe(1);
    expect(save.days).toEqual(["2026-11-02"]);
    expect(save.results["DAILY-2026-11-02"]).toMatchObject({ best: 1, par: 3, day: "2026-11-02", mode: "daily" });
    expect(earned).toContain("ach-first-putt");
    expect(view.unlocked_achievements).toEqual(save.stamps);
  });

  it("keeps the best result for a hole and never lowers a remix best", () => {
    let save = emptySave("dev1");
    save = recordRound(save, round(4, 3, { mode: "remix", seed: "REMIX-x", remixId: "tilt" }), T0).save;
    save = recordRound(save, round(2, 3, { mode: "remix", seed: "REMIX-x", remixId: "tilt" }), T0).save;
    save = recordRound(save, round(5, 3, { mode: "remix", seed: "REMIX-x", remixId: "tilt" }), T0).save;
    expect(save.remix.tilt).toBe(2);
    expect(save.results["REMIX-x"].best).toBe(2);
  });

  it("changes nothing for a draft", () => {
    const save = emptySave("dev1");
    expect(recordRound(save, { mode: "draft", seed: "DRAFT", strokes: 2, par: 3 }, T0).save).toBe(save);
  });

  it("survives anything storage, an account or a file can hold", () => {
    const junk = [
      null,
      undefined,
      "save",
      7,
      [],
      { devices: "x", days: {}, stamps: "ach", results: [], remix: null },
      { devices: { "bad id!": { holes: 5 } }, days: ["not-a-day", "2026-13-99", 5], name: [9999, 9999] },
      { devices: { ok: { holes: -5, coins: 1e99, seq: "x", max_strokes: 999, telemetry: { "<b>": {}, good: { plays: -1 } } } } },
      { results: { "DAILY-1": { best: 0, day: "2026-11-02" }, "DAILY-2": { best: 3, day: "yesterday" }, "<x>": { best: 2, day: "2026-11-02" } } },
      { equip: { ball_skin: "<img src=x>", trail: 5 }, name_at: -1, equip_at: "soon" },
    ];
    for (const raw of junk) {
      const save = sanitizeSave(raw, "dev1");
      expect(() => playerView(save)).not.toThrow();
      const sum = totals(save);
      for (const value of Object.values(sum)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1e7);
      }
      expect(save.name === null || Array.isArray(save.name)).toBe(true);
      expect(Object.keys(save.results).every((seed) => /^[A-Za-z0-9:_@.-]+$/.test(seed))).toBe(true);
      expect(save.equip.ball_skin).toMatch(/^[A-Za-z0-9_-]+$/);
    }
    expect(sanitizeSave({ devices: { ok: { max_strokes: 999 } } }).devices.ok.max_strokes).toBe(50);
    const datesAndTypes = sanitizeSave({
      days: ["2026-02-31", "2026-11-02"],
      results: { "DAILY-1": { best: 2, day: "2026-02-31" }, "DAILY-2": { best: 2, day: "9999-99-99" } },
      aces: [
        { key: "DAILY-1", mode: "daily", day: "9999-99-99", par: 3 },
        { key: 12345, mode: "daily", day: "2026-11-02", par: 3 },
      ],
      challenges: {
        a: { seed: 12345, from: [1, 1], target: 3, day: "2026-11-02" },
        b: { seed: "S", from: [1, 1], target: 4, day: "2026-11-05" },
        c: { seed: "S", from: [1, 1], target: 2, day: "2026-11-02" },
      },
    });
    expect(datesAndTypes.days).toEqual(["2026-11-02"]);
    expect(datesAndTypes.results).toEqual({});
    expect(datesAndTypes.aces).toEqual([]);
    expect(datesAndTypes.challenges["S|1-1"]).toEqual({ seed: "S", from: [1, 1], target: 2, day: "2026-11-02" });
  });

  it("keeps its lists bounded however long it is played", () => {
    let save = emptySave("dev1");
    for (let i = 0; i < 600; i++) save = recordRound(save, round(3, 3, { seed: `DAILY-${dayKey(T0 + i * DAY)}` }), T0 + i * DAY).save;
    expect(save.days.length).toBeLessThanOrEqual(400);
    expect(Object.keys(save.results).length).toBeLessThanOrEqual(150);
    expect(JSON.stringify(save).length).toBeLessThan(40000);
    expect(playerView(save, dayKey(T0 + 599 * DAY)).holes_played).toBe(600);
  });
});

describe("merging two copies of a save", () => {
  it("gives the same answer in either order, and changes nothing the second time", () => {
    const a = withName(played("phone", 4), [3, 40], T0 + 5);
    const b = withEquip(played("laptop", 2, T0 + 10 * DAY), "trail", "trail-confetti", T0 + 7);
    const ab = mergeSaves(a, b);
    const ba = mergeSaves(b, a);
    expect(content(ab)).toEqual(content(ba));
    expect(mergeSaves(ab, b)).toEqual(ab);
    expect(mergeSaves(ab, a)).toEqual(ab);
    expect(mergeSaves(ab, ab)).toEqual(ab);
  });

  it("adds a guest's rounds to an account's without counting either twice", () => {
    const account = played("laptop", 5);
    const guest = played("phone", 3, T0 + 20 * DAY);
    const merged = mergeSaves({ ...guest, owner: "user1" }, account);
    expect(playerView(merged).holes_played).toBe(8);
    // Signing in again on the same device, or restoring the same file again, adds nothing.
    expect(playerView(mergeSaves(merged, guest)).holes_played).toBe(8);
    expect(playerView(mergeSaves(merged, account)).holes_played).toBe(8);
  });

  it("keeps the newer copy of a device's own counts", () => {
    const early = played("phone", 2);
    const late = recordRound(early, round(2), T0 + 2 * DAY).save;
    expect(playerView(mergeSaves(early, late)).holes_played).toBe(3);
    expect(playerView(mergeSaves(late, early)).holes_played).toBe(3);
  });

  it("keeps the name and clothes changed last, and every stamp either copy has", () => {
    const a = withName(emptySave("a"), [1, 1], T0);
    const b = withName(emptySave("b"), [2, 2], T0 + 1000);
    expect(mergeSaves(a, b).name).toEqual([2, 2]);
    expect(mergeSaves(b, a).name).toEqual([2, 2]);
    const stamped = { ...emptySave("c"), stamps: ["ach-first-putt"] };
    const other = { ...emptySave("d"), stamps: ["ach-ace"] };
    expect(mergeSaves(stamped, other).stamps).toEqual(["ach-ace", "ach-first-putt"]);
  });

  it("keeps a played passport's dealt name over a fresh unplayed browser's default name", () => {
    const account = { ...played("phone", 5), name: [1, 1], name_at: 0 };
    const freshBrowser = { ...emptySave("laptop"), name: [99, 99], name_at: 0 };
    expect(mergeSaves(freshBrowser, account).name).toEqual([1, 1]);
    expect(mergeSaves(account, freshBrowser).name).toEqual([1, 1]);
    expect(mergeSaves(mergeSaves(freshBrowser, account), freshBrowser).name).toEqual([1, 1]);
  });

  it("caps devices at 200 in a deterministic order that preserves played devices", () => {
    const aDevices = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`da_${i}`, { seq: 1, holes: i === 5 ? 10 : 0 }]));
    const bDevices = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`db_${i}`, { seq: 1, holes: i === 7 ? 8 : 0 }]));
    const ab = mergeSaves({ device: "da_0", devices: aDevices }, { device: "db_0", devices: bDevices });
    const ba = mergeSaves({ device: "db_0", devices: bDevices }, { device: "da_0", devices: aDevices });
    expect(Object.keys(ab.devices)).toHaveLength(200);
    expect(content(ab)).toEqual(content(ba));
    expect(mergeSaves(ab, { device: "db_0", devices: bDevices })).toEqual(ab);
    expect(playerView(ab).holes_played).toBe(18);
  });
});

describe("challenges received", () => {
  it("are kept once, keep the lowest target, and merge from any copy", () => {
    let save = emptySave("dev1");
    save = withChallenge(save, { seed: "DAILY-2026-11-02", from: [3, 40], target: 4 }, T0);
    save = withChallenge(save, { seed: "DAILY-2026-11-02", from: [3, 40], target: 4 }, T0);
    save = withChallenge(save, { seed: "DAILY-2026-11-02", from: [3, 40], target: 2 }, T0);
    save = withChallenge(save, { seed: "DAILY-2026-11-02", from: [9, 9], target: 5 }, T0);
    expect(playerView(save).challenges.map((c) => [c.from.join("-"), c.target])).toEqual([
      ["3-40", 2],
      ["9-9", 5],
    ]);
    const other = withChallenge(emptySave("dev2"), { seed: "DAILY-2026-11-03", from: [1, 1], target: 3 }, T0 + DAY);
    expect(content(mergeSaves(save, other))).toEqual(content(mergeSaves(other, save)));
    expect(Object.keys(mergeSaves(save, other).challenges)).toHaveLength(3);
  });

  it("refuse anything that is not a real name, hole and score", () => {
    const save = emptySave("dev1");
    for (const bad of [{ seed: "<x>", from: [1, 1], target: 3 }, { seed: "S", from: [99999, 1], target: 3 }, { seed: "S", from: [1, 1], target: 0 }, { seed: "S", from: "Bob", target: 3 }]) {
      expect(withChallenge(save, bad, T0)).toBe(save);
    }
    expect(sanitizeSave({ challenges: { x: { seed: "S", from: [1, 1], target: 99, day: "2026-11-02" } } }).challenges).toEqual({});
  });
});

describe("the streak", () => {
  const days = (...list) => list;

  it("counts consecutive days and lapses after a missed day with no freeze", () => {
    expect(streakFor(days("2026-11-01", "2026-11-02", "2026-11-03"), [], "2026-11-03").current).toBe(3);
    expect(streakFor(days("2026-11-01", "2026-11-02", "2026-11-03"), [], "2026-11-04").current).toBe(3);
    expect(streakFor(days("2026-11-01", "2026-11-02", "2026-11-03"), [], "2026-11-05").current).toBe(0);
    expect(streakFor(days("2026-11-01", "2026-11-03"), [], "2026-11-03").current).toBe(1);
  });

  it("spends a freeze on one missed day, and holds no more than the cap", () => {
    const freezeStamps = ACHIEVEMENT_RULES.filter((rule) => rule.rewardFreeze > 0).map((rule) => rule.id);
    const withOne = [freezeStamps[0]];
    // The day missed is covered, not counted: the streak is the days played in the run.
    expect(streakFor(days("2026-11-01", "2026-11-03"), withOne, "2026-11-03")).toMatchObject({ current: 2, freezes: 0 });
    expect(streakFor(days("2026-11-01"), withOne, "2026-11-03")).toMatchObject({ current: 1, freezes: 1 });
    expect(streakFor([], freezeStamps, "2026-11-03").freezes).toBe(Math.min(ECONOMY_CONFIG.maxStreakFreezes, freezeStamps.length));
  });

  it("is the same on every device, because it comes from the days played", () => {
    const a = played("phone", 2, T0);
    const b = played("laptop", 2, T0 + 2 * DAY);
    const today = dayKey(T0 + 3 * DAY);
    expect(playerView(mergeSaves(a, b), today).current_streak).toBe(4);
    expect(playerView(mergeSaves(b, a), today).current_streak).toBe(4);
  });
});

describe("what the hole generator learns", () => {
  it("is folded into one row per layout, and an answer can be changed", () => {
    let save = emptySave("dev1");
    save = recordPlay(save, { key: "dogleg@3", finished: true, strokes: 4, par: 3, seconds: 30, resets: 1, water: 0, robot: 3.2 });
    save = recordPlay(save, { key: "dogleg@3", finished: false, strokes: 2, par: 3 });
    save = recordAnswer(save, "dogleg", null, "too_hard");
    save = recordAnswer(save, "dogleg", "too_hard", "about_right");
    const { plays, answers } = telemetryRows(save);
    expect(plays["dogleg@3"]).toMatchObject({ plays: 2, finished: 1, strokes: 4, over_par: 1, resets: 1, robot_n: 1 });
    expect(answers.dogleg).toMatchObject({ too_hard: 0, about_right: 1 });
  });

  it("counts a builder action towards its stamp", () => {
    const { save, earned } = recordBuilderAction(emptySave("dev1"), T0);
    expect(playerView(save).builder_actions).toBe(1);
    expect(earned.length).toBeGreaterThan(0);
  });
});

describe("a passport file", () => {
  it("restores the same progress, and is refused if it is not a passport", async () => {
    const save = played("phone", 3);
    const file = buildPassport({ save, world: { v: 1, pois: { "poi-1": { 1: { stars: 2, best: 3, plays: 1 } } } }, balls: 12 }, T0);
    const back = readPassport(JSON.stringify(file));
    expect(back.save).toEqual(sanitizeSave(save));
    expect(back.world.pois["poi-1"][1].stars).toBe(2);
    expect(back.balls).toBe(12);
    for (const bad of ["", "{}", "[]", "not json", JSON.stringify({ kind: "something-else" }), null, 5]) expect(readPassport(bad)).toBeNull();
  });

  it("travels in a link and comes back the same", async () => {
    const file = buildPassport({ save: played("phone", 20), world: null, balls: 3 }, T0);
    const code = await passportToLinkCode(file);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await passportFromLinkCode(code);
    // All of it. (The holes a device finished on a day other than the link's are the one thing a link leaves behind:
    // tests/economy-replay.test.js.)
    const withoutLists = (save) => ({ ...save, devices: Object.fromEntries(Object.entries(save.devices).map(([id, block]) => [id, { ...block, played: null }])) });
    expect(withoutLists(back.save)).toEqual(withoutLists(file.save));
    expect(await passportFromLinkCode("!!!")).toBeNull();
    expect(await passportFromLinkCode("AAAA")).toBeNull();
  });

  it("is worth keeping only once there is something in it", () => {
    expect(hasProgress(emptySave("dev1"))).toBe(false);
    expect(hasProgress(played("dev1", 1))).toBe(true);
  });
});

describe("the Hall of Aces", () => {
  const ace = (seed, now, extra = {}) => round(1, 3, { seed, ...extra });
  const world = { title: "Passport Control", province: "fondant-hills", poi: "fondant-hills:1", tier: 2 };

  it("gets a plaque for a hole in one, and the province joins the list", () => {
    let save = emptySave("dev-a");
    save = recordRound(save, round(2, 3), T0).save;
    expect(save.aces).toEqual([]);
    save = recordRound(save, ace("WORLD-1", T0, { mode: "world", ace: world }), T0).save;
    expect(save.aces).toEqual([{ key: "WORLD-1", mode: "world", day: dayKey(T0), par: 3, title: "Passport Control", province: "fondant-hills", poi: "fondant-hills:1", tier: 2, at: T0 }]);
    expect(save.ace_provinces).toEqual(["fondant-hills"]);
    expect(playerView(save).aces).toBe(1);
  });

  it("gives a quick-play ace its plaque and its news, like any other", () => {
    const save = recordRound(emptySave("dev-a"), ace("QUICK-abcdef1234-7", T0, { mode: "quick", ace: { title: "The Long Way Round" } }), T0).save;
    expect(save.aces).toEqual([{ key: "QUICK-abcdef1234-7", mode: "quick", day: dayKey(T0), par: 3, title: "The Long Way Round", at: T0 }]);
    expect(aceNews(save, dayKey(T0))?.key).toBe("QUICK-abcdef1234-7");
    // It survives the way in from an account or a file, and a merge.
    expect(sanitizeSave(JSON.parse(JSON.stringify(save))).aces).toEqual(save.aces);
    expect(mergeSaves(emptySave("dev-b"), save).aces).toEqual(save.aces);
  });

  // Quick play is endless, and the Hall holds sixty plaques: its aces must never take down the others.
  it("lets quick-play plaques go first when the Hall is full, never a daily's or a province's first ace", () => {
    let save = recordRound(emptySave("dev-a"), ace("WORLD-1", T0, { mode: "world", ace: world }), T0).save;
    save = recordRound(save, ace("DAILY-2026-11-03", T0 + DAY), T0 + DAY).save;
    for (let i = 0; i < 70; i++) save = recordRound(save, ace(`QUICK-abcdef1234-${i + 1}`, 0, { mode: "quick" }), T0 + (2 + i) * DAY).save;
    expect(save.aces).toHaveLength(60);
    expect(save.aces.filter((row) => row.mode !== "quick").map((row) => row.key)).toEqual(["DAILY-2026-11-03", "WORLD-1"]);
    // The newest fifty-eight quick ones are kept, newest first, and the newest ace of all is still the news.
    expect(save.aces[0].key).toBe("QUICK-abcdef1234-70");
    expect(save.aces.filter((row) => row.mode === "quick").map((row) => row.key)).toEqual(Array.from({ length: 58 }, (_, i) => `QUICK-abcdef1234-${70 - i}`));
    expect(save.ace_provinces).toEqual(["fondant-hills"]);
    expect(playerView(save).aces).toBe(72);
    // Days stay in order whatever is kept, and reading it back or merging it changes nothing.
    expect(save.aces.map((row) => row.day)).toEqual([...save.aces.map((row) => row.day)].sort().reverse());
    expect(sanitizeSave(JSON.parse(JSON.stringify(save))).aces).toEqual(save.aces);
    const other = recordRound(emptySave("dev-b"), ace("DAILY-2026-11-04", T0 + 2 * DAY), T0 + 2 * DAY).save;
    expect(mergeSaves(save, other).aces).toEqual(mergeSaves(other, save).aces);
    expect(mergeSaves(save, other).aces.filter((row) => row.mode !== "quick")).toHaveLength(3);
  });

  it("still lets the oldest plaque go when sixty holes that are not quick play have been aced", () => {
    let save = emptySave("dev-a");
    for (let i = 0; i < 61; i++) save = recordRound(save, ace(`DAILY-x${i}`, 0), T0 + i * DAY).save;
    save = recordRound(save, ace("QUICK-abcdef1234-1", 0, { mode: "quick" }), T0 + 61 * DAY).save;
    expect(save.aces).toHaveLength(60);
    expect(save.aces.some((row) => row.mode === "quick")).toBe(false);
    expect(save.aces[0].key).toBe("DAILY-x60");
    expect(save.aces.some((row) => row.key === "DAILY-x0")).toBe(false);
  });

  it("keeps one plaque per hole, dated by the first ace, newest hole first", () => {
    let save = emptySave("dev-a");
    save = recordRound(save, ace("DAILY-2026-11-02", T0), T0).save;
    save = recordRound(save, ace("DAILY-2026-11-03", T0 + DAY), T0 + DAY).save;
    save = recordRound(save, ace("DAILY-2026-11-02", T0 + 2 * DAY), T0 + 2 * DAY).save;
    expect(save.aces.map((row) => row.key)).toEqual(["DAILY-2026-11-03", "DAILY-2026-11-02"]);
    expect(save.aces[1].day).toBe(dayKey(T0));
  });

  it("refuses anything that is not a plaque, and keeps the list bounded", () => {
    const save = sanitizeSave({
      aces: [
        { key: "DAILY-2026-11-02", mode: "daily", day: "2026-11-02", par: 3, title: "<script>", province: "bad id!", poi: "x" },
        { key: "bad seed!", mode: "daily", day: "2026-11-02" },
        { key: "DAILY-2026-11-03", mode: "nonsense", day: "2026-11-03" },
        { key: "DAILY-2026-11-04", mode: "daily", day: "yesterday" },
        ...Array.from({ length: 80 }, (_, i) => ({ key: `S-${i}`, mode: "duel", day: "2026-10-01", par: 2 })),
      ],
      ace_provinces: ["fondant-hills", "fondant-hills", "no spaces allowed", 7],
      gazette_read: "not a seed!",
    });
    expect(save.aces.length).toBeLessThanOrEqual(60);
    const kept = save.aces.find((row) => row.key === "DAILY-2026-11-02");
    expect(kept).toEqual({ key: "DAILY-2026-11-02", mode: "daily", day: "2026-11-02", par: 3 });
    expect(save.aces.some((row) => row.key === "bad seed!" || row.key === "DAILY-2026-11-03" || row.key === "DAILY-2026-11-04")).toBe(false);
    expect(save.ace_provinces).toEqual(["fondant-hills"]);
    expect(save.gazette_read).toBe("");
  });

  it("merges from any copy, in either order, and changes nothing the second time", () => {
    let a = recordRound(emptySave("dev-a"), ace("WORLD-1", T0, { mode: "world", ace: world }), T0).save;
    let b = recordRound(emptySave("dev-b"), ace("DAILY-2026-11-04", T0 + 2 * DAY, { ace: { title: "Mind the Moat", province: "pink-beak-atoll" } }), T0 + 2 * DAY).save;
    a = withGazetteRead(a);
    b = withGazetteRead(b);
    const ab = mergeSaves(a, b);
    const ba = mergeSaves(b, a);
    expect(content(ab)).toEqual(content(ba));
    expect(content(mergeSaves(ab, b))).toEqual(content(ab));
    expect(ab.aces.map((row) => row.key)).toEqual(["DAILY-2026-11-04", "WORLD-1"]);
    expect(ab.ace_provinces).toEqual(["fondant-hills", "pink-beak-atoll"]);
    // The Gazette was read up to the newer ace on one of them.
    expect(ab.gazette_read).toBe(`DAILY-2026-11-04#${T0 + 2 * DAY}`);
    // Same-moment tie: gazette_read picks the plaque aceOrder puts first.
    let sameDayA = recordRound(emptySave("dev-a"), ace("WORLD-1", T0), T0).save;
    sameDayA = withGazetteRead(sameDayA);
    let sameDayB = recordRound(sameDayA, ace("DAILY-2026-11-02", T0), T0).save;
    sameDayB = withGazetteRead(sameDayB);
    expect(mergeSaves(sameDayA, sameDayB).gazette_read).toBe(`DAILY-2026-11-02#${T0}`);
    expect(mergeSaves(sameDayB, sameDayA).gazette_read).toBe(`DAILY-2026-11-02#${T0}`);
  });

  it("puts the newest ace on the Gazette's front page for a week, with news until it is read", () => {
    let save = recordRound(emptySave("dev-a"), ace("DAILY-2026-11-02", T0), T0).save;
    const day = (n) => dayKey(T0 + n * DAY);
    expect(aceNews(save, day(0))?.key).toBe("DAILY-2026-11-02");
    expect(aceFrontPage(save, day(6))?.key).toBe("DAILY-2026-11-02");
    expect(aceFrontPage(save, day(7))).toBe(null);
    save = withGazetteRead(save);
    expect(aceNews(save, day(0))).toBe(null);
    expect(aceFrontPage(save, day(0))?.key).toBe("DAILY-2026-11-02");
    // A new ace is news again.
    save = recordRound(save, ace("DAILY-2026-11-04", T0 + 2 * DAY), T0 + 2 * DAY).save;
    expect(aceNews(save, day(2))?.key).toBe("DAILY-2026-11-04");
  });

  // The ace photo is kept for the newest ace only (src/lib/ace-photo.js), by its hole: the front page must be that ace,
  // or the picture and the story never meet and the Gazette prints the stamp instead.
  it("leads with the ace just made when two holes are aced the same day, whatever their names", () => {
    let save = recordRound(emptySave("dev-a"), ace("WORLD-1", T0), T0).save;
    save = withGazetteRead(save);
    save = recordRound(save, ace("ZEBRA-1", T0 + 60000), T0 + 60000).save;
    expect(aceFrontPage(save, dayKey(T0))?.key).toBe("ZEBRA-1");
    expect(aceNews(save, dayKey(T0))?.key).toBe("ZEBRA-1");
    // The Hall keeps its own order (by the first day, then the name).
    expect(save.aces.map((row) => row.key)).toEqual(["WORLD-1", "ZEBRA-1"]);
  });

  it("leads with a hole aced again, and it is news again, even after it was read", () => {
    const day = (n) => dayKey(T0 + n * DAY);
    let save = recordRound(emptySave("dev-a"), ace("DAILY-2026-11-02", T0), T0).save;
    save = recordRound(save, ace("DAILY-2026-11-03", T0 + DAY), T0 + DAY).save;
    save = withGazetteRead(save);
    save = recordRound(save, ace("DAILY-2026-11-02", T0 + 2 * DAY), T0 + 2 * DAY).save;
    expect(aceFrontPage(save, day(2))?.key).toBe("DAILY-2026-11-02");
    expect(aceNews(save, day(2))?.key).toBe("DAILY-2026-11-02");
    // The plaque is still dated by the first ace.
    expect(save.aces.find((row) => row.key === "DAILY-2026-11-02").day).toBe(day(0));
    // Long after the first ace, a second one on the same hole is still a week's news.
    save = withGazetteRead(save);
    save = recordRound(save, ace("DAILY-2026-11-02", T0 + 20 * DAY), T0 + 20 * DAY).save;
    expect(aceFrontPage(save, day(20))?.key).toBe("DAILY-2026-11-02");
    expect(aceNews(save, day(20))?.key).toBe("DAILY-2026-11-02");
    expect(aceFrontPage(save, day(27))).toBe(null);
  });

  it("agrees on the newest ace, and on what was read, after a merge in either order", () => {
    let a = recordRound(emptySave("dev-a"), ace("ZEBRA-1", T0), T0).save;
    a = withGazetteRead(a);
    const b = recordRound(emptySave("dev-b"), ace("ALPHA-1", T0 + 60000), T0 + 60000).save;
    for (const merged of [mergeSaves(a, b), mergeSaves(b, a)]) {
      expect(aceFrontPage(merged, dayKey(T0))?.key).toBe("ALPHA-1");
      expect(aceNews(merged, dayKey(T0))?.key).toBe("ALPHA-1");
    }
    // The same hole aced on two devices: the later ace's time is kept, the first day too.
    const c = recordRound(emptySave("dev-c"), ace("ZEBRA-1", T0 + 3 * DAY), T0 + 3 * DAY).save;
    const plaque = mergeSaves(a, c).aces.find((row) => row.key === "ZEBRA-1");
    expect(plaque.day).toBe(dayKey(T0));
    expect(plaque.at).toBe(T0 + 3 * DAY);
    expect(mergeSaves(c, a).aces).toEqual(mergeSaves(a, c).aces);
  });
});

describe("asking how a hole felt", () => {
  it("only after a surprising round", () => {
    expect(worthAsking({ strokes: 1, par: 3, robot: 2.6 })).toBe(true);
    expect(worthAsking({ strokes: 1, par: 2, robot: 1.7 })).toBe(false);
    expect(worthAsking({ strokes: 5, par: 3, robot: 3.1 })).toBe(true);
    expect(worthAsking({ strokes: 4, par: 3, robot: 3.1 })).toBe(false);
    expect(worthAsking({ strokes: 2, par: 4, robot: 4.2 })).toBe(true);
    expect(worthAsking({ strokes: 3, par: 3, robot: 2.8 })).toBe(false);
    expect(worthAsking({ strokes: 3, par: 3 })).toBe(false);
    expect(worthAsking({})).toBe(false);
  });
});

describe("championship balls in the wardrobe", () => {
  it("are owned once won, can be worn, and wear their finish", () => {
    const save = withEquip(emptySave("dev-a"), "ball_skin", "ball-fondant-hills");
    expect(playerView(save).equipped_ball_skin).toBe("skin-classic");
    const view = playerView(save, undefined, { "ball-fondant-hills": "gold" });
    expect(view.unlocked_cosmetics).toContain("ball-fondant-hills");
    expect(view.equipped_ball_skin).toBe("ball-fondant-hills");
    expect(view.equipped_ball_finish).toBe("gold");
    expect(playerView(emptySave("dev-a"), undefined, { "ball-fondant-hills": "gold" }).equipped_ball_finish).toBe(null);
  });
});

// The save's format (docs/economy.md, section 6.1; docs/economy-build.md, phase 1).
describe("the save's format", () => {
  it("starts at this build's format, and a save from before formats reads as this one", async () => {
    const { emptySave, sanitizeSave, isNewerSave, SAVE_FORMAT } = await import("@/lib/save");
    expect(emptySave("a").format).toBe(SAVE_FORMAT);
    const old = { ...emptySave("a") };
    delete old.format;
    expect(sanitizeSave(old).format).toBe(SAVE_FORMAT);
    expect(isNewerSave(old)).toBe(false);
    expect(isNewerSave(sanitizeSave({ format: -4 }))).toBe(false);
  });

  it("keeps a newer format through reading and merging, so it is never mistaken for this build's", async () => {
    const { emptySave, sanitizeSave, mergeSaves, isNewerSave, SAVE_FORMAT } = await import("@/lib/save");
    const newer = { ...emptySave("b"), format: SAVE_FORMAT + 1 };
    expect(isNewerSave(newer)).toBe(true);
    expect(sanitizeSave(newer).format).toBe(SAVE_FORMAT + 1);
    expect(mergeSaves(emptySave("a"), newer).format).toBe(SAVE_FORMAT + 1);
    expect(mergeSaves(newer, emptySave("a")).format).toBe(SAVE_FORMAT + 1);
    expect(isNewerSave(sanitizeSave({ format: 1e9 }))).toBe(true);
    expect(sanitizeSave({ format: 1e9 }).format).toBeLessThanOrEqual(1000);
  });

  it("loses nothing from a save made before the format: everything in it reads as it was, plus the economy's empty fields", async () => {
    const { sanitizeSave, SAVE_FORMAT } = await import("@/lib/save");
    const fixture = JSON.parse(readFileSync(new URL("./fixtures/save-before-format.json", import.meta.url), "utf8"));
    expect(fixture.format).toBeUndefined();
    const read = sanitizeSave(fixture);
    expect(read).toMatchObject(fixture);
    expect(read.format).toBe(SAVE_FORMAT);
    expect(read).toMatchObject({ purchases: [], refunds: [], claimed: {}, claim_days: {} });
    for (const block of Object.values(read.devices)) expect(block).toMatchObject({ spent: 0, gained: {}, used: {}, charges: {} });
  });

  // A field an older build would drop needs a new SAVE_FORMAT (src/lib/save.js says what each number brought). This
  // is a tripwire, not a proof: it pins the number to every field of a played save, nested ones too, and to every field
  // the cleaning code reads from what it is given (`raw.<name>`), which is where an optional field shows that a sample
  // save would not. A branch that adds a field and then merges a main whose number has moved fails here instead of
  // quietly sharing a number with another change. Adding a field: raise SAVE_FORMAT, then update these lists.
  it("has the fields its format number stands for", async () => {
    const { emptySave, recordRound, sanitizeSave, SAVE_FORMAT } = await import("@/lib/save");
    const played = sanitizeSave(recordRound(emptySave("a"), { mode: "daily", seed: "HOLE-A", strokes: 3, par: 3 }, T0).save);
    // Maps keyed by an id (a hole, a layout, a month) are one field each, whatever they hold.
    const MAPS = /^(results|remix|ghosts|challenges|claimed|claim_days|devices\.a\.(telemetry|feedback|gained|used|charges|bought))$/;
    const paths = (value, at = "") =>
      value && typeof value === "object" && !Array.isArray(value) && !MAPS.test(at) && Object.keys(value).length
        ? Object.keys(value).flatMap((key) => paths(value[key], at ? `${at}.${key}` : key))
        : [at];
    const read = [...new Set([...readFileSync("src/lib/save.js", "utf8").matchAll(/\braw\??\.([a-z_]+)\b/g)].map((match) => match[1]))].sort();
    expect({ format: SAVE_FORMAT, fields: paths(played).sort().join(" "), read: read.join(" ") }).toEqual({
      format: 17,
      fields:
        "ace_provinces aces best_streak challenges citizen citizen_at claim_days claimed days device devices.a.aces devices.a.bought devices.a.builder devices.a.charges devices.a.coins devices.a.feedback devices.a.gained devices.a.holes devices.a.max_strokes devices.a.obstacles devices.a.played.day devices.a.played.keys devices.a.seq devices.a.spent devices.a.telemetry devices.a.under_par devices.a.used devices.a.weekly equip.ace_party equip.ball_skin equip.celebration equip.trail equip_at first_ace forgiven format gazette_read ghosts letters marks name name_at owner purchases refunds remix results stamps v weekly_seeds",
      read: "ace_provinces aces at best_streak bought browser challenges charges citizen citizen_at claim_days claimed closing day days device devices equip equip_at feedback first_ace forgiven format gained gazette_read ghosts graphics id keys letters marks max_strokes ministry name name_at owner played purchases refunds remix results screen seq spent stamps telemetry used version weekly_seeds",
    });
  });

  // Format 9 is Ministry Permits' release (the owner, 2026-11-22, R4 waived): the record's shape as of 2026-11-18 and its
  // fact kinds as of 2026-11-19. A record field or a fact kind an older build would drop needs a new SAVE_FORMAT, and
  // this list with it (AGENTS.md: the record changes shape with its rules). Format 10 adds the story drives (`drives`,
  // milestone 8 PR 4). Format 11 added a field to the device block (`bought`), the Home & Garden counter's garden
  // pieces and plants (2026-11-22 and 23), and a planted spot's colour and Surprise mark with the garden's sown packets.
  // Format 12 (a challenge's hole version) changed none of it. Format 13 added the garden's tonics and Almanac (a spot's
  // `treat` and `logged`, the garden's `treated` and `almanac`, kept by src/game/home-layout.js's sanitizeGarden).
  // The marshal's sash on its stand (`sashstand`, 2026-12-01) was added under format 17 by the owner's ruling (no new
  // number): an older build drops a placed stand from the layout, and it waits in the tray, held by its story mark.
  it("has the Ministry record's fields and fact kinds its format number stands for", async () => {
    const PINNED_10 = {
      pieces: "apple barbecue beachparasol bed bench birdbath birdhouse bistro cafeparasol can compost curiocabinet deckchair doghouse firepit flamingo flowers garlandlamp gnome greenhouse hammerpic hammock heater herbpot jackolantern lamp lantern lawnchair lounger moonmilk pergola picnic planter pool potting recipe reindeer rock rocker rosetteboard sailscrap sashstand scarecrow sprinklejar stone stringlights sundial swingset swingtree topiaryball topiarycone topiaryduck topiarygolf trampoline weathervane wheelbarrow",
      plants: "azalea beachball bougainvillea broccoli butterflybush candycane carrot cattail chilli clover corn crystal cupcakeplant daisy dandelion eggplant fern fescue gazingball geode gooseberry icecream lollipop marrow meadowflower millwheat moonbonnet pinkcoral pinkpineapple present pricklypear puffball pumpkin radish rubberduck sagebrush snowman strawberry sugarcurrant sunflower taro teetree toadstool tomato tulip turnip wheat wildflower",
      record: 1,
      ledger: 1,
    };
    const { SAVE_FORMAT } = await import("@/lib/save");
    const { FACT_KINDS } = await import("@/lib/facts");
    const source = readFileSync("src/lib/ministry-record.js", "utf8");
    const read = [...new Set([...source.matchAll(/\braw\??\.([a-zA-Z_]+)\b/g)].map((match) => match[1]))].sort();
    const pastimes = [...source.matchAll(/^\s*\["([a-z]+)", sanitize[A-Za-z]+, merge[A-Za-z]+\]/gm)].map((match) => match[1]);
    const { HOME_PIECES, PLANTS } = await import("@/game/home-layout");
    const { MINISTRY_FORMAT } = await import("@/lib/ministry-record");
    const { LEDGER_FORMAT } = await import("@/lib/ledger");
    // What the record's cleaning keeps by id (a garden piece or plant an older build does not know is dropped), and the
    // record's and Ledger's own formats.
    expect({ pieces: Object.keys(HOME_PIECES).sort().join(" "), plants: Object.keys(PLANTS).sort().join(" "), record: MINISTRY_FORMAT, ledger: LEDGER_FORMAT }).toEqual(PINNED_10);
    expect({ format: SAVE_FORMAT, pastimes: pastimes.join(" "), facts: FACT_KINDS.map((kind) => kind.id).join(" "), read: read.join(" ") }).toEqual({
      format: 17,
      pastimes: "fishing gnomes views favours rides show drives produce",
      facts:
        "round.finished obstacle.hit ball.returned car.arrived car.drove town.visited town.talked town.reached dialogue.chose item.found item.given photo.taken companion.cared companion.along pastime.finished day.started item.used quest.finished town.sided rival.agreed rival.played favour.done champion.beaten ride.given show.judged rival.declined",
      read: "along at ballots best call care carried carriedAt chain companions customs day deal deliveries done extra firstClass flavour folded garden gifts given head home id invited issued junk keys ledger letters list log n neck optIn optInAt out permits pinned pity pouch proved quests rack read reg ribbons round seen shown slice souvenirs standingAt tee today v weeks",
    });
  });

  it("is why the guard exists: this build drops fields it does not know", async () => {
    const { emptySave, sanitizeSave } = await import("@/lib/save");
    const later = { ...emptySave("a"), a_future_field: [1, 2, 3], devices: { a: { seq: 3, holes: 2, a_future_counter: 500 } } };
    const read = sanitizeSave(later);
    expect(read.a_future_field).toBeUndefined();
    expect(read.devices.a?.a_future_counter).toBeUndefined();
  });
});

// M5-09: a slot chosen from an earlier look at the save moves to a free one, and the screen says what was paid.
describe("withDayClaims", () => {
  const DAY = "2026-11-20";
  const FISH = ["fish_1", "fish_2", "fish_3"];
  it("writes the slot, or the next free one of its family, or nothing", () => {
    let save = withDayClaims(emptySave("d1"), [["fish_1", DAY, 15]], [FISH]).save;
    expect(dayClaimed(save, "fish_1", DAY)).toBe(true);
    // Another tab took fish_1: the same choice moves to fish_2.
    const moved = withDayClaims(save, [["fish_1", DAY, 15]], [FISH]);
    expect(moved.paid).toEqual([["fish_2", DAY, 15]]);
    save = withDayClaims(moved.save, [["fish_1", DAY, 15]], [FISH]).save;
    const none = withDayClaims(save, [["fish_1", DAY, 15]], [FISH]);
    expect(none.paid).toEqual([]);
    expect(none.save).toBe(save);
    // A source with no family is paid once.
    const once = withDayClaims(save, [["view", DAY, 30]]);
    expect(withDayClaims(once.save, [["view", DAY, 30]]).paid).toEqual([]);
  });
});

// The chosen citizen follows the passport (owner, 2026-11-20): it was a setting of one browser before format 8.
describe("the chosen citizen", () => {
  it("is kept by withCitizen with a time, and only in a citizen's id shape", async () => {
    const { emptySave, withCitizen, sanitizeSave } = await import("@/lib/save");
    const save = withCitizen(emptySave("a"), "villager-40255c", 5000);
    expect(save).toMatchObject({ citizen: "villager-40255c", citizen_at: 5000 });
    // A second choice in the same millisecond still moves the time on.
    expect(withCitizen(save, "merchant-6f606b", 5000)).toMatchObject({ citizen: "merchant-6f606b", citizen_at: 5001 });
    for (const bad of ["", "Villager-40255c", "ab", "<script>-aaaaaa", 42, null, "a".repeat(100) + "-40255c", "-villager"]) {
      expect(withCitizen(save, bad, 9000)).toBe(save);
      expect(sanitizeSave({ ...save, citizen: bad })).toMatchObject({ citizen: "", citizen_at: 0 });
    }
    expect(sanitizeSave({ ...save, citizen_at: -4 })).toMatchObject({ citizen: "villager-40255c", citizen_at: 0 });
  });

  it("merges to the later choice, in either order, and a copy that never chose never wins", async () => {
    const { emptySave, withCitizen, mergeSaves } = await import("@/lib/save");
    const phone = withCitizen(emptySave("phone"), "villager-40255c", 1000);
    const laptop = withCitizen(emptySave("laptop"), "merchant-6f606b", 2000);
    for (const out of [mergeSaves(phone, laptop), mergeSaves(laptop, phone)]) expect(out).toMatchObject({ citizen: "merchant-6f606b", citizen_at: 2000 });
    const fresh = emptySave("fresh");
    for (const out of [mergeSaves(phone, fresh), mergeSaves(fresh, phone)]) expect(out).toMatchObject({ citizen: "villager-40255c", citizen_at: 1000 });
    // Two browsers that each took their own old setting (dated 1) agree on one, whichever merges first.
    const a = withCitizen(emptySave("a"), "villager-40255c", 1);
    const b = withCitizen(emptySave("b"), "merchant-6f606b", 1);
    expect(mergeSaves(a, b).citizen).toBe(mergeSaves(b, a).citizen);
    expect(mergeSaves(mergeSaves(a, b), b)).toEqual(mergeSaves(a, b));
  });

  it("keeps every citizen the game offers, and the shape the desk approves", async () => {
    const { emptySave, withCitizen } = await import("@/lib/save");
    const { CITIZEN_POOL, RETIRED_CITIZENS } = await import("@/game/citizens");
    for (const { id } of [...CITIZEN_POOL, ...RETIRED_CITIZENS]) expect(withCitizen(emptySave("a"), id, 5000).citizen, id).toBe(id);
    // A desk-approved Polyfork id needn't end in six hex digits.
    expect(withCitizen(emptySave("a"), "baker-2", 5000).citizen).toBe("baker-2");
  });

  it("counts as progress, as a chosen name does", async () => {
    const { emptySave, hasProgress, withCitizen, withName } = await import("@/lib/save");
    expect(hasProgress(emptySave("a"))).toBe(false);
    expect(hasProgress(withName(emptySave("a"), [1, 2], 5000))).toBe(true);
    expect(hasProgress(withCitizen(emptySave("a"), "villager-40255c", 5000))).toBe(true);
  });

  it("reads from a save made before it as none chosen", async () => {
    const { sanitizeSave } = await import("@/lib/save");
    const fixture = JSON.parse(readFileSync(new URL("./fixtures/save-before-format.json", import.meta.url), "utf8"));
    expect(sanitizeSave(fixture)).toMatchObject({ citizen: "", citizen_at: 0 });
  });
});
