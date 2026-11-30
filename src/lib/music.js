// Puttlandia's music (owner, 2026-11-14: "Option A"): a lofi chiptune loop, synthesised here, so there is still no
// audio file to host or licence. Pulse-wave chords, a triangle bass, a soft square lead, noise hats, a sine kick, a
// lazy swing, tape wobble, vinyl crackle, a warm low-pass and a light bit-crush, at 78 beats a minute.
//
// `renderLoop(sampleRate)` makes the whole loop once, as numbers (about 49 seconds; a fraction of a second of work),
// and sound.js plays it on repeat. It is pure and seeded: the same sample rate gives the same loop every time. The
// tune is data (CHORDS, LEAD), written out from the sketch the owner chose, so changing the music is changing those
// lists, not the code. The sketch's own renderer (Python) is scripts/music/putt-lofi.py.

import { createSeededRng } from "@/game/rng";

export const BPM = 78;
export const BARS = 16;
const SEED = "puttlandia-lofi-a";

// Fmaj7, Em7, Dm7, Cmaj7: the sleepy turnaround, voiced low and close (MIDI note numbers), one chord a bar.
export const CHORDS = [
  [53, 57, 60, 64],
  [52, 55, 59, 62],
  [50, 53, 57, 60],
  [48, 52, 55, 59],
];

// The lead: [bar, sixteenth, MIDI note, length in sixteenths]. It rests for the first four bars, then wanders.
export const LEAD = [
  [4, 5, 62, 2], [4, 6, 67, 2], [5, 2, 60, 2], [5, 9, 69, 2], [5, 11, 60, 1], [5, 14, 67, 3], [6, 0, 64, 2], [6, 1, 64, 2],
  [6, 4, 64, 3], [6, 10, 72, 3], [6, 12, 72, 1], [7, 2, 76, 1], [7, 9, 67, 3], [7, 10, 67, 2], [7, 12, 72, 2], [8, 2, 62, 3],
  [8, 4, 60, 1], [8, 14, 64, 3], [9, 6, 72, 2], [9, 8, 69, 1], [10, 2, 72, 2], [10, 3, 67, 2], [10, 9, 62, 1], [11, 0, 76, 1],
  [11, 6, 69, 3], [11, 8, 69, 1], [11, 10, 72, 1], [11, 14, 67, 1], [12, 2, 69, 3], [12, 6, 62, 1], [12, 7, 60, 1],
  [12, 10, 62, 1], [12, 15, 60, 2], [13, 0, 72, 2], [13, 1, 62, 3], [13, 4, 72, 1], [13, 8, 72, 2], [13, 9, 60, 2],
  [13, 13, 69, 3], [14, 6, 72, 3], [14, 10, 62, 1], [14, 12, 67, 1], [15, 8, 76, 2], [15, 10, 76, 3],
];

const midi = (note) => 440 * 2 ** ((note - 69) / 12);

