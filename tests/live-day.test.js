import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { secondSaturday } from "@/lib/clock";
import { isLiveDay, isLiveRule, isThereMark, liveDay, parseThere, thereMark, thereToday, yearsThere } from "@/rpg/compendium/live";
import { secondSaturday as formSecondSaturday, volumeProblems } from "@/rpg/compendium/form";
import { advance, canStart, offersFor, startQuest } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";
import { compendiumContext } from "@/rpg/compendium/report";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { emptyLedger, markStory } from "@/lib/ledger";
import { withClaim } from "@/lib/save";
import { claimedCoins } from "@/economy/wallet";
import { QUEST_REWARDS, STANDING_REWARDS, YEARLY_FROM } from "@/economy/sources";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { forceVolumeOpen } from "@/rpg/dev-volumes";
import { QUESTS, VOLUME_ONE } from "@/rpg/quests/data";
import { VOLUME_TWO, parseStanding, standingFor } from "@/rpg/quests/volume-two";
import { offeredOn, questById } from "@/rpg/quests/index";
import { contextFor } from "@/rpg/quests/runtime";
import { coinsFor, claimKey } from "@/rpg/rewards";
import { stampsOf } from "@/rpg/moments";
import { keepsakesOf, ribbonYears, ribbonsOnWall } from "@/rpg/keepsakes";
import { drivesDue, setOff } from "@/rpg/pastimes/story-drives";
import { afterwardsOffers, coursePlaced, courseStage } from "@/rpg/lens/volume-two";
import { banksPlaced, foldLine, loopPlaced, peregrineRaceLine, raceDayOf, raceNotices, roadsidePlaced, thereDue, withThere } from "@/rpg/lens/race-day";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// A tentpole's live day (docs/design/m8-volume-two.md 5.1, milestone 8 PR 3): the day, the "I was there" mark once a
// year, and never progress. Race day itself (PR 6, below): the mark from a visit, the stamp, the ribbons, the yearly
// race, Fold's line, the Gazette and the course for everyone.

const RULE = "summer:second-saturday";

describe("a live day", () => {
  it("is the second Saturday of the first summer month, 2027 to 2030", () => {
    expect([2027, 2028, 2029, 2030].map((year) => liveDay(RULE, year))).toEqual(["2027-06-12", "2028-06-10", "2029-06-09", "2030-06-08"]);
    for (const year of [2027, 2028, 2029, 2030]) expect(new Date(`${liveDay(RULE, year)}T00:00:00Z`).getUTCDay()).toBe(6);
  });

  it("is known only for its own rules, and a year that is one", () => {
    expect(isLiveRule(RULE)).toBe(true);
    for (const rule of ["summer:first-saturday", "winter:second-saturday", "", null, "constructor", "toString"]) expect(isLiveRule(rule)).toBe(false);
    expect(liveDay("summer:first-saturday", 2027)).toBe(null);
    expect(liveDay(RULE, 2027.5)).toBe(null);
    expect(liveDay(RULE, "2027")).toBe(null);
  });

  it("is today only on that day", () => {
    expect(isLiveDay(RULE, "2027-06-12")).toBe(true);
    expect(isLiveDay(RULE, "2027-06-11")).toBe(false);
    expect(isLiveDay(RULE, "2028-06-12")).toBe(false);
    expect(isLiveDay(RULE, "")).toBe(false);
    expect(isLiveDay("nope", "2027-06-12")).toBe(false);
  });

  it("shares the clock's second Saturday with the volumes' opening days", () => {
    expect(formSecondSaturday).toBe(secondSaturday);
    expect(secondSaturday(2027, 3)).toBe("2027-03-13");
  });
});

describe("being there", () => {
  it("is one mark a year, filed once", () => {
    expect(thereMark("volume-two", 2027)).toBe("there:volume-two:2027");
    expect(thereMark("Volume Two", 2027)).toBe(null);
    expect(thereToday("volume-two", RULE, "2027-06-12", [])).toBe("there:volume-two:2027");
    expect(thereToday("volume-two", RULE, "2027-06-12", ["there:volume-two:2027"])).toBe(null);
    expect(thereToday("volume-two", RULE, "2027-06-12", (mark) => mark === "there:volume-two:2027")).toBe(null);
    expect(thereToday("volume-two", RULE, "2027-06-13", [])).toBe(null);
    // Last year's mark does not stand for this year's.
    expect(thereToday("volume-two", RULE, "2028-06-10", ["there:volume-two:2027"])).toBe("there:volume-two:2028");
    expect(yearsThere("volume-two", ["there:volume-two:2028", "volume-two:resumed", "there:volume-two:2027", "there:volume-one:2027"])).toEqual([2027, 2028]);
    expect(parseThere("there:volume-two:2027")).toEqual({ volume: "volume-two", year: 2027 });
    expect(isThereMark("volume-two:resumed")).toBe(false);
  });

  it("is never progress: no quest may wait for it", () => {
    const quest = { id: "waits", kind: "errand", title: "vo1A1", start: "given", requires: { story: ["there:volume-two:2027"] }, steps: [{ id: "one", when: { fact: "town.visited", building: "post" } }] };
    expect(validateQuest(quest).join("\n")).toMatch(/never progress/);
  });
});

