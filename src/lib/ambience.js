// Nature sounds (owner, 2026-11-16): a third, lighter background beside the music, chosen by place and by the hour on
// the player's own clock. Synthesised like the music (src/lib/music.js), so there is no recording to host or licence.
//
//   "square"   Puttington: the fountain trickling, sparrows nearby, a breeze under it.
//   "meadow"   holes, the map and the provinces: a soft breeze, birdsong now and then, a far-off wood pigeon.
//   "evening"  anywhere at night (21:00 to 05:00 on the device's clock): the breeze, crickets, one owl far away.
//   "rain"     the cottage on a rainy day, day or night (2026-11-28, docs/home.md 3): rain on the porch roof, the
//              patter of drops on its boards, a drip from the gutter now and then.
//
// `renderAmbience(kind, rate)` makes a 30-second loop that joins up (everything that runs past the end comes round to
// the start), pure and seeded. The audition it came from is scripts/music/ambience-audition.py.

import { createSeededRng } from "@/game/rng";

export const AMBIENCE_KINDS = ["square", "meadow", "evening", "rain"];
export const AMBIENCE_SECONDS = 30;

// Which nature sounds go with a place and an hour (0 to 23, the device's own). Holes, the map and the provinces are
// out in the country; the menu's island too. Night is the same everywhere.
// `weather` the day's (weatherOn in src/weather/weather.js), for the cottage's rain.
export function ambienceFor(pathname, hour, weather = null) {
  if (/^\/home(\/|$)/.test(String(pathname || "")) && weather?.look?.fall === "rain") return "rain";
  if (hour >= 21 || hour < 5) return "evening";
  return /^\/town(\/|$)/.test(String(pathname || "")) ? "square" : "meadow";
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
const band = (data, lo, hi, rate) => filter(filter(data, biquad("high", lo, rate)), biquad("low", hi, rate));

export function renderAmbience(kind, rate = 44100) {
  if (!AMBIENCE_KINDS.includes(kind)) throw new Error(`No ambience "${kind}"`);
  const length = Math.round(rate * AMBIENCE_SECONDS);
  const mix = new Float32Array(length);
  const rng = createSeededRng(`puttlandia-ambience-${kind}`);
  const uniform = (lo, hi) => lo + (hi - lo) * rng();
  const int = (lo, hi) => Math.floor(uniform(lo, hi));
  const noise = () => rng() * 2 - 1;

  // Added in, wrapping round the end of the loop.
  const put = (samples, at, gain) => {
    const start = Math.round(at * rate);
    for (let i = 0; i < samples.length; i++) mix[(start + i) % length] += samples[i] * gain;
  };
  // Filtered noise that joins up: made long, filtered, and its tail crossfaded over its head.
  const loopNoise = (lo, hi) => {
    const pad = rate * 2;
    const raw = new Float32Array(length + pad * 2);
    for (let i = 0; i < raw.length; i++) raw[i] = noise();
    band(raw, lo, hi, rate);
    const y = raw.subarray(pad);
    const out = new Float32Array(length);
    const fade = rate;
    let energy = 0;
    for (let i = 0; i < length; i++) {
      out[i] = i < fade ? y[i] * (i / fade) + y[length + i] * (1 - i / fade) : y[i];
      energy += out[i] * out[i];
    }
    const norm = 1 / Math.sqrt(energy / length || 1);
    for (let i = 0; i < length; i++) out[i] *= norm;
    return out;
  };
  // A slow swell with a whole number of cycles in the loop, so it joins up.
  const swell = (perSeconds, depth) => {
    const cycles = Math.max(1, Math.round(AMBIENCE_SECONDS / perSeconds));
    const phase = uniform(0, Math.PI * 2);
    return (i) => 1 + depth * Math.sin((2 * Math.PI * cycles * i) / length + phase);
  };
  const breeze = (level) => {
    const air = loopNoise(120, 900);
    const gust = swell(10, 0.45);
    const flutter = swell(3.7, 0.15);
    for (let i = 0; i < length; i++) mix[i] += air[i] * gust(i) * flutter(i) * level;
  };
  // A note gliding from f0 to f1, with an optional trill, under a soft rise and fall.
  const chirp = (f0, f1, seconds, vib = 0, vibRate = 30) => {
    const n = Math.max(1, Math.round(seconds * rate));
    const out = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      phase += (f0 + (f1 - f0) * (t / seconds) + vib * Math.sin(2 * Math.PI * vibRate * t)) / rate;
      out[i] = Math.sin(2 * Math.PI * phase) * Math.sin(Math.PI * Math.min(1, t / seconds)) ** 1.5;
    }
    return out;
  };
  const join = (parts) => {
    const out = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  };
  const gap = (lo, hi) => new Float32Array(Math.round(uniform(lo, hi) * rate));
  const songbird = () => {
    const base = uniform(2600, 4200);
    const parts = [];
    for (let k = int(3, 7); k > 0; k--) {
      const pick = rng();
      if (pick < 0.4) parts.push(chirp(base, base * uniform(1.2, 1.6), uniform(0.05, 0.1)));
      else if (pick < 0.7) parts.push(chirp(base * 1.4, base * 0.9, uniform(0.06, 0.12)));
      else parts.push(chirp(base, base, uniform(0.15, 0.3), base * 0.08, uniform(25, 40)));
      parts.push(gap(0.03, 0.09));
    }
    return join(parts);
  };
  const sparrow = () => {
    const f = uniform(4000, 5200);
    const parts = [];
    for (let k = int(2, 5); k > 0; k--) parts.push(chirp(f, f * 0.8, uniform(0.04, 0.07)), gap(0.05, 0.12));
    return join(parts);
  };
  // A low hollow call: [seconds, Hz] notes (0 Hz a rest), softened.
  const call = (notes, cutoff) => {
    const parts = notes.map(([seconds, f]) => {
      const n = Math.round(seconds * rate);
      const out = new Float32Array(n);
      if (f) for (let i = 0; i < n; i++) out[i] = (Math.sin((2 * Math.PI * f * i) / rate) + 0.3 * Math.sin((4 * Math.PI * f * i) / rate)) * Math.sin((Math.PI * i) / n) ** 2;
      return out;
    });
    return filter(join(parts), biquad("low", cutoff, rate));
  };
  const pigeon = () => call([[0.35, 520], [0.12, 0], [0.55, 560], [0.12, 0], [0.3, 500]], 1400);
  const owl = () => call([[0.5, 380], [0.15, 0], [0.25, 400], [0.15, 0], [0.7, 370]], 900);
  const scatter = (make, count, level) => {
    for (let k = 0; k < count; k++) put(make(), uniform(0, AMBIENCE_SECONDS), level * uniform(0.6, 1));
  };
  const fountain = (level) => {
    const water = loopNoise(500, 5000);
    const ripple = swell(2.3, 0.08);
    for (let i = 0; i < length; i++) mix[i] += water[i] * ripple(i) * 0.6 * level;
    for (let k = 0; k < AMBIENCE_SECONDS * 40; k++) {
      const f = uniform(900, 2400);
      const seconds = uniform(0.015, 0.04);
      const n = Math.round(seconds * rate);
      const drop = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        drop[i] = Math.sin(2 * Math.PI * (f + (900 * t) / seconds) * t) * Math.exp((-t / seconds) * 4);
      }
      put(drop, uniform(0, AMBIENCE_SECONDS), 0.5 * level * uniform(0.2, 0.6));
    }
  };
  const crickets = (level) => {
    for (let voice = 0; voice < 3; voice++) {
      const f = uniform(4200, 5200);
      const every = 1 / uniform(2.2, 3.4);
      const n = Math.round(0.11 * rate);
      for (let t = uniform(0, 1); t < AMBIENCE_SECONDS; t += every * uniform(0.9, 1.1)) {
        const chirr = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const s = i / rate;
          chirr[i] = Math.sin(2 * Math.PI * f * s) * (Math.sin(2 * Math.PI * 60 * s) > 0 ? 1 : 0) * Math.sin((Math.PI * i) / n);
        }
        put(chirr, t, level * uniform(0.5, 1));
      }
    }
  };

  // Rain on a porch roof: a steady soft hiss, the patter of drops on the boards (short dull taps, many a second), and
  // now and then a drip from the gutter (a little round plink).
  const rainfall = (level) => {
    const hiss = loopNoise(900, 6500);
    const ebb = swell(7, 0.18);
    for (let i = 0; i < length; i++) mix[i] += hiss[i] * ebb(i) * 0.5 * level;
    const tap = () => {
      const n = Math.round(uniform(0.006, 0.014) * rate);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = noise() * Math.exp((-i / n) * 5);
      return filter(out, biquad("low", uniform(900, 2200), rate));
    };
    for (let k = 0; k < AMBIENCE_SECONDS * 26; k++) put(tap(), uniform(0, AMBIENCE_SECONDS), level * uniform(0.5, 1.1));
    const drip = () => {
      const seconds = uniform(0.05, 0.09);
      const n = Math.round(seconds * rate);
      const f = uniform(700, 1200);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        out[i] = Math.sin(2 * Math.PI * (f + (600 * t) / seconds) * t) * Math.exp((-t / seconds) * 5);
      }
      return out;
    };
    scatter(drip, 14, level * 0.35);
  };

  if (kind === "meadow") {
    breeze(0.35);
    scatter(songbird, 9, 0.22);
    scatter(pigeon, 3, 0.25);
  } else if (kind === "square") {
    breeze(0.2);
    fountain(0.35);
    scatter(sparrow, 12, 0.18);
    scatter(songbird, 4, 0.12);
  } else if (kind === "rain") {
    breeze(0.12);
    rainfall(0.5);
  } else {
    breeze(0.25);
    crickets(0.12);
    scatter(owl, 2, 0.3);
  }

  // Quiet: a peak that sits well under the music. (No filter over the whole: it would put a seam at the loop's join.)
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(mix[i]));
  const scale = peak > 0 ? 0.5 / peak : 0;
  for (let i = 0; i < length; i++) mix[i] *= scale;
  return mix;
}
