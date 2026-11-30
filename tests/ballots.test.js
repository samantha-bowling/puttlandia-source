import { describe, expect, it } from "vitest";
import { QUESTIONS, RESULTS, ballotProblems, castVote, isOpenAt, knownOption, markFor, optionKey, phaseAt, questionKey, windowOf } from "@/lib/ballots";
import { MAX_BALLOTS, emptyMinistry, mergeBallots, mergeMinistry, sanitizeBallots, sanitizeMinistry } from "@/lib/ministry-record";
import { TRANSLATIONS } from "@/lib/strings";
import { hasEmoji, lineProblems } from "@/dialogue/voice";

const at = (iso) => Date.parse(iso);
const QS = [{ month: "2027-02", options: ["oven", "bandstand"] }];
const RS = [{ month: "2027-02", option: "oven", split: { oven: 61, bandstand: 39 } }];

describe("the ballot's window", () => {
  it("opens on the 8th and closes on the 15th at 00:00 UTC", () => {
    const { opens, closes } = windowOf("2027-02");
    expect(new Date(opens).toISOString()).toBe("2027-02-08T00:00:00.000Z");
    expect(new Date(closes).toISOString()).toBe("2027-02-15T00:00:00.000Z");
    expect(isOpenAt("2027-02", at("2027-02-07T23:59:59Z"))).toBe(false);
    expect(isOpenAt("2027-02", at("2027-02-08T00:00:00Z"))).toBe(true);
    expect(isOpenAt("2027-02", at("2027-02-14T23:59:59Z"))).toBe(true);
    expect(isOpenAt("2027-02", at("2027-02-15T00:00:00Z"))).toBe(false);
    expect(isOpenAt("2027-13", at("2027-02-10T00:00:00Z"))).toBe(false);
  });

  it("names where the month stands", () => {
    const data = { questions: QS, results: [] };
    expect(phaseAt(at("2027-01-10T00:00:00Z"), data).phase).toBe("none");
    expect(phaseAt(at("2027-02-03T00:00:00Z"), data).phase).toBe("soon");
    expect(phaseAt(at("2027-02-10T00:00:00Z"), data).phase).toBe("open");
    expect(phaseAt(at("2027-02-18T00:00:00Z"), data).phase).toBe("counting");
    expect(phaseAt(at("2027-02-22T00:00:00Z"), { questions: QS, results: RS }).phase).toBe("decided");
  });
});

describe("a vote", () => {
  const open = at("2027-02-10T12:00:00Z");
  it("is kept for a known option while the ballot is open, and can be changed", () => {
    const one = castVote(undefined, "oven", open, QS);
    expect(one).toEqual({ "2027-02": { option: "oven", at: open } });
    const two = castVote(one, "bandstand", open + 1000, QS);
    expect(two["2027-02"]).toEqual({ option: "bandstand", at: open + 1000 });
    expect(castVote(two, "bandstand", open + 2000, QS)).toBe(two);
  });

  it("is refused outside the window or for an option the month does not offer", () => {
    const before = {};
    expect(castVote(before, "oven", at("2027-02-07T12:00:00Z"), QS)).toBe(before);
    expect(castVote(before, "oven", at("2027-02-15T00:00:00Z"), QS)).toBe(before);
    expect(castVote(before, "moat", open, QS)).toBe(before);
    expect(castVote(before, "oven", at("2027-03-10T00:00:00Z"), QS)).toBe(before);
  });

  it("reads as none when forged: an unknown option, or a time outside the window", () => {
    expect(markFor({ "2027-02": { option: "oven", at: open } }, "2027-02", QS)).toBe("oven");
    expect(markFor({ "2027-02": { option: "moat", at: open } }, "2027-02", QS)).toBe(null);
    expect(markFor({ "2027-02": { option: "oven", at: at("2027-02-20T00:00:00Z") } }, "2027-02", QS)).toBe(null);
    expect(knownOption("2027-02", "oven", QS)).toBe(true);
  });
});

