import { describe, expect, it } from "vitest";
import { BAKES, CHAPTER_CLASS, CLASSES, FEUD, allPinned, bestOf, deal, emptyRun, feudRanking, nextStepOf, outcomeOf, pin, withFork } from "@/rpg/customs/judging";
import { CUSTOMS, customClaims, wayOf } from "@/rpg/customs/index";
import { emptyMinistry, mergeMinistry, sanitizeMinistry, withCustomFinish } from "@/lib/ministry-record";
import { DAILY_SOURCES } from "@/economy/sources";
import { sanitizeSave, withDayClaim } from "@/lib/save";
import { advance } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";

// Milestone 3 step 3.8 (docs/design/m3b-customs.md): the custom frame's record, claims and quest step; The Judging.

const DAY = "2026-12-01";
const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1) + i * 86400000).toISOString().slice(0, 10));

// Pin the four places in the order given (entry numbers, best place first).
const pinAll = (run, order) => order.reduce((r, n, place) => pin(r, { n, place }), run);
const testAll = (dealt, run, forks = ["taste", "think"]) => dealt.entries.reduce((r, e) => forks.reduce((r2, fork) => withFork(dealt, r2, { n: e.n, fork }), r), run);

describe("The Judging's deal", () => {
  it("is the same class and entries for everyone on a day, and another class on another day", () => {
    expect(deal(DAY)).toEqual(deal(DAY));
    expect(new Set(days.map((d) => deal(d).cls)).size).toBeGreaterThan(5);
    for (const d of days) {
      const dealt = deal(d);
      expect(CLASSES).toContain(dealt.cls);
      expect(dealt.entries).toHaveLength(4);
      expect(new Set(dealt.entries.map((e) => e.baker)).size).toBe(4);
      for (const e of dealt.entries) expect(Object.keys(BAKES)).toContain(e.bake);
      expect(dealt.emergency.n).toBeGreaterThanOrEqual(0);
      expect(dealt.emergency.n).toBeLessThan(4);
    }
  });

  it("always has the feud's two bakes in the chapter's Open Bake", () => {
    for (const d of days.slice(0, 20)) {
      const dealt = deal(d, { chapter: true });
      expect(dealt.cls).toBe(CHAPTER_CLASS);
      expect(dealt.entries.find((e) => e.bake === "sponge").baker).toBe(FEUD.sponge);
      expect(dealt.entries.find((e) => e.bake === "gingerbread").baker).toBe(FEUD.gingerbread);
    }
  });
});

describe("The Judging's forks and rosettes", () => {
  it("uses each fork once an entry, and the Emergency fork only on the struck entry once it has happened", () => {
    const dealt = deal(DAY);
    let run = withFork(dealt, emptyRun(), { n: 0, fork: "taste" });
    expect(withFork(dealt, run, { n: 0, fork: "taste" })).toBe(run);
    const other = (dealt.emergency.n + 1) % 4;
    expect(withFork(dealt, run, { n: other, fork: "emergency", happened: true })).toBe(run);
    expect(withFork(dealt, run, { n: dealt.emergency.n, fork: "emergency" })).toBe(run);
    run = withFork(dealt, run, { n: dealt.emergency.n, fork: "emergency", happened: true });
    expect(run.saved).toBe(true);
  });

  it("gives every entry a rosette, each place once; a place moved takes it from its last entry", () => {
    let run = pin(emptyRun(), { n: 0, place: 0 });
    run = pin(run, { n: 1, place: 0 });
    expect(run.rosettes).toEqual([null, 0, null, null]);
    run = pinAll(run, [2, 3, 0, 1]);
    expect(allPinned(run)).toBe(true);
    expect(allPinned(pin(run, { n: 2, place: null }))).toBe(false);
  });
});

describe("The Judging's next-step line", () => {
  it("follows the Order of Proceedings: test, the emergency when it happens, pin, read", () => {
    const dealt = deal(DAY);
    expect(nextStepOf(dealt, emptyRun(), { phase: "test" })).toEqual({ key: "judgNextTest", n: 4 });
    expect(nextStepOf(dealt, emptyRun(), { phase: "test", struck: true })).toEqual({ key: "judgNextEmergency", n: dealt.emergency.n + 1 });
    const three = [0, 1, 2].reduce((r, n) => withFork(dealt, r, { n, fork: "taste" }), emptyRun());
    expect(nextStepOf(dealt, three, { phase: "test" })).toEqual({ key: "judgNextTestOne" });
    // The Emergency Fork alone does not count as testing an entry.
    const saved = withFork(dealt, emptyRun(), { n: dealt.emergency.n, fork: "emergency", happened: true });
    expect(nextStepOf(dealt, saved, { phase: "test", struck: true })).toEqual({ key: "judgNextTest", n: 4 });
    expect(nextStepOf(dealt, testAll(dealt, emptyRun()), { phase: "test" })).toEqual({ key: "judgNextAward" });
    expect(nextStepOf(dealt, emptyRun(), { phase: "award" })).toEqual({ key: "judgNextPin", n: 4 });
    expect(nextStepOf(dealt, pinAll(emptyRun(), [0, 1, 2]), { phase: "award" })).toEqual({ key: "judgNextPinOne" });
    expect(nextStepOf(dealt, pinAll(emptyRun(), [0, 1, 2, 3]), { phase: "award" })).toEqual({ key: "judgNextRead" });
  });
});

