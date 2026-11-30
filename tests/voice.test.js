import { describe, expect, it } from "vitest";
import { WALKER_ACE_LINES } from "@/lib/ace";
import { TRANSLATIONS } from "@/lib/strings";
import { BLOCKLIST, GOLF_LEXICON, REVIEWED_EXCEPTIONS, blockedWords, needleProblems, usesGolfWord, voiceProblems } from "@/dialogue/voice";
import { temperamentOf } from "@/people/temperament";
import { everyone } from "@/people/registry";

const en = (key) => TRANSLATIONS.en[key];

describe("the voice rules", () => {
  it("are kept by everyone in town", () => {
    // With each person's temperament, so the needles the cast now has (milestone 6, step 6.8) are checked too.
    const problems = everyone().flatMap((person) => voiceProblems(person, en, { temperament: temperamentOf(person.key) }));
    expect(problems).toEqual([]);
  });

  it("are kept by the lines any walker may say about an ace", () => {
    expect(voiceProblems({ key: "walker-ace", quips: WALKER_ACE_LINES }, en)).toEqual([]);
  });

  it("never let the Ministry, or anyone clean, be cheeky", () => {
    for (const person of everyone()) {
      if (person.register === "ministry" || person.clean) expect(person.cheeky, person.key).toBe(null);
    }
    expect(voiceProblems({ key: "test", register: "ministry", quips: ["quipRecords2"], cheeky: "quipRecords2" }, en)).toContain("test: the Ministry is never cheeky");
    expect(voiceProblems({ key: "test", clean: true, quips: ["quipRecords2"], cheeky: "quipRecords2" }, en)).toContain("test: a clean person has a cheeky line");
  });

  it("keep the Records Office keeper, who is the Clerk in Ministry Permits, free of cheek", () => {
    expect(everyone().find((p) => p.key === "keeper:records")?.cheeky).toBe(null);
  });

  it("keep the student clean", () => {
    expect(everyone().find((p) => p.who === "student")?.clean).toBe(true);
  });

  it("keep cheek to about one person's line in three or four, and never two from one person", () => {
    const people = everyone().filter((p) => p.kind !== "household");
    const lines = people.reduce((n, p) => n + p.quips.length, 0);
    const cheeky = people.filter((p) => p.cheeky).length;
    expect(cheeky / lines).toBeLessThanOrEqual(1 / 3);
  });

  it("match whole words only", () => {
    expect(usesGolfWord("Balls in my pocket.")).toBe(true);
    expect(usesGolfWord("It is a very popular hole.")).toBe(true);
    expect(usesGolfWord("Knowing when to lay up.")).toBe(true);
    expect(usesGolfWord("Nobody leaves unhappy.")).toBe(false);
    expect(blockedWords("A short putt, straight in.")).toEqual([]);
    expect(blockedWords("Mind your butt.")).toEqual(["butt"]);
    expect(blockedWords("A gingham shirt.")).toEqual([]);
  });

  it("keep the exceptions list to lines that exist and are marked cheeky (empty is best)", () => {
    const cheeky = new Set(everyone().map((p) => p.cheeky).filter(Boolean));
    for (const key of Object.keys(REVIEWED_EXCEPTIONS)) expect(cheeky.has(key), key).toBe(true);
    expect(GOLF_LEXICON.length).toBeGreaterThan(5);
    expect(BLOCKLIST.length).toBeGreaterThan(10);
  });
});

describe("needling (owner, 2026-11-14)", () => {
  // docs/design/m6-companions-conversations-desk.md 3.4, word for word where the design gave the line.
  const passes = [
    "Three putts on the windmill. The windmill sends its regards.",
    "You sided with {side}. Bold. Wrong, but bold.",
    "Took {route} on the deliveries. The parcels enjoyed the view.",
    "Halved. I'll take it. I won't enjoy it.",
  ];
  const fails = [
    ["You're hopeless at this.", "needle-person"],
    ["Nice shoes, shame about the putt.", "needle-person"],
    ["Lovely weather for it, I suppose.", "needle-play"],
    ["That putt was useless.", "needle-person"],
  ];

  it("lets a needle rib the play or the choice", () => {
    for (const line of passes) expect(needleProblems(line), line).toEqual([]);
  });

  it("never lets a needle be about the player, or about nothing in the game", () => {
    for (const [line, rule] of fails) expect(needleProblems(line).map((p) => p.rule), line).toContain(rule);
  });

  it("are kept by everyone in town who has them", () => {
    const problems = everyone().flatMap((person) => voiceProblems(person, en, { temperament: temperamentOf(person.key) }));
    expect(problems).toEqual([]);
  });

  it("belong only to prickly or mischief people, never anyone clean, never on their cheeky line", () => {
    const text = (key) => ({ n1: passes[0], c1: "Long putt, short temper." })[key] ?? en(key);
    const angler = { key: "test", quips: ["c1"], cheeky: null, needles: ["n1"] };
    expect(voiceProblems(angler, text, { temperament: "prickly" })).toEqual([]);
    expect(voiceProblems(angler, text, { temperament: "sunny" }).join()).toMatch(/only prickly or mischief/);
    expect(voiceProblems({ ...angler, clean: true }, text, { temperament: "prickly" }).join()).toMatch(/clean person has a needle/);
    expect(voiceProblems({ ...angler, register: "ministry" }, text, { temperament: "prickly" }).join()).toMatch(/Ministry never needles/);
    expect(voiceProblems({ ...angler, quips: ["n1"], cheeky: "n1" }, text, { temperament: "mischief" }).join()).toMatch(/a needle and their cheeky line/);
  });
});
