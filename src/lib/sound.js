// Web Audio API Synthesizer for Puttlandia (Zero external MP3 dependency, instant tactile juice!)
// The music is synthesised too: a lofi chiptune loop made once by src/lib/music.js (on a background thread,
// src/lib/music-worker.js) and played on repeat.

import { FANFARE_KINDS, renderFanfare } from "@/lib/fanfare";
import { buildVoice, levelled } from "@/lib/voice-synth";

// How far the background music sinks under the hole's own music.
const DUCKED = 0.15;

const BASE = 0.7;

// How loud a voice is at full, under the effects' level and the Voices slider (docs/voices.md).
const VOICE_PEAK = 0.55;
// How far the music and nature sounds sink while someone talks (the hole's own music sinks them to DUCKED).
const VOICE_DUCK = 0.5;
// How many rendered lines are kept. A line is rendered at the context's own rate (the owner heard a 24 kHz render
// as muffled and staticky, 2026-11-18: its top was cut and the browser's resampling added grain): about 400 KB for a
// two-second line at 48 kHz, so a few megabytes at most.
const VOICE_CACHE = 16;

// What makes two renders the same: the voices and every syllable as scheduled.
function voiceCacheKey(entries) {
  return JSON.stringify(
    entries.map(({ schedule, voice, offset }) => [
      voice.key,
      voice.register,
      voice.temperament,
      offset,
      schedule.bright,
      schedule.breath,
      schedule.syllables.map((s) => (s.silent ? 0 : [s.at, s.dur, s.from, s.to, s.scoop, s.slide, s.level, s.tap ? 1 : 0, s.aspirate ? 1 : 0, s.inhale || 0, s.vowel[0], s.vowel[1]])),
    ])
  );
}

// A rendered buffer cut to where its sound ends (the render is made long enough for any echo), at its own rate.
function trimmed(ctx, buffer, seconds) {
  const length = Math.min(buffer.length, Math.max(1, Math.ceil(seconds * buffer.sampleRate)));
  if (length === buffer.length || !ctx) return buffer;
  const out = ctx.createBuffer(1, length, buffer.sampleRate);
  out.getChannelData(0).set(buffer.getChannelData(0).subarray(0, length));
  return out;
}

class SoundManager {
  // Effects are silent when the switch is off, or their slider is all the way down.
  get muted() {
    return this.effectsOff || this.levels.effects <= 0.001;
  }
  set muted(value) {
    this.effectsOff = Boolean(value);
  }

  // The effects' level: every effect is played at so much of this.
  get volume() {
    return BASE * this.levels.effects;
  }

  // The music's and the nature sounds' own levels (never quite 0: the fades ramp to them).
  musicVolume() {
    return Math.max(0.0001, 0.32 * BASE * this.levels.music);
  }
  natureVolume() {
    return Math.max(0.0001, 0.28 * BASE * this.levels.nature);
  }

