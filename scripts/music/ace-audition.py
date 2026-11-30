# The audition the hole's music came from (owner chose "A, chip fanfare", 2026-11-16). The game itself does not use this file:
# src/lib/fanfare.js makes option A in the browser. Run it with the loop from putt-lofi.py: `python3 ace-audition.py loop.wav`.
# Ace celebration audio: three candidates, each heard in context.
# Timeline (the full ace parade, src/lib/ace.js ACE_TIMING.full), starting 3 s into the lofi loop:
#   0.0  the ball drops (the game's existing ace chime)    3.0 s into the clip
#   0.6  pop (citizens spring up)                          3.6
#   1.2  cheer (crowd)                                     4.2
#   3.4  the Ministry's ACE stamp                          6.4
#   4.0  done, the result sheet rises                      7.0
# The loop ducks under the celebration and comes back after it.
import sys, wave
import numpy as np
from scipy.signal import butter, lfilter

SR = 44100
rng = np.random.default_rng(11)

def read_wav(path):
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32767

def midi(n):
    return 440 * 2 ** ((n - 69) / 12)

def env(n, a=0.01, r=0.2, hold=1.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * hold
    tail = min(n, int(r * SR))
    if tail > 0:
        e[-tail:] *= np.linspace(1, 0, tail) ** 1.5
    return e

def osc(freq, n, kind="square", duty=0.5, vib=0.0, vib_rate=5.5, vib_delay=0.12):
    t = np.arange(n) / SR
    f = freq * (1 + vib * np.sin(2 * np.pi * vib_rate * t) * np.minimum(1, t / vib_delay))
    phase = np.cumsum(f) / SR % 1
    if kind == "pulse":
        return np.where(phase < duty, 1.0, -1.0)
    if kind == "square":
        return np.where(phase < 0.5, 1.0, -1.0)
    if kind == "tri":
        return 4 * np.abs(phase - 0.5) - 1
    if kind == "saw":
        return 2 * phase - 1
    return np.sin(2 * np.pi * phase)

class Track:
    def __init__(self, seconds):
        self.buf = np.zeros(int(seconds * SR))
    def put(self, sig, at, gain=1.0):
        i = int(at * SR)
        j = min(len(self.buf), i + len(sig))
        if j > i:
            self.buf[i:j] += sig[: j - i] * gain

def noise(n):
    return rng.uniform(-1, 1, n)

def band(sig, lo, hi):
    return lfilter(*butter(2, [lo / (SR / 2), hi / (SR / 2)], "band"), sig)

def low(sig, f, order=2):
    return lfilter(*butter(order, f / (SR / 2)), sig)

def high(sig, f):
    return lfilter(*butter(2, f / (SR / 2), "high"), sig)

# --- The sounds the game already makes --------------------------------------------------------------------

def ace_chime(tr, at):
    # sound.js playHoleIn(true): C5 E5 G5 C6 E6, triangle, 75 ms apart.
    for k, f in enumerate([523.25, 659.25, 783.99, 1046.5, 1318.5]):
        n = int(0.36 * SR)
        t = np.arange(n) / SR
        tr.put(osc(f, n, "tri") * 0.32 * np.exp(-t * 13), at + k * 0.075)

def crowd(tr, at, seconds):
    # sound.js playCrowd: band-passed noise swell with claps.
    n = int(seconds * SR)
    data = noise(n)
    for clap in range(int(seconds * 14)):
        p = int(rng.random() * n * (0.15 + clap / (seconds * 14) * 0.85))
        span = int(SR * 0.012)
        data[p:p + span] *= 1 + 3.5 * (1 - np.arange(min(span, n - p)) / span)
    data = band(data, 700, 1500)
    t = np.arange(n) / SR
    g = np.minimum(1, t / 0.25) * np.where(t < seconds * 0.55, 1, np.exp(-(t - seconds * 0.55) * 4))
    tr.put(data * g * 0.5, at)

def stamp_thunk(tr, at, level=1.0):
    # A rubber stamp on paper: a low thud and a papery slap.
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    thud = np.sin(2 * np.pi * (70 + 60 * np.exp(-t * 40)) * t) * np.exp(-t * 18)
    slap = band(noise(n), 1200, 5000) * np.exp(-t * 60)
    tr.put((thud * 0.8 + slap * 0.5) * level, at)

def crash(tr, at, seconds=1.6, level=0.35):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    tr.put(high(noise(n), 4500) * np.exp(-t * 2.6) * level, at)

def snare(tr, at, level=0.4):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    tr.put((band(noise(n), 1500, 6000) * 0.8 + np.sin(2 * np.pi * 190 * t) * 0.4) * np.exp(-t * 24) * level, at)

def kick(tr, at, level=0.6):
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    tr.put(np.sin(2 * np.pi * (45 + 100 * np.exp(-t * 30)) * t) * np.exp(-t * 11) * level, at)

def roll(tr, start, end, lo=0.08, hi=0.35):
    t = start
    while t < end:
        x = (t - start) / max(1e-6, end - start)
        snare(tr, t, lo + (hi - lo) * x ** 1.5)
        t += 0.055 - 0.02 * x

# --- Voices ---------------------------------------------------------------------------------------------

def chip_note(tr, note, at, length, level=0.09, duty=0.25, vib=0.004):
    n = int(length * SR)
    tr.put(osc(midi(note), n, "pulse", duty, vib=vib) * env(n, 0.005, min(0.12, length * 0.4)), at, level)

def brass(tr, note, at, length, level=0.16):
    n = int((length + 0.08) * SR)
    t = np.arange(n) / SR
    s = osc(midi(note), n, "saw", vib=0.006, vib_rate=5.2, vib_delay=0.18) + 0.5 * osc(midi(note) * 1.003, n, "saw")
    # The "blat": a bright edge as the note speaks, then a warmer body.
    out = low(s, 1900) + low(s, 5000) * np.exp(-t * 25) * 0.6
    tr.put(out * env(n, 0.03, 0.1), at, level)

def tuba(tr, note, at, length, level=0.3):
    n = int(length * SR)
    tr.put(low(osc(midi(note), n, "tri") + 0.3 * osc(midi(note), n, "saw"), 600) * env(n, 0.02, 0.08), at, level)

def bell(tr, note, at, length=1.4, level=0.12):
    # Glockenspiel / music box: a sine with an inharmonic partial, bright and decaying.
    n = int(length * SR)
    t = np.arange(n) / SR
    f = midi(note)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6) + 0.15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12)
    tr.put(s * np.exp(-t * 3.2) * np.minimum(1, t / 0.002), at, level)