describe("a quest that waits for a live day (requires.live)", () => {
  const quest = { id: "race", kind: "standing", title: "vo1A1", start: "given", requires: { live: RULE }, steps: [{ id: "one", when: { fact: "town.visited", building: "post" } }] };

  it("begins only on that day, and never without one", () => {
    expect(canStart(quest, {}, { day: "2027-06-12" })).toBe(true);
    expect(canStart(quest, {}, { day: "2027-06-13" })).toBe(false);
    expect(canStart(quest, {}, {})).toBe(false);
    expect(canStart(quest, {})).toBe(false);
  });

  it("is checked: a rule the game knows", () => {
    expect(validateQuest(quest)).toEqual([]);
    expect(validateQuest({ ...quest, requires: { live: "winter:never" } }).join("\n")).toMatch(/not a live day the game knows/);
  });
});

describe("the form's check A10 for a tentpole", () => {
  const ctx = compendiumContext();
  const volumeOne = VOLUMES[0];
  const withTentpole = (rule) => ({ ...volumeOne, tentpole: { quest: "finale", live: { rule, stamp: "", keepsake: "" } } });
  const a10 = (volume) => volumeProblems(volume, { ...ctx, volumes: [volume] }).filter((p) => p.check === "A10");

  it("passes a rule liveDay knows, and catches one it does not", () => {
    expect(a10(withTentpole(RULE))).toEqual([]);
    expect(a10(withTentpole("summer:third-sunday")).map((p) => p.text).join("\n")).toMatch(/summer:third-sunday.*not a live day/);
    // Volume One has no tentpole, and nothing changes for it.
    expect(a10(volumeOne)).toEqual([]);
  });
});

// --- Race day (milestone 8, PR 6; docs/design/m8-volume-two.md 5, 6.2, 6.4, 9) ---

const RACE_2027 = "2027-06-12";
const RACE_2028 = "2028-06-10";
const at = (day) => Date.parse(`${day}T12:00:00Z`);
// A player who has taken up the Ministry and filed Volume One; `marks` and `quests` added.
function player({ marks = [], quests = {} } = {}) {
  let ledger = markStory(emptyLedger(), VOLUME_ONE.filed);
  for (const mark of marks) ledger = markStory(ledger, mark);
  return { ...accept(emptyState(), at("2027-03-20")), ledger, quests: { prologue: { s: 1, step: "", n: 0, at: "2026-12-01", done: "2026-12-01" }, ...quests } };
}
const done = (day, c = {}) => ({ s: 9, step: "", n: 0, at: day, done: day, cast: {}, c, thanked: false, aside: false });
const finished = (extra = {}) => player({ marks: ["volume-two:resumed"], quests: { "v2-table": done("2027-05-01"), "v2-course": done("2027-04-20", { inspect: "buoy" }), ...extra } });

describe("race day stays dark with the volume", () => {
  it("does nothing while Volume Two is unread (readThrough null): no mark, no lines, nothing drawn", () => {
    const state = finished();
    expect(raceDayOf(state, RACE_2027)).toEqual({ open: false, live: false, year: 2027 });
    expect(thereDue(state, RACE_2027)).toBe(null);
    expect(withThere(state, RACE_2027)).toBe(state);
    expect(raceNotices(state, RACE_2027)).toEqual([]);
    expect(peregrineRaceLine(state, RACE_2027)).toBe(null);
    expect(loopPlaced(state, RACE_2027)).toEqual([]);
    expect(banksPlaced(state, { day: RACE_2027, bridges: [{ id: "b", s: 40 }] })).toEqual([]);
    expect(foldLine(state, RACE_2027)).toBe(null);
  });
});