// Second-order Butterworth low and high pass (the bilinear transform, prewarped), and a first-order low pass.
function biquad(kind, cutoff, rate) {
  const k = Math.tan((Math.PI * cutoff) / rate);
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
function onePoleLow(data, cutoff, rate) {
  const k = Math.tan((Math.PI * cutoff) / rate);
  const b = k / (1 + k), a = (k - 1) / (k + 1);
  let x1 = 0, y1 = 0;
  for (let i = 0; i < data.length; i++) {
    const y = b * data[i] + b * x1 - a * y1;
    x1 = data[i]; y1 = y;
    data[i] = y;
  }
  return data;
}

export function renderLoop(rate = 44100) {
  const beat = 60 / BPM;
  const step = beat / 4;
  const length = Math.round(rate * beat * 4 * BARS);
  const mix = new Float32Array(length);
  const rng = createSeededRng(SEED);
  const noise = () => rng() * 2 - 1;

  // Tape wobble: one slow pitch drift for every pitched voice, by the loop's own clock so it joins up.
  const wobble = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    wobble[i] = 1 + 0.004 * Math.sin(2 * Math.PI * 0.55 * t) + 0.0015 * Math.sin(2 * Math.PI * 4.7 * t);
  }
  // A voice written into the loop; whatever runs past the end comes round to the start, so the loop is seamless.
  const put = (start, n, gain, sample) => {
    const at = Math.round(start * rate);
    for (let j = 0; j < n; j++) mix[(at + j) % length] += sample(j) * gain;
  };
  // A pitched voice, written straight into the loop (this is the hot loop: no per-sample calls).
  // shape: 0 pulse (with `duty`), 1 triangle.
  const tone = (freq, start, seconds, gain, shape, duty, attack, release, vibrato = 0) => {
    const n = Math.round(seconds * rate);
    const at = Math.round(start * rate);
    const tail = Math.min(n, Math.round(release * rate));
    const rise = attack * rate;
    const vibRise = 0.15 * rate;
    const vibStep = (2 * Math.PI * 5.5) / rate;
    const base = freq / rate;
    let phase = 0;
    let i = at % length;
    for (let j = 0; j < n; j++) {
      const vib = vibrato ? 1 + vibrato * Math.sin(vibStep * j) * (j < vibRise ? j / vibRise : 1) : 1;
      phase += base * wobble[i] * vib;
      if (phase >= 1) phase -= 1;
      const wave = shape === 0 ? (phase < duty ? 1 : -1) : 4 * Math.abs(phase - 0.5) - 1;
      const env = (j < rise ? j / rise : 1) * (j >= n - tail ? (n - j) / tail : 1);
      mix[i] += wave * env * gain;
      i += 1;
      if (i === length) i = 0;
    }
  };
  const swing = (s) => s * step + (s % 2 ? step * 0.18 : 0);

  for (let bar = 0; bar < BARS; bar++) {
    const chord = CHORDS[bar % 4];
    const bt = bar * 4 * beat;
    // Chords: soft pulse stabs on 1 and the "and" of 2, strummed.
    for (const [hit, len] of [[0, 1.6], [1.5, 2.2]]) {
      chord.forEach((note, k) => tone(midi(note), bt + hit * beat + k * 0.012, len * beat, 0.045, 0, 0.125 + (0.1 * k) / 4, 0.02, len * beat * 0.7));
    }
    // Bass: the root, then the fifth.
    for (const [hit, off] of [[0, 0], [2.5, 7]]) tone(midi(chord[0] - 12 + off), bt + hit * beat, 1.3 * beat, 0.22, 1, 0, 0.01, 0.5);
    // Kick on 1 and 3, with a lazy ghost every other bar.
    for (const b of bar % 2 ? [0, 2, 2.75] : [0, 2]) {
      put(bt + b * beat, Math.round(0.25 * rate), 0.5, (j) => {
        const t = j / rate;
        return Math.sin(2 * Math.PI * (45 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t * 14);
      });
    }
    // The snare's place: band-limited noise on 2 and 4.
    for (const b of [1, 3]) {
      const n = Math.round(0.18 * rate);
      const hit = Float32Array.from({ length: n }, noise);
      filter(filter(hit, biquad("high", 900, rate)), biquad("low", 4000, rate));
      put(bt + b * beat, n, 0.35, (j) => hit[j] * Math.exp((-j / rate) * 22));
    }
    // Hats on the swung eighths.
    for (let s = 0; s < 16; s += 2) {
      const n = Math.round(0.05 * rate);
      const hat = filter(Float32Array.from({ length: n }, noise), biquad("high", 6000, rate));
      put(bt + swing(Math.floor(s / 2) * 2 + (s % 4 ? 1 : 0)), n, s % 4 ? 0.07 : 0.04, (j) => hat[j] * Math.exp((-j / rate) * 60));
    }
  }
  // The lead, a soft square with a little vibrato.
  for (const [bar, s, note, sixteenths] of LEAD) {
    const seconds = sixteenths * step;
    tone(midi(note + 12), bar * 4 * beat + swing(s), seconds, 0.035, 0, 0.5, 0.005, seconds * 0.6, 0.006);
  }

  // Vinyl: crackle and a little hiss.
  const crackle = new Float32Array(length);
  const pops = Math.round((length / rate) * 9);
  for (let i = 0; i < pops; i++) crackle[Math.floor(rng() * length)] = noise();
  onePoleLow(crackle, 3000, rate);
  for (let i = 0; i < length; i++) {
    const hiss = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng()) * 0.003;
    mix[i] += crackle[i] * 0.6 + hiss;
  }

  // The lofi end: a warm low-pass (run over the loop twice, so the join is as warm as the rest), a gentle 10-bit
  // crush, soft clipping, and a level with headroom.
  const twice = new Float32Array(length * 2);
  twice.set(mix);
  twice.set(mix, length);
  filter(twice, biquad("low", 3200, rate));
  const out = twice.slice(length);
  const soft = Math.tanh(1.6);
  let peak = 1e-9;
  for (let i = 0; i < length; i++) {
    out[i] = Math.tanh((Math.round(out[i] * 512) / 512) * 1.6) / soft;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < length; i++) out[i] *= 0.85 / peak;
  return out;
}
