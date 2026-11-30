import { describe, expect, it } from "vitest";
import { LENGTH, PIGEON_WINDOW, bellOf, calledTime, deal, emptyCount, outcomeOf, passesBy, truthOf, withMark, withRubOut } from "@/rpg/customs/turns";
import { CUSTOMS, wayOf } from "@/rpg/customs/index";
import { emptyMinistry, mergeMinistry, sanitizeMinistry, withCustomFinish } from "@/lib/ministry-record";

// Milestone 3 step 3.8b (docs/design/m3b-customs.md 3): Counting the Turns.

const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1) + i * 86400000).toISOString().slice(0, 10));
const DAY = days[0];
// A count that marks each pass `late` seconds after it (always before the next).
const honestly = (dealt, late = 0.1) => dealt.passes.reduce((c, t) => withMark(c, t + late), emptyCount());

describe("Counting the Turns: the day's wind", () => {
  it("is the same wind for everyone on a day, and another on another day", () => {
    expect(deal(DAY)).toEqual(deal(DAY));
    expect(new Set(days.map((d) => deal(d).passes.join(","))).size).toBe(days.length);
  });

  it("lays every pass in order inside the 75 seconds, with a gust, a lull and its tease", () => {
    for (const d of days) {
      const dealt = deal(d);
      expect(dealt.passes.length).toBeGreaterThan(20);
      expect(dealt.passes.length).toBeLessThan(70);
      for (let i = 1; i < dealt.passes.length; i++) expect(dealt.passes[i]).toBeGreaterThan(dealt.passes[i - 1]);
      expect(dealt.passes.at(-1)).toBeLessThan(LENGTH - 1);
      expect(dealt.gusts.length).toBeGreaterThan(0);
      expect(dealt.tease).not.toBeNull();
    }
  });

  it("never counts the pigeon as a pass: no sail is near the peg when it rides past", () => {
    for (const d of days) {
      const dealt = deal(d);
      expect(dealt.passes.every((t) => Math.abs(t - dealt.pigeon) > PIGEON_WINDOW)).toBe(true);
      expect(dealt.pigeon).toBeGreaterThan(5);
      expect(dealt.pigeon).toBeLessThan(LENGTH);
    }
  });

  it("is leaned by the weather: a breezy day is brisk and gustier, snow slows the sails", () => {
    expect(deal(DAY, { weather: "breezy" }).wind).toBe("brisk");
    expect(deal(DAY, { weather: "breezy" }).gusts.length).toBeGreaterThanOrEqual(deal(DAY, { weather: "fair" }).gusts.length);
    expect(truthOf(deal(DAY, { weather: "snow" }))).toBeLessThan(truthOf(deal(DAY, { weather: "breezy" })));
  });

  it("says how many have passed by a moment", () => {
    const dealt = deal(DAY);
    expect(passesBy(dealt, 0)).toBe(0);
    expect(passesBy(dealt, LENGTH)).toBe(truthOf(dealt));
  });
});

