# The sketch the game's music came from (owner chose "Option A", 2026-11-14: `python3 putt-lofi.py out.wav 78 7`).
# The game itself does not use this file: src/lib/music.js makes the same loop in the browser, with the lead written
# out as data (LEAD) from this sketch at seed 7. Use this to audition a new tune, then copy its notes into music.js.
# Everything is synthesised (no samples): pulse chords, triangle bass, square lead, noise hats, sine kick, swing,
# tape wobble, vinyl crackle, a low-pass and a light bit-crush. Needs numpy and scipy.
import sys
import numpy as np
from scipy.signal import butter, lfilter

SR = 44100
BPM = float(sys.argv[2]) if len(sys.argv) > 2 else 78
SEED = int(sys.argv[3]) if len(sys.argv) > 3 else 7
OUT = sys.argv[1] if len(sys.argv) > 1 else "lofi.wav"
rng = np.random.default_rng(SEED)
beat = 60 / BPM
step = beat / 4
BARS = 16
total = int(SR * beat * 4 * BARS) + SR * 2
mix = np.zeros(total)

def midi(n):
    return 440 * 2 ** ((n - 69) / 12)

def env(n, a=0.01, r=0.2, sustain=1.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / a) * sustain
    tail = int(r * SR)
    if tail < n:
        e[-tail:] *= np.linspace(1, 0, tail)
    return e

# Tape wobble: a slow pitch drift shared by every pitched voice.
def wobble(t0, n):
    t = t0 + np.arange(n) / SR
    return 1 + 0.004 * np.sin(2 * np.pi * 0.55 * t) + 0.0015 * np.sin(2 * np.pi * 4.7 * t)

def osc(freq, n, t0, kind="pulse", duty=0.25):
    f = freq * wobble(t0, n)
    phase = np.cumsum(f) / SR % 1
    if kind == "pulse":
        return np.where(phase < duty, 1.0, -1.0)
    if kind == "tri":
        return 4 * np.abs(phase - 0.5) - 1
    if kind == "square":
        return np.where(phase < 0.5, 1.0, -1.0)
    return np.sin(2 * np.pi * phase)

def put(sig, t0, gain):
    i = int(t0 * SR)
    j = min(total, i + len(sig))
    mix[i:j] += sig[: j - i] * gain

def swing(s):
    # Every second sixteenth comes late: the lazy lofi shuffle.
    return s * step + (step * 0.18 if s % 2 else 0)

# Fmaj7 - Em7 - Dm7 - Cmaj7, the classic sleepy turnaround, voiced low and close.
CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]
SCALE = [60, 62, 64, 67, 69, 72, 74, 76]  # C major pentatonic-ish lead

for bar in range(BARS):
    chord = CHORDS[bar % 4]
    bt = bar * 4 * beat
    # Chords: soft pulse stabs on beats 1 and the "and" of 2, a little strum.
    for hit, length in ((0, 1.6), (1.5, 2.2)):
        for k, note in enumerate(chord):
            t0 = bt + hit * beat + k * 0.012
            n = int(length * beat * SR)
            put(osc(midi(note), n, t0, "pulse", 0.125 + 0.1 * k / 4) * env(n, 0.02, length * beat * 0.7), t0, 0.045)
    # Bass: triangle, root then fifth.
    for hit, off in ((0, 0), (2.5, 7)):
        t0 = bt + hit * beat
        n = int(1.3 * beat * SR)
        put(osc(midi(chord[0] - 12 + off), n, t0, "tri") * env(n, 0.01, 0.5), t0, 0.22)
    # Kick on 1 and 3 (plus a lazy ghost), snare-ish noise on 2 and 4.
    for b in (0, 2, 2.75) if bar % 2 else (0, 2):
        t0 = bt + b * beat
        n = int(0.25 * SR)
        t = np.arange(n) / SR
        put(np.sin(2 * np.pi * (45 + 90 * np.exp(-t * 30)) * t) * np.exp(-t * 14), t0, 0.5)
    for b in (1, 3):
        t0 = bt + b * beat
        n = int(0.18 * SR)
        noise = rng.uniform(-1, 1, n)
        put(lfilter(*butter(2, [900 / (SR / 2), 4000 / (SR / 2)], "band"), noise) * np.exp(-np.arange(n) / SR * 22), t0, 0.35)
    # Hats on the swung eighths.
    for s in range(0, 16, 2):
        t0 = bt + swing(s // 2 * 2 + (1 if s % 4 else 0))
        n = int(0.05 * SR)
        noise = lfilter(*butter(2, 6000 / (SR / 2), "high"), rng.uniform(-1, 1, n))
        put(noise * np.exp(-np.arange(n) / SR * 60), t0, 0.07 if s % 4 else 0.04)
    # Lead: from bar 5, a sparse, seeded square-wave melody that rests a lot.
    if bar >= 4:
        for s in range(16):
            if rng.random() < (0.28 if s % 2 == 0 else 0.1):
                t0 = bt + swing(s)
                note = rng.choice(SCALE[:6] if bar % 4 != 3 else SCALE[2:])
                length = rng.choice([1, 2, 3]) * step
                n = int(length * SR)
                vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * np.arange(n) / SR) * np.minimum(1, np.arange(n) / SR / 0.15)
                sig = osc(midi(note + 12), n, t0, "square") * env(n, 0.005, length * 0.6)
                put(sig * 1, t0, 0.035)

# Vinyl crackle and hiss.
crackle = np.zeros(total)
pops = rng.integers(0, total, int(total / SR * 9))
crackle[pops] = rng.uniform(-1, 1, len(pops))
mix += lfilter(*butter(1, 3000 / (SR / 2)), crackle) * 0.6 + rng.normal(0, 0.003, total)

# The lofi end: a warm low-pass, a gentle 10-bit crush, soft clipping.
mix = lfilter(*butter(2, 3200 / (SR / 2)), mix)
mix = np.round(mix * 512) / 512
mix = np.tanh(mix * 1.6) / np.tanh(1.6)
fade = int(SR * 2)
mix[:int(SR * 0.3)] *= np.linspace(0, 1, int(SR * 0.3))
mix[-fade:] *= np.linspace(1, 0, fade)
mix /= max(1e-9, np.max(np.abs(mix))) / 0.85

import wave
with wave.open(OUT, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print(OUT, round(total / SR, 1), "s")
