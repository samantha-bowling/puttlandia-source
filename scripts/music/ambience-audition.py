# The audition the nature sounds came from (owner, 2026-11-16: "ambience by place", with a third switch). The game
# itself does not use this file: src/lib/ambience.js makes the same three loops in the browser.
# Ambient nature sounds for Puttlandia: candidates, all synthesised (no recordings), each a 30 s seamless loop.
#   A. Meadow:       a soft breeze, birdsong now and then, a far-off wood pigeon.
#   B. Town square:  the fountain trickling, sparrows nearby, the breeze under it.
#   C. Evening:      the breeze, crickets, one owl far away.
import wave
import numpy as np
from scipy.signal import butter, lfilter

SR = 44100
SECONDS = 30
N = SR * SECONDS

def low(x, f, order=2):
    return lfilter(*butter(order, f / (SR / 2)), x)

def band(x, lo, hi, order=2):
    return lfilter(*butter(order, [lo / (SR / 2), hi / (SR / 2)], "band"), x)

def loop_noise(rng, filt, pad=3):
    # Filtered noise that joins up: make it long, filter, then crossfade the tail over the head.
    raw = rng.normal(0, 1, N + pad * SR)
    y = filt(raw)[pad * SR // 2:]
    y = y[: N + SR]
    fade = np.linspace(0, 1, SR)
    out = y[:N].copy()
    out[:SR] = y[:SR] * fade + y[N:N + SR] * (1 - fade)
    return out

def slow_lfo(rng, rate, depth, base=1.0):
    t = np.arange(N) / SR
    # Whole cycles in the loop so it joins up.
    cycles = max(1, round(rate * SECONDS))
    phase = rng.uniform(0, 2 * np.pi)
    return base + depth * np.sin(2 * np.pi * cycles / SECONDS * t + phase)

def put(buf, sig, at):
    i = int(at * SR) % N
    for k in range(len(sig)):
        buf[(i + k) % N] += sig[k]

def breeze(rng, level=0.5):
    w = loop_noise(rng, lambda x: band(x, 120, 900))
    gust = slow_lfo(rng, 1 / 10, 0.45) * slow_lfo(rng, 1 / 3.7, 0.15)
    w = w / np.std(w)
    return w * gust * level

def chirp(f0, f1, dur, vib=0.0, vib_rate=30):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f0 + (f1 - f0) * (t / dur) + vib * np.sin(2 * np.pi * vib_rate * t)
    ph = np.cumsum(f) / SR
    env = np.sin(np.pi * np.minimum(1, t / dur)) ** 1.5
    return np.sin(2 * np.pi * ph) * env

def songbird(rng):
    # A short phrase: a few rising and falling notes with a trill.
    out = []
    base = rng.uniform(2600, 4200)
    for _ in range(rng.integers(3, 7)):
        kind = rng.random()
        if kind < 0.4:
            s = chirp(base, base * rng.uniform(1.2, 1.6), rng.uniform(0.05, 0.1))
        elif kind < 0.7:
            s = chirp(base * 1.4, base * 0.9, rng.uniform(0.06, 0.12))
        else:
            s = chirp(base, base, rng.uniform(0.15, 0.3), vib=base * 0.08, vib_rate=rng.uniform(25, 40))
        out.append(s)
        out.append(np.zeros(int(rng.uniform(0.03, 0.09) * SR)))
    return np.concatenate(out)

def sparrow(rng):
    out = []
    f = rng.uniform(4000, 5200)
    for _ in range(rng.integers(2, 5)):
        out.append(chirp(f, f * 0.8, rng.uniform(0.04, 0.07)))
        out.append(np.zeros(int(rng.uniform(0.05, 0.12) * SR)))
    return np.concatenate(out)

def pigeon(rng):
    # A soft three-part coo, low and hollow.
    out = []
    for dur, f in ((0.35, 520), (0.55, 560), (0.3, 500)):
        n = int(dur * SR)
        t = np.arange(n) / SR
        s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.sin(np.pi * t / dur) ** 2
        out += [s, np.zeros(int(0.12 * SR))]
    return low(np.concatenate(out), 1400)

def fountain(rng, level=0.5):
    body = loop_noise(rng, lambda x: band(x, 500, 5000))
    body = body / np.std(body) * slow_lfo(rng, 1 / 2.3, 0.08)
    drops = np.zeros(N)
    for _ in range(int(SECONDS * 40)):
        at = rng.uniform(0, SECONDS)
        f = rng.uniform(900, 2400)
        d = rng.uniform(0.015, 0.04)
        n = int(d * SR)
        t = np.arange(n) / SR
        s = np.sin(2 * np.pi * (f + 900 * t / d) * t) * np.exp(-t / d * 4)
        put(drops, s * rng.uniform(0.2, 0.6), at)
    return (body * 0.6 + drops * 0.5) * level

def crickets(rng, level=0.15):
    out = np.zeros(N)
    for voice in range(3):
        f = rng.uniform(4200, 5200)
        rate = rng.uniform(2.2, 3.4)
        t = 0.0 + rng.uniform(0, 1)
        while t < SECONDS:
            n = int(0.11 * SR)
            tt = np.arange(n) / SR
            pulses = (np.sin(2 * np.pi * 60 * tt) > 0).astype(float)
            s = np.sin(2 * np.pi * f * tt) * pulses * np.sin(np.pi * tt / 0.11)
            put(out, s * rng.uniform(0.5, 1.0), t)
            t += 1 / rate * rng.uniform(0.9, 1.1)
    return out * level

def owl(rng):
    out = []
    for dur, f in ((0.5, 380), (0.15, 0), (0.25, 400), (0.15, 0), (0.7, 370)):
        n = int(dur * SR)
        if f == 0:
            out.append(np.zeros(n))
            continue
        t = np.arange(n) / SR
        out.append(np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / dur) ** 2)
    return low(np.concatenate(out), 900)

