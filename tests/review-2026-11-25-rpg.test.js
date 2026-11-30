import { describe, expect, it } from "vitest";
import { MAX_STORY, emptyLedger, hasStory, markStory, mergeLedgers } from "@/lib/ledger";
import { MAX_COMPANIONS, MAX_HOUSEHOLD, MAX_READ, STORY_COMPANION_IDS, emptyMinistry, mergeMinistry, sanitizeMinistry, trimRead } from "@/lib/ministry-record";
import { COMPANION_POOL, STORY_TIER } from "@/rpg/companions/pool";
import { align, advance, isOpen } from "@/rpg/quests/engine";
import { storyCompanionId } from "@/rpg/companions/care";

// The RPG findings of the adversarial review of 2026-11-25 (planning doc engines-adversarial-review has the earlier one).

const weekMark = (n) => {
  const year = 2026 + Math.floor(n / 52);
  return `inspector:${year}-W${String((n % 52) + 1).padStart(2, "0")}`;
};

describe("R1: story marks", () => {
  it("a full list makes room for a chapter's mark by letting the oldest audit go", () => {
    let ledger = emptyLedger();
    ledger = markStory(ledger, "volume-two:resumed");
    for (let n = 0; ledger.story.length < MAX_STORY; n++) ledger = markStory(ledger, weekMark(n));
    expect(ledger.story).toHaveLength(MAX_STORY);
    const oldest = ledger.story.filter((key) => key.startsWith("inspector:")).sort()[0];
    ledger = markStory(ledger, "chapter:new-province");
    expect(hasStory(ledger, "chapter:new-province")).toBe(true);
    expect(hasStory(ledger, oldest)).toBe(false);
    expect(hasStory(ledger, "volume-two:resumed")).toBe(true);
  });

  it("two full devices joining never drop a story mark that matters, in either order", () => {
    let base = markStory(emptyLedger(), "volume-two:resumed");
    for (let n = 0; base.story.length < MAX_STORY - 1; n++) base = markStory(base, weekMark(n));
    const a = markStory(base, "inspector:2040-W01");
    const b = markStory(base, "inspector:2040-W02");
    for (const joined of [mergeLedgers(a, b), mergeLedgers(b, a)]) {
      expect(joined.story.length).toBeLessThanOrEqual(MAX_STORY);
      expect(hasStory(joined, "volume-two:resumed")).toBe(true);
    }
    expect(mergeLedgers(a, b).story).toEqual(mergeLedgers(b, a).story);
  });
});

describe("R2: letters read", () => {
  it("keeps promotions and the Letters of Appointment however many errand letters are read", () => {
    const errands = Array.from({ length: 400 }, (_, i) => `left-behind@2027-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}|letter`);
    const read = trimRead(["grade:12", "appointment:volume-one", "atoll|letter", ...errands]);
    expect(read).toContain("grade:12");
    expect(read).toContain("appointment:volume-one");
    expect(read).toContain("atoll|letter");
    const dated = read.filter((id) => /\d{4}-\d{2}-\d{2}/.test(id));
    expect(dated).toHaveLength(MAX_READ);
    // The newest are the ones kept.
    expect(dated).toContain(errands[errands.length - 1]);
    expect(dated).not.toContain(errands[0]);
  });

  it("sanitizes and joins the same way, in either order", () => {
    const one = { ...emptyMinistry(), read: ["grade:12", ...Array.from({ length: 250 }, (_, i) => `2027-03-${String(1 + (i % 28)).padStart(2, "0")}|letter|postcard|p${i}`)] };
    const two = { ...emptyMinistry(), read: ["grade:13", "appointment:volume-one"] };
    expect(sanitizeMinistry(one).read).toContain("grade:12");
    const ab = mergeMinistry(one, two).read;
    expect(ab).toEqual(mergeMinistry(two, one).read);
    expect(ab).toEqual(expect.arrayContaining(["grade:12", "grade:13", "appointment:volume-one"]));
  });
});

describe("R3: a story companion's seat", () => {
  it("a household of 24 adopted keeps the duckling who comes home after them", () => {
    const list = Array.from({ length: MAX_COMPANIONS }, (_, i) => ({ id: `c${String(i).padStart(8, "0")}`, kind: "duck", coat: "white", name: "pip", since: "2026-11-20" }));
    const duckling = { id: storyCompanionId("mallard"), kind: "mallard", coat: "mallard", name: "puddle", since: "2026-11-24" };
    const record = { ...emptyMinistry(), companions: { list: [...list, duckling], deal: 0, care: { day: "", done: {} } } };
    const kept = sanitizeMinistry(record).companions.list;
    expect(kept).toHaveLength(MAX_COMPANIONS + 1);
    expect(kept.some((entry) => entry.id === duckling.id)).toBe(true);
    expect(MAX_HOUSEHOLD).toBeGreaterThan(MAX_COMPANIONS);
  });

  it("two devices of 24 adopted each, joined, keep 24 adopted and the duckling", () => {
    const make = (prefix, day) => Array.from({ length: MAX_COMPANIONS }, (_, i) => ({ id: `c${prefix}${String(i).padStart(7, "0")}`, kind: "duck", coat: "white", name: "pip", since: day }));
    const duckling = { id: storyCompanionId("mallard"), kind: "mallard", coat: "mallard", name: "puddle", since: "2026-11-24" };
    const a = { ...emptyMinistry(), companions: { list: [...make("a", "2026-11-20"), duckling], deal: 0, care: { day: "", done: {} } } };
    const b = { ...emptyMinistry(), companions: { list: make("b", "2026-11-21"), deal: 0, care: { day: "", done: {} } } };
    for (const joined of [mergeMinistry(a, b), mergeMinistry(b, a)]) {
      const list = joined.companions.list;
      expect(list.filter((entry) => entry.id !== duckling.id)).toHaveLength(MAX_COMPANIONS);
      expect(list.some((entry) => entry.id === duckling.id)).toBe(true);
    }
  });

  it("knows every story kind's id", () => {
    for (const kind of COMPANION_POOL.filter((k) => k.tier === STORY_TIER)) expect(STORY_COMPANION_IDS).toContain(storyCompanionId(kind.id));
  });
});

describe("R4: a quest on a step this copy does not know", () => {
  const quest = {
    id: "v2-table",
    kind: "chapter",
    steps: [
      { id: "lay", when: { fact: "town.talked" } },
      { id: "seat", when: { fact: "town.talked" } },
    ],
  };

  it("is held, never closed, and nothing moves it", () => {
    const stored = { s: 2, step: "pour", n: 0, at: "2027-06-01", done: "", cast: {}, c: {}, thanked: false, aside: false };
    const aligned = align(stored, quest);
    expect(aligned.done).toBe("");
    expect(isOpen(aligned)).toBe(false);
    const { quests, events } = advance({ "v2-table": stored }, () => quest, { kind: "town.talked", data: {} }, { day: "2027-06-02" });
    expect(quests["v2-table"]).toBe(stored);
    expect(events).toEqual([]);
  });

  it("a known step still moves on", () => {
    const stored = { s: 0, step: "lay", n: 0, at: "2027-06-01", done: "", cast: {}, c: {}, thanked: false, aside: false };
    const { quests } = advance({ "v2-table": stored }, () => quest, { kind: "town.talked", data: {} }, { day: "2027-06-02" });
    expect(quests["v2-table"].step).toBe("seat");
  });
});
