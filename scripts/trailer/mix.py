#!/usr/bin/env python3
"""The trailer's sound: the game's own music and effects, laid on the cut's timeline (cut.js writes it).

    python3 scripts/trailer/mix.py out/cut/timeline.json out/audio/loop.wav out/cut/mix.wav

Nothing here is new music. The bed is the game's lofi loop (scripts/music/putt-lofi.py, `loop.wav 78 7`). The ace is
the chip fanfare, the cup's chime, the crowd and the stamp from scripts/music/ace-audition.py, moved onto the frames
the parade was filmed at. The small sounds are the ones src/lib/sound.js plays, written out here the way that file
builds them: the putt, a wall, a boost pad, the herald's call at a championship, a page, a pencil, and the gloop
and splash of a catch.

The rule is the game's: the bed ducks under a celebration and under the herald, and comes back after.
"""
import importlib.util, json, sys, wave
sys.dont_write_bytecode = True   # nothing is left beside the music scripts
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("ace_audition", HERE.parent / "music" / "ace-audition.py")
ace = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ace)
SR = ace.SR

BED = 0.55      # the loop's level, as ace-audition.py sets it
DUCKED = 0.45   # and under a celebration: higher than the game's own 0.18, so the trailer's big moment is not its quietest (owner, 2026-11-17)
PARTY = 0.4     # the celebration's own level against ace-audition.py's. The owner wants no loud moments in a steady mix (2026-11-18): at this its peak is about 2 LU over the music, with the other small sounds, and its body is level with the music
LOOP_BPM, LOOP_BARS = 78, 16   # how loop.wav was rendered: `putt-lofi.py loop.wav 78 7`


