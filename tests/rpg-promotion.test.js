import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { CLAIM_SOURCES, PROMOTION_PAY } from "@/economy/sources";
import { claimedCoins } from "@/economy/wallet";
import { GREETINGS, NOTE_PS, promotedDays, promotedId, circularKey, claimKey, commissionNews, isTitleGrade, lastOpened, letterFor, notePs, opensAtGrade, promotionWaiting, shortKey, termOf } from "@/rpg/promotion";
import { circularNotices, greetingOffers } from "@/rpg/promotion-news";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { noticesFor, resetGazetteNotices, setGazetteNotices } from "@/lib/gazette-notices";
import { MAX_LINE_LENGTH, lineProblems } from "@/dialogue/voice";
import { UNLOCKS, promotionBonus } from "@/rpg/unlocks";
import { GRADE_TITLES } from "@/rpg/titles";
import { readLetter } from "@/rpg/letters";
import { dayNumber, recordFact } from "@/rpg/ledger";
import { TRANSLATIONS } from "@/lib/strings";

// Promotion letters (docs/design/m4-volume-one.md 9; build step 8): worked out from the grade, never stored.

const { en } = TRANSLATIONS;
const AT = Date.parse("2026-11-17T12:00:00Z");
const claimedBelow = (n) => (key) => Number(key.split(":")[1]) <= n;
const words = (row) => {
  const out = [row.key];
  for (const value of Object.values(row.vars || {})) if (value?.key) out.push(value.key);
  return out;
};

describe("a letter for every grade", () => {
  it("is a Commission at a title grade, a Note otherwise, and a term from Grade 40", () => {
    expect([3, 5, 8, 10, 15, 20, 25, 30, 40, 50].every(isTitleGrade)).toBe(true);
    expect([2, 4, 7, 11, 31, 39, 41].some(isTitleGrade)).toBe(false);
    expect(GRADE_TITLES.map(([g]) => g).filter((g) => g > 1)).toEqual([3, 5, 8, 10, 15, 20, 25, 30]);
    expect(letterFor(3, 2, claimedBelow(2))).toMatchObject({ id: "grade:3", kind: "commission", title: 3, ps: "promoPs3", total: 100 });
    expect(letterFor(7, 6, claimedBelow(6))).toMatchObject({ kind: "note", title: null, total: 100 });
    expect(letterFor(40, 39, claimedBelow(39))).toMatchObject({ kind: "commission", title: 40, term: 2, ps: "promoPsTerm", total: 500 });
    expect(termOf(50)).toBe(3);
  });
  it("lists what the Unlocks table opens at the grade, and nothing it does not", () => {
    const three = letterFor(3, 2, claimedBelow(2));
    expect(three.rows.map((row) => row.id)).toEqual(["wallet:2"]);
    const ten = letterFor(10, 9, claimedBelow(9));
    expect(ten.rows.map((row) => row.id)).toEqual(["charges:2", "car:level-3", "car:golf-cart"]);
    expect(letterFor(11, 10, claimedBelow(10)).rows).toEqual([]);
    for (let g = 2; g <= 60; g++) for (const id of opensAtGrade(g)) expect(UNLOCKS.some((row) => row.id === id && row.track === "grade" && row.step === g)).toBe(true);
  });
  it("has every word it needs, at every grade", () => {
    for (let g = 2; g <= 60; g++) {
      const letter = letterFor(g, g - 1, claimedBelow(g - 1));
      for (const row of letter.rows) for (const key of words(row)) expect(en[key], `${g}: ${key}`).toBeTruthy();
      expect(en[letter.ps], `${g}: ${letter.ps}`).toBeTruthy();
      if (letter.kind === "commission" && !letter.term) {
        expect(en[`promoTitle${letter.title}`]).toBeTruthy();
        expect(en[`promoBody${letter.title}`]).toBeTruthy();
      }
    }
  });
  it("deals a Note's postscript by the grade: never the same two grades running, the same for everyone", () => {
    const seen = new Set();
    for (let g = 2; g <= 200; g++) {
      expect(notePs(g)).not.toBe(notePs(g + 1));
      seen.add(notePs(g));
    }
    expect(seen.size).toBe(NOTE_PS);
    expect(notePs(7)).toBe(notePs(7));
  });
});

