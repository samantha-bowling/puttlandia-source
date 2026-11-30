// The ace's own music (owner, 2026-11-16: "the chip fanfare", option A of the ace audition): the game's chiptune
// voice, played triumphant, for a hole in one. Other holes keep the cup's chime (sound.js, playHoleIn). Synthesised here like the music loop (src/lib/music.js), so there
// is still no audio file. All in C, the loop's home key.
//
//   "holed"     an ace with no parade to time it to (reduced motion, or no parade on the hole): a quick pickup, the
//               tune over C, F, G, C, and a last chord.
//   "full"      an ace's parade (src/lib/ace.js, ACE_TIMING.full): the pickup as the townsfolk pop up, the tune over
//               the cheer, a snare roll, and the whole band on the Ministry's ACE stamp.
//   "short"     the short parade: the same, with the tune's last bar only (it has 0.8 s between the cheer and the stamp).
//   "champion"  a championship won: the full tune over its longer cheer, and the stamp on its stamp.
//   "stamp"     the band on the stamp alone: an ace skipped to its stamp.
//
// `renderFanfare(kind, rate)` makes it as numbers, pure and seeded: the same kind and rate give the same samples. The
// background music ducks under it (sound.js, `duckMusic`), so the two never compete. The audition it came from is
// scripts/music/ace-audition.py.

import { createSeededRng } from "@/game/rng";

export const FANFARE_KINDS = ["holed", "full", "short", "champion", "stamp"];

// How loud each rings at its peak.
export const FANFARE_PEAK = { holed: 0.6, full: 0.6, short: 0.6, champion: 0.6, stamp: 0.6 };

// One eighth, at about 187 beats a minute.
const Q = 0.16;
// The tune: [MIDI note, start in eighths, length in eighths]. Twelve eighths, 1.92 s.
export const TUNE = [
  [72, 0, 1.5], [71, 1.5, 0.5], [72, 2, 1], [74, 3, 1], [76, 4, 2], [74, 6, 1], [76, 7, 1], [79, 8, 4],
];
// The tune's last bar, for the short parade.
const TUNE_SHORT = [[72, 0, 1], [74, 1, 1], [76, 2, 1], [79, 3, 2]];
// Under the tune: C, F, G, C, three eighths each, with a triangle bass.
const CHORDS = [[60, 64, 67], [60, 65, 69], [59, 62, 67], [60, 64, 67]];
const BASS = [48, 53, 55, 48];
// The pickup: G C E G, quick.
const PICKUP = [67, 72, 76, 79];
// On the stamp, or the last chord: everything on C.
const FINAL = [48, 60, 64, 67, 72, 76, 79, 84];

const midi = (note) => 440 * 2 ** ((note - 69) / 12);

// The parades' beats, in seconds from the ball's drop: ACE_TIMING in src/lib/ace.js, copied so the sound code does not
// load the world's data. A test holds the two the same.
export const FANFARE_BEATS = {
  full: { pop: 0.6, cheer: 1.2, stamp: 3.4 },
  short: { pop: 0.5, cheer: 0.8, stamp: 1.6 },
  champion: { pop: 0.6, cheer: 1.2, stamp: 4.0 },
};

// When each part starts, in seconds from the moment the ball drops (an ace's parade starts then too).
export function fanfarePlan(kind) {
  // After the cup's own chime (sound.js, playHoleIn), which takes about 0.3 s.
  if (kind === "holed") return { pickup: 0.35, tune: 0.68, tuneShape: "full", roll: null, stamp: 0.68 + 12 * Q + 0.04, stampKind: "chord" };
  if (kind === "stamp") return { pickup: null, tune: null, roll: null, stamp: 0, stampKind: "stamp" };
  const timing = FANFARE_BEATS[kind === "champion" ? "champion" : kind === "short" ? "short" : "full"];
  const shape = kind === "short" ? "short" : "full";
  return { pickup: timing.pop, tune: timing.cheer, tuneShape: shape, roll: [Math.max(timing.cheer, timing.stamp - (shape === "short" ? 0.3 : 0.6)), timing.stamp], stamp: timing.stamp, stampKind: "stamp" };
}

// How long the whole fanfare rings, in seconds: the music stays ducked this long.
export function fanfareLength(kind) {
  return fanfarePlan(kind).stamp + 1.7;
}

function biquad(kind, cutoff, rate) {
  const k = Math.tan((Math.PI * Math.min(cutoff, rate * 0.45)) / rate);
  const norm = 1 / (1 + Math.SQRT2 * k + k * k);
  const b0 = kind === "low" ? k * k * norm : norm;
  const b1 = kind === "low" ? 2 * b0 : -2 * b0;
  return { b0, b1, b2: b0, a1: 2 * (k * k - 1) * norm, a2: (1 - Math.SQRT2 * k + k * k) * norm };
}
function filter(data, { b0, b1, b2, a1, a2 }) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    data[i] = y;
  }
  return data;
}
const bandPass = (data, lo, hi, rate) => filter(filter(data, biquad("high", lo, rate)), biquad("low", hi, rate));