def scatter(rng, buf, make, count, level, lo=0.0, hi=SECONDS):
    for _ in range(count):
        s = make(rng)
        put(buf, s * level * rng.uniform(0.6, 1.0), rng.uniform(lo, hi))

def finish(buf, name):
    # Gentle: a soft low-pass for warmth, quiet overall, and a seamless loop (everything wraps).
    y = low(buf, 7000, 1)
    y = y / max(1e-9, np.max(np.abs(y))) * 0.5
    # Two loops in a row in the file, so the join can be heard.
    y = np.concatenate([y, y])
    fade = int(SR * 1.5)
    y[:fade] *= np.linspace(0, 1, fade)
    y[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(name, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((y * 32767).astype(np.int16).tobytes())

def meadow():
    rng = np.random.default_rng(1)
    buf = breeze(rng, 0.35)
    birds = np.zeros(N)
    scatter(rng, birds, songbird, 9, 0.22)
    scatter(rng, birds, pigeon, 3, 0.25)
    buf += band(birds, 300, 9000, 1)
    finish(buf, "nature-A-meadow.wav")

def square():
    rng = np.random.default_rng(2)
    buf = breeze(rng, 0.2) + fountain(rng, 0.35)
    birds = np.zeros(N)
    scatter(rng, birds, sparrow, 12, 0.18)
    scatter(rng, birds, songbird, 4, 0.12)
    buf += birds
    finish(buf, "nature-B-town-square.wav")

def evening():
    rng = np.random.default_rng(3)
    buf = breeze(rng, 0.25) + crickets(rng, 0.12)
    calls = np.zeros(N)
    scatter(rng, calls, owl, 2, 0.3)
    buf += calls
    finish(buf, "nature-C-evening.wav")

if __name__ == "__main__":
    meadow()
    square()
    evening()
    print("done")
