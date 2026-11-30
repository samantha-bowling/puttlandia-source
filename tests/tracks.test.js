import { describe, expect, it } from "vitest";
import { dayKeyOf, dayNumber, emptyLedger, recordFact, totals } from "@/rpg/ledger";
import { filedAs, handleFact } from "@/rpg/runtime";
import { TRACKS, friendships, trackOf, trackPoints } from "@/rpg/tracks";
import { FACT_KINDS } from "@/lib/facts";
import { RELATION_TRACKS } from "@/lib/relations";

// Tracks (src/rpg/tracks.js, docs/rpg-design.md 5.2).

const add = (ledger, kind, data, day = "2026-11-10", device = "a") => recordFact(ledger, { fact: { kind, data }, device, day, at: 1 });
const nextDay = (day, n) => dayKeyOf(dayNumber(day) + n);

describe("every Track", () => {
  it("is fed only by facts the vocabulary has", () => {
    const kinds = new Set(FACT_KINDS.map((k) => k.id));
    for (const [id, track] of Object.entries(TRACKS)) {
      for (const f of track.feeds) {
        expect(kinds.has(f.kind), `${id}: ${f.kind}`).toBe(true);
        expect(["count", "days"]).toContain(f.by);
        expect(f.weight).toBeGreaterThan(0);
      }
    }
  });

  it("has steps that rise, starting at nothing", () => {
    for (const [id, track] of Object.entries(TRACKS)) {
      if (track.curve) continue;
      expect(track.thresholds[0], id).toBe(0);
      expect(track.thresholds.length, id).toBe(track.steps.length);
      for (let i = 1; i < track.thresholds.length; i++) expect(track.thresholds[i], id).toBeGreaterThan(track.thresholds[i - 1]);
    }
  });

  it("starts at its first step for a new player", () => {
    const ledger = emptyLedger();
    expect(trackOf(ledger, "grade")).toMatchObject({ step: 1, points: 0, toNext: 80 });
    expect(trackOf(ledger, "friendship", "walker:angler")).toMatchObject({ step: 0, name: "stranger", toNext: 3 });
    expect(trackOf(ledger, "bond", "maple").step).toBe(0);
    expect(trackOf(ledger, "charm").name).toBe("none");
  });

  it("asks whose a per-person Track is", () => {
    expect(() => trackPoints(emptyLedger(), "friendship")).toThrow(/say whose/);
    expect(() => trackPoints(emptyLedger(), "nonsense")).toThrow(/Unknown track/);
  });
});

describe("Grade", () => {
  it("follows the design's curve: grade 30 at 34,800 merit", () => {
    expect(TRACKS.grade.curve(2)).toBe(80);
    expect(TRACKS.grade.curve(5)).toBe(800);
    expect(TRACKS.grade.curve(30)).toBe(34800);
  });

  it("pays a hole 10, par 10 more, under par 15 more, and an ace 25 on top", () => {
    let ledger = emptyLedger();
    ledger = add(ledger, "round.finished", { result: "Bogey" });
    expect(trackPoints(ledger, "grade")).toBe(10);
    ledger = add(ledger, "round.finished", { result: "Par" });
    expect(trackPoints(ledger, "grade")).toBe(10 + 20);
    ledger = add(ledger, "round.finished", { result: "Birdie" });
    expect(trackPoints(ledger, "grade")).toBe(30 + 25);
    ledger = add(ledger, "round.finished", { result: "Ace" });
    expect(trackPoints(ledger, "grade")).toBe(55 + 50);
    // An Ace on Appeal (step 3.4) is under par, never the ace's 25 on top.
    ledger = add(ledger, "round.finished", { result: "Appeal" });
    expect(trackPoints(ledger, "grade")).toBe(105 + 25);
  });

  it("gives a hole finished again the same day no merit, and still counts it as a round that day (owner, 2026-11-11)", () => {
    const ace = { kind: "round.finished", data: { result: "Ace", ace: true } };
    let state = { optIn: "accepted", ledger: emptyLedger() };
    const at = Date.parse("2026-11-10T12:00:00Z");
    state = handleFact(state, ace, { device: "a", now: at });
    expect(trackPoints(state.ledger, "grade")).toBe(50);
    state = handleFact(state, { kind: "round.finished", data: { result: "Ace", ace: true, repeat: true } }, { device: "a", now: at + 1000 });
    state = handleFact(state, { kind: "round.finished", data: { result: "Par", repeat: true } }, { device: "a", now: at + 2000 });
    expect(trackPoints(state.ledger, "grade")).toBe(50);
    expect(totals(state.ledger, "round.finished").count).toBe(3);
    expect(totals(state.ledger, "round.finished", "Repeat")).toMatchObject({ count: 2, first: "2026-11-10" });
    expect(filedAs(ace)).toBe(ace);
    expect(filedAs({ kind: "town.talked", data: { person: "x", repeat: true } }).data.result).toBe(undefined);
  });

  it("rises a grade at a time", () => {
    let ledger = emptyLedger();
    for (let i = 0; i < 8; i++) ledger = add(ledger, "round.finished", { result: "Par" });
    expect(trackOf(ledger, "grade")).toMatchObject({ step: 2, points: 160, toNext: 80 });
  });
});