export function renderFanfare(kind, rate = 44100) {
  if (!FANFARE_KINDS.includes(kind)) throw new Error(`No fanfare "${kind}"`);
  const plan = fanfarePlan(kind);
  const length = Math.round(rate * fanfareLength(kind));
  const mix = new Float32Array(length);
  const rng = createSeededRng(`puttlandia-fanfare-${kind}`);
  const noise = () => rng() * 2 - 1;

  const put = (at, samples, gain) => {
    const start = Math.round(at * rate);
    for (let i = 0; i < samples.length && start + i < length; i++) if (start + i >= 0) mix[start + i] += samples[i] * gain;
  };
  // A pulse-wave note with a little delayed vibrato, a 5 ms attack and a soft release.
  const pulse = (note, seconds, duty = 0.25, vib = 0.004) => {
    const n = Math.max(1, Math.round(seconds * rate));
    const out = new Float32Array(n);
    const f = midi(note);
    const release = Math.max(1, Math.round(Math.min(0.12, seconds * 0.4) * rate));
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      phase = (phase + (f * (1 + vib * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t / 0.12))) / rate) % 1;
      const attack = Math.min(1, t / 0.005);
      const tail = i > n - release ? ((n - i) / release) ** 1.5 : 1;
      out[i] = (phase < duty ? 1 : -1) * attack * tail;
    }
    return out;
  };
  const triangle = (note, seconds) => {
    const n = Math.max(1, Math.round(seconds * rate));
    const out = new Float32Array(n);
    const f = midi(note);
    const release = Math.round(0.1 * rate);
    for (let i = 0; i < n; i++) {
      const phase = ((f * i) / rate) % 1;
      const tail = i > n - release ? (n - i) / release : 1;
      out[i] = (4 * Math.abs(phase - 0.5) - 1) * Math.min(1, i / (0.005 * rate)) * tail;
    }
    return out;
  };
  const decaying = (seconds, make, fall) => {
    const n = Math.round(seconds * rate);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = make(i / rate) * Math.exp(-(i / rate) * fall);
    return out;
  };
  const snare = (at, level) => {
    const body = bandPass(decaying(0.16, () => noise(), 0), 1500, 6000, rate);
    const out = new Float32Array(body.length);
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      out[i] = (body[i] * 0.8 + Math.sin(2 * Math.PI * 190 * t) * 0.4) * Math.exp(-t * 24);
    }
    put(at, out, level);
  };
  const kick = (at, level) => put(at, decaying(0.3, (t) => Math.sin(2 * Math.PI * (45 * t + (100 / 30) * (1 - Math.exp(-t * 30)))), 11), level);
  const crash = (at, level) => {
    const hiss = filter(decaying(1.6, () => noise(), 0), biquad("high", 4500, rate));
    for (let i = 0; i < hiss.length; i++) hiss[i] *= Math.exp(-(i / rate) * 2.6);
    put(at, hiss, level);
  };
  // The Ministry's rubber stamp: a low thud and a papery slap.
  const thunk = (at, level) => {
    const slap = bandPass(decaying(0.25, () => noise(), 0), 1200, 5000, rate);
    const out = new Float32Array(slap.length);
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      const thud = Math.sin(2 * Math.PI * (70 * t + (60 / 40) * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 18);
      out[i] = thud * 0.8 + slap[i] * 0.5 * Math.exp(-t * 60);
    }
    put(at, out, level);
  };

  if (plan.pickup !== null) PICKUP.forEach((note, k) => put(plan.pickup + k * 0.07, pulse(note, 0.09), 0.08));
  if (plan.tune !== null) {
    const tune = plan.tuneShape === "short" ? TUNE_SHORT : TUNE;
    for (const [note, at, len] of tune) {
      put(plan.tune + at * Q, pulse(note, len * Q * 0.95, 0.25), 0.1);
      put(plan.tune + at * Q, pulse(note - 12, len * Q * 0.95, 0.125), 0.04);
    }
    const chords = plan.tuneShape === "short" ? [CHORDS[3]] : CHORDS;
    const bass = plan.tuneShape === "short" ? [BASS[3]] : BASS;
    chords.forEach((chord, k) => {
      for (const off of [0, 1.5]) for (const note of chord) put(plan.tune + (k * 3 + off) * Q, pulse(note, Q * 0.8, 0.125, 0.003), 0.025);
      put(plan.tune + k * 3 * Q, triangle(bass[k], Q * 2.5), 0.22);
    });
  }
  if (plan.roll) {
    const [start, end] = plan.roll;
    for (let t = start; t < end - 0.02; ) {
      const x = (t - start) / Math.max(1e-6, end - start);
      snare(t, 0.05 + 0.25 * x ** 1.5);
      t += 0.055 - 0.02 * x;
    }
  }
  for (const note of FINAL) put(plan.stamp, pulse(note, 1.1, 0.25), 0.045);
  kick(plan.stamp, 0.7);
  if (plan.stampKind === "stamp") {
    crash(plan.stamp, 0.3);
    thunk(plan.stamp, 0.9);
  } else {
    crash(plan.stamp, 0.15);
  }

  // Soft clipping, then a level that sits with the game's other sounds.
  let peak = 0;
  for (let i = 0; i < length; i++) {
    mix[i] = Math.tanh(mix[i] * 1.3) / Math.tanh(1.3);
    peak = Math.max(peak, Math.abs(mix[i]));
  }
  const scale = peak > 0 ? FANFARE_PEAK[kind] / peak : 0;
  for (let i = 0; i < length; i++) mix[i] *= scale;
  // A short fade at the very end, so it never stops on a click.
  const fade = Math.round(0.2 * rate);
  for (let i = 0; i < fade && i < length; i++) mix[length - 1 - i] *= i / fade;
  return mix;
}