describe("the record's ballots", () => {
  it("cleans the shape, drops unknown months, and options a known question does not offer", () => {
    const raw = {
      "2027-02": { option: "moat", at: 5 },
      "2027-03": { option: "a-newer-question", at: 6 },
      "2027-13": { option: "oven", at: 7 },
      "__proto__": { option: "oven", at: 8 },
      "2027-04": { option: "Oven!", at: 9 },
      "2027-05": { option: "oven", at: -1 },
      "2027-06": "oven",
    };
    expect(sanitizeBallots(raw, QS)).toEqual({ "2027-03": { option: "a-newer-question", at: 6 } });
    expect(sanitizeBallots({ "2027-02": { option: "oven", at: 5, words: "hello" } }, QS)).toEqual({ "2027-02": { option: "oven", at: 5 } });
    expect(sanitizeBallots([], QS)).toBe(null);
  });

  it("keeps the newest months only", () => {
    const raw = {};
    for (let i = 0; i < MAX_BALLOTS + 5; i += 1) raw[`${2030 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`] = { option: "oven", at: i + 1 };
    const out = sanitizeBallots(raw, []);
    expect(Object.keys(out)).toHaveLength(MAX_BALLOTS);
    expect(out["2030-01"]).toBeUndefined();
  });

  it("joins two copies, the later mark per month", () => {
    const a = { "2027-02": { option: "oven", at: 10 }, "2027-03": { option: "x", at: 1 } };
    const b = { "2027-02": { option: "bandstand", at: 20 }, "2027-04": { option: "y", at: 1 } };
    expect(mergeBallots(a, b)).toEqual({ "2027-02": { option: "bandstand", at: 20 }, "2027-03": { option: "x", at: 1 }, "2027-04": { option: "y", at: 1 } });
    expect(mergeBallots(b, a)).toEqual(mergeBallots(a, b));
    expect(mergeBallots({ m: { option: "b", at: 1 } }, { m: { option: "a", at: 1 } })).toEqual({ m: { option: "a", at: 1 } });
  });

  it("goes through the record's own cleaning and joining, and is absent until a vote", () => {
    expect(sanitizeMinistry(emptyMinistry()).ballots).toBeUndefined();
    const record = sanitizeMinistry({ ...emptyMinistry(), ballots: { "2027-02": { option: "oven", at: 3 } } });
    expect(record.ballots).toEqual({ "2027-02": { option: "oven", at: 3 } });
    const other = sanitizeMinistry({ ...emptyMinistry(), ballots: { "2027-02": { option: "bandstand", at: 4 } } });
    expect(mergeMinistry(record, other).ballots).toEqual({ "2027-02": { option: "bandstand", at: 4 } });
    expect(mergeMinistry(record, sanitizeMinistry(emptyMinistry())).ballots).toEqual(record.ballots);
  });
});

describe("the ballot's data", () => {
  it("is well made, oldest first, a result only for a question", () => {
    expect(ballotProblems()).toEqual([]);
    expect(ballotProblems(QS, RS)).toEqual([]);
    expect(ballotProblems([{ month: "2027-02", options: ["a"] }], [])).toHaveLength(1);
    expect(ballotProblems(QS, [{ month: "2027-02", option: "oven", split: { oven: 60, bandstand: 39 } }])).toHaveLength(1);
    expect(ballotProblems(QS, [{ month: "2027-03", option: "oven", split: {} }])).toHaveLength(1);
  });

  it("has its words in strings.js, in the Gazette's register", () => {
    const en = TRANSLATIONS.en;
    const keys = Object.keys(en).filter((key) => key.startsWith("ballot"));
    for (const { month, options } of QUESTIONS) {
      expect(en[questionKey(month)], questionKey(month)).toBeTruthy();
      for (const option of options) expect(en[optionKey(month, option)], optionKey(month, option)).toBeTruthy();
    }
    for (const { month, option } of RESULTS) expect(en[optionKey(month, option)]).toBeTruthy();
    for (const key of keys) {
      expect(hasEmoji(en[key]), key).toBe(false);
      if (key !== "ballotTo") expect(lineProblems(en[key]), key).toEqual([]);
    }
  });
});
