import { afterEach, describe, expect, it, vi } from "vitest";
import { claimedCoins, wallet } from "@/economy/wallet";
import { QUEST_REWARDS, STANDING_LIVE, STANDING_REWARDS, claimDueOn } from "@/economy/sources";
import { VOLUME_OPENS } from "@/lib/live-days";
import { liveDay } from "@/rpg/compendium/live";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { VOLUME_TWO } from "@/rpg/quests/volume-two";
import { QUESTS, VOLUME_ONE } from "@/rpg/quests/data";
import { advance, canStart, offersFor } from "@/rpg/quests/engine";
import { offeredOn, questById } from "@/rpg/quests/index";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { readFileSync } from "node:fs";
import { emptyLedger, markStory } from "@/lib/ledger";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { keepsakesOf, wearOf } from "@/rpg/keepsakes";
import { stampsOf } from "@/rpg/moments";
import { storyPrizesIn } from "@/economy/prizes";
import { storyCompanionsOwed } from "@/rpg/quests/runtime";
import { companionsOf, welcomeStory } from "@/rpg/companions/care";
import { markDated, rewardDated, volumeDated } from "@/rpg/compendium/opens";

// Volume Two's hardening (docs/design/m8-volume-two.md 14b, PR 7a): what an adversarial review of the built volume
// found, each held here.

const RULE = "summer:second-saturday";

describe("the yearly race's coins (14b, 1)", () => {
  const allYears = () => ({ claimed: Object.fromEntries(Object.keys(STANDING_REWARDS).map((id) => [`yearly:${id}`, 150])) });

  it("count a year only once its race day has come, by the reading device's clock", () => {
    const save = { claimed: { "yearly:v2-yearly:2028": 150, "yearly:v2-yearly:2029": 150 } };
    expect(claimedCoins(save, "2026-11-23")).toBe(0);
    expect(claimedCoins(save, "2028-06-09")).toBe(0);
    expect(claimedCoins(save, liveDay(RULE, 2028))).toBe(150);
    expect(claimedCoins(save, "2029-06-08")).toBe(150);
    expect(claimedCoins(save, liveDay(RULE, 2029))).toBe(300);
  });

  it("pays nothing today from a crafted save holding all fifty years, yet forgiveness counts them all", () => {
    const save = allYears();
    expect(claimedCoins(save, "2026-11-23")).toBe(0);
    expect(claimedCoins(save, "9999-12-31")).toBe(7500);
    // Forgiveness works with every claim counted, as for day slots: a year not yet due is never a reason to forgive.
    const spent = { ...save, purchases: [{ key: "ball-classic", price: 100, at: 1 }] };
    expect(wallet(spent, undefined, "2026-11-23").toForgive).toEqual([]);
  });

  it("is offered only while the volume is open", () => {
    expect(VOLUME_TWO.yearly.requires).toMatchObject({ volume: "volume-two", story: ["volume-two:resumed"], live: RULE });
  });
});

