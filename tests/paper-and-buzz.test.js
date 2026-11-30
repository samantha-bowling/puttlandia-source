import { describe, expect, it } from "vitest";
import { afterEach } from "vitest";
import { PAPER_KINDS, soundFX } from "@/lib/sound";
import { BUZZ } from "@/lib/haptics";

// The shared desk sounds and buzzes (docs/design/reconciliation.md 4.7 and 4.8): each named once, here, so every
// milestone's paperwork sounds and feels the same. Built with milestone 5's step 0.

const KINDS = ["stamp", "tear", "page", "ratchet", "scissors", "bow", "pencil", "rustle", "flick", "crimp", "seal", "unroll", "knot", "brush", "bookClose", "ting", "pin", "creak", "scratch", "gate"];

const BUZZES = {
  tear: [6, 30, 6], stamp: 22, ratchet: [8, 40, 8, 40, 8], snip: 14, bow: [10, 60, 18],
  fork: 8, pin: [14, 40, 20], tally: 6, gate: [10, 30, 10], step: 4, cow: [8, 60, 8],
  nibble: 6, pull: [10, 40, 30], shutter: 8, frank: 18, click: 6, flag: 16, rosette: [14, 30, 14],
  reply: 6, crimp: [10, 30, 6], seal: [12, 40, 18], bell: 14, slide: [8, 30, 8], tag: 6,
  // Milestone 7's Compendium, appended.
  shelve: 18, gilt: [6, 60, 6],
  // The garden's polish pass (2026-11-28), appended.
  plonk: 12, lift: 5,
};

// A stand-in audio context that records what each kind asks of it.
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

const saved = { ctx: soundFX.ctx, init: soundFX.init, muted: soundFX.muted };
afterEach(() => Object.assign(soundFX, saved));

function managerWith(ctx) {
  soundFX.ctx = ctx;
  soundFX.init = () => {};
  soundFX.muted = false;
  return soundFX;
}

describe("the paper kinds", () => {
  it("are the reconciliation's fifteen, in order", () => {
    expect(PAPER_KINDS).toEqual(KINDS);
    expect(Object.isFrozen(PAPER_KINDS)).toBe(true);
  });

  it("each makes a sound", () => {
    for (const kind of KINDS) {
      const ctx = fakeContext();
      managerWith(ctx).playPaper(kind);
      expect(ctx.made.some((n) => n.kind === "noise" || n.kind === "tone"), kind).toBe(true);
    }
  });

  it("are silent when muted, and for a kind nobody defined", () => {
    const ctx = fakeContext();
    const m = managerWith(ctx);
    m.playPaper("whistle");
    expect(ctx.made).toEqual([]);
    m.muted = true;
    m.playPaper("stamp");
    expect(ctx.made).toEqual([]);
  });
});

describe("the buzzes", () => {
  it("keep the game's own and add the Ministry's, each defined once", () => {
    expect(BUZZ).toMatchObject({ tick: 6, full: 14, putt: 16, ball: 8, golden: 24, arrive: 12, cup: [18, 50, 28] });
    expect(BUZZ).toMatchObject(BUZZES);
    expect(Object.keys(BUZZ).slice(7)).toEqual(Object.keys(BUZZES));
  });

  it("stay short taps, never an alarm", () => {
    for (const [name, pattern] of Object.entries(BUZZ)) {
      const on = [].concat(pattern).filter((_, i) => i % 2 === 0);
      expect(Math.max(...on), name).toBeLessThanOrEqual(30);
    }
  });
});
