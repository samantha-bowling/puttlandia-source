import { describe, expect, it } from "vitest";
import { applyWorldResult, worldHoleOpen, worldState } from "@/lib/world";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { emptySave, recordRound, replayReason } from "@/lib/save";
import { readFileSync } from "node:fs";

// The golf findings of the adversarial review of 2026-11-25 (G2): a world hole is played and counted only where the map
// has opened it. The safety stop (G1) is tests/safety-stop.test.js; link codes (G6) tests/link-code.test.js.

const NOW = new Date("2026-11-25T15:00:00Z");
const options = { now: NOW };

describe("G2: a world hole by link alone", () => {
  it("is open where the map is: the first place of a founding province, tier I", () => {
    const state = worldState(emptyProgress(), options);
    expect(worldHoleOpen(state, "fondant-hills:0", 1)).toBe(true);
  });

  it("is closed before its province arrives, in a locked province, or at a tier not yet open", () => {
    const state = worldState(emptyProgress(), options);
    expect(worldHoleOpen(state, "midnight-shire:0", 1)).toBe(false);
    expect(worldHoleOpen(state, "cinder-parish:0", 1)).toBe(false);
    expect(worldHoleOpen(state, "fondant-hills:0", 3)).toBe(false);
    expect(worldHoleOpen(state, "fondant-hills:1", 1)).toBe(false);
    expect(worldHoleOpen(state, "no-such-place:0", 1)).toBe(false);
  });

  it("counts nothing for a place not open: no stars, nothing opened", () => {
    const before = emptyProgress();
    const out = applyWorldResult(before, "midnight-shire:0", 1, 1, 2, { ...options, gate: true });
    expect(out.closed).toBe(true);
    expect(out.stars).toBe(0);
    expect(out.progress).toBe(before);
    expect(worldState(out.progress, options).stars).toBe(0);
  });

  it("still counts a place that is open", () => {
    const out = applyWorldResult(emptyProgress(), "fondant-hills:0", 1, 2, 3, { ...options, gate: true });
    expect(out.closed).toBeFalsy();
    expect(out.stars).toBeGreaterThan(0);
  });

  it("lets practice replay a tier already played there, and nothing more", () => {
    const played = recordResult(emptyProgress(), "fondant-hills:0", 1, 2, 3).progress;
    const state = worldState(played, options);
    expect(worldHoleOpen(state, "fondant-hills:0", 1, { practice: true, progress: played })).toBe(true);
    expect(worldHoleOpen(state, "midnight-shire:0", 1, { practice: true, progress: played })).toBe(false);
  });
});

// The fix review of 2026-11-25: settling a round on the day its page was opened let a tab left open from yesterday
// write yesterday's list of holes played over today's, so every hole already played today paid in full again
// (decision 42). Held twice: the save never lets a round dated earlier rewind the list, and the play screen settles on
// the moment a hole goes in.
describe("a round dated before today's list", () => {
  const MONDAY = Date.parse("2026-11-23T23:58:00Z");
  const TUESDAY = Date.parse("2026-11-24T10:00:00Z");
  const round = (seed) => ({ mode: "quick", seed, strokes: 3, par: 3, coinMultiplier: 1 });

  it("never wipes today's list, so a replay today still pays the token", () => {
    let save = emptySave("device-a");
    const first = recordRound(save, round("QUICK-1"), TUESDAY);
    expect(first.repeat).toBe(false);
    save = first.save;
    // A stale tab settles a round dated Monday.
    save = recordRound(save, round("QUICK-2"), MONDAY).save;
    expect(save.devices["device-a"].played.day).toBe("2026-11-24");
    expect(save.devices["device-a"].played.keys).toHaveLength(1);
    const again = recordRound(save, round("QUICK-1"), TUESDAY + 60000);
    expect(again.repeat).toBe(true);
    expect(again.coins).toBeLessThan(first.coins);
  });

  it("is itself a replay, never a full first finish", () => {
    let save = recordRound(emptySave("device-a"), round("QUICK-1"), TUESDAY).save;
    const stale = recordRound(save, round("QUICK-9"), MONDAY);
    expect(replayReason(save, "QUICK-9", MONDAY)).toBe("behind");
    expect(stale.repeat).toBe(true);
    // Everything else about the round still counts, as for any replay.
    save = stale.save;
    expect(save.devices["device-a"].holes).toBe(2);
  });

  it("the play screen settles every round on the moment the hole goes in", () => {
    const play = readFileSync("src/routes/play.jsx", "utf8");
    expect(play).toMatch(/const settledAt = Date\.now\(\);/);
    expect(play).toMatch(/keepRound\(\{[^}]*now: settledAt[^}]*\}\)/);
    expect(play).not.toMatch(/settledAt = [^;]*openedAt/);
  });
});
