import { describe, expect, it } from "vitest";
import { emptySave, mergeSaves, sanitizeSave, withChallenge } from "@/lib/save";

// Milestone 3 step 3.4, part 5 (docs/design/m3a-ground.md 2.5): a challenge link's `&d=`, the dispensations that changed
// the sender's card, kept with the challenge (`challenges[key].d`, SAVE_FORMAT 7).

const T0 = Date.parse("2026-12-02T10:00:00Z");
const SEED = "DAILY-2026-12-02";
const one = (save) => Object.values(save.challenges)[0];

describe("a challenge's dispensations", () => {
  it("are kept from 1 to 9; anything else is dropped and the challenge reads as today", () => {
    expect(one(withChallenge(emptySave("a"), { seed: SEED, from: [3, 40], target: 3, d: 2 }, T0))).toMatchObject({ target: 3, d: 2 });
    for (const bad of [0, -1, 10, 1.5, "x", null, undefined]) {
      const row = one(withChallenge(emptySave("a"), { seed: SEED, from: [3, 40], target: 3, d: bad }, T0));
      expect(row).toEqual({ seed: SEED, from: [3, 40], target: 3, day: "2026-12-02" });
    }
    const raw = { ...emptySave("a"), challenges: { x: { seed: SEED, from: [3, 40], target: 3, day: "2026-12-02", d: 42 } } };
    expect(one(sanitizeSave(raw))).not.toHaveProperty("d");
  });

  it("go with their target: a lower target brings its own d, and at the same target the cleaner card wins", () => {
    let save = withChallenge(emptySave("a"), { seed: SEED, from: [3, 40], target: 4 }, T0);
    save = withChallenge(save, { seed: SEED, from: [3, 40], target: 3, d: 1 }, T0);
    expect(one(save)).toMatchObject({ target: 3, d: 1 });
    expect(one(withChallenge(save, { seed: SEED, from: [3, 40], target: 4 }, T0))).toMatchObject({ target: 3, d: 1 });
    expect(one(withChallenge(save, { seed: SEED, from: [3, 40], target: 3, d: 2 }, T0))).toMatchObject({ target: 3, d: 1 });
    expect(one(withChallenge(save, { seed: SEED, from: [3, 40], target: 3 }, T0))).not.toHaveProperty("d");
  });

  it("join the same whichever copy comes first", () => {
    const a = withChallenge(emptySave("a"), { seed: SEED, from: [3, 40], target: 3, d: 2 }, T0);
    const b = withChallenge(emptySave("b"), { seed: SEED, from: [3, 40], target: 2, d: 1 }, T0);
    const c = withChallenge(emptySave("c"), { seed: SEED, from: [3, 40], target: 2 }, T0);
    expect(one(mergeSaves(a, b))).toMatchObject({ target: 2, d: 1 });
    expect(one(mergeSaves(b, a))).toMatchObject({ target: 2, d: 1 });
    expect(one(mergeSaves(b, c))).toEqual(one(mergeSaves(c, b)));
    expect(one(mergeSaves(b, c))).not.toHaveProperty("d");
  });
});

describe("the link's d", () => {
  it("is read on a duel link from 1 to 9 only, and never on other holes", async () => {
    const { Route } = await import("@/routes/play");
    const read = Route.options.validateSearch;
    expect(read({ mode: "duel", seed: SEED, target: "3", d: "2" })).toMatchObject({ target: 3, d: 2 });
    for (const bad of ["0", "10", "1.5", "x", "-1", ""]) expect(read({ mode: "duel", seed: SEED, target: "3", d: bad })).not.toHaveProperty("d");
    expect(read({ mode: "duel", seed: SEED, target: "3" })).not.toHaveProperty("d");
    expect(read({ mode: "daily", d: "2" })).not.toHaveProperty("d");
    expect(read({ mode: "custom", h: "abc", d: "2" })).not.toHaveProperty("d");
  });
});