describe("The Judging's seven verdicts", () => {
  // Find a day whose deal suits a case.
  const find = (test, options) => days.map((d) => deal(d, options)).find(test);

  it("names each from a recorded run, in order", () => {
    const plain = find((d) => !BAKES[d.entries[bestOf(d)].bake].architectural && d.cls !== "anything-architectural" && d.emergency.n !== bestOf(d));
    const best = bestOf(plain);
    const rest = [0, 1, 2, 3].filter((n) => n !== best);
    // Nothing tested.
    expect(outcomeOf(plain, pinAll(emptyRun(), [best, ...rest]))).toBe("shrug");
    // Best first, every entry tested twice.
    expect(outcomeOf(plain, pinAll(testAll(plain, emptyRun()), [best, ...rest]))).toBe("ages");
    // Best first, briskly.
    expect(outcomeOf(plain, pinAll(withFork(plain, emptyRun(), { n: best, fork: "taste" }), [best, ...rest]))).toBe("steady");
    // Something else first: one that is not architectural nor rescued.
    const notBest = rest.find((n) => !BAKES[plain.entries[n].bake].architectural && n !== plain.emergency.n) ?? rest[0];
    const others = rest.filter((n) => n !== notBest);
    // The best Highly Commended.
    expect(outcomeOf(plain, pinAll(testAll(plain, emptyRun()), [notBest, ...others, best]))).toBe("bold");
    expect(outcomeOf(plain, pinAll(testAll(plain, emptyRun()), [notBest, best, ...rest.filter((n) => n !== notBest)]))).toBe("fair");
    // The rescued one, not the best, first.
    const saved = withFork(plain, testAll(plain, emptyRun()), { n: plain.emergency.n, fork: "emergency", happened: true });
    const rescued = plain.emergency.n;
    if (!BAKES[plain.entries[rescued].bake].architectural) expect(outcomeOf(plain, pinAll(saved, [rescued, best, ...rest.filter((n) => n !== rescued)]))).toBe("sentiment");
    // An architectural bake first, in a class that is not for one.
    const arch = find((d) => d.cls !== "anything-architectural" && d.entries.some((e) => BAKES[e.bake].architectural));
    const archN = arch.entries.find((e) => BAKES[e.bake].architectural).n;
    expect(outcomeOf(arch, pinAll(testAll(arch, emptyRun()), [archN, ...[0, 1, 2, 3].filter((n) => n !== archN)]))).toBe("upset");
  });

  it("says which way each went, and every one is in the registry", () => {
    for (const id of ["shrug", "upset", "sentiment", "bold"]) expect(wayOf("fondant-hills", id)).toBe("charmingly");
    for (const id of ["ages", "steady", "fair"]) expect(wayOf("fondant-hills", id)).toBe("beautifully");
    expect(wayOf("fondant-hills", "nonsense")).toBeNull();
    expect(Object.keys(CUSTOMS["fondant-hills"].outcomes)).toHaveLength(7);
  });

  it("stores the feud's ranking in the chapter only", () => {
    const dealt = deal(DAY, { chapter: true });
    const s = dealt.entries.find((e) => e.bake === "sponge").n;
    const g = dealt.entries.find((e) => e.bake === "gingerbread").n;
    const others = [0, 1, 2, 3].filter((n) => n !== s && n !== g);
    expect(feudRanking(dealt, pinAll(emptyRun(), [s, g, ...others]))).toBe("sponge");
    expect(feudRanking(dealt, pinAll(emptyRun(), [...others, g, s]))).toBe("gingerbread");
    expect(feudRanking(deal(DAY), pinAll(emptyRun(), [0, 1, 2, 3]))).toBeNull();
  });
});