describe("several grades at once", () => {
  it("makes one letter for the highest, listing all that opened, paying each grade once", () => {
    const letter = letterFor(8, 5, claimedBelow(5));
    expect(letter).toMatchObject({ id: "grade:8", grades: [6, 7, 8], kind: "commission", title: 8, total: 300 });
    expect(letter.rows.filter((row) => row.own).map((row) => row.id)).toEqual(["permit:rangefinder", "car:convertible"]);
    expect(letter.rows.filter((row) => !row.own).map((row) => [row.grade, row.id])).toEqual([
      [6, "wallet:3"],
      [6, "car:school-bus"],
      [7, "permit:gimme-ribbon"],
    ]);
    expect(letter.bonuses.map((bonus) => bonus.key)).toEqual(["promotion:6", "promotion:7", "promotion:8"]);
  });
  it("is a Commission for the highest title crossed, even when the grade reached has none", () => {
    expect(letterFor(12, 9, claimedBelow(9))).toMatchObject({ kind: "commission", title: 10, grade: 12 });
    expect(letterFor(9, 8, claimedBelow(8))).toMatchObject({ kind: "note" });
  });
  it("pays a grade left unclaimed with the next letter, and never one already claimed", () => {
    const letter = letterFor(8, 7, (key) => key !== "promotion:4" && Number(key.split(":")[1]) <= 7);
    expect(letter.bonuses.map((bonus) => bonus.grade)).toEqual([4, 8]);
    expect(letterFor(8, 7, () => true).bonuses).toEqual([]);
  });
});

describe("waiting at the Post Office", () => {
  // A Ministry player with some aces holed (each pays 50 merit to the Grade track: 80 is Grade 2, 240 Grade 3).
  const PROLOGUE_DONE = { s: 99, step: "", n: 0, at: AT, done: AT, cast: {}, c: {}, thanked: false, aside: false };
  const withAces = (n, { prologue = PROLOGUE_DONE } = {}) => {
    const accepted = accept(emptyState(), AT);
    const state = prologue ? { ...accepted, quests: { ...accepted.quests, prologue } } : accepted;
    let ledger = state.ledger;
    for (let i = 0; i < n; i++) ledger = recordFact(ledger, { fact: { kind: "round.finished", data: { result: "Ace" } }, device: "a", day: "2026-11-17", at: i + 1 });
    return { ...state, ledger };
  };
  it("none without the Ministry, none at Grade 1", () => {
    expect(promotionWaiting(emptyState())).toBe(null);
    expect(promotionWaiting(withAces(1))).toBe(null);
  });
  it("waits until the prologue is done, then covers the grades climbed meanwhile (owner, 2026-11-18)", () => {
    expect(promotionWaiting(withAces(5, { prologue: null }))).toBe(null);
    expect(promotionWaiting(withAces(5, { prologue: { ...PROLOGUE_DONE, done: undefined, s: 2 } }))).toBe(null);
    expect(promotionWaiting(withAces(5))).toMatchObject({ id: "grade:3", grades: [2, 3] });
  });
  it("waits from the grade reached, and is gone once opened", () => {
    const state = withAces(5);
    expect(promotionWaiting(state)).toMatchObject({ id: "grade:3", grades: [2, 3], kind: "commission", total: 200 });
    expect(promotionWaiting(readLetter(state, "grade:3"))).toBe(null);
  });
  it("is gone once its letter is opened, and the next grade starts after it", () => {
    expect(lastOpened([])).toBe(1);
    expect(lastOpened(["grade:3", "grade:8", "x:12", "grade:nope"])).toBe(8);
    const read = readLetter({ read: ["grade:3"] }, "grade:8").read;
    expect(lastOpened(read)).toBe(8);
    expect(letterFor(8, lastOpened(read))).toBe(null);
    expect(letterFor(9, lastOpened(read), claimedBelow(8))).toMatchObject({ grades: [9] });
  });
});

describe("the postal order's claims", () => {
  it("pays the same bonus as the rule, once per grade, from Grade 2", () => {
    for (let g = 2; g <= 100; g++) expect(PROMOTION_PAY[String(g)]).toBe(promotionBonus(g));
    expect(PROMOTION_PAY["1"]).toBeUndefined();
    expect(CLAIM_SOURCES.promotion.ids).toBe(PROMOTION_PAY);
    expect(claimKey(8)).toBe("promotion:8");
  });
  it("counts in the wallet, and a made-up claim pays nothing more than the rule", () => {
    expect(claimedCoins({ claimed: { "promotion:8": 100, "promotion:12": 200 } })).toBe(300);
    expect(claimedCoins({ claimed: { "promotion:8": 5000 } })).toBe(100);
    expect(claimedCoins({ claimed: { "promotion:1": 100, "promotion:x": 100 } })).toBe(0);
  });
});