  // A slider moved: `kind` "effects", "music", "nature" or "voices", `level` 0 to 1. What is playing follows at once.
  setLevel(kind, level) {
    if (!Object.hasOwn(this.levels, kind)) return;
    this.levels[kind] = Math.max(0, Math.min(1, Number(level)));
    if (!Number.isFinite(this.levels[kind])) this.levels[kind] = 1;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const follow = (gain, value) => {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(value, now, 0.05);
      } catch {
        // A level is decoration.
      }
    };
    if (kind === "music" && this.musicGain) follow(this.musicGain, this.musicVolume() * (this.duckedUntil > now ? DUCKED : 1));
    if (kind === "nature" && this.ambiencePlaying) follow(this.ambiencePlaying.gain, this.natureVolume());
    if (kind === "voices" && this.voiceNow) follow(this.voiceNow.master, this.voiceVolume());
  }

  // People's voices (src/lib/babble.js): their own switch and level (owner, 2026-11-18), and silent with the effects.
  voiceVolume() {
    return Math.max(0.0001, VOICE_PEAK * this.volume * this.levels.voices);
  }
  setVoices(on) {
    this.voicesOn = Boolean(on);
    if (!this.voicesOn) this.stopVoice();
  }

  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicPlaying = false;
    // The music loop: its samples once made (an AudioBuffer), the source playing it, and its level.
    this.musicBuffer = null;
    this.musicMaking = null;
    this.musicSource = null;
    this.musicGain = null;
    // The hole's own music (src/lib/fanfare.js): the buffers made so far, by kind and rate, and the one playing. The
    // background music is ducked under it until `duckedUntil` (the audio clock).
    this.fanfares = new Map();
    this.fanfareWarm = false;
    this.holeMusic = null;
    this.duckedUntil = 0;
    // Nature sounds (src/lib/ambience.js): whether they are wanted, which kind the place and hour call for, the one
    // playing ({ kind, source, gain }), and the loops made so far, by kind and rate.
    this.ambienceOn = false;
    this.ambienceKind = null;
    this.ambiencePlaying = null;
    this.ambienceLoops = new Map();
    this.ambienceMaking = new Map();
    // How loud each part plays, 0 to 1, from the player's sliders (src/lib/settings.js; owner, 2026-11-16), under the
    // game's own mix (BASE): effects (the hole's fanfare among them), the music, and the nature sounds.
    this.levels = { effects: 1, music: 1, nature: 1, voices: 0.6 };
    // The line a person is saying ({ token, master, nodes }), and whether voices are wanted at all.
    this.voiceNow = null;
    this.voicesOn = true;
    this.voiceTokens = 0;
    // Lines already rendered (src/lib/voice-synth.js), most recently said last, and how long the music is
    // stepping aside for one (the audio clock).
    this.voiceBuffers = new Map();
    this.voiceDuckUntil = 0;
    // While the game is in the background (another app, a locked phone) nothing plays, music included.
    this.away = false;
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        this.away = document.visibilityState === "hidden";
        if (this.away) this.stopVoice();
        if (!this.ctx) return;
        if (this.away) this.ctx.suspend().catch(() => {});
        else this.ctx.resume().catch(() => {});
      });
    }
  }

  init() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  // Sound effects on or off. The music has its own switch and is not touched (owner, 2026-11-16: the two apart).
  setMuted(val) {
    this.muted = Boolean(val);
    if (this.muted) {
      this.stopHoleMusic({ fade: 0.05 });
      this.humStop();
      this.stopVoice();
    }
  }

  playPutt(power = 0.5) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    this.warmHoleMusic();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    const startFreq = 130 + power * 90;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);

    gain.gain.setValueAtTime(0.35 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playBounce(kind = "wall") {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === "flamingo" || kind === "gnome") {
      // Goofy rubbery boing
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.18);
      gain.gain.setValueAtTime(0.3 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (kind === "boost") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
      gain.gain.setValueAtTime(0.22 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } else {
      // Wood wall tap
      osc.type = "sine";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.07);
      gain.gain.setValueAtTime(0.25 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }

  // A ball in the pond: a quick downward bloop.
  playSplash() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.22);
    gain.gain.setValueAtTime(0.3 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  // The cup's chime: `bright` (five notes, rising to E6) for a hole in par or better, plain (four) over par.
  playHoleIn(bright = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const notes = bright ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const now = this.ctx.currentTime + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.32 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  // A herald's call: a championship's entrance, and its champion. Brassy (square waves), short.
  playFanfare() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    this.duckMusic(1.0);
    const notes = [
      [392, 0, 0.14],
      [523.25, 0.16, 0.14],
      [659.25, 0.32, 0.14],
      [783.99, 0.48, 0.5],
    ];
    for (const [freq, at, length] of notes) {
      const now = this.ctx.currentTime + at;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12 * this.volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + length);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + length + 0.02);
    }
  }

  // The crowd at a hole in one: a swell of cheering (shaped noise) and a scatter of claps on top.
  playCrowd(seconds = 2) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    // Claps: short, sharp bursts, thinning out as the cheer fades.
    for (let clap = 0; clap < seconds * 14; clap++) {
      const at = Math.floor(Math.random() * length * (0.15 + (clap / (seconds * 14)) * 0.85));
      const span = Math.floor(rate * 0.012);
      for (let j = 0; j < span && at + j < length; j++) data[at + j] *= 1 + 3.5 * (1 - j / span);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const voice = ctx.createBiquadFilter();
    voice.type = "bandpass";
    voice.frequency.setValueAtTime(900, now);
    voice.frequency.linearRampToValueAtTime(1300, now + seconds * 0.3);
    voice.frequency.linearRampToValueAtTime(800, now + seconds);
    voice.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22 * this.volume, now + 0.25);
    gain.gain.setValueAtTime(0.22 * this.volume, now + seconds * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(voice);
    voice.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + seconds);
  }

  // A lost ball picked up on the map: two quick rising notes, three and brighter for a golden one.
  playPickup(golden = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = golden ? [784, 988, 1319] : [880, 1175];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.22 * this.volume, now + i * 0.07 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.22);
    });
  }

  toggleMusic() {
    if (this.musicPlaying) {
      this.stopMusic();
      return false;
    } else {
      this.startMusic();
      return true;
    }
  }

  startMusic() {
    this.init();
    if (!this.ctx) return;
    this.musicPlaying = true;
    this.loadMusic().then((buffer) => {
      // Turned off while the loop was being made, or already playing: nothing to start.
      if (!buffer || !this.musicPlaying || !this.ctx || this.musicSource) return;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = this.ctx.createGain();
      // A soft fade in, and a level that sits under the putts and chimes.
      const now = this.ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(this.musicVolume(), now + 1.5);
      // Started while the hole's music plays: in under it.
      if (this.duckedUntil > now) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(this.musicVolume() * DUCKED, now + 0.3);
        gain.gain.setValueAtTime(this.musicVolume() * DUCKED, this.duckedUntil);
        gain.gain.exponentialRampToValueAtTime(this.musicVolume(), this.duckedUntil + 1.2);
      }
      source.connect(gain);
      gain.connect(this.ctx.destination);
      source.start(now);
      this.musicSource = source;
      this.musicGain = gain;
    });
  }

  // Makes the loop once, on the music worker where there is one (on the page otherwise), as an AudioBuffer at the
  // audio context's own sample rate. Resolves to null if it cannot be made; the game then simply has no music.
  loadMusic() {
    if (this.musicBuffer) return Promise.resolve(this.musicBuffer);
    if (this.musicMaking) return this.musicMaking;
    const rate = this.ctx.sampleRate;
    const made =
      typeof Worker === "function"
        ? new Promise((resolve, reject) => {
            const worker = new Worker(new URL("./music-worker.js", import.meta.url), { type: "module" });
            worker.onmessage = (event) => {
              worker.terminate();
              if (event.data?.samples) resolve(event.data.samples);
              else reject(new Error(event.data?.error || "No music"));
            };
            worker.onerror = (event) => {
              worker.terminate();
              reject(event?.error || new Error("The music worker failed"));
            };
            worker.postMessage({ rate });
          })
        : import("@/lib/music").then(({ renderLoop }) => renderLoop(rate));
    this.musicMaking = made
      .catch(() => import("@/lib/music").then(({ renderLoop }) => renderLoop(rate)))
      .then((samples) => {
        if (!this.ctx) return null;
        const buffer = this.ctx.createBuffer(1, samples.length, rate);
        buffer.copyToChannel ? buffer.copyToChannel(samples, 0) : buffer.getChannelData(0).set(samples);
        this.musicBuffer = buffer;
        return buffer;
      })
      .catch((error) => {
        console.warn("[puttlandia] The music could not be made", error);
        this.musicMaking = null;
        return null;
      });
    return this.musicMaking;
  }

  // ---------------------------------------------------------------------------------------------
  // Paper and the Ministry's desk things (Ministry Permits; docs/design/reconciliation.md 4.7): one list of kinds,
  // each defined once, so every milestone's paperwork sounds the same. `PAPER_KINDS` below lists them; a kind it does
  // not know is silent. Built here with milestone 5's step 0 so the later tracks only use them.
  // ---------------------------------------------------------------------------------------------

  // A burst of filtered noise: `type` lowpass, highpass or bandpass at `freq` (Hz, or [from, to] to sweep), `q`,
  // `level` (0 to 1 of the volume), `dur` seconds, starting `at` seconds from now.
  _noise({ type = "bandpass", freq = 1200, q = 1, level = 0.2, dur = 0.12, at = 0, attack = 0.004 }) {
    const ctx = this.ctx;
    const now = ctx.currentTime + at;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    const [from, to] = Array.isArray(freq) ? freq : [freq, freq];
    filter.frequency.setValueAtTime(from, now);
    if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, now + dur);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level * this.volume), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + dur + 0.02);
  }

  // A short tone: `wave`, `freq` (Hz, or [from, to] to glide), `level`, `dur`, `at`.
  _tone({ wave = "sine", freq = 440, level = 0.2, dur = 0.15, at = 0, attack = 0.005 }) {
    const ctx = this.ctx;
    const now = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    const [from, to] = Array.isArray(freq) ? freq : [freq, freq];
    osc.frequency.setValueAtTime(from, now);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level * this.volume), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // A person says a line: `schedule` from scheduleLine and the `voice` it was made for (src/lib/babble.js), sung in
  // starting `delay` seconds from now.
  // `onStart(seconds)` is told how far from now the sound actually starts, so the words can type in step.
  // A new line stops the last. Returns a token for stopVoice, or null when nothing plays (effects or voices off,
  // the game in the background, no audio); then nothing calls onStart.
  // `audition`: the owner listening on the desk (src/components/game/desk/Voices.jsx). It plays whatever the game's own
  // sound switches say (sound effects, voices, their level), since hearing a voice is the whole point there; only a
  // hidden page stays silent.
  playVoice(schedule, voice, { delay = 0, onStart = null, audition = false } = {}) {
    return this._speak([{ schedule, voice, offset: 0 }], { delay, onStart, audition });
  }

  // Several people at once (the ace crowd's cheer): `entries` [{ schedule, voice, offset }], rendered as one.
  playVoices(entries, { delay = 0, onStart = null } = {}) {
    return this._speak(entries, { delay, onStart });
  }

  _speak(entries, { delay, onStart, audition = false }) {
    this.stopVoice();
    if (this.away || (!audition && (this.muted || !this.voicesOn || this.levels.voices <= 0.001))) return null;
    const sung = (entries || []).filter((entry) => entry?.voice && entry.schedule?.syllables?.some((syllable) => !syllable.silent && syllable.level > 0));
    if (!sung.length) return null;
    this.init();
    // Audio not yet allowed (no tap yet, so the context waits suspended): say nothing, rather than have the line wait
    // and play at the first tap, maybe on another screen, where nothing could stop it. A tap that has only just woken
    // it (the very first tap on someone) counts: the browser is resuming it as we speak.
    const tapped = typeof navigator !== "undefined" && navigator.userActivation?.isActive;
    if (!this.ctx || (this.ctx.state !== "running" && !(this.ctx.state === "suspended" && tapped))) return null;
    const token = ++this.voiceTokens;
    // An audition plays at the player's voices level, or the usual one if theirs is off.
    const level = audition && (this.muted || !this.voicesOn || this.levels.voices <= 0.001) ? Math.max(0.0001, VOICE_PEAK * 0.6) : null;
    this.voiceNow = { token, source: null, master: null, nodes: [], level };
    const key = voiceCacheKey(sung);
    const cached = this.voiceBuffers.get(key);
    if (cached) {
      // Most recently used goes to the back.
      this.voiceBuffers.delete(key);
      this.voiceBuffers.set(key, cached);
      this._playVoiceBuffer(token, cached, delay, onStart);
      return token;
    }
    this._renderVoice(sung)
      .then((buffer) => {
        this.voiceBuffers.set(key, buffer);
        while (this.voiceBuffers.size > VOICE_CACHE) this.voiceBuffers.delete(this.voiceBuffers.keys().next().value);
        this._playVoiceBuffer(token, buffer, delay, onStart);
      })
      .catch(() => this._playVoiceLive(token, sung, delay, onStart));
    return token;
  }

  // A line rendered once, offline, at the live context's own rate (so it sounds exactly as if sung live), into a
  // buffer kept for the next time it is said: replaying a buffer is one node, where singing it live is hundreds, all at the moment a
  // bubble appears over a 3D town on a phone.
  _renderVoice(entries) {
    try {
      return this._renderVoiceNow(entries);
    } catch (error) {
      // A browser that will not make the offline context (or any mistake building it) sings live instead.
      return Promise.reject(error);
    }
  }

  _renderVoiceNow(entries) {
    const Offline = typeof window !== "undefined" && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
    if (!Offline) return Promise.reject(new Error("no offline audio"));
    const rate = this.ctx?.sampleRate || 48000;
    const length = Math.ceil(rate * (Math.max(...entries.map((entry) => entry.offset + entry.schedule.sound)) + 1.7));
    const offline = new Offline(1, length, rate);
    let end = 0;
    for (const entry of entries) end = Math.max(end, buildVoice(offline, offline.destination, entry, 0.01).end);
    return new Promise((resolve, reject) => {
      offline.oncomplete = (event) => resolve(event.renderedBuffer);
      const started = offline.startRendering();
      if (started && typeof started.then === "function") started.then(resolve, reject);
    }).then((buffer) => levelled(trimmed(this.ctx, buffer, end + 0.05)));
  }

  _playVoiceBuffer(token, buffer, delay, onStart) {
    if (this.voiceNow?.token !== token || !this.ctx) return;
    try {
      const ctx = this.ctx;
      const at = ctx.currentTime + 0.02 + delay;
      const master = ctx.createGain();
      master.gain.value = this.voiceNow.level ?? this.voiceVolume();
      master.connect(ctx.destination);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(master);
      source.start(at);
      Object.assign(this.voiceNow, { source, master, nodes: [source] });
      this._voiceSpoken(token, at, at + buffer.duration, onStart);
    } catch {
      // A voice is decoration.
    }
  }

  // Singing it live, when this browser cannot render offline.
  _playVoiceLive(token, entries, delay, onStart) {
    if (this.voiceNow?.token !== token || !this.ctx) return;
    try {
      const ctx = this.ctx;
      const at = ctx.currentTime + 0.02 + delay;
      const master = ctx.createGain();
      master.gain.value = this.voiceNow.level ?? this.voiceVolume();
      master.connect(ctx.destination);
      const nodes = [];
      let end = at;
      for (const entry of entries) {
        const built = buildVoice(ctx, master, entry, at);
        nodes.push(...built.nodes);
        end = Math.max(end, built.end);
      }
      Object.assign(this.voiceNow, { master, nodes });
      this._voiceSpoken(token, at, end, onStart);
    } catch {
      // A voice is decoration.
    }
  }

  // The sound is on its way: the music steps aside for it, and whoever is waiting is told when it starts.
  _voiceSpoken(token, from, until, onStart) {
    this._duckForVoice(from, until);
    try {
      onStart?.(Math.max(0, from - this.ctx.currentTime));
    } catch {
      // Not ours to break.
    }
    setTimeout(() => {
      if (this.voiceNow?.token === token) this.voiceNow = null;
    }, Math.max(0, (until - this.ctx.currentTime) * 1000 + 100));
  }

  // The music and the nature sounds sink a little under a voice (not as far as under the hole's own music), and come
  // back once it has finished. Under the hole's music they are already low, and stay as that says.
  _duckForVoice(from, until) {
    const ctx = this.ctx;
    this.voiceDuckUntil = until;
    const sink = (gain, full) => {
      if (!gain) return;
      try {
        gain.gain.cancelScheduledValues(from);
        gain.gain.setTargetAtTime(full * VOICE_DUCK, from, 0.04);
        gain.gain.setTargetAtTime(full, until + 0.15, 0.25);
      } catch {
        // A level is decoration.
      }
    };
    if (this.duckedUntil > ctx.currentTime) return;
    sink(this.musicGain, this.musicVolume());
    sink(this.ambiencePlaying?.gain, this.natureVolume());
  }

  _unduckForVoice() {
    const ctx = this.ctx;
    if (!ctx || this.voiceDuckUntil <= ctx.currentTime || this.duckedUntil > ctx.currentTime) return;
    this.voiceDuckUntil = 0;
    const now = ctx.currentTime;
    for (const [gain, full] of [[this.musicGain, this.musicVolume()], [this.ambiencePlaying?.gain, this.natureVolume()]]) {
      if (!gain) continue;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(full, now, 0.15);
      } catch {
        // A level is decoration.
      }
    }
  }

  // Stop the line being said (a new line, the bubble closing, a tap to read it all). With a `token`, only that line.
  stopVoice(token = null) {
    const now = this.voiceNow;
    if (!now || (token !== null && now.token !== token)) return;
    this.voiceNow = null;
    if (!this.ctx) return;
    try {
      const at = this.ctx.currentTime;
      if (now.master) {
        now.master.gain.cancelScheduledValues(at);
        now.master.gain.setValueAtTime(Math.max(0.0001, now.master.gain.value), at);
        now.master.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
      }
      for (const node of now.nodes) {
        try {
          node.stop(at + 0.05);
        } catch {
          // Already stopped.
        }
      }
      if (now.master) setTimeout(() => now.master.disconnect(), 80);
      this._unduckForVoice();
    } catch {
      // A voice is decoration.
    }
  }

  playPaper(kind) {
    if (this.muted) return;
    const recipe = PAPER_SOUNDS[kind];
    if (!recipe) return;
    this.init();
    if (!this.ctx) return;
    try {
      recipe(this);
    } catch {
      // A sound is decoration: a browser that refuses a node plays nothing.
    }
  }

  // The gnome census's tally counter (Ministry Permits milestone 5): a sharp double click, the wheel rolling over one.
  // The taxi meter's distance drum turning over (milestone 5, rides: "the drum's tick"): a small, dry tick.
  playMeterTick() {
    this._play((s) => {
      s._noise({ type: "bandpass", freq: 1800, q: 3, level: 0.09, dur: 0.014 });
      s._tone({ wave: "square", freq: 1250, level: 0.025, dur: 0.012, at: 0.004 });
    });
  }

  playClicker() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      this._noise({ type: "highpass", freq: 3400, q: 0.8, level: 0.3, dur: 0.018 });
      this._tone({ wave: "square", freq: 2100, level: 0.05, dur: 0.02 });
      this._noise({ type: "bandpass", freq: 2200, q: 2, level: 0.22, dur: 0.022, at: 0.055 });
    } catch {
      // A sound is decoration.
    }
  }

  // The background music sinks under the hole's own music for `seconds`, then comes back over a second or so, so the
  // two never compete (owner, 2026-11-16). Overlapping calls keep it down until the last one ends.
  duckMusic(seconds) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.duckedUntil = Math.max(this.duckedUntil, now + seconds);
    const gain = this.musicGain;
    if (!gain) return;
    const full = this.musicVolume();
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(full * DUCKED, now + 0.12);
      gain.gain.setValueAtTime(full * DUCKED, this.duckedUntil);
      gain.gain.exponentialRampToValueAtTime(full, this.duckedUntil + 1.2);
    } catch {
      // A level is decoration.
    }
  }

  // The music back up now: the hole's music was stopped early (a restart, a new hole).
  unduckMusic() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.duckedUntil = now;
    const gain = this.musicGain;
    if (!gain) return;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(this.musicVolume(), now + 0.8);
    } catch {
      // A level is decoration.
    }
  }

  // The hole's own music, made once per kind (src/lib/fanfare.js) as an AudioBuffer at the context's rate: from the
  // fanfare worker's samples when they have arrived, made here otherwise.
  fanfareBuffer(kind, samples = null) {
    const key = `${kind}@${this.ctx.sampleRate}`;
    if (!this.fanfares.has(key)) {
      const made = samples || renderFanfare(kind, this.ctx.sampleRate);
      const buffer = this.ctx.createBuffer(1, made.length, this.ctx.sampleRate);
      buffer.copyToChannel(made, 0);
      this.fanfares.set(key, buffer);
    }
    return this.fanfares.get(key);
  }

  // Made ahead on a background thread, once the player has putted (the audio is running by then), so a sinking putt
  // never waits on it. Without workers, each is made when it is first needed.
  warmHoleMusic() {
    if (this.fanfareWarm || !this.ctx || typeof Worker !== "function") return;
    this.fanfareWarm = true;
    const rate = this.ctx.sampleRate;
    try {
      const worker = new Worker(new URL("./fanfare-worker.js", import.meta.url), { type: "module" });
      let left = FANFARE_KINDS.length;
      const done = () => {
        left -= 1;
        if (left <= 0) worker.terminate();
      };
      worker.onmessage = (event) => {
        const { kind, samples } = event.data || {};
        if (samples && this.ctx && this.ctx.sampleRate === rate && FANFARE_KINDS.includes(kind)) {
          try {
            this.fanfareBuffer(kind, samples);
          } catch {
            // Made when it is needed instead.
          }
        }
        done();
      };
      worker.onerror = () => worker.terminate();
      for (const kind of FANFARE_KINDS) worker.postMessage({ rate, kind });
    } catch {
      // Made when it is needed instead.
    }
  }

  // The chip fanfare (owner, 2026-11-16): the ace's own: "full", "short" or "champion" with its parade, "holed" for one with none,
  // "stamp" for a parade skipped to its stamp. The background music ducks under it.
  playHoleMusic(kind) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const buffer = this.fanfareBuffer(kind);
      this.stopHoleMusic({ fade: 0.04, keepDuck: true });
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.6 * this.volume;
      source.connect(gain);
      gain.connect(this.ctx.destination);
      const now = this.ctx.currentTime;
      source.start(now);
      this.holeMusic = { source, gain };
      source.onended = () => {
        if (this.holeMusic?.source === source) this.holeMusic = null;
      };
      this.duckMusic(buffer.duration);
    } catch {
      // A sound is decoration.
    }
  }

  // Stops the hole's music (a restart, a new hole, a skip), and brings the background music back unless more follows.
  stopHoleMusic({ fade = 0.15, keepDuck = false } = {}) {
    const playing = this.holeMusic;
    this.holeMusic = null;
    if (playing && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        playing.gain.gain.cancelScheduledValues(now);
        playing.gain.gain.setValueAtTime(Math.max(0.0001, playing.gain.gain.value), now);
        playing.gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
        playing.source.stop(now + fade + 0.02);
      } catch {
        playing.source.disconnect();
      }
    }
    if (!keepDuck) this.unduckMusic();
  }

  // Nature sounds: on or off (their own switch, src/lib/settings.js) and which kind the place and hour call for (set
  // by the app as the player moves about, src/routes/__root.jsx). Started once the audio may run (after a first tap),
  // crossfaded when the kind changes.
  setAmbience({ on = this.ambienceOn, kind = this.ambienceKind } = {}) {
    this.ambienceOn = Boolean(on);
    this.ambienceKind = kind || null;
    this.syncAmbience();
  }

  // After the first tap (armMusic), or whenever the wish changes.
  syncAmbience() {
    const want = this.ambienceOn ? this.ambienceKind : null;
    const playing = this.ambiencePlaying;
    if (playing && playing.kind === want) return;
    if (playing) this.fadeAmbience(playing, want ? 2.5 : 0.8);
    this.ambiencePlaying = null;
    if (!want || !this.ctx) return;
    const rate = this.ctx.sampleRate;
    this.loadAmbience(want, rate).then((buffer) => {
      // Something else was asked for while this one was being made: leave it to that.
      if (!buffer || !this.ctx || this.ambiencePlaying || !this.ambienceOn || this.ambienceKind !== want) return;
      try {
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = this.ctx.createGain();
        const now = this.ctx.currentTime;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(this.natureVolume(), now + 2.5);
        source.connect(gain);
        gain.connect(this.ctx.destination);
        // Somewhere in the loop rather than always its start.
        source.start(now, Math.random() * buffer.duration);
        this.ambiencePlaying = { kind: want, source, gain };
      } catch {
        // A sound is decoration.
      }
    });
  }

  fadeAmbience({ source, gain }, seconds) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      source.stop(now + seconds + 0.05);
    } catch {
      source.disconnect();
    }
  }

  // A loop of one kind, made once per rate on the ambience worker (on the page where there is none).
  loadAmbience(kind, rate) {
    const key = `${kind}@${rate}`;
    if (this.ambienceLoops.has(key)) return Promise.resolve(this.ambienceLoops.get(key));
    if (this.ambienceMaking.has(key)) return this.ambienceMaking.get(key);
    const made =
      typeof Worker === "function"
        ? new Promise((resolve, reject) => {
            const worker = new Worker(new URL("./ambience-worker.js", import.meta.url), { type: "module" });
            worker.onmessage = (event) => {
              worker.terminate();
              if (event.data?.samples) resolve(event.data.samples);
              else reject(new Error(event.data?.error || "No ambience"));
            };
            worker.onerror = (event) => {
              worker.terminate();
              reject(event?.error || new Error("The ambience worker failed"));
            };
            worker.postMessage({ rate, kind });
          })
        : import("@/lib/ambience").then(({ renderAmbience }) => renderAmbience(kind, rate));
    const making = made
      .then((samples) => {
        if (!this.ctx) return null;
        const buffer = this.ctx.createBuffer(1, samples.length, rate);
        buffer.copyToChannel(samples, 0);
        this.ambienceLoops.set(key, buffer);
        return buffer;
      })
      .catch(() => null)
      .finally(() => this.ambienceMaking.delete(key));
    this.ambienceMaking.set(key, making);
    return making;
  }

  stopMusic() {
    this.musicPlaying = false;
    const source = this.musicSource;
    const gain = this.musicGain;
    this.musicSource = null;
    this.musicGain = null;
    if (!source || !this.ctx) return;
    // A short fade out rather than a cut.
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      source.stop(now + 0.45);
    } catch {
      source.disconnect();
    }
  }

  // A sound of its own, from a recipe like the paper kinds': silent with sound off, and nothing if a browser refuses.
  _play(recipe) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      recipe(this);
    } catch {
      // A sound is decoration.
    }
  }

  // A companion's own cheer (Ministry Permits milestone 6; reconciliation 4.7): its glad line as a sound, by its kind's
  // asset. A bark, a meow, a thump, a quack, a cluck; a soft chirp for anything else.
  playCompanion(kind) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const voice = {
      "dog-base": () => {
        this._tone({ wave: "sawtooth", freq: [520, 300], level: 0.12, dur: 0.12 });
        this._tone({ wave: "sawtooth", freq: [560, 320], level: 0.1, dur: 0.12, at: 0.18 });
      },
      "cat-base": () => this._tone({ wave: "triangle", freq: [700, 1050], level: 0.12, dur: 0.38, attack: 0.04 }),
      "rabbit-base": () => {
        this._noise({ type: "lowpass", freq: 220, level: 0.22, dur: 0.06 });
        this._noise({ type: "lowpass", freq: 220, level: 0.18, dur: 0.06, at: 0.14 });
      },
      "duck-base": () => {
        this._tone({ wave: "square", freq: [380, 330], level: 0.08, dur: 0.14 });
        this._tone({ wave: "square", freq: [400, 340], level: 0.07, dur: 0.14, at: 0.2 });
      },
      "chicken-base": () => [0, 0.11, 0.22].forEach((at) => this._tone({ wave: "square", freq: [900, 640], level: 0.06, dur: 0.07, at })),
      // Milestone 6's new kinds: the xolo's bark is lower and single, the village hen clucks like the hen.
      "xoloitzcuintli-1cd7c8": () => this._tone({ wave: "sawtooth", freq: [420, 240], level: 0.12, dur: 0.16 }),
      "village-chicken-9ba715": () => [0, 0.12, 0.24].forEach((at) => this._tone({ wave: "square", freq: [820, 600], level: 0.06, dur: 0.07, at })),
      // The goat's bleat: a wavering tone.
      "goat-base": () => [0, 0.06, 0.12, 0.18].forEach((at, i) => this._tone({ wave: "sawtooth", freq: [i % 2 ? 470 : 520, 440], level: 0.07, dur: 0.07, at })),
      // The moon cow's moo: low, long, and a little far away.
      "cow-base": () => this._tone({ wave: "triangle", freq: [190, 150], level: 0.12, dur: 0.5 }),
      "sheep-base": () => [0, 0.09, 0.18].forEach((at, i) => this._tone({ wave: "sawtooth", freq: [640 - i * 20, 590], level: 0.06, dur: 0.1, at })),
      "herring-gull-base": () => [0, 0.16, 0.3, 0.42].forEach((at, i) => this._tone({ wave: "sawtooth", freq: [1100 - i * 60, 760], level: 0.05, dur: 0.12, at })),
      // The owner's own companions (2026-11-23): a huff, snuffles, a grumble and a slow hum.
      "own-red-panda": () => [0, 0.1, 0.2].forEach((at, i) => this._tone({ wave: "triangle", freq: [700 + i * 120, 560], level: 0.06, dur: 0.08, at })),
      "own-hedgehog": () => [0, 0.06, 0.12, 0.18].forEach((at) => this._tone({ wave: "square", freq: [1200, 900], level: 0.03, dur: 0.04, at })),
      "own-bulldog": () => this._tone({ wave: "sawtooth", freq: [260, 180], level: 0.1, dur: 0.2 }),
      "own-tortoise": () => this._tone({ wave: "triangle", freq: [160, 130], level: 0.08, dur: 0.3 }),
      // The dealt provinces' Provincial kinds (2026-11-23): a chirr, a grumble, a grunt, two low rumbles and a hoot.
      "raccoon-base": () => [0, 0.09, 0.18].forEach((at, i) => this._tone({ wave: "square", freq: [900 + i * 80, 700], level: 0.05, dur: 0.07, at })),
      "camel-base": () => this._tone({ wave: "sawtooth", freq: [260, 170], level: 0.08, dur: 0.38 }),
      "reindeer-base": () => [0, 0.14].forEach((at) => this._tone({ wave: "sawtooth", freq: [220, 180], level: 0.09, dur: 0.12, at })),
      "ankylosaurus-base": () => this._tone({ wave: "triangle", freq: [120, 90], level: 0.13, dur: 0.42 }),
      "parasaurolophus-base": () => [0, 0.22].forEach((at, i) => this._tone({ wave: "triangle", freq: [300 - i * 40, 250], level: 0.1, dur: 0.2, at })),
      "stegosaurus-base": () => this._tone({ wave: "triangle", freq: [150, 110], level: 0.12, dur: 0.36 }),
      "pigeon-base": () => [0, 0.22].forEach((at) => this._tone({ wave: "sine", freq: [300, 240], level: 0.1, dur: 0.2, at })),
      "deer-base": () => this._tone({ wave: "triangle", freq: [520, 380], level: 0.08, dur: 0.22 }),
      "owl-base": () => [0, 0.32, 0.5].forEach((at, i) => this._tone({ wave: "sine", freq: [i ? 360 : 380, i ? 330 : 350], level: 0.1, dur: i ? 0.14 : 0.26, at })),
      "crystal-dragonling-base": () => [0, 0.08, 0.16].forEach((at, i) => this._tone({ wave: "triangle", freq: [1320 + i * 220, 1500 + i * 220], level: 0.05, dur: 0.12, at })),
      "pig-base": () => this._tone({ wave: "sawtooth", freq: [210, 160], level: 0.08, dur: 0.18 }),
      "penguin-base": () => [0, 0.14].forEach((at) => this._tone({ wave: "square", freq: [460, 380], level: 0.06, dur: 0.12, at })),
      "crow-base": () => [0, 0.2].forEach((at) => this._tone({ wave: "sawtooth", freq: [520, 360], level: 0.07, dur: 0.16, at })),
      "frog-base": () => [0, 0.1, 0.2].forEach((at) => this._tone({ wave: "square", freq: [240, 180], level: 0.07, dur: 0.07, at })),
      "snail-base": () => this._tone({ wave: "sine", freq: [300, 340], level: 0.05, dur: 0.4 }),
      "ox-base": () => this._tone({ wave: "triangle", freq: [150, 120], level: 0.12, dur: 0.6 }),
      "alpine-ibex-base": () => [0, 0.12].forEach((at) => this._tone({ wave: "sawtooth", freq: [560, 480], level: 0.06, dur: 0.1, at })),
      "parrot-base": () => [0, 0.12].forEach((at, i) => this._tone({ wave: "square", freq: [900 + i * 300, 700 + i * 200], level: 0.05, dur: 0.1, at })),
      "beelzebufo-giant-frog-29beae": () => [0, 0.18].forEach((at) => this._tone({ wave: "square", freq: [140, 110], level: 0.08, dur: 0.14, at })),
      "turbo-snail-6b500c": () => this._tone({ wave: "sawtooth", freq: [180, 420], level: 0.04, dur: 0.5 }),
      "mountain-hare-base": () => this._tone({ wave: "sine", freq: [900, 1100], level: 0.05, dur: 0.08 }),
      "rat-base": () => [0, 0.07].forEach((at) => this._tone({ wave: "sine", freq: [2200, 2600], level: 0.04, dur: 0.05, at })),
      "fox-base": () => [0, 0.1, 0.2].forEach((at) => this._tone({ wave: "sawtooth", freq: [980, 760], level: 0.05, dur: 0.07, at })),
      "compsognathus-base": () => [0, 0.08, 0.16].forEach((at) => this._tone({ wave: "triangle", freq: [1200, 900], level: 0.05, dur: 0.06, at })),
      "pteranodon-base": () => this._tone({ wave: "sawtooth", freq: [520, 300], level: 0.06, dur: 0.28 }),
      "hermit-crab-base": () => [0, 0.06, 0.12].forEach((at) => this._tone({ wave: "square", freq: [1600, 1500], level: 0.03, dur: 0.03, at })),
      "shore-crab-base": () => [0, 0.05].forEach((at) => this._tone({ wave: "square", freq: [1800, 1700], level: 0.03, dur: 0.03, at })),
      "reef-crab-base": () => [0, 0.08].forEach((at) => this._tone({ wave: "square", freq: [1300, 1200], level: 0.04, dur: 0.04, at })),
      "sea-turtle-base": () => this._tone({ wave: "sine", freq: [180, 160], level: 0.08, dur: 0.5 }),
      "red-fire-dragonling-base": () => [0, 0.1].forEach((at, i) => this._tone({ wave: "triangle", freq: [520 + i * 160, 380], level: 0.06, dur: 0.14, at })),
      "purple-flame-dragonling-base": () => this._tone({ wave: "sine", freq: [660, 990], level: 0.06, dur: 0.3 }),
      "green-gas-dragonling-base": () => [0, 0.16].forEach((at) => this._tone({ wave: "sine", freq: [400, 520], level: 0.05, dur: 0.12, at })),
      "elephant-base": () => this._tone({ wave: "sawtooth", freq: [320, 520], level: 0.09, dur: 0.5 }),
      "giraffe-base": () => this._tone({ wave: "sine", freq: [260, 300], level: 0.06, dur: 0.35 }),
      "koi-base": () => this._tone({ wave: "sine", freq: [520, 340], level: 0.06, dur: 0.16 }),
      "spectral-stag-d19dc1": () => [0, 0.12, 0.24].forEach((at, i) => this._tone({ wave: "sine", freq: [880 + i * 220, 1320 + i * 220], level: 0.04, dur: 0.3, at })),
    }[kind];
    try {
      if (voice) voice();
      else this._tone({ wave: "sine", freq: [1400, 1900], level: 0.1, dur: 0.16 });
    } catch {
      // A sound is decoration.
    }
  }

  // Milestone 6 (reconciliation 4.7): a small hand bell, rung once (a rival's arrival, the Inspector's call), and a
  // wooden slide (a drawer or a ballot box's lid).
  playBell() {
    this._play((s) => {
      s._tone({ wave: "sine", freq: 1320, level: 0.2, dur: 0.9, attack: 0.003 });
      s._tone({ wave: "sine", freq: 3170, level: 0.07, dur: 0.5, attack: 0.003 });
      s._tone({ wave: "triangle", freq: 1980, level: 0.05, dur: 0.6, attack: 0.003 });
    });
  }

  playSlide() {
    this._play((s) => {
      s._noise({ type: "bandpass", freq: [380, 620], q: 1.6, level: 0.2, dur: 0.32, attack: 0.03 });
      s._noise({ type: "lowpass", freq: 300, level: 0.22, dur: 0.06, at: 0.3 });
    });
  }

  // Milestone 5's fishing: a reel's soft ratchet on the cast, a float's plip (`small` for a nibble), and the deeper
  // gloop of the pull. The fish let go is playSplash.
  playReel() {
    this._play((s) => [0, 0.045, 0.09, 0.135, 0.18, 0.225].forEach((at, i) => s._noise({ type: "bandpass", freq: 2400 - i * 120, q: 2.2, level: 0.1, dur: 0.02, at })));
  }

  playPlip(small = false) {
    this._play((s) => s._tone({ wave: "sine", freq: small ? [1500, 2100] : [900, 1500], level: small ? 0.06 : 0.12, dur: small ? 0.05 : 0.09 }));
  }

  // The result sheet's tally (src/lib/tally.js; owner, 2026-11-16). A coin's tick as a count runs, rising in pitch
  // with `progress` (0 to 1); a bright clink as a number lands; a day added to the streak (two rising notes); a star
  // landing (`i`, 0 to 2, climbs a major triad; `fresh`, new this round, rings brighter and longer).
  playTally(progress = 0) {
    this._play((s) => s._tone({ wave: "triangle", freq: 880 + Math.min(1, Math.max(0, progress)) * 760, level: 0.06, dur: 0.035, attack: 0.002 }));
  }

  playTallyLand() {
    this._play((s) => {
      s._tone({ wave: "sine", freq: [1568, 2093], level: 0.12, dur: 0.14, attack: 0.003 });
      s._tone({ wave: "triangle", freq: 3136, level: 0.035, dur: 0.22, at: 0.03, attack: 0.003 });
    });
  }

  playStreakUp() {
    this._play((s) => {
      s._tone({ wave: "triangle", freq: 659.25, level: 0.13, dur: 0.12 });
      s._tone({ wave: "triangle", freq: 987.77, level: 0.13, dur: 0.22, at: 0.09 });
    });
  }

  playStar(i = 0, fresh = true) {
    const notes = [1046.5, 1318.5, 1568];
    const freq = notes[Math.min(notes.length - 1, Math.max(0, i))];
    this._play((s) => {
      s._tone({ wave: "triangle", freq, level: fresh ? 0.16 : 0.1, dur: fresh ? 0.42 : 0.24, attack: 0.004 });
      s._tone({ wave: "sine", freq: freq * 2, level: fresh ? 0.05 : 0.025, dur: fresh ? 0.36 : 0.18, at: 0.02 });
      if (fresh) s._noise({ type: "highpass", freq: 6000, level: 0.05, dur: 0.12 });
    });
  }

  playGloop() {
    this._play((s) => {
      s._tone({ wave: "sine", freq: [320, 110], level: 0.26, dur: 0.22 });
      s._tone({ wave: "sine", freq: [520, 240], level: 0.08, dur: 0.12, at: 0.08 });
    });
  }

  // Step 3.8's Song for the Cows: the hum, a soft voice that follows the thumb, snapped to a five-note scale so no note
  // is ever wrong. humStart, humPitch(0..1) as the thumb moves, humStop as it lifts. Silent with sound off.
  humStart(pitch = 0.5) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      if (!this._hum) {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const breath = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = "triangle";
        breath.type = "sine";
        filter.type = "lowpass";
        filter.frequency.value = 1400;
        gain.gain.value = 0.0001;
        osc.connect(filter);
        breath.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        breath.start();
        this._hum = { osc, breath, gain };
      }
      this.humPitch(pitch);
      const now = this.ctx.currentTime;
      this._hum.gain.gain.cancelScheduledValues(now);
      this._hum.gain.gain.setTargetAtTime(0.12 * this.volume, now, 0.06);
    } catch {
      this._hum = null;
    }
  }

  humPitch(pitch) {
    if (!this._hum || !this.ctx) return;
    const freq = HUM_SCALE[humStep(pitch)];
    const now = this.ctx.currentTime;
    this._hum.osc.frequency.setTargetAtTime(freq, now, 0.03);
    this._hum.breath.frequency.setTargetAtTime(freq * 2, now, 0.03);
  }

  humStop() {
    if (!this._hum || !this.ctx) return;
    const hum = this._hum;
    this._hum = null;
    const now = this.ctx.currentTime;
    hum.gain.gain.cancelScheduledValues(now);
    hum.gain.gain.setTargetAtTime(0.0001, now, 0.08);
    hum.osc.stop(now + 0.6);
    hum.breath.stop(now + 0.6);
  }
}

