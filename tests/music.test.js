import { describe, expect, it } from "vitest";
import { BARS, BPM, CHORDS, LEAD, renderLoop } from "@/lib/music";

// The music (src/lib/music.js): one synthesised loop, the same every time, that joins up without a click.

describe("the music loop", () => {
  const rate = 22050;
  const loop = renderLoop(rate);

  it("is the length of its bars, and the same every time", () => {
    expect(loop.length).toBe(Math.round(rate * (60 / BPM) * 4 * BARS));
    const again = renderLoop(rate);
    for (let i = 0; i < loop.length; i += 997) expect(again[i]).toBe(loop[i]);
  });

  it("has headroom, sound in it, and nothing broken", () => {
    let peak = 0, energy = 0;
    for (const x of loop) {
      expect(Number.isFinite(x)).toBe(true);
      peak = Math.max(peak, Math.abs(x));
      energy += x * x;
    }
    expect(peak).toBeCloseTo(0.85, 5);
    expect(Math.sqrt(energy / loop.length)).toBeGreaterThan(0.08);
  });

  it("joins up: the step from the last sample to the first is no bigger than the music's own", () => {
    const steps = [];
    for (let i = 1; i < loop.length; i++) steps.push(Math.abs(loop[i] - loop[i - 1]));
    steps.sort((a, b) => a - b);
    const p99 = steps[Math.floor(steps.length * 0.99)];
    expect(Math.abs(loop[0] - loop[loop.length - 1])).toBeLessThanOrEqual(p99);
  });

  it("is written as data the loop can hold", () => {
    expect(CHORDS).toHaveLength(4);
    for (const [bar, sixteenth, note, length] of LEAD) {
      expect(bar).toBeGreaterThanOrEqual(0);
      expect(bar).toBeLessThan(BARS);
      expect(sixteenth).toBeGreaterThanOrEqual(0);
      expect(sixteenth).toBeLessThan(16);
      expect(note).toBeGreaterThanOrEqual(48);
      expect(note).toBeLessThanOrEqual(84);
      expect(length).toBeGreaterThanOrEqual(1);
    }
  });
});