describe("Grade with huge merit", () => {
  it("works the grade out at once, not by counting up", () => {
    const start = Date.now();
    for (const points of [0, 79, 80, 239, 240, 34799, 34800, 1e9, 1e12]) {
      let grade = 1;
      while (TRACKS.grade.curve(grade + 1) <= Math.min(points, 1e7)) grade += 1;
      expect(grade).toBeGreaterThanOrEqual(1);
    }
    const ledger = { v: 1, devices: { x: { at: 1, fold: 0, names: ["Ace"], recent: [], months: [], life: [[0, 0, 10_000_000, 1, 1, 1]] } }, memories: {}, story: [] };
    const out = trackOf(ledger, "grade");
    expect(TRACKS.grade.curve(out.step)).toBeLessThanOrEqual(out.points);
    expect(TRACKS.grade.curve(out.step + 1)).toBeGreaterThan(out.points);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

describe("Friendship", () => {
  it("uses the town's warm steps", () => {
    expect(TRACKS.friendship.steps).toEqual(RELATION_TRACKS.warm);
  });

  it("counts talking once a day, and gifts more", () => {
    let ledger = emptyLedger();
    for (let i = 0; i < 5; i++) ledger = add(ledger, "town.talked", { person: "walker:angler" });
    expect(trackPoints(ledger, "friendship", "walker:angler")).toBe(1);
    for (let d = 1; d < 3; d++) ledger = add(ledger, "town.talked", { person: "walker:angler" }, nextDay("2026-11-10", d));
    expect(trackOf(ledger, "friendship", "walker:angler").name).toBe("acquaintance");
    ledger = add(ledger, "item.given", { item: "pie", to: "walker:angler" });
    expect(trackPoints(ledger, "friendship", "walker:angler")).toBe(6);
    expect(trackPoints(ledger, "friendship", "keeper:post")).toBe(0);
  });

  it("lists everyone the player knows", () => {
    let ledger = add(emptyLedger(), "town.talked", { person: "walker:angler" });
    ledger = add(ledger, "item.given", { item: "pie", to: "keeper:post" });
    expect(friendships(ledger).map((f) => f.key)).toEqual(["keeper:post", "walker:angler"]);
  });
});

describe("Bond and the Knacks", () => {
  it("grow from care, time along and pastimes", () => {
    let ledger = emptyLedger();
    for (let d = 0; d < 5; d++) ledger = add(ledger, "companion.cared", { companion: "maple" }, nextDay("2026-11-10", d));
    expect(trackOf(ledger, "bond", "maple").step).toBe(1);
    for (let i = 0; i < 5; i++) ledger = add(ledger, "pastime.finished", { pastime: "fishing" });
    expect(trackOf(ledger, "angling")).toMatchObject({ step: 1, name: "knack" });
    expect(trackOf(ledger, "driving").step).toBe(0);
  });
});