describe("Volume Two's chapter coins before the volume opens (14b, 3)", () => {
  const OPENS = VOLUMES.find((v) => v.id === "volume-two").opens.on;
  const save = { claimed: { "quest:v2-opening": 300, "quest:v2-race": 500, "quest:prologue": 300 } };

  it("count nothing before the volume record's opening day, by the reading device's clock", () => {
    expect(OPENS).toBe(VOLUME_OPENS["volume-two"]);
    expect(claimedCoins(save, "2026-11-23")).toBe(300);
    expect(claimedCoins(save, "2027-03-12")).toBe(300);
    expect(claimedCoins(save, OPENS)).toBe(1100);
    expect(claimDueOn("quest", "v2-table")).toBe(OPENS);
    expect(claimDueOn("quest", "prologue")).toBe("");
  });

  it("name every Volume Two quest v2-, and no other quest", () => {
    const v2 = new Set([...VOLUME_TWO.chapters, VOLUME_TWO.finale, VOLUME_TWO.yearly, ...VOLUME_TWO.interludes].map((q) => q.id));
    for (const quest of QUESTS) expect(quest.id.startsWith("v2-"), quest.id).toBe(v2.has(quest.id));
    for (const id of Object.keys(QUEST_REWARDS)) if (id.startsWith("v2-")) expect(v2.has(id), id).toBe(true);
    expect(STANDING_LIVE["v2-yearly"]).toBe(VOLUME_TWO.yearly.requires.live);
  });

  it("are asked for by every chapter: none starts while the volume is closed", () => {
    for (const quest of [...VOLUME_TWO.chapters, VOLUME_TWO.finale, VOLUME_TWO.yearly, ...VOLUME_TWO.interludes]) expect(quest.requires?.volume, quest.id).toBe("volume-two");
    // The chapters keep what they asked for before.
    expect(VOLUME_TWO.chapters[1].requires.done).toEqual(["v2-opening"]);
    const closed = { day: "2027-03-20", volumeOpen: () => false, story: () => true };
    const done = Object.fromEntries(QUESTS.filter((q) => q.id.startsWith("v2-")).map((q) => [q.id, { done: "2027-03-14" }]));
    for (const quest of VOLUME_TWO.chapters.slice(1)) {
      const before = Object.fromEntries(Object.entries(done).filter(([id]) => id !== quest.id));
      expect(canStart(quest, before, closed), quest.id).toBe(false);
      expect(canStart(quest, before, { ...closed, volumeOpen: () => true }), quest.id).toBe(true);
    }
  });
});

describe("the yearly race's orphan claim (14b, 4)", () => {
  it("keeps its row (append only) but never pays quest:v2-yearly: the race pays by its years' claims only", () => {
    expect(QUEST_REWARDS["v2-yearly"]).toBe(150);
    expect(claimedCoins({ claimed: { "quest:v2-yearly": 150 } }, "2030-01-01")).toBe(0);
    expect(claimedCoins({ claimed: { "quest:v2-yearly": 150 } }, "9999-12-31")).toBe(0);
    expect(claimedCoins({ claimed: { "yearly:v2-yearly:2028": 150 } }, "2030-01-01")).toBe(150);
  });
});

