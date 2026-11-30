import { describe, expect, it, vi } from "vitest";
import { FACT_KINDS, factKind, factKindOf, factSubject, onFact, reportFact, reportFacts } from "@/lib/facts";
import { settleRound } from "@/lib/round";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { emptySave } from "@/lib/save";
import { emptyProgress } from "@/lib/world-progress";

// The facts vocabulary (src/lib/facts.js, docs/rpg-design.md 9.1).

// Pinned: a kind's position is its code in every saved Ledger, so the list may only grow at the end.
const PINNED = [
  "round.finished",
  "obstacle.hit",
  "ball.returned",
  "car.arrived",
  "car.drove",
  "town.visited",
  "town.talked",
  "town.reached",
  "dialogue.chose",
  "item.found",
  "item.given",
  "photo.taken",
  "companion.cared",
  "companion.along",
  "pastime.finished",
  "day.started",
];

describe("the vocabulary", () => {
  it("only ever grows at the end", () => {
    expect(FACT_KINDS.slice(0, PINNED.length).map((kind) => kind.id)).toEqual(PINNED);
  });

  it("names each kind once, with its subject field and who reports it", () => {
    const ids = FACT_KINDS.map((kind) => kind.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const kind of FACT_KINDS) {
      expect(kind.id).toMatch(/^[a-z]+\.[a-z]+$/);
      expect(typeof kind.from).toBe("string");
      expect(kind.subject === null || typeof kind.subject === "string").toBe(true);
    }
  });

  it("gives each kind its code, and back", () => {
    for (const [code, kind] of FACT_KINDS.entries()) {
      expect(factKind(kind.id).code).toBe(code);
      expect(factKindOf(code).id).toBe(kind.id);
    }
    expect(factKind("nonsense")).toBeNull();
    expect(factKindOf(-1)).toBeNull();
    expect(factKindOf(FACT_KINDS.length)).toBeNull();
  });

  it("counts a fact by its subject field", () => {
    expect(factSubject({ kind: "town.talked", data: { person: "keeper:post" } })).toBe("keeper:post");
    expect(factSubject({ kind: "town.talked", data: {} })).toBe("");
    expect(factSubject({ kind: "day.started", data: { day: "2026-11-10" } })).toBe("");
  });
});

describe("reporting", () => {
  it("does nothing with nobody listening, and refuses a kind it does not know", () => {
    expect(() => reportFact("town.visited", { building: "post" })).not.toThrow();
    expect(() => reportFact("town.wandered", {})).toThrow(/Unknown fact/);
  });

  it("hands every listener the fact, frozen, until it stops listening", () => {
    const heard = [];
    const stop = onFact((fact) => heard.push(fact));
    reportFact("town.talked", { person: "walker:angler" }, 1000);
    stop();
    reportFact("town.talked", { person: "walker:angler" }, 2000);
    expect(heard).toHaveLength(1);
    expect(heard[0]).toEqual({ kind: "town.talked", data: { person: "walker:angler" }, at: 1000 });
    expect(Object.isFrozen(heard[0]) && Object.isFrozen(heard[0].data)).toBe(true);
  });

  it("keeps going when a listener throws", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const heard = [];
    const stopA = onFact(() => {
      throw new Error("broken");
    });
    const stopB = onFact((fact) => heard.push(fact.kind));
    reportFacts([{ kind: "town.visited", data: { building: "post" } }, { kind: "day.started", data: {} }]);
    stopA();
    stopB();
    expect(heard).toEqual(["town.visited", "day.started"]);
    error.mockRestore();
  });
});

describe("settleRound", () => {
  const now = Date.parse("2026-11-10T12:00:00Z");
  const calendar = getDeterministicCalendar(new Date(now));
  const hole = { title: "A hole", world: null };
  const base = { mode: "daily", hole, strokes: 2, par: 3, seed: "DAILY-2026-11-10", obstaclesHit: 0, calendar, province: "pink-beak-atoll", save: emptySave("device-facts"), worldProgress: emptyProgress(), now };

  it("hands back a round's fact", () => {
    const settled = settleRound(base);
    expect(settled.facts).toEqual([
      { kind: "round.finished", data: { mode: "daily", province: "pink-beak-atoll", tier: null, poi: null, strokes: 2, swung: 2, par: 3, ace: false, result: "Birdie", repeat: false } },
    ]);
    expect(factKind(settled.facts[0].kind)).not.toBeNull();
    // The same hole finished again that day says so (docs/economy.md, decision 42), and is otherwise the same fact.
    const again = settleRound({ ...base, save: settled.save });
    expect(again.facts).toEqual([{ kind: "round.finished", data: { ...settled.facts[0].data, repeat: true } }]);
  });

  it("hands back nothing for practice or a draft", () => {
    expect(settleRound({ ...base, practice: true }).facts).toEqual([]);
    expect(settleRound({ ...base, mode: "draft" }).facts).toEqual([]);
  });
});
