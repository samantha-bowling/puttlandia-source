// The voice engine's sound: the instrument that sings scheduled syllables (src/lib/babble.js), built on any audio
// context. src/lib/sound.js builds it on an OfflineAudioContext to render a line once into a buffer it keeps (cheap
// to replay, and nothing heavy happens at the moment a bubble appears), or on the live context when it cannot.
// Read docs/voices.md.
//
// "Warm, more human" (owner, 2026-11-18, chosen by ear on the listening page over a soft hum, voiced vowels and a
// casual, breathier version). It sings the schedule as it stands, timing, pitches, feelings and regard alike, with:
//   - a voice-like source: harmonics falling faster than a sawtooth's, so the top is soft rather than buzzy (the
//     sawtooth through narrow filters was tinny and walkie-talkie-like)
//   - one continuous voice a phrase, gliding from syllable to syllable and dipping between them, never switching off
//     (the old voice was silent for about 60% of every line, between syllables, so it cut in and out)
//   - a warm hum under natural-width vowel bands that glide with the voice
//   - a human voice's imperfections: pitch that wanders, flutters and overshoots a new note before settling;
//     syllables a few milliseconds early or late (in the sound only, never the words); loudness that flickers;
//     breath through the vowels, more as a phrase runs out; a phrase's end that sags; louder syllables brighter;
//     vowels a little off and leaning into the next; now and then a soft consonant edge. Never twice the same.

// How the warm voice is voiced. `tilt`: how fast the source's harmonics fall (2 is a soft hum, 1 a sawtooth's buzz).
// `paths`: a hum (the note, low-passed) and vowel bands (bandwidth Hz). `dip`: how far loudness falls between
// syllables (never silent). `breath`: breath's weight.
export const WARM = Object.freeze({
  tilt: 1.3,
  paths: Object.freeze([
    Object.freeze({ kind: "lowpass", f: 1400, q: 0.7, gain: 0.45 }),
    Object.freeze({ kind: "f1", bw: 110, gain: 0.85 }),
    Object.freeze({ kind: "f2", bw: 180, gain: 0.85 }),
    Object.freeze({ kind: "f3", bw: 250, gain: 0.45 }),
  ]),
  dip: 0.3,
  breath: 0.045,
});

// A vowel's third band, from its second: about 900 Hz above it, never below 2.3 kHz (as real vowels have it).
const third = (f2) => Math.max(2300, f2 + 900);

// The sung syllables of a schedule in phrases: a new phrase after a rest (a mark's pause) or at a sentence's start.
// Within a phrase the voice never stops. PURE.
export function phrasesOf(syllables) {
  const sung = (syllables || []).filter((s) => !s.silent && s.level > 0);
  const out = [];
  let current = null;
  for (const s of sung) {
    const prev = current?.[current.length - 1];
    if (!prev || s.tap || s.at - (prev.at + prev.dur) > 0.09) {
      current = [s];
      out.push(current);
    } else current.push(s);
  }
  return out;
}

const waves = new WeakMap();
// The source: harmonic k at 1 / k^tilt (one wave a context).
function source(ctx, tilt) {
  const cached = waves.get(ctx);
  if (cached) return cached;
  const n = 60;
  const real = new Float32Array(n + 1);
  const imag = new Float32Array(n + 1);
  for (let k = 1; k <= n; k++) imag[k] = 1 / Math.pow(k, tilt);
  const wave = ctx.createPeriodicWave(real, imag);
  waves.set(ctx, wave);
  return wave;
}