def sweep(points, seconds, kind="sine"):
    """An oscillator whose pitch moves between (time, frequency) points the way exponentialRampToValueAtTime does."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    freq = np.full(n, float(points[-1][1]))
    for (t0, f0), (t1, f1) in zip(points, points[1:]):
        span = (t >= t0) & (t < t1)
        freq[span] = f0 * (f1 / f0) ** ((t[span] - t0) / (t1 - t0))
    phase = np.cumsum(freq) / SR
    if kind == "tri":
        return 2 * np.abs(2 * (phase % 1) - 1) - 1
    if kind == "saw":
        return 2 * (phase % 1) - 1
    if kind == "square":
        return np.where(phase % 1 < 0.5, 1.0, -1.0)
    return np.sin(2 * np.pi * phase)


def decay(seconds, level):
    """A gain that falls from `level` to almost nothing over `seconds`, exponentially."""
    t = np.arange(int(seconds * SR)) / SR
    return level * (0.001 / level) ** (t / seconds)


def putt(tr, at, power=0.5):
    # sound.js playPutt: a triangle falling from 130 + 90 * power Hz to 48 Hz.
    tr.put(sweep([(0, 130 + power * 90), (0.11, 48)], 0.12, "tri") * decay(0.12, 0.35), at)


def wall(tr, at):
    # sound.js playBounce("wall"): a wood tap.
    tr.put(sweep([(0, 190), (0.07, 75)], 0.08) * decay(0.08, 0.25), at)


def boost(tr, at):
    # sound.js playBounce("boost"): a saw rising from 240 to 880 Hz.
    tr.put(sweep([(0, 240), (0.18, 880)], 0.2, "saw") * decay(0.2, 0.22), at)


def flamingo(tr, at):
    # sound.js playBounce("flamingo"): a rubbery boing, 280 up to 620 and back to 340 Hz.
    tr.put(sweep([(0, 280), (0.09, 620), (0.18, 340)], 0.19) * decay(0.19, 0.3), at)


def tone(tr, at, wave, freq, level, dur, attack=0.005):
    # sound.js _tone: one oscillator, its pitch sliding from freq[0] to freq[1], up in `attack` and away by `dur`.
    lo, hi = freq
    n = int(dur * SR)
    t = np.arange(n) / SR
    rise = np.minimum(1, t / attack)
    fall = level * (0.0001 / level) ** np.clip((t - attack) / max(1e-6, dur - attack), 0, 1)
    tr.put(sweep([(0, lo), (dur, hi)], dur, wave) * rise * fall, at)


def noise(tr, at, freq, q, level, dur, attack=0.004):
    # sound.js _noise: white noise through a band-pass whose centre slides from freq[0] to freq[1].
    lo, hi = freq
    n = int(dur * SR)
    t = np.arange(n) / SR
    centre = lo * (hi / lo) ** (t / dur)
    white = np.random.default_rng(int(at * 1000) + int(lo)).uniform(-1, 1, n)
    out = np.zeros(n)
    x1 = x2 = y1 = y2 = 0.0
    for i in range(n):
        w = 2 * np.pi * centre[i] / SR
        alpha = np.sin(w) / (2 * q)
        b0, a0, a1, a2 = alpha, 1 + alpha, -2 * np.cos(w), 1 - alpha
        y = (b0 * white[i] - b0 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1, y2, y1 = x1, white[i], y1, y
        out[i] = y
    rise = np.minimum(1, t / attack)
    fall = level * (0.0001 / level) ** np.clip((t - attack) / max(1e-6, dur - attack), 0, 1)
    tr.put(out * rise * fall, at)


def page(tr, at):
    # sound.js PAPER_SOUNDS.page: a page turned.
    noise(tr, at, (2400, 700), 0.8, 0.16, 0.26, attack=0.03)


def pencil(tr, at):
    # sound.js PAPER_SOUNDS.pencil: a tiny dry scratch, twice.
    for later in (0, 0.06):
        noise(tr, at + later, (3400, 3400), 2.5, 0.1, 0.05)


def gloop(tr, at):
    # sound.js playGloop: the float going under.
    tone(tr, at, "sine", (320, 110), 0.26, 0.22)
    tone(tr, at + 0.08, "sine", (520, 240), 0.08, 0.12)


def splash(tr, at):
    # sound.js playSplash: a sine falling from 520 to 90 Hz.
    tr.put(sweep([(0, 520), (0.22, 90)], 0.26) * decay(0.26, 0.3), at)


def herald(tr, at):
    # sound.js playFanfare: four square notes, G4 C5 E5 G5, at a championship's entrance.
    for freq, when, length in [(392, 0, 0.14), (523.25, 0.16, 0.14), (659.25, 0.32, 0.14), (783.99, 0.48, 0.5)]:
        n = int(length * SR)
        t = np.arange(n) / SR
        rise = np.minimum(1, t / 0.02)
        tr.put(sweep([(0, freq), (length, freq)], length, "square") * rise * decay(length, 0.12), at + when)


def quiet(seconds, level, make):
    """Something ace-audition.py draws at its own level, drawn apart and returned quieter."""
    side = ace.Track(seconds)
    make(side)
    return side.buf * level


def main():
    timeline = json.loads(Path(sys.argv[1]).read_text())
    loop = ace.read_wav(sys.argv[2])
    out_file = sys.argv[3]
    seconds = timeline["seconds"]
    n = int(seconds * SR)
    t = np.arange(n) / SR
    tr = ace.Track(seconds)
    gain = np.zeros(n)   # the bed's own level over the trailer
    start = end = None
    fade_in = 0

    for sound in timeline["sounds"]:
        what, at = sound["what"], sound["at"]
        if what == "bed":
            start, fade_in = at, sound.get("amount", 0)
        elif what == "close":
            end = at
        elif what == "putt":
            putt(tr, at, sound.get("amount", 0.5))
        elif what == "wall":
            wall(tr, at)
        elif what == "boost":
            boost(tr, at)
        elif what == "flamingo":
            flamingo(tr, at)
        elif what in ("page", "pencil", "gloop", "splash"):
            {"page": page, "pencil": pencil, "gloop": gloop, "splash": splash}[what](tr, at)
        # A hole in one away from the parade (the Workshop's test play): its chime and cheer sit under the parade's,
        # so the trailer's one big celebration stays the biggest.
        elif what == "cup":
            tr.put(quiet(0.9, 0.6, lambda side: ace.ace_chime(side, 0)), at)
        elif what == "cheer":
            length = sound.get("amount", 1.0)
            tr.put(quiet(length + 0.1, 0.4, lambda side: ace.crowd(side, 0, length)), at)
        elif what == "herald":
            herald(tr, at)
        elif what == "ace":
            # The fanfare is written against these five moments: they are set to where the film has them.
            ace.A0, ace.POP, ace.CHEER, ace.STAMP = at, sound["pop"], sound["cheer"], sound["stamp"]
            party = ace.Track(seconds)
            ace.ace_chime(party, at)
            # The crowd cheers on past the stamp, into the next picture.
            ace.crowd(party, ace.CHEER, sound["back"] - ace.CHEER + 1.2)
            ace.option_a(party)
            tr.put(party.buf, 0, PARTY)
        else:
            raise SystemExit(f"mix: no sound called {what}")

    # The bed: faded in under the wordmark, under the ace and the herald that follows it, out before the last second.
    gain[t >= start] = 1.0
    if fade_in:
        rise = (t >= start) & (t < start + fade_in)
        gain[rise] = np.linspace(0, 1, rise.sum()) ** 1.5
    for sound in timeline["sounds"]:
        if sound["what"] == "ace":
            down, back = sound["at"], sound["back"]
            gain[(t >= down + 0.1) & (t < back)] = DUCKED
            ramp = (t >= down) & (t < down + 0.1)
            gain[ramp] = np.linspace(1, DUCKED, ramp.sum())
            ramp = (t >= back) & (t < back + 0.5)
            gain[ramp] = np.linspace(DUCKED, 1, ramp.sum())
        if sound["what"] == "herald":
            # The herald's call, as the game has it: the music gives way for a second.
            at = sound["at"]
            dip = (t >= at) & (t < at + 1.0)
            gain[dip] *= 1 - 0.45 * np.clip((t[dip] - at) / 0.05, 0, 1) + 0.45 * np.clip((t[dip] - at - 0.7) / 0.3, 0, 1)
    fade = (t >= end) & (t < end + 2.0)
    gain[fade] *= np.linspace(1, 0, fade.sum()) ** 2
    gain[t >= end + 2.0] = 0
    # The cup's chime as the last sound, a second before the picture ends.
    # It rings alone, after the music has gone, so it is set a little under the level it has in a parade.
    tr.put(quiet(0.9, 0.75, lambda side: ace.ace_chime(side, 0)), end + 1.2)

    # The loop is sixteen bars and a two-second tail (putt-lofi.py): it comes round every sixteen bars, tail over the top.
    music = np.zeros(n + len(loop))
    for first in range(int(start * SR), n, int(LOOP_BARS * 4 * 60 / LOOP_BPM * SR)):
        music[first:first + len(loop)] += loop
    music = music[:n]
    tr.put(music * gain, 0, BED)

    out = np.tanh(tr.buf * 1.3) / np.tanh(1.3)
    out /= max(1e-9, np.max(np.abs(out))) / 0.9
    with wave.open(out_file, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())
    print(f"mix: {seconds} s, {out_file}")


if __name__ == "__main__":
    main()
