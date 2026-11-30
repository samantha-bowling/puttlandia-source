import { describe, expect, it } from "vitest";
import { STEP_DOWN_MS, STEP_UP_MS, TIERS, WARM_UP_MS, WINDOW, createTierMeter, readSessionTier, saveSessionTier, startTier } from "@/lib/graphics-tier";

const run = (meter, ms, frames, start) => {
  let changed = null;
  let at = start;
  for (let i = 0; i < frames; i++) {
    at += ms;
    changed = meter.feed(ms, at) || changed;
  }
  return { changed, at };
};

describe("graphics tiers", () => {
  it("start light on a touch screen and full with a mouse, unless the player chose", () => {
    expect(startTier({ coarsePointer: true })).toBe("light");
    expect(startTier({ coarsePointer: false })).toBe("full");
    expect(startTier({ setting: "detailed", coarsePointer: true })).toBe("full");
    expect(startTier({ setting: "smooth", coarsePointer: false })).toBe("light");
    // What an earlier scene settled on this visit wins on "auto", but never over the player's choice.
    expect(startTier({ coarsePointer: true, sessionTier: "full" })).toBe("full");
    expect(startTier({ setting: "smooth", sessionTier: "full" })).toBe("light");
  });

  it("make the light tier lighter in every way", () => {
    const { light, full } = TIERS;
    expect(light.pixelRatio).toBeLessThan(full.pixelRatio);
    expect(light.shadows).toBe(false);
    expect(light.antialias).toBe(false);
    expect(light.groundStep).toBeGreaterThan(full.groundStep);
    expect(light.scatter.trees).toBeLessThan(full.scatter.trees);
    expect(light.scatter.low).toBeLessThan(full.scatter.low);
  });

  it("step a fast phone up, a slow computer down, and never back up after a step down", () => {
    const fast = createTierMeter({ tier: "light", now: 0 });
    // Nothing is measured while the scene warms up.
    expect(run(fast, 8, Math.floor(WARM_UP_MS / 8) - 2, 0).changed).toBeNull();
    expect(run(fast, 8, WINDOW + 2, WARM_UP_MS).changed).toBe("full");

    const slow = createTierMeter({ tier: "full", now: 0 });
    const down = run(slow, STEP_DOWN_MS + 10, WINDOW * 2 + Math.ceil(WARM_UP_MS / (STEP_DOWN_MS + 10)), 0);
    expect(down.changed).toBe("light");
    expect(run(slow, 6, WINDOW * 4 + 400, down.at).changed).toBeNull();
    expect(slow.tier).toBe("light");
  });

  it("hold steady in between, ignore stalls, and do nothing unless set to auto", () => {
    const middling = createTierMeter({ tier: "light", now: 0 });
    expect(run(middling, (STEP_UP_MS + STEP_DOWN_MS) / 2, WINDOW * 6, WARM_UP_MS).changed).toBeNull();
    const stalls = createTierMeter({ tier: "full", now: 0 });
    expect(run(stalls, 900, WINDOW * 2, WARM_UP_MS).changed).toBeNull();
    const fixed = createTierMeter({ setting: "detailed", tier: "full", now: 0 });
    expect(run(fixed, 80, WINDOW * 4, WARM_UP_MS).changed).toBeNull();
  });

  it("keep the tier for the session, and survive storage that is off", () => {
    const store = new Map();
    const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    expect(readSessionTier(storage)).toBeNull();
    saveSessionTier(storage, "full");
    expect(readSessionTier(storage)).toBe("full");
    const broken = {
      getItem: () => {
        throw new Error("off");
      },
      setItem: () => {
        throw new Error("off");
      },
    };
    expect(readSessionTier(broken)).toBeNull();
    expect(() => saveSessionTier(broken, "light")).not.toThrow();
  });
});