// The hum's scale: a major pentatonic over an octave and a half (C D E G A, C D E), low to high.
export const HUM_SCALE = Object.freeze([261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]);
// Which step of the scale a pitch from 0 (low) to 1 (high) snaps to.
export const humStep = (pitch) => Math.max(0, Math.min(HUM_SCALE.length - 1, Math.round((Number(pitch) || 0) * (HUM_SCALE.length - 1))));

// The paper kinds (reconciliation 4.7), one recipe each. APPEND ONLY: a kind is named in every milestone's data.
// 3.4: stamp, tear, page, ratchet, scissors, bow, pencil. Milestone 5: rustle, flick. Milestone 6: crimp, seal, unroll.
// Milestone 7: knot, brush, bookClose. Step 3.8: ting, pin.
const PAPER_SOUNDS = {
  // A rubber stamp coming down: a low thump with a little click.
  stamp: (s) => {
    s._tone({ wave: "sine", freq: [110, 48], level: 0.42, dur: 0.14 });
    s._noise({ type: "lowpass", freq: 900, level: 0.18, dur: 0.05 });
  },
  // Paper torn along its perforation: a short high burst, falling.
  tear: (s) => s._noise({ type: "highpass", freq: [5200, 1800], q: 0.7, level: 0.26, dur: 0.2 }),
  // A page turned: a soft sweep.
  page: (s) => s._noise({ type: "bandpass", freq: [2400, 700], q: 0.8, level: 0.16, dur: 0.26, attack: 0.03 }),
  // A ratchet: four quick clicks.
  ratchet: (s) => [0, 0.055, 0.11, 0.165].forEach((at) => s._noise({ type: "highpass", freq: 2600, level: 0.24, dur: 0.025, at })),
  // Scissors: two quick metallic snips.
  scissors: (s) =>
    [0, 0.09].forEach((at) => {
      s._noise({ type: "bandpass", freq: 4200, q: 3, level: 0.22, dur: 0.04, at });
      s._tone({ wave: "triangle", freq: 3100, level: 0.05, dur: 0.05, at });
    }),
  // A bow pulled tight: a rustle, then a quick rising zip.
  bow: (s) => {
    s._noise({ type: "lowpass", freq: 1400, level: 0.12, dur: 0.12 });
    s._noise({ type: "bandpass", freq: [900, 3200], q: 2, level: 0.18, dur: 0.14, at: 0.1 });
  },
  // A pencil: a tiny dry scratch.
  pencil: (s) => [0, 0.06].forEach((at) => s._noise({ type: "bandpass", freq: 3400, q: 2.5, level: 0.1, dur: 0.05, at })),
  // A note taken down: a paper rustle.
  rustle: (s) => [0, 0.08, 0.17].forEach((at, i) => s._noise({ type: "lowpass", freq: 1600 - i * 300, level: 0.12, dur: 0.1, at, attack: 0.02 })),
  // A card turned over: one quick flick.
  flick: (s) => {
    s._noise({ type: "highpass", freq: 3000, level: 0.2, dur: 0.045 });
    s._tone({ wave: "sine", freq: [900, 600], level: 0.04, dur: 0.06 });
  },
  // The embosser: a low chunk, then a lighter release click.
  crimp: (s) => {
    s._tone({ wave: "triangle", freq: [150, 80], level: 0.32, dur: 0.1 });
    s._noise({ type: "highpass", freq: 2200, level: 0.14, dur: 0.03, at: 0.13 });
  },
  // The seal pressed: a soft squash, then one low bell tone fading.
  seal: (s) => {
    s._noise({ type: "lowpass", freq: 420, level: 0.22, dur: 0.16 });
    s._tone({ wave: "sine", freq: 330, level: 0.14, dur: 0.9, at: 0.14, attack: 0.01 });
  },
  // A scroll unrolled: a long soft slide, rising.
  unroll: (s) => s._noise({ type: "bandpass", freq: [500, 1900], q: 1.2, level: 0.14, dur: 0.5, attack: 0.05 }),
  // A knot tied: two short tugs.
  knot: (s) => [0, 0.12].forEach((at) => s._noise({ type: "bandpass", freq: 700, q: 1.5, level: 0.2, dur: 0.07, at })),
  // A brush stroke of paint: a swish.
  brush: (s) => s._noise({ type: "bandpass", freq: [1600, 900], q: 0.9, level: 0.15, dur: 0.3, attack: 0.04 }),
  // A bound book shut: a heavy, soft thump.
  bookClose: (s) => {
    s._tone({ wave: "sine", freq: [90, 45], level: 0.4, dur: 0.18 });
    s._noise({ type: "lowpass", freq: 600, level: 0.2, dur: 0.12 });
  },
  // Step 3.8's customs. A fork's ting on china: two high partials, a quick decay.
  ting: (s) => {
    s._tone({ wave: "sine", freq: 2637, level: 0.12, dur: 0.35 });
    s._tone({ wave: "sine", freq: 3951, level: 0.06, dur: 0.22 });
  },
  // A rosette pinned: a cloth thump and a small brass tick.
  pin: (s) => {
    s._noise({ type: "lowpass", freq: 500, level: 0.25, dur: 0.08 });
    s._tone({ wave: "triangle", freq: 1800, level: 0.06, dur: 0.04, at: 0.05 });
  },
  // A sail past the peg: a wooden creak, then the peg's tiny bell.
  creak: (s) => {
    s._noise({ type: "bandpass", freq: [380, 260], q: 6, level: 0.16, dur: 0.22, attack: 0.04 });
    s._tone({ wave: "sine", freq: 1568, level: 0.1, dur: 0.4, at: 0.12 });
    s._tone({ wave: "sine", freq: 2349, level: 0.04, dur: 0.25, at: 0.12 });
  },
  // A tally scratched in pencil; the gate of five a longer stroke.
  scratch: (s) => s._noise({ type: "bandpass", freq: [3800, 2600], q: 2.2, level: 0.12, dur: 0.07 }),
  gate: (s) => s._noise({ type: "bandpass", freq: [4200, 2000], q: 1.8, level: 0.14, dur: 0.16, attack: 0.01 }),
};
export const PAPER_KINDS = Object.freeze(Object.keys(PAPER_SOUNDS));