describe("race day, with the volume open", () => {
  // The dev opener works only on this computer's own address (m8 14b), as a local `npm run dev` serves it.
  beforeEach(() => {
    vi.stubGlobal("location", { hostname: "localhost" });
    forceVolumeOpen("volume-two");
  });
  afterEach(() => {
    forceVolumeOpen("volume-two", false);
    vi.unstubAllGlobals();
  });

  it("files the there mark from a visit on race day, once a year, and it is never progress", () => {
    const state = player();
    expect(raceDayOf(state, RACE_2027)).toEqual({ open: true, live: true, year: 2027 });
    const there = withThere(state, RACE_2027);
    expect(there.ledger.story).toContain("there:volume-two:2027");
    expect(there.quests).toBe(state.quests);
    // Once: a second visit that day files nothing.
    expect(withThere(there, RACE_2027)).toBe(there);
    // Not on another day; not for a player who has not taken up the Ministry.
    expect(withThere(state, "2027-06-13")).toBe(state);
    expect(thereDue(emptyState(), RACE_2027)).toBe(null);
    // Next year's is its own.
    expect(thereDue(there, RACE_2028)).toBe("there:volume-two:2028");
  });

  it("hands out I WAS THERE once, from the first race day, with each later year added under it", () => {
    expect(stampsOf(player()).some((s) => s.id === "stamp-v2-there")).toBe(false);
    const one = stampsOf(player({ marks: ["there:volume-two:2027"] })).filter((s) => s.id === "stamp-v2-there");
    expect(one).toEqual([expect.objectContaining({ id: "stamp-v2-there", words: "stampWasThere", sub: "stampRaceDay", years: [2027], day: RACE_2027 })]);
    const three = stampsOf(player({ marks: ["there:volume-two:2029", "there:volume-two:2027", "there:volume-two:2028"] })).filter((s) => s.id === "stamp-v2-there");
    expect(three).toHaveLength(1);
    expect(three[0].years).toEqual([2027, 2028, 2029]);
    expect(three[0].day).toBe(RACE_2027);
  });

  it("hangs the ribbons rack from the first year, one ribbon a year there or marshalled", () => {
    expect(keepsakesOf(player()).some((k) => k.id === "keepsake-v2-race-ribbons")).toBe(false);
    expect(ribbonsOnWall(player())).toEqual([]);
    const there = player({ marks: ["there:volume-two:2027", "there:volume-two:2028"] });
    expect(keepsakesOf(there).some((k) => k.id === "keepsake-v2-race-ribbons")).toBe(true);
    expect(ribbonsOnWall(there)).toEqual([2027, 2028]);
    // A yearly race marshalled counts its year too (once, with being there that year).
    const marshalled = player({ marks: ["there:volume-two:2027", "there:volume-two:2028"], quests: { "v2-yearly:2028": done(RACE_2028), "v2-yearly:2029": done("2029-06-20"), "v2-yearly:2030": { ...done(""), done: "" } } });
    expect(ribbonYears(marshalled)).toEqual([2027, 2028, 2029]);
  });

  it("offers the yearly race only on race day, from 2028, and only once the volume is done", () => {
    const yearly = VOLUME_TWO.yearly;
    expect(yearly.from).toBe(YEARLY_FROM);
    expect(QUESTS).toContain(yearly);
    // Offered under the year's id, from 2028; in 2027 there is no yearly race.
    expect(offeredOn(RACE_2027).some((q) => q.base === "v2-yearly" || q.id === "v2-yearly")).toBe(false);
    expect(offeredOn(RACE_2028).map((q) => q.id)).toContain("v2-yearly:2028");
    expect(offeredOn(RACE_2028).some((q) => q.id === "v2-yearly")).toBe(false);
    const offers = (state, day) => offersFor(state.quests, (id) => questById(id, state.quests), { offered: offeredOn(day), ...contextFor(state, at(day)) }).filter((o) => o.quest.startsWith("v2-yearly"));
    expect(offers(finished(), RACE_2028)).toEqual([{ id: "rpg|start|v2-yearly:2028", to: "local:windmill-canton:lock-keeper", key: "vo2Y1", quest: "v2-yearly:2028" }]);
    expect(offers(finished(), "2028-06-11")).toEqual([]);
    expect(offers(player(), RACE_2028)).toEqual([]);
    // Begun by talking to the Lock Keeper, a drive step first: its slip is due at once.
    const begun = advance(finished().quests, (id) => questById(id, {}), { kind: "town.talked", data: { person: "local:windmill-canton:lock-keeper", offer: "rpg|start|v2-yearly:2028" } }, { day: RACE_2028, ...contextFor(finished(), at(RACE_2028)) });
    expect(begun.events).toContainEqual({ type: "started", quest: "v2-yearly:2028" });
    const state = { ...finished(), quests: begun.quests };
    expect(drivesDue(state, "v2-yearly:2028")).toEqual(["v2-marshal"]);
    expect(setOff(state, { id: "v2-marshal", quest: "v2-yearly:2028", step: "marshal", today: RACE_2028 })?.drives?.out?.quest).toBe("v2-yearly:2028");
    // Its own year: a later year's copy is another quest.
    expect(offers({ ...state, quests: { ...state.quests, "v2-yearly:2028": done(RACE_2028) } }, "2029-06-09").map((o) => o.quest)).toEqual(["v2-yearly:2029"]);
  });

  it("finishes the year by the marshal's drive and the finish, and the roadside speakers stand while it is aboard", () => {
    const quest = questById("v2-yearly:2028", {});
    expect(quest).toEqual(standingFor(VOLUME_TWO.yearly, 2028));
    expect(parseStanding(quest.id)).toEqual({ base: "v2-yearly", year: 2028 });
    expect(standingFor(VOLUME_TWO.yearly, 2027)).toBe(null);
    let quests = startQuest({}, quest, RACE_2028);
    const fact = { kind: "pastime.finished", data: { pastime: "drive:v2-marshal", outcome: "alongside", chapter: "v2-yearly:2028" } };
    // The race chapter's drive does not move the year's, nor another year's.
    expect(advance(quests, () => quest, { ...fact, data: { ...fact.data, chapter: "v2-race" } }, { day: RACE_2028 }).quests).toBe(quests);
    quests = advance(quests, () => quest, fact, { day: RACE_2028 }).quests;
    expect(quests["v2-yearly:2028"].step).toBe("finish");
    expect(quest.steps[1].scene.map((l) => l.key)).toEqual(["vo2R17", "vo2Y2"]);
    // The speakers: at the bridges in order, the Kiosk Keeper at the lagoon, only while the marshal drives.
    const bridges = [{ id: "b1", s: 40 }, { id: "b2", s: 90 }];
    const begun = { ...finished(), quests: startQuest(finished().quests, quest, RACE_2028) };
    expect(roadsidePlaced(begun, { bridges })).toEqual([]);
    const aboard = setOff(begun, { id: "v2-marshal", quest: quest.id, step: "marshal", today: RACE_2028 });
    const speakers = roadsidePlaced(aboard, { bridges });
    expect(speakers.map((s) => [s.spot, s.figure.id])).toEqual([
      ["b1", "waiter-73dab1"],
      ["b2", "tour-guide-1b0428"],
      ["duckway", "barista-505240"],
    ]);
  });

  it("pays the yearly race once a year, by the year's claim", () => {
    const quest = questById("v2-yearly:2028", {});
    expect(coinsFor(quest)).toBe(150);
    expect(coinsFor(questById("v2-yearly:2029", {}))).toBe(150);
    expect(QUEST_REWARDS["v2-yearly"]).toBe(150);
    expect(claimKey("v2-yearly:2028")).toBe("yearly:v2-yearly:2028");
    expect(Object.hasOwn(STANDING_REWARDS, "v2-yearly:2027")).toBe(false);
    expect(Object.keys(STANDING_REWARDS)[0]).toBe(`v2-yearly:${YEARLY_FROM}`);
    let save = withClaim({ claimed: {} }, claimKey("v2-yearly:2028"), 150);
    expect(withClaim(save, claimKey("v2-yearly:2028"), 150)).toBe(save);
    save = withClaim(save, claimKey("v2-yearly:2029"), 150);
    expect(claimedCoins(save, "2029-07-01")).toBe(300);
    // A made-up year before the first pays nothing.
    expect(claimedCoins(withClaim({ claimed: {} }, "yearly:v2-yearly:2027", 150), "2029-07-01")).toBe(0);
    expect(claimedCoins(withClaim({ claimed: {} }, "quest:v2-yearly:2028", 150), "2029-07-01")).toBe(0);
  });

  it("has Inspector Fold at the lock on the next race day only for a player who named a buoy", () => {
    expect(foldLine(finished(), RACE_2027)).toBe("vo2Z9");
    expect(foldLine(finished(), "2027-06-13")).toBe(null);
    // Only the first race day after the volume.
    expect(foldLine(finished(), RACE_2028)).toBe(null);
    // Not for the other two choices, nor before the volume is done.
    for (const inspect of ["bend", "water"]) expect(foldLine(finished({ "v2-course": done("2027-04-20", { inspect }) }), RACE_2027)).toBe(null);
    expect(foldLine(player({ quests: { "v2-course": done("2027-04-20", { inspect: "buoy" }) } }), RACE_2027)).toBe(null);
    // Finished on race day itself: next year's.
    const late = finished({ "v2-table": done(RACE_2027) });
    expect(foldLine(late, RACE_2027)).toBe(null);
    expect(foldLine(late, RACE_2028)).toBe("vo2Z9");
  });

  it("prints the Gazette's lines on the right days", () => {
    const open = player();
    expect(raceNotices(open, RACE_2027).map((n) => n.key)).toEqual(["vo2Z6"]);
    expect(raceNotices(open, "2027-06-13").map((n) => n.key)).toEqual(["vo2Z7"]);
    expect(raceNotices(open, "2027-06-14")).toEqual([]);
    expect(raceNotices(open, "2027-06-11")).toEqual([]);
    // The anniversary only for a player who finished the volume.
    expect(raceNotices(open, "2027-06-28")).toEqual([]);
    expect(raceNotices(finished(), "2027-06-28").map((n) => n.key)).toEqual(["vo2Z5"]);
    expect(raceNotices(finished(), "2028-06-28").map((n) => n.key)).toEqual(["vo2Z5"]);
  });

  it("draws the course on the Duckway for everyone on race day, whatever their own progress", () => {
    const fresh = player();
    const bridges = [{ id: "b1", s: 40 }];
    expect(coursePlaced(fresh, { bridges, day: "2027-06-13" })).toEqual([]);
    const placed = coursePlaced(fresh, { bridges, day: RACE_2027 });
    expect(placed.map((p) => p.id)).toEqual(["v2-lock", "v2-bunting-lamp:b1:-1", "v2-bunting-lamp:b1:1", "v2-bunting:b1", "v2-buoy-0", "v2-buoy-1", "v2-buoy-2", "v2-finish", "v2-beach:bucket"]);
    // The lock's sign names no course for a player who has not named one; the bunting is white until chosen.
    expect(placed[0].params.sign).toBeUndefined();
    expect(placed.find((p) => p.id.startsWith("v2-bunting:")).params.model.flagA).toBe("#FFFDF6");
    expect(courseStage(fresh, { day: RACE_2027 })).toEqual({ lock: "canton", bunting: ["#FFFDF6"], buoys: true, named: null, table: false });
    // The banks have townsfolk and the marshal's flags; the town has its lamps and bunting.
    const banks = banksPlaced(fresh, { day: RACE_2027, bridges });
    expect(banks.filter((b) => b.figure).length).toBeGreaterThan(3);
    expect(banks.filter((b) => b.asset === "checkered-flag-81784a")).toHaveLength(1);
    expect(banksPlaced(fresh, { day: RACE_2027, bridges, marshalling: true }).some((b) => b.asset)).toBe(false);
    const loop = loopPlaced(fresh, RACE_2027);
    expect(loop.filter((p) => p.asset === "globe-lamp-346cb6")).toHaveLength(5);
    const bunting = loop.filter((p) => p.asset === "bunting-run-2ac207");
    expect(bunting).toHaveLength(4);
    for (const run of bunting) expect(run.params.hung.span).toBeGreaterThan(5);
    expect(peregrineRaceLine(fresh, RACE_2027)).toBe("vo2Z8");
    expect(peregrineRaceLine(fresh, "2027-06-13")).toBe(null);
  });

  it("gives the Angler his race-day line, once the volume is done", () => {
    const day = RACE_2027;
    const lines = afterwardsOffers(finished(), day).filter((o) => o.to === "walker:angler");
    expect(lines.map((o) => o.key)).toEqual(["vo2Z2"]);
    expect(afterwardsOffers(player(), day)).toEqual([]);
    expect(afterwardsOffers(finished(), "2027-06-13").some((o) => o.key === "vo2Z2")).toBe(false);
  });

  it("has every race-day line in strings.js, through the voice rules", () => {
    const en = TRANSLATIONS.en;
    for (const key of ["vo2Y1", "vo2Y2", "vo2Z2", "vo2Z5", "vo2Z6", "vo2Z7", "vo2Z8", "vo2Z9"]) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key]), key).toEqual([]);
    }
  });
});