describe("the custom frame", () => {
  it("pays 30 charmingly and 50 beautifully, once a day, a better round topping up only the 20", () => {
    expect(DAILY_SOURCES.custom_fondant.most + DAILY_SOURCES.custom_fondant_fine.most).toBe(50);
    let save = sanitizeSave({}, "a");
    const pay = (s, way) => customClaims("fondant-hills", way).reduce((next, [source, coins]) => withDayClaim(next, source, DAY, coins), s);
    const total = (s) => Object.values(s.claim_days || {}).flat().reduce((a, b) => a + b, 0);
    save = pay(save, "charmingly");
    expect(total(save)).toBe(30);
    save = pay(save, "beautifully");
    expect(total(save)).toBe(50);
    save = pay(save, "beautifully");
    expect(total(save)).toBe(50);
    expect(customClaims("nowhere", "beautifully")).toEqual([]);
  });

  it("keeps the record: outcomes by union, the larger count, the later day, never counted twice", () => {
    let a = withCustomFinish(emptyMinistry(), { province: "fondant-hills", outcome: "ages", day: DAY });
    a = withCustomFinish(a, { province: "fondant-hills", outcome: "upset", day: DAY });
    const b = withCustomFinish(emptyMinistry(), { province: "fondant-hills", outcome: "shrug", day: "2026-12-02" });
    const joined = mergeMinistry(a, b).customs["fondant-hills"];
    expect(joined).toEqual({ seen: ["ages", "shrug", "upset"], day: "2026-12-02", n: 2, extra: 0 });
    expect(mergeMinistry(mergeMinistry(a, b), a).customs["fondant-hills"].n).toBe(2);
    // Malformed entries dropped.
    const raw = { ...emptyMinistry(), customs: { "fondant-hills": { seen: ["Bad Id", "ages"], n: -3, day: "x" }, nowhere: { seen: ["ages"] }, __proto__: { n: 9 } } };
    expect(sanitizeMinistry(raw).customs).toEqual({ "fondant-hills": { seen: ["ages"], day: "", n: 0, extra: 0 } });
    // The Dairy's verses heard join as bits.
    const d1 = withCustomFinish(emptyMinistry(), { province: "lunar-dairy", outcome: "encore", day: DAY, extra: 0b011 });
    const d2 = withCustomFinish(emptyMinistry(), { province: "lunar-dairy", outcome: "encore", day: DAY, extra: 0b100 });
    expect(mergeMinistry(d1, d2).customs["lunar-dairy"].extra).toBe(0b111);
    expect(withCustomFinish(a, { province: "fondant-hills", outcome: "Nope", day: DAY })).toBe(a);
  });

  it("moves a chapter's custom step on its finish and keeps which way it went", () => {
    const quest = { id: "test-custom", kind: "chapter", title: "x", giver: "keeper:post", start: "given", steps: [{ id: "bake", custom: "fondant-hills", docket: "x" }, { id: "after", when: { fact: "town.talked" }, docket: "y" }] };
    expect(validateQuest(quest)).toEqual([]);
    expect(validateQuest({ ...quest, steps: [{ id: "bake", custom: "nowhere", docket: "x" }] }).join(" ")).toMatch(/custom that does not exist/);
    const defs = (id) => (id === quest.id ? quest : null);
    const quests = { "test-custom": { s: 0, step: "bake", n: 0, at: DAY, c: {} } };
    const other = advance(quests, defs, { kind: "pastime.finished", data: { pastime: "custom:lunar-dairy", outcome: "x" } }, { day: DAY });
    expect(other.quests["test-custom"].s).toBe(0);
    // A plain day's Judging is not the chapter's run.
    const plain = advance(quests, defs, { kind: "pastime.finished", data: { pastime: "custom:fondant-hills", outcome: "upset" } }, { day: DAY });
    expect(plain.quests["test-custom"].s).toBe(0);
    const done = advance(quests, defs, { kind: "pastime.finished", data: { pastime: "custom:fondant-hills", outcome: "upset", chapter: true } }, { day: DAY });
    expect(done.quests["test-custom"]).toMatchObject({ s: 1, step: "after", c: { custom: "charmingly" } });
    expect(done.quests["test-custom"].c.feud).toBeUndefined();
    // The chapter's run keeps the feud's ranking too (flavour only), and nothing it does not know.
    const ranked = advance(quests, defs, { kind: "pastime.finished", data: { pastime: "custom:fondant-hills", outcome: "ages", feud: "gingerbread", chapter: true } }, { day: DAY });
    expect(ranked.quests["test-custom"].c).toEqual({ custom: "beautifully", feud: "gingerbread" });
    const odd = advance(quests, defs, { kind: "pastime.finished", data: { pastime: "custom:fondant-hills", outcome: "ages", feud: "Victoria", chapter: true } }, { day: DAY });
    expect(odd.quests["test-custom"].c).toEqual({ custom: "beautifully" });
    // It survives the record's sanitizer.
    expect(sanitizeMinistry({ ...emptyMinistry(), quests: ranked.quests }).quests["test-custom"].c).toEqual({ custom: "beautifully", feud: "gingerbread" });
  });
});