export const soundFX = new SoundManager();
// Milestone 5's last four stand-ins made their own (m5's sound table; reconciliation 4.7; gap review 2026-11-23, item
// 6). Added to the manager here, at the end of the file, so sessions appending to it merge cleanly. Each is silent with
// the effects off or their slider down (`_play`), and sits under the music like the paper kinds.
Object.assign(SoundManager.prototype, {
  // The postcard camera's shutter: a soft mechanical click. The blades open and close (two small clicks close
  // together) over a tiny body thump, with the faint tick of the spring.
  playShutter() {
    this._play((s) => {
      s._noise({ type: "bandpass", freq: 2600, q: 2.4, level: 0.16, dur: 0.018 });
      s._tone({ wave: "triangle", freq: [520, 300], level: 0.07, dur: 0.03 });
      s._noise({ type: "bandpass", freq: 3300, q: 2.8, level: 0.12, dur: 0.016, at: 0.055 });
      s._tone({ wave: "sine", freq: 4100, level: 0.018, dur: 0.05, at: 0.058, attack: 0.002 });
    });
  },
  // The card into the leather pouch: the flap pressed down (a soft leather pat), then the press stud's snap, a bright
  // click with a little brass in it.
  playSnap() {
    this._play((s) => {
      s._noise({ type: "lowpass", freq: 650, level: 0.14, dur: 0.05, attack: 0.008 });
      s._noise({ type: "highpass", freq: 3800, q: 0.9, level: 0.22, dur: 0.014, at: 0.045 });
      s._tone({ wave: "triangle", freq: 2900, level: 0.04, dur: 0.06, at: 0.046, attack: 0.002 });
    });
  },
  // Gill's franking machine at the counter: the brass lever pulled down (a clunk, the cast-iron body answering), then
  // the die striking the card (a firm chunk with a short metal ring).
  playFrank() {
    this._play((s) => {
      s._tone({ wave: "triangle", freq: [170, 90], level: 0.24, dur: 0.1 });
      s._noise({ type: "lowpass", freq: 1100, level: 0.12, dur: 0.045 });
      s._tone({ wave: "sine", freq: [105, 46], level: 0.36, dur: 0.16, at: 0.17 });
      s._noise({ type: "bandpass", freq: 1300, q: 1.4, level: 0.16, dur: 0.05, at: 0.17 });
      s._tone({ wave: "sine", freq: 880, level: 0.03, dur: 0.18, at: 0.175, attack: 0.002 });
      s._tone({ wave: "sine", freq: 2090, level: 0.012, dur: 0.12, at: 0.175, attack: 0.002 });
    });
  },
  // A flag brought down: the taxi meter's at the rank, and the car show's (the judging begins). A short swing through
  // the air, then a heavy clunk with a dull metal ring.
  playFlag() {
    this._play((s) => {
      s._noise({ type: "bandpass", freq: [420, 950], q: 1.3, level: 0.09, dur: 0.12, attack: 0.03 });
      s._tone({ wave: "triangle", freq: [130, 58], level: 0.32, dur: 0.17, at: 0.11 });
      s._noise({ type: "lowpass", freq: 750, level: 0.18, dur: 0.07, at: 0.11 });
      s._tone({ wave: "sine", freq: 620, level: 0.035, dur: 0.26, at: 0.115, attack: 0.003 });
      s._tone({ wave: "sine", freq: 1470, level: 0.012, dur: 0.16, at: 0.115, attack: 0.003 });
    });
  },
});