function noiseOf(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// A smooth random wander, -1 to 1: a new random point every `step` seconds, eased between.
function wander(ctx, seconds, step) {
  const n = Math.max(2, Math.ceil(seconds * ctx.sampleRate));
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const every = Math.max(1, Math.round(step * ctx.sampleRate));
  let a = Math.random() * 2 - 1;
  let z = Math.random() * 2 - 1;
  for (let i = 0; i < n; i++) {
    if (i % every === 0) {
      a = z;
      z = Math.random() * 2 - 1;
    }
    const t = (i % every) / every;
    data[i] = a + (z - a) * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  return buffer;
}

// A buffer played into `target` (an AudioParam or a node) at `depth`.
function drive(ctx, buffer, target, depth, at, until, nodes) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = depth;
  src.connect(gain);
  gain.connect(target);
  src.start(at);
  src.stop(until);
  nodes.push(src);
}

// One sung line on `ctx`, into `destination`, starting at `t0` (seconds on ctx's clock):
//   entry: { schedule, voice, offset (seconds after t0) }
// Returns { nodes (to stop early), end (when the last sound has died away) }.
export function buildVoice(ctx, destination, { schedule, voice, offset = 0 }, t0, recipe = WARM) {
  const nodes = [];
  const phrases = phrasesOf(schedule?.syllables);
  if (!phrases.length || !voice) return { nodes, end: t0 };
  const start = t0 + offset;
  const wave = source(ctx, recipe.tilt);
  const air = noiseOf(ctx);
  const R = () => Math.random() * 2 - 1;
  const base = Math.min(ctx.sampleRate * 0.45, 7000, (schedule.bright || voice.bright || 3200) * 1.4);
  const out = ctx.createBiquadFilter();
  out.type = "lowpass";
  out.frequency.value = base;
  out.Q.value = 0.707;
  out.connect(destination);
  const breathiness = (schedule.breath ?? voice.breath ?? 0.2) * recipe.breath;
  const soft = voice.soft || 0;
  const vowelOf = (s, k) => [s.vowel[0], s.vowel[1], third(s.vowel[1])][k];
  let lineEnd = start;
  for (const phrase of phrases) {
    // Each syllable's own little imperfections, dealt once: when it really starts (a few ms either way; never the
    // first), how far off its note it lands, how far its vowel strays, whether it opens on a soft consonant.
    const human = phrase.map((s, i) => ({
      at: start + s.at + (i ? R() * 0.012 : 0),
      detune: 1 + R() * 0.012,
      vowel: 1 + R() * 0.06,
      edge: i > 0 && Math.random() < 0.4,
    }));
    const first = phrase[0];
    const last = phrase[phrase.length - 1];
    const begin = Math.max(t0, start + first.at - 0.02);
    const end = start + last.at + last.dur;
    lineEnd = Math.max(lineEnd, end);
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    const opening = first.from * 2 ** ((first.scoop || 0) / 12) * human[0].detune;
    osc.frequency.setValueAtTime(opening, begin);
    phrase.forEach((s, i) => {
      const h = human[i];
      const target = s.from * h.detune;
      const prev = i ? phrase[i - 1].to : opening;
      // A moving voice overshoots a little, then settles.
      const over = target * (1 + Math.sign(target - prev) * 0.006);
      const tau = Math.max(0.012, (s.slide || 0.03) / 2.5);
      osc.frequency.setTargetAtTime(over, h.at, tau);
      osc.frequency.setTargetAtTime(target, h.at + tau * 2.5, tau * 1.5);
      if (s.to !== s.from) osc.frequency.setTargetAtTime(s.to * h.detune, h.at + s.dur * 0.45, s.dur * 0.25);
    });
    // The phrase's end sags a touch (a voice running out of air).
    osc.frequency.setTargetAtTime(last.to * 0.985, end - last.dur * 0.3, last.dur * 0.3);
    // Pitch never still: a slow wander, a fast flutter, and a gentle vibrato that comes in after the start.
    drive(ctx, wander(ctx, end - begin + 0.3, 0.14), osc.frequency, first.from * 0.011, begin, end + 0.25, nodes);
    drive(ctx, wander(ctx, end - begin + 0.3, 0.018), osc.frequency, first.from * 0.004, begin, end + 0.25, nodes);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.1 + Math.random() * 0.8;
    const vibrato = ctx.createGain();
    vibrato.gain.setValueAtTime(0, begin);
    vibrato.gain.linearRampToValueAtTime(first.from * (0.003 + (voice.wobble || 0) * 0.01), begin + 0.3);
    lfo.connect(vibrato);
    vibrato.connect(osc.frequency);
    lfo.start(begin);
    lfo.stop(end + 0.2);
    nodes.push(lfo);
    // Loudness: up into each syllable, dipping between, flickering a little all the while.
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, begin);
    phrase.forEach((s, i) => {
      const h = human[i];
      const peak = Math.max(0.001, s.level * (1 - soft * 0.3) * (1 + R() * 0.08));
      env.gain.setTargetAtTime(peak, h.at, 0.018 + soft * 0.02);
      if (phrase[i + 1]) env.gain.setTargetAtTime(peak * recipe.dip * (1 + R() * 0.25), h.at + s.dur * (0.75 + Math.random() * 0.12), 0.03);
      // Louder is brighter, as a voice pushed a little harder is.
      out.frequency.setTargetAtTime(base * (0.75 + 0.45 * s.level), h.at, 0.04);
    });
    env.gain.setTargetAtTime(0.0001, end - 0.02, 0.04);
    const shimmer = ctx.createGain();
    shimmer.gain.value = 1;
    drive(ctx, wander(ctx, end - begin + 0.3, 0.035), shimmer.gain, 0.07, begin, end + 0.25, nodes);
    env.connect(shimmer);
    shimmer.connect(out);
    // Breath through the vowels (a breathy voice), more as the phrase runs out.
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = air;
    breathSrc.loop = true;
    const breath = ctx.createGain();
    breath.gain.setValueAtTime(breathiness * 1.6, begin);
    breath.gain.setTargetAtTime(breathiness * 3.2, end - last.dur * 0.5, last.dur * 0.3);
    breathSrc.connect(breath);
    breathSrc.start(begin, Math.random() * 0.5);
    breathSrc.stop(end + 0.25);
    nodes.push(breathSrc);
    // A warm hum under natural-width vowel bands that glide with the voice.
    for (const path of recipe.paths) {
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      gain.gain.value = path.gain;
      if (path.kind === "lowpass") {
        filter.type = "lowpass";
        filter.frequency.value = path.f * (voice.colour || 1);
        filter.Q.value = path.q;
      } else {
        const k = { f1: 0, f2: 1, f3: 2 }[path.kind];
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(vowelOf(first, k) * human[0].vowel, begin);
        filter.Q.value = vowelOf(first, k) / path.bw;
        phrase.forEach((s, i) => {
          const f = vowelOf(s, k) * human[i].vowel;
          // Vowels lean toward the next one (as mouths do) rather than snapping.
          filter.frequency.setTargetAtTime(f, human[i].at, 0.03 + Math.random() * 0.02);
          filter.Q.setTargetAtTime(f / path.bw, human[i].at, 0.03);
        });
        // A band's peak is narrow: lift it so the vowel is heard.
        gain.gain.value = path.gain * 2.2;
        breath.connect(filter);
      }
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(env);
    }
    // Soft consonant edges on some syllables: a few ms of shaped air at the onset, never the same twice.
    phrase.forEach((s, i) => {
      if (!human[i].edge) return;
      const src = ctx.createBufferSource();
      src.buffer = air;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1800 + Math.random() * 2500;
      band.Q.value = 1.4;
      const gain = ctx.createGain();
      const at = Math.max(begin, human[i].at - 0.012);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.06 * s.level), at + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.02 + Math.random() * 0.012);
      src.connect(band);
      band.connect(gain);
      gain.connect(out);
      src.start(at, Math.random() * 0.8, 0.05);
      nodes.push(src);
    });
    osc.start(begin);
    osc.stop(end + 0.25);
    nodes.push(osc);
  }
  return { nodes, end: lineEnd + 0.25 };
}

// A rendered line brought to one loudness (its peak at `peak`), so every voice and every line sits at the same
// level under the Voices slider.
export function levelled(buffer, peak = 0.6) {
  const data = buffer.getChannelData(0);
  let top = 0;
  for (let i = 0; i < data.length; i++) top = Math.max(top, Math.abs(data[i]));
  if (top > 0) for (let i = 0; i < data.length; i++) data[i] *= peak / top;
  return buffer;
}
