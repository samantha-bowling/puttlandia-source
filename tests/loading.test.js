import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import {
  CELEBRATE_MS,
  LIFT_MS,
  riseFor,
  MIN_CELEBRATE_VISIBLE_MS,
  QUIP_COUNT,
  RELEASE_CAP_MS,
  SHOW_DELAY_MS,
  WEIGHTS,
  exitPlan,
  isSettled,
  loadProgress,
  nextProgress,
  pickQuip,
  releaseDelay,
} from "@/lib/loading-progress";

describe("the loading curtain's progress", () => {
  it("weighs three.js, the engine and the models so that they make a whole", () => {
    expect(WEIGHTS.three + WEIGHTS.engine + WEIGHTS.models).toBeCloseTo(1, 10);
  });

  it("starts at the tee and fills as each part arrives", () => {
    expect(loadProgress()).toBe(0);
    expect(loadProgress({ three: true })).toBeCloseTo(0.15, 10);
    expect(loadProgress({ three: true, engine: true })).toBeCloseTo(0.4, 10);
    expect(loadProgress({ three: true, engine: true, assets: { total: 10, loaded: 5, failed: 0 } })).toBeCloseTo(0.7, 10);
  });

  it("counts a model that failed as done, since the engine keeps its stand-in", () => {
    const assets = { total: 4, loaded: 2, failed: 2 };
    expect(loadProgress({ three: true, engine: true, assets })).toBeLessThan(1);
    expect(loadProgress({ three: true, engine: true, assets })).toBeCloseTo(0.96, 10);
  });

  it("treats a scene with no models as having nothing to wait for, but no report yet as none loaded", () => {
    expect(loadProgress({ three: true, engine: true, assets: { total: 0, loaded: 0, failed: 0 } })).toBeCloseTo(0.96, 10);
    expect(loadProgress({ three: true, engine: true, assets: null })).toBeCloseTo(0.4, 10);
  });

  it("stops just short of the cup until the scene is ready, then goes all the way", () => {
    const everything = { three: true, engine: true, assets: { total: 3, loaded: 3, failed: 0 } };
    expect(loadProgress(everything)).toBeLessThan(1);
    expect(loadProgress({ ...everything, ready: true })).toBe(1);
    expect(loadProgress({ ready: true })).toBe(1);
  });

  it("never rolls backward and never leaves the bar", () => {
    expect(nextProgress(0.6, 0.4)).toBe(0.6);
    expect(nextProgress(0.4, 0.6)).toBe(0.6);
    expect(nextProgress(0, 7)).toBe(1);
    expect(nextProgress(0, -3)).toBe(0);
    expect(nextProgress(NaN, NaN)).toBe(0);
  });

  it("survives odd reports", () => {
    for (const assets of [undefined, {}, { total: "x" }, { total: -2, loaded: 9 }, { total: 5, loaded: 99, failed: 99 }]) {
      const value = loadProgress({ three: true, engine: true, assets });
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});

describe("when the curtain lets go", () => {
  it("is settled when every model has arrived or failed, or there is nothing to wait for", () => {
    expect(isSettled(null)).toBe(true);
    expect(isSettled({ total: 0, loaded: 0, failed: 0 })).toBe(true);
    expect(isSettled({ total: 5, loaded: 3, failed: 2 })).toBe(true);
    expect(isSettled({ total: 5, loaded: 3, failed: 1 })).toBe(false);
  });

  it("lifts at once when settled, and otherwise waits out the cap and no longer", () => {
    expect(releaseDelay({ assets: { total: 5, loaded: 5, failed: 0 }, readyFor: 0 })).toBe(0);
    expect(releaseDelay({ assets: { total: 5, loaded: 1, failed: 0 }, readyFor: 0 })).toBe(RELEASE_CAP_MS);
    expect(releaseDelay({ assets: { total: 5, loaded: 1, failed: 0 }, readyFor: 1500 })).toBe(RELEASE_CAP_MS - 1500);
    expect(releaseDelay({ assets: { total: 5, loaded: 1, failed: 0 }, readyFor: RELEASE_CAP_MS + 500 })).toBe(0);
  });

  it("does nothing if the curtain never appeared, or if motion is reduced", () => {
    expect(exitPlan({ shownFor: null })).toBe("none");
    expect(exitPlan({ shownFor: 5000, reducedMotion: true })).toBe("none");
  });

  it("only celebrates a wait long enough to have earned it", () => {
    expect(exitPlan({ shownFor: 0 })).toBe("lift");
    expect(exitPlan({ shownFor: MIN_CELEBRATE_VISIBLE_MS - 1 })).toBe("lift");
    expect(exitPlan({ shownFor: MIN_CELEBRATE_VISIBLE_MS })).toBe("celebrate");
  });

  it("keeps its timings short enough to stay out of the player's way", () => {
    expect(SHOW_DELAY_MS).toBeLessThanOrEqual(250);
    // The lift is slow on purpose, but the curtain lets taps through from its start, so the player waits only for
    // the celebration.
    expect(CELEBRATE_MS).toBeLessThanOrEqual(600);
    expect(LIFT_MS).toBeLessThanOrEqual(1100);
  });
});

describe("the rise before the lift", () => {
  it("stays put for most of the load, then rises smoothly as the ball nears the cup", () => {
    expect(riseFor(0)).toBe(0);
    expect(riseFor(0.7)).toBe(0);
    expect(riseFor(0.84)).toBeGreaterThan(0);
    expect(riseFor(0.84)).toBeLessThan(1);
    expect(riseFor(0.96)).toBe(1);
    expect(riseFor(1)).toBe(1);
    let last = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      expect(riseFor(p)).toBeGreaterThanOrEqual(last);
      last = riseFor(p);
    }
  });
});

describe("the quips", () => {
  it("are picked from the whole list, and a bad number still picks one", () => {
    expect(pickQuip(0)).toBe(1);
    expect(pickQuip(0.999999)).toBe(QUIP_COUNT);
    for (const bad of [NaN, undefined, -1, 7, "x"]) {
      const pick = pickQuip(bad);
      expect(pick).toBeGreaterThanOrEqual(1);
      expect(pick).toBeLessThanOrEqual(QUIP_COUNT);
    }
  });

  it("exist in English", () => {
    for (let i = 1; i <= QUIP_COUNT; i += 1) expect(TRANSLATIONS.en[`loadQuip${i}`], `loadQuip${i}`).toBeTruthy();
    expect(TRANSLATIONS.en.loadingProgress).toBeTruthy();
  });
});