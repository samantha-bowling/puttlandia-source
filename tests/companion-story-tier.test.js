import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

// The story tier (milestone 8, docs/design/m8-volume-two.md 7; docs/companions.md 2): a home animal opened by a story
// mark instead of a grade, never among the Register of Kinds' tiers to choose from and never dealt. The pool has no
// story kind until Volume Two's content, so these run on a pool with the fixture kind added at the end.

const FIXTURE_FILE = new URL("./fixtures/companion-story-kind.json", import.meta.url);
const FIXTURE = JSON.parse(readFileSync(FIXTURE_FILE, "utf8")).kind;

vi.mock("@/rpg/companions/pool", async (importOriginal) => {
  const real = await importOriginal();
  const fs = await import("node:fs");
  const kind = JSON.parse(fs.readFileSync(new URL("./fixtures/companion-story-kind.json", import.meta.url), "utf8")).kind;
  const pool = Object.freeze([...real.COMPANION_POOL, Object.freeze(kind)]);
  return { ...real, COMPANION_POOL: pool, kindOf: (id) => pool.find((k) => k.id === id) || null };
});

const { COMPANION_POOL, STORY_TIER, storyMarkOf, tierProblems } = await import("@/rpg/companions/pool");
const { TIERS, adopt, dealOffer, offerFor, openKinds, registerOf } = await import("@/rpg/companions/care");
const { emptyMinistry } = await import("@/lib/ministry-record");

const DAY = "2027-06-12";
// Everything a player can reach: every grade, every standing, every champion, every volume.
const EVERYTHING = { grade: 99, champions: 99, volumes: 99, freedoms: 99, deep: 99, standing: new Proxy({}, { get: () => 99, has: () => true, getOwnPropertyDescriptor: () => ({ value: 99, enumerable: true, configurable: true }) }) };
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });

describe("a story companion", () => {
  it("is in the pool's shape: a home animal opened by exactly one story mark, with no grade", () => {
    expect(FIXTURE.tier).toBe(STORY_TIER);
    expect(tierProblems(FIXTURE)).toEqual([]);
    expect(storyMarkOf(FIXTURE)).toBe("volume-two:resumed");
  });

  it("is held to it", () => {
    const problems = (change) => tierProblems({ ...FIXTURE, ...change }).join("\n");
    expect(problems({ opens: undefined })).toMatch(/exactly \{ story/);
    expect(problems({ opens: { story: "volume-two:resumed", grade: 5 } })).toMatch(/exactly \{ story/);
    expect(problems({ opens: { story: "Not A Mark" } })).toMatch(/exactly \{ story/);
    expect(problems({ grade: 5 })).toMatch(/no grade/);
    expect(problems({ province: "lunar-dairy" })).toMatch(/no province/);
    expect(problems({ class: "fantasy" })).toMatch(/home animal/);
    // Only a story kind names what opens it.
    expect(tierProblems({ ...FIXTURE, tier: "common" }).join("\n")).toMatch(/only a story kind/);
    expect(storyMarkOf({ ...FIXTURE, tier: "common" })).toBe(null);
  });

  it("holds the whole pool to the same rule", () => {
    expect(COMPANION_POOL.flatMap(tierProblems)).toEqual([]);
  });

  it("is never one of the tiers to choose from, never open, never dealt, never adopted on a form", () => {
    expect(TIERS).not.toContain(STORY_TIER);
    expect(openKinds(EVERYTHING).map((k) => k.id)).not.toContain(FIXTURE.id);
    expect(openKinds(EVERYTHING, STORY_TIER)).toEqual([]);
    const state = playing();
    expect(registerOf(state, EVERYTHING).map((s) => s.tier)).not.toContain(STORY_TIER);
    expect(registerOf(state, EVERYTHING).flatMap((s) => s.plates.map((p) => p.kind))).not.toContain(FIXTURE.id);
    for (let n = 0; n < 20; n++) {
      for (const tier of [...TIERS, STORY_TIER]) expect(dealOffer(`seed-${n}`, n, EVERYTHING, tier).map((o) => o.kind)).not.toContain(FIXTURE.id);
    }
    expect(offerFor("seed", FIXTURE.id, null, EVERYTHING)).toBe(null);
    const offer = { kind: FIXTURE.id, coat: "mallard", line: FIXTURE.lines[0] };
    expect(adopt(state, { offer, name: "biscuit", id: "c12345678", today: DAY, seed: "seed", progress: EVERYTHING })).toBe(state);
  });
});