describe("Counting the Turns: the six outcomes", () => {
  const dealt = deal(DAY);
  const truth = truthOf(dealt);

  it("names each from a recorded count, in order", () => {
    // Exactly, tapping late every time: a slow tap is never wrong.
    expect(outcomeOf(dealt, honestly(dealt, 0.9))).toBe("toTheTurn");
    // Exactly, with a rubbing-out on the way.
    expect(outcomeOf(dealt, withRubOut(withMark(honestly(dealt), 74)))).toBe("honest");
    // Within two either way.
    expect(outcomeOf(dealt, withMark(withMark(honestly(dealt), 74), 74.5))).toBe("nearEnough");
    expect(outcomeOf(dealt, { marks: honestly(dealt).marks.slice(2), rubbed: false })).toBe("nearEnough");
    // Three or more over, or under.
    expect(outcomeOf(dealt, [1, 2, 3].reduce((c) => withMark(c, 74), honestly(dealt)))).toBe("generous");
    expect(outcomeOf(dealt, { marks: honestly(dealt).marks.slice(3), rubbed: false })).toBe("leisurely");
    // A mark on the pigeon, and over.
    expect(outcomeOf(dealt, withMark(honestly(dealt), dealt.pigeon))).toBe("pigeon");
    // On the pigeon but not over (a sail missed elsewhere): just the count.
    expect(outcomeOf(dealt, withMark({ marks: honestly(dealt).marks.slice(1), rubbed: false }, dealt.pigeon))).toBe("toTheTurn");
    // A slow tap for the sail just before the pigeon is that sail's, not the pigeon's (review, 3.8).
    const before = dealt.passes.filter((x) => x < dealt.pigeon).at(-1);
    const slow = { marks: dealt.passes.map((x) => (x === before ? Math.max(x, dealt.pigeon - PIGEON_WINDOW + 0.05) : x + 0.1)), rubbed: false };
    expect(outcomeOf(dealt, withMark(slow, 74))).toBe("nearEnough");
    expect(truth).toBeGreaterThan(0);
  });

  it("rubs out only what is there", () => {
    expect(withRubOut(emptyCount())).toEqual(emptyCount());
    expect(withRubOut(withMark(emptyCount(), 3))).toEqual({ marks: [], rubbed: true });
  });

  it("says which way each went, and every one is in the registry", () => {
    for (const id of ["honest", "toTheTurn", "nearEnough"]) expect(wayOf("windmill-canton", id)).toBe("beautifully");
    for (const id of ["generous", "leisurely", "pigeon"]) expect(wayOf("windmill-canton", id)).toBe("charmingly");
    expect(Object.keys(CUSTOMS["windmill-canton"].outcomes)).toHaveLength(6);
  });
});

describe("Counting the Turns: the time called, and Canton Time", () => {
  it("tells tallies as Canton minutes and quarters from the hour's bell", () => {
    expect(calledTime(46, 13)).toEqual({ minutes: 11, quarter: 2, bell: "noon" });
    expect(calledTime(3, 7)).toEqual({ minutes: 0, quarter: 3, bell: "dawn" });
    expect(["dawn", "morning", "noon", "evening", "night"].map((b) => [5, 9, 12, 17, 22][["dawn", "morning", "noon", "evening", "night"].indexOf(b)]).map(bellOf)).toEqual(["dawn", "morning", "noon", "evening", "night"]);
  });

  it("keeps the day's called time with the record: the later day's, the larger on one day, gone with a bad day", () => {
    const at = (day, call, turns = call) => withCustomFinish(emptyMinistry(), { province: "windmill-canton", outcome: "toTheTurn", day, extra: turns, call });
    expect(at(DAY, 46).customs["windmill-canton"]).toEqual({ seen: ["toTheTurn"], day: DAY, n: 1, extra: 46, call: 46 });
    expect(mergeMinistry(at(DAY, 46), at(DAY, 40)).customs["windmill-canton"].call).toBe(46);
    expect(mergeMinistry(at(DAY, 46), at(days[1], 30)).customs["windmill-canton"].call).toBe(30);
    // A second count the same day keeps the larger; the next day's starts again.
    const twice = withCustomFinish(at(DAY, 46), { province: "windmill-canton", outcome: "nearEnough", day: DAY, extra: 90, call: 44 });
    expect(twice.customs["windmill-canton"]).toMatchObject({ n: 2, extra: 90, call: 46 });
    const next = withCustomFinish(at(DAY, 46), { province: "windmill-canton", outcome: "nearEnough", day: days[1], extra: 90, call: 12 });
    expect(next.customs["windmill-canton"].call).toBe(12);
    expect(sanitizeMinistry({ ...emptyMinistry(), customs: { "windmill-canton": { seen: ["toTheTurn"], day: "x", n: 1, extra: 3, call: 5 } } }).customs["windmill-canton"].call).toBeUndefined();
  });
});
