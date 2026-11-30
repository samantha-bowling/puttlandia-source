import { describe, expect, it } from "vitest";
import { FIRST_DAY_HOLES, isFirstDay } from "@/lib/front-door";
import { playerDay } from "@/lib/player-day";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { emptySave, playerView, recordRound } from "@/lib/save";
import { emptyProgress } from "@/lib/world-progress";
import { VISITOR_SAVE_KEY, VISITOR_SCRIPT, visitorFor } from "@/lib/visitor";
import { SAVE_KEY } from "@/lib/player-store";
import { ENTRY_WAVE_AT } from "@/components/game/play/EntryCoach";

// docs/onboarding-review.md: the first session of a new citizen.
const NOW = new Date("2026-11-02T12:00:00Z");
const calendar = getDeterministicCalendar(NOW);

describe("new visitor or returning, decided before the page wakes", () => {
  it("calls a device with no save, or a save with no day played, new", () => {
    expect(visitorFor(null)).toBe("new");
    expect(visitorFor(JSON.stringify(emptySave("dev1")))).toBe("new");
    expect(visitorFor("null")).toBe("new");
  });

  it("calls a device with a day played returning", () => {
    const save = recordRound(emptySave("dev1"), { mode: "entry", seed: "ENTRY", strokes: 2, par: 2 }, NOW.getTime()).save;
    expect(visitorFor(JSON.stringify(save))).toBe("returning");
  });

  it("reads the save where the game keeps it", () => {
    expect(VISITOR_SAVE_KEY).toBe(SAVE_KEY);
  });

  it("falls back to returning, the menu as it was, when the save cannot be read", () => {
    expect(visitorFor("{not json")).toBe("returning");
  });

  it("runs as written into the page head, and never throws", () => {
    const body = VISITOR_SCRIPT.replace(/^<script>/, "").replace(/<\/script>$/, "");
    const run = (stored, storage = true) => {
      const html = { attrs: {}, setAttribute(name, value) { this.attrs[name] = value; } };
      const window = { localStorage: storage ? { getItem: () => stored } : null };
      new Function("window", "document", body)(window, { documentElement: html });
      return html.attrs["data-visitor"];
    };
    expect(run(null)).toBe("new");
    expect(run(JSON.stringify({ days: ["2026-11-01"] }))).toBe("returning");
    expect(run(null, false)).toBeUndefined();
  });
});

describe("a new citizen's first day", () => {
  const next = { poi: { id: "fondant-hills:1" }, province: { shortName: "Fondant Hills" } };

  it("starts once the papers are stamped and ends with the first star", () => {
    expect(isFirstDay({ holesPlayed: 0, stars: 0, next })).toBe(false);
    expect(isFirstDay({ holesPlayed: 1, stars: 0, next })).toBe(true);
    expect(isFirstDay({ holesPlayed: 4, stars: 1, next })).toBe(false);
    expect(isFirstDay({ holesPlayed: 1, stars: 0, next: null })).toBe(false);
  });

  it("is only for a newcomer, not a player of many holes who has not been to the provinces", () => {
    expect(isFirstDay({ holesPlayed: FIRST_DAY_HOLES, stars: 0, next })).toBe(true);
    expect(isFirstDay({ holesPlayed: FIRST_DAY_HOLES + 1, stars: 0, next })).toBe(false);
    expect(isFirstDay({ holesPlayed: 40, stars: 0, next })).toBe(false);
  });

  it("is read alongside the menu state, which it leaves as it was", () => {
    const save = recordRound(emptySave("dev1"), { mode: "entry", seed: "ENTRY", strokes: 2, par: 2 }, NOW.getTime()).save;
    const day = playerDay({ profile: playerView(save, calendar.dateKey), world: emptyProgress(), now: NOW, calendar });
    expect(day.menu).toBe("today");
    expect(day.firstDay).toBe(true);
    expect(playerDay({ profile: playerView(save, calendar.dateKey), world: emptyProgress(), now: NOW, calendar, loaded: false }).firstDay).toBe(false);
  });
});

describe("the entry hole", () => {
  it("has the clerk offer the papers after a handful of strokes, not at once", () => {
    expect(ENTRY_WAVE_AT).toBeGreaterThanOrEqual(4);
    expect(ENTRY_WAVE_AT).toBeLessThanOrEqual(8);
  });
});

describe("playing the map's holes back to back", () => {
  it("offers the next open hole in the province, then names the province the map points at next", async () => {
    const { worldNextAfter } = await import("@/lib/front-door");
    const { worldState, applyWorldResult } = await import("@/lib/world");
    let progress = emptyProgress();
    const province = worldState(progress, { now: NOW }).provinces.find((entry) => entry.state === "open");
    const [one, two, ...rest] = province.pois;
    const last = rest[rest.length - 1];
    // Finishing a hole opens the next, so the rule reads the progress saved after the round.
    progress = applyWorldResult(progress, one.id, 1, 2, 3, {}).progress;
    const after1 = worldNextAfter(worldState(progress, { now: NOW }), one.id);
    expect(after1).toMatchObject({ kind: "hole", poi: { id: two.id } });
    for (const poi of [two, ...rest]) progress = applyWorldResult(progress, poi.id, 1, 2, 3, {}).progress;
    const state3 = worldState(progress, { now: NOW });
    const after3 = worldNextAfter(state3, last.id);
    expect(after3.kind).toBe("done");
    expect(after3.province.id).toBe(province.id);
    if (after3.next) expect(after3.next.id).not.toBe(province.id);
    expect(worldNextAfter(state3, "nowhere:0")).toBeNull();
  });
});