describe("the fanfare after a Commission", () => {
  const playing = (promoted = {}) => ({ ...accept(emptyState(), AT), read: Object.entries(promoted).map(([g, d]) => promotedId(g, d)) });
  it("keeps the day each Commission was filed in the read list, with no field of its own, the earlier day joining two copies", () => {
    expect(promotedId(8, "2026-11-17")).toBe("promoted:8@2026-11-17");
    const a = sanitizeMinistry({ ...emptyMinistry(), read: ["grade:8", promotedId(8, "2026-11-19")] });
    const b = sanitizeMinistry({ ...emptyMinistry(), read: ["grade:10", promotedId(8, "2026-11-17"), promotedId(10, "2026-11-20")] });
    // The published copy's own cleaning keeps them: the read list's ids already allow this shape.
    expect(a.read).toContain("promoted:8@2026-11-19");
    expect(Object.keys(sanitizeMinistry({ ...emptyMinistry(), read: [promotedId(8, "2026-11-17")] })).sort()).toEqual(Object.keys(emptyMinistry()).sort());
    expect(promotedDays(mergeMinistry(a, b).read)).toEqual({ 8: "2026-11-17", 10: "2026-11-20" });
    expect(promotedDays(mergeMinistry(b, a).read)).toEqual({ 8: "2026-11-17", 10: "2026-11-20" });
    expect(promotedDays(["promoted:x@2026-11-17", "promoted:8@not-a-day", "grade:8"])).toEqual({});
  });
  it("is in the news the day after and the day after that, the highest title first", () => {
    const state = playing({ 8: "2026-11-17", 3: "2026-11-16" });
    expect(commissionNews(state, "2026-11-17", dayNumber)).toMatchObject({ grade: 3 });
    expect(commissionNews(state, "2026-11-18", dayNumber)).toMatchObject({ grade: 8 });
    expect(commissionNews(state, "2026-11-19", dayNumber)).toMatchObject({ grade: 8 });
    expect(commissionNews(state, "2026-11-20", dayNumber)).toBe(null);
    expect(commissionNews({ ...emptyState(), read: [promotedId(8, "2026-11-17")] }, "2026-11-18", dayNumber)).toBe(null);
  });
  it("prints a Court Circular in the player's own Gazette, naming whom it appoints", () => {
    const state = playing({ 8: "2026-11-17" });
    const [notice] = circularNotices(state, { day: "2026-11-18", name: "Gallant Turnip" });
    expect(notice).toMatchObject({ id: "circular:8", kind: "circular", head: "Court Circular" });
    expect(notice.text).toBe("By command of the Crown, Gallant Turnip, of Puttington, is appointed Assistant Registrar of Fairways.");
    expect(circularNotices(state, { day: "2026-11-18", name: null })).toEqual([]);
    expect(circularNotices(state, { day: "2026-11-17", name: "Gallant Turnip" })).toEqual([]);
    resetGazetteNotices();
    const off = setGazetteNotices("test", ({ day }) => circularNotices(state, { day, name: "Gallant Turnip" }));
    expect(noticesFor("2026-11-18").circular).toMatchObject({ id: "circular:8" });
    expect(noticesFor("2026-11-18").line).toBe(null);
    off();
  });
  it("has the townsfolk greet the new title, once each a day, in the voice, after any quest's line", () => {
    const state = playing({ 8: "2026-11-17" });
    const offers = greetingOffers(state, "2026-11-18");
    expect(offers.length).toBeGreaterThan(5);
    for (const offer of offers) {
      expect(offer.text).toContain("Registrar");
      // Low: a quest's or a custom's line for that person is said first (milestone 4's review, M4-06).
      expect(offer.low).toBe(true);
      expect(offer.id).toBe(`promo-greet:8:${offer.to}:2026-11-18`);
    }
    expect(greetingOffers(state, "2026-11-17")).toEqual([]);
    expect(greetingOffers(state, "2026-11-20")).toEqual([]);
    // Talked to today: their first line was said.
    const person = offers[0].to;
    const ledger = recordFact(state.ledger, { fact: { kind: "town.talked", data: { person } }, device: "a", day: "2026-11-18", at: 2 });
    expect(greetingOffers({ ...state, ledger }, "2026-11-18").some((offer) => offer.to === person)).toBe(false);
  });
  it("keeps every greeting and every Circular line to the townsfolk's rules", () => {
    for (let n = 1; n <= GREETINGS; n++) {
      for (const grade of [3, 5, 8, 10, 15, 20, 25, 30, 40]) {
        const line = en[`promoGreet${n}`].replace("{title}", en[shortKey(grade)]);
        expect(lineProblems(line), line).toEqual([]);
        expect(line.length).toBeLessThanOrEqual(MAX_LINE_LENGTH);
      }
    }
    for (const grade of [3, 5, 8, 10, 15, 20, 25, 30, 40]) expect(en[circularKey(grade)], String(grade)).toBeTruthy();
  });
});
