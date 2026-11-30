import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { soundFX } from "@/lib/sound";

// Milestone 5's last four stand-ins, made their own (m5's sound table; gap review 2026-11-23, item 6): the postcard
// shutter, the card into the pouch, the frank at the counter, and the flag brought down.

const FOUR = ["playShutter", "playSnap", "playFrank", "playFlag"];

function fakeContext() {
  const made = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = (kind) => {
    const n = { kind, connect() {}, start() {}, stop() {}, gain: param(), frequency: param(), Q: param() };
    made.push(n);
    return n;
  };
  return {
    made,
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    state: "running",
    resume() {},
    createBuffer: (_c, length) => ({ getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => node("noise"),
    createBiquadFilter: () => node("filter"),
    createGain: () => node("gain"),
    createOscillator: () => node("tone"),
  };
}

const saved = { ctx: soundFX.ctx, init: soundFX.init, muted: soundFX.muted, levels: { ...soundFX.levels } };
afterEach(() => {
  Object.assign(soundFX, { ctx: saved.ctx, muted: saved.muted, levels: { ...saved.levels } });
  delete soundFX.init;
});

function managerWith(ctx) {
  soundFX.ctx = ctx;
  soundFX.init = () => {};
  soundFX.muted = false;
  soundFX.levels = { ...soundFX.levels, effects: 1 };
  return soundFX;
}

describe("the four milestone 5 sounds", () => {
  it("each makes a sound of its own: a tone and a noise", () => {
    for (const name of FOUR) {
      const ctx = fakeContext();
      managerWith(ctx)[name]();
      expect(ctx.made.some((n) => n.kind === "tone"), name).toBe(true);
      expect(ctx.made.some((n) => n.kind === "noise"), name).toBe(true);
    }
  });

  it("are silent with the effects off, or their slider all the way down", () => {
    for (const name of FOUR) {
      const ctx = fakeContext();
      const m = managerWith(ctx);
      m.muted = true;
      m[name]();
      m.muted = false;
      m.levels.effects = 0;
      m[name]();
      expect(ctx.made, name).toEqual([]);
    }
  });

  it("play nothing, and throw nothing, with no audio", () => {
    soundFX.ctx = null;
    soundFX.init = () => {};
    soundFX.muted = false;
    for (const name of FOUR) expect(() => soundFX[name]()).not.toThrow();
  });

  it("replace the stand-ins where they are heard", () => {
    const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
    const views = read("src/rpg/ui/Views.jsx");
    expect(views).toContain("soundFX.playShutter()");
    expect(views).toContain("soundFX.playSnap()");
    expect(views).toContain("soundFX.playFrank()");
    expect(read("src/rpg/ui/Fishing.jsx")).toContain("soundFX.playShutter()");
    expect(read("src/rpg/ui/Show.jsx")).toContain("soundFX.playFlag()");
    const rides = read("src/rpg/ui/Rides.jsx");
    expect(rides.match(/soundFX\.playFlag\(\)/g)).toHaveLength(2);
    // The flag's own buzz with it (owner, 2026-11-23), as the design's table and the car show have it.
    expect(rides.match(/soundFX\.playFlag\(\);\s*buzz\(BUZZ\.flag\)/g)).toHaveLength(2);
    // The stand-ins are gone from where they stood in.
    expect(views).not.toContain('playPaper("flick")');
    expect(views).not.toContain('playPaper("stamp")');
    expect(read("src/rpg/ui/Fishing.jsx")).not.toContain('playPaper("flick")');
  });

  it("strike the frank once for a whole pouch franked at once", () => {
    const views = readFileSync(new URL("../src/rpg/ui/Views.jsx", import.meta.url), "utf8");
    expect(views).toContain("pull(c.key, { quiet: true })");
    expect(views.match(/soundFX\.playFrank\(\)/g)).toHaveLength(2);
  });
});