def pad(tr, notes, at, length, level=0.05):
    n = int(length * SR)
    t = np.arange(n) / SR
    s = sum(osc(midi(x), n, "pulse", 0.2, vib=0.003) + osc(midi(x) * 1.004, n, "pulse", 0.3) for x in notes)
    shape = np.minimum(1, t / 0.4) * np.minimum(1, (length - t) / 0.6)
    tr.put(low(s, 2200) * shape, at, level)

# --- The three candidates (all in C, the loop's home key) -------------------------------------------------

A0 = 3.0  # the ace, in the clip
POP, CHEER, STAMP, DONE = A0 + 0.6, A0 + 1.2, A0 + 3.4, A0 + 4.0

def option_a(tr):
    """Chip fanfare: the game's own chiptune voice, played triumphant. A pickup at the pop, a short theme over the
    cheer with pulse stabs and bass, a snare roll into the stamp, then a big C chord on it."""
    q = 0.16  # one eighth at about 187 bpm
    # Pickup at the pop: G3 C4 E4 G4, quick.
    for k, nt in enumerate([55, 60, 64, 67]):
        chip_note(tr, nt + 12, POP + k * 0.07, 0.09, 0.08)
    # Theme over the cheer.
    theme = [(72, 0, 1.5), (71, 1.5, 0.5), (72, 2, 1), (74, 3, 1), (76, 4, 2), (74, 6, 1), (76, 7, 1), (79, 8, 4)]
    for nt, b, l in theme:
        chip_note(tr, nt, CHEER + b * q, l * q * 0.95, 0.1, 0.25)
        chip_note(tr, nt - 12, CHEER + b * q, l * q * 0.95, 0.04, 0.125)
    # Chords: C F G C, three eighths each, a stab on each and on its "and", with a triangle bass.
    for k, ch in enumerate([[60, 64, 67], [60, 65, 69], [59, 62, 67], [60, 64, 67]]):
        for s_ in (0, 1.5):
            for x in ch:
                chip_note(tr, x, CHEER + (k * 3 + s_) * q, q * 0.8, 0.025, 0.125)
        n = int(q * 2.5 * SR)
        tr.put(osc(midi([48, 53, 55, 48][k]), n, "tri") * env(n, 0.005, 0.1), CHEER + k * 3 * q, 0.22)
    roll(tr, STAMP - 0.6, STAMP - 0.02, 0.05, 0.3)
    # On the stamp: everything on C.
    for x in [48, 60, 64, 67, 72, 76, 79, 84]:
        chip_note(tr, x, STAMP, 1.1, 0.045, 0.25)
    kick(tr, STAMP, 0.7)
    crash(tr, STAMP, 1.6, 0.3)
    stamp_thunk(tr, STAMP, 0.9)