describe("the best's dispensations", () => {
  const T = Date.parse("2026-12-02T10:00:00Z");
  const round = (strokes, dispensed = 0) => ({ mode: "daily", seed: SEED, strokes, par: 3, dispensed });
  it("go with the card that sets the best, and the cleaner card at the same best", async () => {
    const { recordRound } = await import("@/lib/save");
    let save = recordRound(emptySave("a"), round(3, 1), T).save;
    expect(save.results[SEED]).toMatchObject({ best: 3, d: 1 });
    save = recordRound(save, round(4), T + 1000).save;
    expect(save.results[SEED]).toMatchObject({ best: 3, d: 1 });
    save = recordRound(save, round(3, 2), T + 2000).save;
    expect(save.results[SEED]).toMatchObject({ best: 3, d: 1 });
    save = recordRound(save, round(3), T + 3000).save;
    expect(save.results[SEED]).not.toHaveProperty("d");
    save = recordRound(save, round(2, 1), T + 4000).save;
    expect(save.results[SEED]).toMatchObject({ best: 2, d: 1 });
  });

  it("are kept from 1 to 9 and join the same whichever copy comes first", async () => {
    const { recordRound } = await import("@/lib/save");
    const a = recordRound(emptySave("a"), round(3, 2), T).save;
    const b = recordRound(emptySave("b"), round(3, 1), T).save;
    const c = recordRound(emptySave("c"), round(2), T).save;
    expect(mergeSaves(a, b).results[SEED]).toMatchObject({ best: 3, d: 1 });
    expect(mergeSaves(b, a).results[SEED]).toMatchObject({ best: 3, d: 1 });
    expect(mergeSaves(a, c).results[SEED]).toEqual(mergeSaves(c, a).results[SEED]);
    expect(mergeSaves(a, c).results[SEED]).not.toHaveProperty("d");
    const raw = { ...emptySave("a"), results: { [SEED]: { best: 3, par: 3, day: "2026-12-02", mode: "daily", d: 12 } } };
    expect(sanitizeSave(raw).results[SEED]).not.toHaveProperty("d");
  });

});

// Generator version 4 (owner, 2026-11-22): a challenge remembers the version of the holes its target was set on.
describe("challenges keep their version", () => {
  const SEED_V = "DAILY-2026-12-01";
  const rows = (save) => Object.values(save.challenges);
  it("keeps a later version, leaves the launch version unwritten, refuses nonsense", () => {
    expect(rows(withChallenge(emptySave("a"), { seed: SEED_V, from: [3, 40], target: 3, v: 4 }, T0))[0]).toMatchObject({ v: 4 });
    expect(rows(withChallenge(emptySave("a"), { seed: SEED_V, from: [3, 40], target: 3, v: 3 }, T0))[0]).not.toHaveProperty("v");
    for (const bad of [-1, 2.5, "four", 5000]) expect(rows(withChallenge(emptySave("a"), { seed: SEED_V, from: [3, 40], target: 3, v: bad }, T0))[0]).not.toHaveProperty("v");
  });
  it("a newer version's challenge replaces an older one, whatever its target; an older one never replaces a newer", () => {
    const old = withChallenge(emptySave("a"), { seed: SEED_V, from: [3, 40], target: 2 }, T0);
    const fresh = withChallenge(old, { seed: SEED_V, from: [3, 40], target: 5, v: 4 }, T0);
    expect(rows(fresh)[0]).toMatchObject({ target: 5, v: 4 });
    expect(rows(withChallenge(fresh, { seed: SEED_V, from: [3, 40], target: 1 }, T0))[0]).toMatchObject({ target: 5, v: 4 });
  });
  it("survives sanitize and merge, the newer version winning", () => {
    const a = withChallenge(emptySave("a"), { seed: SEED_V, from: [3, 40], target: 2 }, T0);
    const b = withChallenge(emptySave("b"), { seed: SEED_V, from: [3, 40], target: 4, v: 4 }, T0);
    expect(rows(sanitizeSave(JSON.parse(JSON.stringify(b))))[0]).toMatchObject({ v: 4 });
    expect(rows(mergeSaves(a, b))[0]).toMatchObject({ target: 4, v: 4 });
    expect(rows(mergeSaves(b, a))[0]).toMatchObject({ target: 4, v: 4 });
  });
});
