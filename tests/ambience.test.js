import { describe, expect, it } from "vitest";
import { AMBIENCE_KINDS, AMBIENCE_SECONDS, ambienceFor, renderAmbience } from "@/lib/ambience";
import { DEFAULT_SETTINGS } from "@/lib/settings";

// Nature sounds (owner, 2026-11-16): by place and by the hour on the player's own clock, off until turned on.
describe("nature sounds", () => {
  it("are chosen by place, and by night everywhere", () => {
    expect(ambienceFor("/town", 14)).toBe("square");
    expect(ambienceFor("/play", 14)).toBe("meadow");
    expect(ambienceFor("/world", 8)).toBe("meadow");
    expect(ambienceFor("/district/fondant", 20)).toBe("meadow");
    expect(ambienceFor("/", 12)).toBe("meadow");
    expect(ambienceFor("/town", 21)).toBe("evening");
    expect(ambienceFor("/play", 4)).toBe("evening");
    expect(ambienceFor("/play", 5)).toBe("meadow");
  });

  it("are off for a new player, beside the music's own switch", () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ nature: false, music: true, sound: true });
  });

  const rate = 16000;
  for (const kind of AMBIENCE_KINDS) {
    it(`${kind}: a quiet loop, the same every time, that joins up`, () => {
      const loop = renderAmbience(kind, rate);
      expect(loop.length).toBe(rate * AMBIENCE_SECONDS);
      const again = renderAmbience(kind, rate);
      for (let i = 0; i < loop.length; i += 997) expect(again[i]).toBe(loop[i]);
      let peak = 0;
      const steps = [];
      for (let i = 0; i < loop.length; i++) {
        expect(Number.isFinite(loop[i])).toBe(true);
        peak = Math.max(peak, Math.abs(loop[i]));
        if (i) steps.push(Math.abs(loop[i] - loop[i - 1]));
      }
      expect(peak).toBeCloseTo(0.5, 5);
      steps.sort((a, b) => a - b);
      const typical = steps[Math.floor(steps.length * 0.999)];
      expect(Math.abs(loop[0] - loop[loop.length - 1])).toBeLessThanOrEqual(typical);
    });
  }

  it("refuses a kind it does not have", () => {
    expect(() => renderAmbience("thunder", rate)).toThrow();
  });
});