def option_b(tr):
    """Village band: the Ministry's own brass band, a little out of breath. Oom-pah tuba and bass drum under a
    herald's tune, a snare roll into the stamp, a cymbal on it. Pomp, played by volunteers."""
    q = 0.22  # one eighth, a brisk march
    for k, nt in enumerate([55, 60, 64]):
        brass(tr, nt, POP + k * 0.1, 0.09, 0.12)
    tune = [(64, 0, 1), (67, 1, 1), (72, 2, 2), (72, 4, 1), (74, 5, 1), (76, 6, 2), (74, 8, 0.5), (72, 8.5, 0.5), (67, 9, 1)]
    for nt, b, l in tune:
        brass(tr, nt, CHEER + b * q, l * q * 0.9, 0.15)
        brass(tr, nt - 5 if nt > 66 else nt - 3, CHEER + b * q, l * q * 0.9, 0.06)
    for k in range(5):
        root = [48, 48, 53, 55, 55][k]
        tuba(tr, root - 12, CHEER + k * 2 * q, q * 0.8, 0.32)
        kick(tr, CHEER + k * 2 * q, 0.35)
        for x in ([60, 64] if k < 2 else [60, 65] if k == 2 else [59, 62]):
            brass(tr, x, CHEER + (k * 2 + 1) * q, q * 0.5, 0.05)
    roll(tr, STAMP - 0.5, STAMP - 0.02, 0.06, 0.34)
    for x in [60, 64, 67, 72]:
        brass(tr, x, STAMP, 1.0, 0.11)
    tuba(tr, 36, STAMP, 1.0, 0.4)
    kick(tr, STAMP, 0.8)
    crash(tr, STAMP, 2.0, 0.4)
    stamp_thunk(tr, STAMP, 0.9)

def option_c(tr):
    """Lofi glow: stays in the music's own world. The loop tape-stops at the ace, a music box climbs the loop's
    chords while the crowd cheers, a soft pad swells, the stamp is a warm thud with one bell on top, and the loop
    starts up again."""
    up = [60, 64, 67, 71, 72, 76, 79, 83, 84]  # Cmaj7 up two octaves
    for k, nt in enumerate(up):
        bell(tr, nt, POP + k * 0.11, 1.2, 0.1)
    # A little motif from the loop's own lead, answered.
    for nt, at in [(76, 0.0), (79, 0.22), (84, 0.44), (83, 0.88), (79, 1.1), (81, 1.32), (84, 1.76)]:
        bell(tr, nt, CHEER + 0.4 + at, 1.4, 0.11)
    pad(tr, [53, 57, 60, 64], CHEER, 1.1, 0.03)
    pad(tr, [48, 52, 55, 59, 62], CHEER + 1.1, 1.6, 0.035)
    stamp_thunk(tr, STAMP, 1.0)
    bell(tr, 84, STAMP + 0.02, 2.2, 0.14)
    bell(tr, 76, STAMP + 0.02, 2.2, 0.08)
    # Vinyl crackle through it all, as the loop has.
    n = int(5 * SR)
    c = np.zeros(n)
    pops = rng.integers(0, n, 40)
    c[pops] = rng.uniform(-1, 1, 40)
    tr.put(low(c, 3000, 1) * 0.5, A0)