describe("what Volume Two's marks and claims give, before the volume opens (14b, 3)", () => {
  const OPENS = VOLUMES.find((v) => v.id === "volume-two").opens.on;
  const NOON = Date.parse("2027-03-20T12:00:00Z");
  const DEFS = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
  const V2_IDS = [...VOLUME_TWO.chapters, VOLUME_TWO.finale].map((q) => q.id);
  // A player with the whole volume finished, as a device whose clock ran forward would leave it.
  const finished = () => {
    let ledger = markStory(emptyLedger(), VOLUME_ONE.filed);
    for (const id of V2_IDS) ledger = markStory(ledger, DEFS[id].finish.mark);
    ledger = markStory(ledger, "there:volume-two:2027");
    const quests = Object.fromEntries(V2_IDS.map((id, i) => [id, { s: DEFS[id].steps.length, step: "", n: 0, at: "2027-03-14", done: `2027-03-${String(14 + i).padStart(2, "0")}`, cast: {}, c: { hatch: "pending" }, thanked: true, aside: false }]));
    return { ...accept(emptyState(), NOON), quests, ledger };
  };
  const v2Keepsakes = (state, day) => keepsakesOf(state, day).filter((k) => k.id.startsWith("keepsake-v2")).map((k) => k.id);
  const v2Stamps = (state, day) => stampsOf(state, { defs: (id) => DEFS[id] || null, day }).filter((s) => s.id.startsWith("stamp-v2")).map((s) => s.id);
  const ducks = (state) => (state.companions?.list || []).filter((c) => c.kind === "mallard");

  it("holds no keepsake, stamp, wear or ribbon before the opening day, and all of them from it", () => {
    const state = finished();
    expect(v2Keepsakes(state, "2027-03-12")).toEqual([]);
    expect(v2Stamps(state, "2027-03-12")).toEqual([]);
    expect(v2Keepsakes(state, OPENS)).toEqual(VOLUMES.find((v) => v.id === "volume-two").rewards.keepsakes);
    expect(v2Stamps(state, OPENS).sort()).toEqual(["stamp-v2-resumed", "stamp-v2-there"]);
  });

  it("reads the device's clock when no day is given", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-11-23T12:00:00Z") });
    try {
      const state = finished();
      expect(v2Keepsakes(state)).toEqual([]);
      expect(wearOf(state)).not.toContain("sash");
      expect(v2Stamps(state)).toEqual([]);
      expect(storyPrizesIn({ "quest:v2-race": 500 })).toEqual([]);
      expect(ducks(storyCompanionsOwed(state))).toEqual([]);
      vi.setSystemTime(NOON);
      expect(wearOf(state)).toContain("sash");
      expect(storyPrizesIn({ "quest:v2-race": 500 }).map((p) => p.id)).toEqual(["story-marshal"]);
      expect(ducks(storyCompanionsOwed(state)).map((c) => c.name)).toEqual(["pending"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("never brings the duckling home before the opening day, and never shows one that came early", () => {
    const state = finished();
    expect(ducks(welcomeStory(state, { kind: "mallard", name: "pending", today: "2027-03-21", day: "2027-03-12" }))).toEqual([]);
    const home = welcomeStory(state, { kind: "mallard", name: "pending", today: "2027-03-21", day: OPENS });
    expect(ducks(home)).toHaveLength(1);
    // One already in the household (from a device whose clock ran forward) is kept, and not shown until the day.
    expect(companionsOf(home, "2027-03-12").filter((c) => c.kind === "mallard")).toEqual([]);
    expect(companionsOf(home, OPENS).filter((c) => c.kind === "mallard")).toHaveLength(1);
  });

  it("holds The Marshal only from the opening day, from its claim", () => {
    expect(storyPrizesIn({ "quest:v2-race": 500 }, "2027-03-12")).toEqual([]);
    expect(storyPrizesIn({ "quest:v2-race": 500 }, OPENS).map((p) => p.id)).toEqual(["story-marshal"]);
  });

  it("reads one opening day: the volume record's", () => {
    expect(volumeDated("volume-two", "2027-03-12")).toBe(false);
    expect(volumeDated("volume-two", OPENS)).toBe(true);
    expect(volumeDated("volume-one", "2020-01-01")).toBe(true);
    expect(rewardDated("keepsake-v2-sash", "2027-03-12")).toBe(false);
    expect(rewardDated("stamp-v2-there", "2027-03-12")).toBe(false);
    expect(markDated("volume-two:resumed", "2027-03-12")).toBe(false);
    expect(markDated(VOLUME_ONE.filed, "2020-01-01")).toBe(true);
  });
});

describe("the dev opener (14b, 5)", () => {
  const fresh = async () => {
    vi.resetModules();
    return { dev: await import("@/rpg/dev-volumes"), hold: await import("@/lib/account-hold") };
  };
  afterEach(() => vi.unstubAllGlobals());

  it("opens a volume only on a development server at localhost or 127.0.0.1", async () => {
    for (const hostname of [undefined, "preview--puttlandia.base44.app", "puttlandia.base44.app", "localhost.evil.test", "192.168.1.4"]) {
      vi.stubGlobal("location", hostname === undefined ? undefined : { hostname });
      const { dev, hold } = await fresh();
      expect(dev.forceVolumeOpen("volume-two"), String(hostname)).toBe(false);
      expect(dev.forcedOpen("volume-two"), String(hostname)).toBe(false);
      expect(hold.accountSyncHeld(), String(hostname)).toBe(false);
    }
    for (const hostname of ["localhost", "127.0.0.1"]) {
      vi.stubGlobal("location", { hostname });
      const { dev } = await fresh();
      expect(dev.forceVolumeOpen("volume-two"), hostname).toBe(true);
      expect(dev.forcedOpen("volume-two"), hostname).toBe(true);
    }
  });

  it("holds the account's sync once a volume is forced open, for the rest of the page's life", async () => {
    vi.stubGlobal("location", { hostname: "localhost" });
    const { dev, hold } = await fresh();
    expect(hold.accountSyncHeld()).toBe(false);
    dev.forceVolumeOpen("volume-two");
    expect(hold.accountSyncHeld()).toBe(true);
    // Closing it again does not release it: what was played while forced is still in the save.
    dev.forceVolumeOpen("volume-two", false);
    expect(dev.forcedOpen("volume-two")).toBe(false);
    expect(hold.accountSyncHeld()).toBe(true);
  });
});

describe("the yearly race's offer with a full Docket (14b, 6)", () => {
  const RACE_2028 = liveDay(RULE, 2028);
  const DEFS = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
  const LOCK = "local:windmill-canton:lock-keeper";
  const ctx = { day: RACE_2028, volumeOpen: () => true, story: () => true };
  const done = Object.fromEntries([...VOLUME_TWO.chapters, VOLUME_TWO.finale].map((q) => [q.id, { s: q.steps.length, step: "", n: 0, at: "2027-03-14", done: "2027-04-01", cast: {}, c: {}, thanked: true, aside: false }]));
  const open = (id) => ({ s: 0, step: "a", n: 0, at: RACE_2028, done: "", cast: {}, c: {}, thanked: false, aside: false });
  const defs = (id) => questById(id, {}) || DEFS[id] || { id, steps: [{ id: "a" }] };
  const yearlyOffers = (quests) => offersFor(quests, defs, { offered: offeredOn(RACE_2028), ...ctx }).filter((o) => o.quest.startsWith("v2-yearly"));

  it("has its words, in the voice's rules", () => {
    expect(TRANSLATIONS.en.vo2Y3).toBe("Race day! The ducks are waiting, but your docket's full. Set something aside and come back, marshal.");
    expect(TRANSLATIONS.en.vo2Y3.length).toBeLessThanOrEqual(130);
    expect(lineProblems(TRANSLATIONS.en.vo2Y3)).toEqual([]);
    expect(VOLUME_TWO.yearly.full).toBe("vo2Y3");
  });

  it("is the race's offer with room, and with a full Docket the Lock Keeper says to make room, beginning nothing", () => {
    expect(yearlyOffers(done)).toEqual([{ id: "rpg|start|v2-yearly:2028", to: LOCK, key: "vo2Y1", quest: "v2-yearly:2028" }]);
    const full = { ...done, "x-one": open(), "x-two": open(), "x-three": open() };
    expect(yearlyOffers(full)).toEqual([{ id: "rpg|full|v2-yearly:2028", to: LOCK, key: "vo2Y3", quest: "v2-yearly:2028" }]);
    // Hearing it begins nothing: the rule stays at most three open.
    const heard = advance(full, defs, { kind: "town.talked", data: { person: LOCK, offer: "rpg|full|v2-yearly:2028" } }, ctx);
    expect(heard.quests["v2-yearly:2028"]).toBeUndefined();
    expect(heard.events.filter((e) => e.type === "started")).toEqual([]);
    // Not on another day, nor before the volume is done.
    expect(offersFor(full, defs, { offered: offeredOn("2028-06-11"), ...ctx, day: "2028-06-11" }).filter((o) => o.quest.startsWith("v2-yearly"))).toEqual([]);
    expect(offersFor(full, defs, { offered: offeredOn(RACE_2028), ...ctx, story: () => false }).filter((o) => o.quest.startsWith("v2-yearly"))).toEqual([]);
  });

  it("is in the lines doc under the yearly race", () => {
    const doc = readFileSync("docs/volumes/volume-two-lines.md", "utf8");
    const yearly = doc.slice(doc.indexOf("The yearly race (from 2028):"), doc.indexOf("The duckling (a companion's lines"));
    expect(yearly).toContain("| `vo2Y3` | Lock Keeper (race day, the Docket full) | Race day! The ducks are waiting, but your docket's full. Set something aside and come back, marshal. |");
  });
});