// The cinematic moments' sounds (docs/cinema.md). Each sits only a little above the music (owner's preference for sound
// mixes): levels at or under the paper kinds', no duck. Append only: a kind is named by the moments that play it.
const MOMENT_SOUNDS = {
  // A lip-out: the crowd's soft "ohh", a falling murmur.
  groan: (s) => {
    s._noise({ type: "bandpass", freq: [720, 380], q: 1.6, level: 0.11, dur: 0.9, attack: 0.12 });
    s._tone({ wave: "triangle", freq: [262, 196], level: 0.03, dur: 0.7, at: 0.05, attack: 0.1 });
  },
  // A birdie: a few claps from the side walls and a bright two-note lift.
  claps: (s) => {
    for (let i = 0; i < 7; i++) s._noise({ type: "bandpass", freq: 1500 + (i % 3) * 300, q: 1.2, level: 0.09, dur: 0.03, at: 0.06 + i * 0.11 + (i % 2) * 0.03 });
    s._tone({ wave: "triangle", freq: 784, level: 0.05, dur: 0.18 });
    s._tone({ wave: "triangle", freq: 1047, level: 0.05, dur: 0.3, at: 0.12 });
  },
  // A putt with something riding on it: a held note, like a breath held, just over the music (high enough that a phone's
  // speaker carries it).
  stakes: (s) => {
    s._tone({ wave: "sine", freq: 196, level: 0.08, dur: 1.8, attack: 0.5 });
    s._tone({ wave: "triangle", freq: 294, level: 0.03, dur: 1.8, attack: 0.7 });
  },
  // A title card: a small, warm chime.
  card: (s) => {
    s._tone({ wave: "sine", freq: 659, level: 0.05, dur: 0.5, attack: 0.01 });
    s._tone({ wave: "sine", freq: 988, level: 0.03, dur: 0.6, at: 0.09, attack: 0.01 });
  },
  // A district seen for the first time: a soft swell, rising.
  arrive: (s) => {
    s._noise({ type: "lowpass", freq: [300, 1400], level: 0.05, dur: 1.4, attack: 0.6 });
    s._tone({ wave: "triangle", freq: 523, level: 0.04, dur: 1.2, at: 0.5, attack: 0.2 });
    s._tone({ wave: "triangle", freq: 784, level: 0.035, dur: 1.2, at: 0.8, attack: 0.2 });
  },
  // A sheet pulled away (the statue's unveiling): a cloth swish.
  swish: (s) => s._noise({ type: "bandpass", freq: [800, 3200], q: 0.9, level: 0.1, dur: 0.35, attack: 0.05 }),
  // A fish new to the log held up (fishing's catch beat, the owner, 2026-11-30): four soft rising notes, a little above
  // the music, under the paper kinds.
  catch: (s) => {
    [392, 523.25, 659.25, 783.99].forEach((freq, i) => s._tone({ wave: "triangle", freq, level: 0.07, dur: 0.32, at: i * 0.09, attack: 0.01 }));
    s._tone({ wave: "sine", freq: 1567.98, level: 0.02, dur: 0.5, at: 0.27, attack: 0.02 });
  },
  // A rare one held up: after the catch's four notes, a bright five-note run a step higher, as soft.
  rare: (s) => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => s._tone({ wave: "triangle", freq, level: 0.06, dur: 0.34, at: 0.45 + i * 0.075, attack: 0.01 }));
  },
};
export const MOMENT_SOUND_KINDS = Object.freeze(Object.keys(MOMENT_SOUNDS));
Object.assign(SoundManager.prototype, {
  playMoment(kind) {
    const recipe = MOMENT_SOUNDS[kind];
    if (recipe) this._play(recipe);
  },
});