def tape_stop(seg, seconds):
    # Slow the tape to a stop over `seconds`: read the segment ever slower.
    n = int(seconds * SR)
    speed = np.linspace(1, 0, n) ** 1.3
    pos = np.cumsum(speed)
    pos = pos[pos < len(seg) - 1]
    out = np.interp(pos, np.arange(len(seg)), seg)
    return out * np.linspace(1, 0.3, len(out))

def tape_start(seg, seconds):
    n = int(seconds * SR)
    speed = np.linspace(0, 1, n) ** 0.8
    pos = np.cumsum(speed)
    out = np.interp(pos, np.arange(len(seg)), seg)
    return np.concatenate([out, seg[int(pos[-1]) + 1:]])

def render(name, option, loop, tape=False):
    seconds = 11.0
    tr = Track(seconds)
    music = loop[int(10 * SR): int(10 * SR) + int(seconds * SR)].copy()
    t = np.arange(len(music)) / SR
    if tape:
        before = music[: int(A0 * SR)]
        stop = tape_stop(music[int(A0 * SR):], 0.7)
        restart = tape_start(music[int((A0 + 1.0) * SR):], 0.5)
        silence = np.zeros(int((DONE + 0.5) * SR) - len(before) - len(stop))
        music = np.concatenate([before, stop, silence, restart])[: int(seconds * SR)]
        music = np.pad(music, (0, max(0, int(seconds * SR) - len(music))))
    else:
        # Duck the loop under the celebration, and bring it back after the result sheet rises.
        g = np.ones(len(music))
        g[(t >= A0 + 0.1) & (t < DONE + 0.6)] = 0.18
        ramp_down = (t >= A0) & (t < A0 + 0.1)
        g[ramp_down] = np.linspace(1, 0.18, ramp_down.sum())
        ramp_up = (t >= DONE + 0.6) & (t < DONE + 1.6)
        g[ramp_up] = np.linspace(0.18, 1, ramp_up.sum())
        music *= g
    tr.put(music, 0, 0.55)
    ace_chime(tr, A0)
    crowd(tr, CHEER, STAMP - CHEER + 0.5)
    option(tr)
    out = tr.buf
    out = np.tanh(out * 1.3) / np.tanh(1.3)
    out[-int(SR * 0.8):] *= np.linspace(1, 0, int(SR * 0.8))
    out /= max(1e-9, np.max(np.abs(out))) / 0.9
    with wave.open(name, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())

def render_today(name, loop):
    # What the game does today: the loop carries on, the chime, the crowd, and no sound on the stamp.
    seconds = 11.0
    tr = Track(seconds)
    tr.put(loop[int(10 * SR): int(10 * SR) + int(seconds * SR)], 0, 0.55)
    ace_chime(tr, A0)
    crowd(tr, CHEER, STAMP - CHEER + 0.5)
    out = np.tanh(tr.buf * 1.3) / np.tanh(1.3)
    out[-int(SR * 0.8):] *= np.linspace(1, 0, int(SR * 0.8))
    out /= max(1e-9, np.max(np.abs(out))) / 0.9
    with wave.open(name, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    loop = read_wav(sys.argv[1] if len(sys.argv) > 1 else "loop.wav")
    render_today("ace-0-today.wav", loop)
    render("ace-A-chip-fanfare.wav", option_a, loop)
    render("ace-B-village-band.wav", option_b, loop)
    render("ace-C-lofi-glow.wav", option_c, loop, tape=True)
    print("done")