// The garden's own sounds (docs/home.md 3, "Sound", and 9, "Placement feel"; built 2026-11-28): a piece picked up, set
// down, turned and put away in Arrange, the gate's latch, and the bits of gardening. Each sits under the music, at or
// below the paper kinds' levels (owner's preference for sound mixes), and is silent with the effects off. APPEND ONLY:
// a kind is named by the screens that play it.
const GARDEN_SOUNDS = {
  // Picked up off the lawn: a soft lift, a little air rising.
  lift: (s) => {
    s._noise({ type: "bandpass", freq: [500, 1300], q: 1.1, level: 0.16, dur: 0.16, attack: 0.03 });
    s._tone({ wave: "sine", freq: [330, 440], level: 0.05, dur: 0.14, attack: 0.02 });
  },
  // Set down on the grass: a round, woody plonk with a little thud of turf under it.
  plonk: (s) => {
    s._tone({ wave: "sine", freq: [240, 120], level: 0.26, dur: 0.16, attack: 0.003 });
    s._tone({ wave: "triangle", freq: [520, 300], level: 0.06, dur: 0.08, attack: 0.002 });
    s._noise({ type: "lowpass", freq: 520, level: 0.12, dur: 0.09 });
  },
  // A quarter turn: a short wooden tick.
  turn: (s) => {
    s._noise({ type: "bandpass", freq: 1800, q: 2, level: 0.2, dur: 0.03 });
    s._tone({ wave: "triangle", freq: 620, level: 0.06, dur: 0.05 });
  },
  // Put back in the tray: a soft whoosh, falling.
  store: (s) => s._noise({ type: "bandpass", freq: [1500, 500], q: 1, level: 0.16, dur: 0.22, attack: 0.02 }),
  // The gate's latch: the bar lifting (a light click), then dropping into its keeper (a heavier clack).
  latch: (s) => {
    s._noise({ type: "highpass", freq: 2400, level: 0.12, dur: 0.02 });
    s._tone({ wave: "triangle", freq: 1250, level: 0.03, dur: 0.04, attack: 0.002 });
    s._noise({ type: "bandpass", freq: 1400, q: 2.2, level: 0.17, dur: 0.035, at: 0.16 });
    s._tone({ wave: "triangle", freq: [480, 380], level: 0.07, dur: 0.07, at: 0.16, attack: 0.002 });
  },
  // A seed in: two pats of soil.
  plant: (s) => [0, 0.14].forEach((at) => s._noise({ type: "lowpass", freq: 380, level: 0.55, dur: 0.07, at, attack: 0.006 })),
  // The watering can's sprinkle: a soft hiss of drops.
  water: (s) => {
    s._noise({ type: "highpass", freq: 3200, level: 0.09, dur: 0.6, attack: 0.08 });
    for (let k = 0; k < 6; k += 1) s._tone({ wave: "sine", freq: 1500 + ((k * 397) % 900), level: 0.025, dur: 0.05, at: 0.08 + k * 0.08 });
  },
  // Picked: a little pop out of the ground.
  pick: (s) => {
    s._tone({ wave: "sine", freq: [380, 900], level: 0.12, dur: 0.08, attack: 0.002 });
    s._noise({ type: "lowpass", freq: 600, level: 0.08, dur: 0.06, at: 0.03 });
  },
  // Sat down on a garden seat: a creak of slats.
  sit: (s) => s._noise({ type: "bandpass", freq: [420, 300], q: 2.5, level: 0.5, dur: 0.18, attack: 0.03 }),
};
export const GARDEN_SOUND_KINDS = Object.freeze(Object.keys(GARDEN_SOUNDS));
Object.assign(SoundManager.prototype, {
  playGarden(kind) {
    const recipe = GARDEN_SOUNDS[kind];
    if (recipe) this._play(recipe);
  },
});
