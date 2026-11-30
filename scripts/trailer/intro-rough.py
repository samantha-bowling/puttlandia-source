# The first-time intro, whole and rough (2026-11-27): seven beats in order with the game's music and voices, so the
# owner can judge tone and length. Reads what the intro-*.js scripts filmed into out/, writes out/intro-rough.mp4.
#   python3 scripts/trailer/intro-rough.py
import json, os, subprocess, wave
import numpy as np
from scipy.signal import resample_poly
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
# TALL=1 cuts the 9:16 film from out-tall/ (filmed with TRAILER_SIZE=1080x1920 TRAILER_OUT=.../out-tall).
TALL = os.environ.get("TALL") == "1"
TALL_DUCK = (0.2, 0.555)
OUT = os.path.join(HERE, "out-tall" if TALL else "out")
FONT = os.path.join(HERE, "../../node_modules/.cache/puttlandia-trailer/dynapuff/package/files/dynapuff-latin-600-normal.woff2")
CREAM, INK, RED = (255, 248, 230), (30, 27, 75), (190, 24, 93)
FPS, SR = 30, 44100
W, H = (1080, 1920) if TALL else (1920, 1080)
TYPE = 0.6 if TALL else 1   # the cards' lettering, to the narrower frame
# CLEAN=1 makes the file the game plays (owner's playback session, 2026-11-28): no words in the picture (the game draws
# them), a blank cream frame where a card stands, 1280x720, 3 MB or under, and marks.json with every word's times.
CLEAN = os.environ.get("CLEAN") == "1"
work = os.path.join(OUT, "intro-clean" if CLEAN else "intro-rough")
os.makedirs(work, exist_ok=True)

def card(lines, name, size=120):
    im = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(im)
    if CLEAN: lines = []
    size = round(size * TYPE)
    f = ImageFont.truetype(FONT, size)
    step = size * 1.25
    y = H / 2 - step * len(lines) / 2
    for t in lines:
        d.text(((W - d.textlength(t, font=f)) / 2, y), t, fill=INK, font=f)
        y += step
    path = os.path.join(work, name)
    im.save(path)
    return path

cards = {
    "title": card(["Welcome to Puttlandia."], "card1.png", 130),
    "puttington": card(["This is Puttington,", "capital of Puttlandia."], "card2.png", 110),
    "nice": card(["People are nice."], "card3.png"),
    "golf": card(["The golf? Also nice."], "card4.png"),
    "else": card(["Everything else?"], "card5.png"),
    "find": card(["Let's find out."], "card7.png"),
}

# The title's plate, in the upper part of the frame so the car drives on beneath it. Blank in the clean film: the game
# draws the words.
plate = Image.new("RGBA", (W, H), (0, 0, 0, 0))
if not CLEAN:
    pf = ImageFont.truetype(FONT, round(112 * TYPE))
    pd = ImageDraw.Draw(plate)
    pt = "Welcome to Puttlandia."
    pw = pd.textlength(pt, font=pf); ph = pf.size
    px, py = (W - pw) / 2, H * 0.27
    pd.rounded_rectangle((px - 64, py - 26, px + pw + 64, py + ph * 1.45 + 6), radius=40, fill=CREAM + (255,), outline=INK + (255,), width=8)
    pd.text((px, py), pt, fill=INK + (255,), font=pf)
plate_path = os.path.join(work, "plate.png")
plate.save(plate_path)
# And the capital's, at the foot of the frame, below the citizen and the duck: one line wide, two lines tall.
GATE_WORDS = 56   # frames the plate stands for
gplate = Image.new("RGBA", (W, H), (0, 0, 0, 0))
if not CLEAN:
    gf = ImageFont.truetype(FONT, round((110 if TALL else 76) * TYPE))
    gd = ImageDraw.Draw(gplate)
    lines = ["This is Puttington,", "capital of Puttlandia."] if TALL else ["This is Puttington, capital of Puttlandia."]
    gw = max(gd.textlength(line, font=gf) for line in lines); gh = gf.size * 1.3
    gx, gy = (W - gw) / 2, H * (0.78 if TALL else 0.835)
    gd.rounded_rectangle((gx - 56, gy - 22, gx + gw + 56, gy + gh * len(lines) + 14), radius=36, fill=CREAM + (255,), outline=INK + (255,), width=8)
    for n_, line in enumerate(lines): gd.text(((W - gd.textlength(line, font=gf)) / 2, gy + n_ * gh), line, fill=INK + (255,), font=gf)
gplate_path = os.path.join(work, "gplate.png")
gplate.save(gplate_path)

# The stamp over the keeper's shot.
f = ImageFont.truetype(FONT, 104)
STAMP = os.environ.get("STAMP", "Nice (enough)")   # the whole phrase, so it reads without the card before it
sw = round(ImageDraw.Draw(Image.new("RGBA", (8, 8))).textlength(STAMP, font=f)) + 120
st = Image.new("RGBA", (sw, 210), (0, 0, 0, 0))
d = ImageDraw.Draw(st)
d.rounded_rectangle((8, 8, sw - 8, 202), radius=28, fill=CREAM + (240,), outline=RED + (255,), width=10)
d.text((60, 30), STAMP, fill=RED + (255,), font=f)
st = st.rotate(6, expand=True, resample=Image.BICUBIC)
stamp = Image.new("RGBA", (W, H), (0, 0, 0, 0))
st = st.resize((round(st.width * 0.62), round(st.height * 0.62)), Image.LANCZOS)   # clear of the speech bubble
if not CLEAN: stamp.paste(st, (50, 260) if TALL else (70, 150), st)
stamp_path = os.path.join(work, "stamp.png")
stamp.save(stamp_path)

# The montage (owner, 2026-11-27): three named things, held a little, then many moments fast with no words.
# A source is a still, or a folder of filmed frames (and the frame to start from): moving wherever it was filmed.
# The shop with nothing above its pedestal (intro-hero.js), so the film's label has clear ground (playback session,
# 2026-11-28). Tall is the phone's own screen; wide is cut from the whole screen to the pedestal, short of the shelf beside it.
WIDE = os.path.join(HERE, "out")
def cut(name, path, x, y, w, h=None, base=None):
    """A piece of a still (as shares of it), kept in the work folder at this film's size."""
    whole = Image.open(os.path.join(base or OUT, path))
    box = (round(x * whole.width), round(y * whole.height))
    size = (round(w * whole.width), round((h if h else w) * whole.height))
    out = os.path.join(work, name)
    whole.crop((box[0], box[1], box[0] + size[0], box[1] + size[1])).resize((1080, 1920) if TALL else (1920, 1080), Image.LANCZOS).save(out, quality=92)
    return out
# The shop as a shop (owner, 2026-11-29): the shelf with its prices. Wide has the month's prize on its pedestal beside
# it; tall is the phone's own screen, brought down to the shelf. Nothing stands where the film's label is drawn.
# The Gazette and the Post Office come close enough to read: the front page's headline, and the postcard.
if TALL:
    # The phone's shelf runs to the screen's edges, and a long phone crops the film's sides (playback session,
    # 2026-11-29): drawn a little smaller, with the screen's own edge colours carried out to the frame, so its words
    # stand an eighth in from each side.
    shelf = Image.open(os.path.join(OUT, "intro/hero-shop-shelf.jpg")).convert("RGB")
    small = shelf.resize((round(shelf.width * 0.86), round(shelf.height * 0.86)), Image.LANCZOS)
    left, top = (shelf.width - small.width) // 2, shelf.height - small.height
    wide_ = Image.new("RGB", shelf.size)
    wide_.paste(small.crop((0, 0, 1, small.height)).resize((left, small.height)), (0, top))
    wide_.paste(small.crop((small.width - 1, 0, small.width, small.height)).resize((shelf.width - left - small.width, small.height)), (left + small.width, top))
    wide_.paste(small, (left, top))
    wide_.paste(wide_.crop((0, top, shelf.width, top + 1)).resize((shelf.width, top)), (0, 0))
    SHOP = os.path.join(work, "shop.jpg")
    wide_.save(SHOP, quality=92)
    GAZETTE = "intro-moments/gazette-close.jpg"
    # The postcard as a computer shows it, whole (a phone's screen cuts its top off), from the wide capture.
    POST = cut("post.jpg", "intro-moments/postcard-card.jpg", 0.3418, 0, 0.3164, 1, base=WIDE)
else:
    SHOP = cut("shop.jpg", "intro/hero-shop-shelf.jpg", 0.06, 0.06, 0.62)
    GAZETTE = cut("gazette.jpg", "intro-moments/gazette-close.jpg", 0.30, 0.19, 0.40)
    # A postcard made in the game's photo mode (intro-postcard.js), in place of the Post Office (owner, 2026-11-29).
    POST = cut("post.jpg", "intro-moments/postcard-card.jpg", 0.17, 0.045, 0.66)
DUCK = TALL_DUCK if TALL else (0.262, 0.645)
# In this order (owner, 2026-11-29): a home, a companion, a shop.
NAMED = [
    (("intro-clips/home-close", 62), "A home"),
    # A still of the two of them that pushes in on the duck (owner, 2026-11-28): where the duck is in the still (as a
    # share of it) and how far in the push ends; and where it starts (middle, and how far in already).
    # Tall starts with the "To the Provinces" sign just above the film's label and the citizen's head just below it.
    ({"push": "intro-moments/heel-e.jpg", "from": (0.36, 0.5355, 1.75), "on": DUCK, "to": 3.7} if TALL else
     {"push": "intro-moments/heel-d.jpg", "from": (0.5, 0.5, 1), "on": DUCK, "to": 2.5}, "A companion"),
    (SHOP, "A shop"),
]
FAST = [
    ("intro-clips/boat", 0), ("intro-clips/golf-follow", 27), GAZETTE, ("intro-clips/carshow-left", 0),
    "intro/hero-garage.jpg", POST, ("intro-clips/veg", 0), ("intro-clips/golf-pink-beak-atoll", 3),   # not Windmill Canton again: the second fast cut is already there
]
HELD, QUICK = 27, 12
mdir = os.path.join(work, "montage")
os.makedirs(mdir, exist_ok=True)
for old in os.listdir(mdir): os.remove(os.path.join(mdir, old))
lf = ImageFont.truetype(FONT, 72 if TALL else 96)
LABEL_Y = 200 if TALL else 70
def cover(im):
    scale = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    left, top = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((left, top, left + W, top + H))

def source(spec, i):
    if isinstance(spec, str):
        return Image.open(os.path.join(OUT, spec))
    folder, start = spec
    names = sorted(os.listdir(os.path.join(OUT, folder)))
    return Image.open(os.path.join(OUT, folder, names[min(start + i, len(names) - 1)]))
n = 0
for spec, label, cut in [(p, l, HELD) for p, l in NAMED] + [(p, None, QUICK) for p in FAST]:
    if isinstance(spec, dict):
        im = Image.open(os.path.join(OUT, spec["push"])).convert("RGB")
        fw = min(im.width, im.height * W / H); fh = fw * H / W        # the widest view of the still in this shape
        fx, fy = spec["on"][0] * im.width, spec["on"][1] * im.height
        for i in range(cut):
            t = max(0, (i - 6) / (cut - 7)); t = t * t * (3 - 2 * t)     # the two of them for a beat, then in on the duck
            sx, sy, z0 = spec["from"]
            z = z0 + (spec["to"] - z0) * t
            cw, ch = fw / z, fh / z
            # The middle of the view slides from the still's middle to the duck, kept inside the still.
            cx = min(max(sx * im.width * (1 - t) + fx * t, cw / 2), im.width - cw / 2)
            cy = min(max(sy * im.height * (1 - t) + fy * t, ch / 2), im.height - ch / 2)
            frame = im.crop((cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)).resize((W, H), Image.LANCZOS)
            if label and not CLEAN:
                dd = ImageDraw.Draw(frame)
                tw = dd.textlength(label, font=lf)
                dd.rounded_rectangle((W / 2 - tw / 2 - 44, LABEL_Y, W / 2 + tw / 2 + 44, LABEL_Y + (116 if TALL else 150)), radius=30, fill=CREAM, outline=INK, width=6)
                dd.text((W / 2 - tw / 2, LABEL_Y + 12), label, fill=INK, font=lf)
            frame.save(os.path.join(mdir, "%05d.jpg" % n), quality=90, subsampling=2)
            n += 1
        continue
    moving = not isinstance(spec, str)
    still = None if moving else cover(source(spec, 0).convert("RGB"))
    for i in range(cut):
        src = cover(source(spec, i).convert("RGB")) if moving else still
        z = 1 if moving else 1 + (0.07 if label else 0.04) * i / (cut - 1)
        cw, ch = W / z, H / z
        frame = src.copy() if z == 1 else src.crop(((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2)).resize((W, H), Image.BILINEAR)
        if label and not CLEAN:
            dd = ImageDraw.Draw(frame)
            tw = dd.textlength(label, font=lf)
            dd.rounded_rectangle((W / 2 - tw / 2 - 44, LABEL_Y, W / 2 + tw / 2 + 44, LABEL_Y + (116 if TALL else 150)), radius=30, fill=CREAM, outline=INK, width=6)
            dd.text((W / 2 - tw / 2, LABEL_Y + 12), label, fill=INK, font=lf)
        frame.save(os.path.join(mdir, "%05d.jpg" % n), quality=90, subsampling=2)
        n += 1
montage_frames = n

# The putt, with a snap in on the ball once the molasses has it (owner, 2026-11-27). The frames were filmed twice as
# fine as the film, so the close view is still sharp.
pdir = os.path.join(work, "play")
os.makedirs(pdir, exist_ok=True)
BALL = (1932, 1300)   # where the stuck ball sits, in the wide cut's filmed frame
if TALL:
    # The same camera in a taller frame keeps a point's height and its distance from the middle, both scaled by the
    # frames' heights; then the nearest patch of white to that, which is the ball.
    last = Image.open(os.path.join(OUT, "intro-beat4/play/%05d.jpg" % 120)).convert("RGB")
    k = last.height / 2160
    guess = (last.width / 2 + (BALL[0] - 1920) * k, BALL[1] * k)
    px = last.load()
    hits = [(x, y) for y in range(max(0, int(guess[1]) - 700), min(last.height, int(guess[1]) + 700), 4) for x in range(0, last.width, 4) if min(px[x, y]) > 238]
    hits.sort(key=lambda p: (p[0] - guess[0]) ** 2 + (p[1] - guess[1]) ** 2)
    near = hits[:60]
    BALL = (sum(p[0] for p in near) / len(near), sum(p[1] for p in near) / len(near)) if near else guess
    print("ball: guessed", [round(v) for v in guess], "found", [round(v) for v in BALL], "from", len(hits), "white points")
PLAY_FRAMES, SNAP_AT, SNAP_TO = 127, 73, 2.6
for j in range(PLAY_FRAMES):
    src = Image.open(os.path.join(OUT, "intro-beat4/play/%05d.jpg" % (j + 6)))
    z = 1 + (SNAP_TO - 1) * min(1, max(0, (j - SNAP_AT) / 4))
    cw, ch = src.width / z, src.height / z
    cx = min(max(BALL[0], cw / 2), src.width - cw / 2) if z > 1 else src.width / 2
    cy = min(max(BALL[1], ch / 2), src.height - ch / 2) if z > 1 else src.height / 2
    src.crop((cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)).resize((W, H), Image.LANCZOS).save(os.path.join(pdir, "%05d.jpg" % j), quality=90, subsampling=2)

# The edit: [kind, source, seconds or frames]
T = {}
def seconds(frames): return frames / FPS
cards["more"] = card(["And so much more."], "card6.png")
Image.new("RGB", (W, H), CREAM).save(os.path.join(work, "cream.png"))
BUILD_FRAMES = 64
plan = [
    # The title sits on a plate over the car setting off, and the same take runs on into the map (owner, 2026-11-28).
    ("title", "intro-beat1/map/%05d.jpg", 36, "title"),
    # The whole pull, then half a second held on the whole country (owner, 2026-11-29: "cuts away too quickly").
    ("map", "intro-beat1/map/%05d.jpg", 100, None),
    # No card for the capital: its words sit on a plate at the foot of the walk in under the arch, so the first joke
    # comes two seconds sooner (owner, 2026-11-29: "the intro scene feels a bit weak").
    ("gate", "intro-beat2/gate/%05d.jpg", 80, "puttington"),
    ("card", cards["nice"], 33, "nice"),
    ("talk", "intro-beat3/shoulder/%05d.jpg", 110, "keeper"),
    ("card", cards["golf"], 36, "golf"),
    ("build", "intro-beat4/build-phone/%05d.jpg" if TALL else "intro-beat4/build/%05d.jpg", BUILD_FRAMES, None),
    ("play", os.path.join(pdir, "%05d.jpg"), PLAY_FRAMES, None),
    ("card", cards["else"], 30, "else"),
    ("seq", os.path.join(mdir, "%05d.jpg"), montage_frames, None),
    ("card", cards["more"], 34, "more"),
    ("sink", "intro-close/sink/%05d.jpg", 70, "sink"),
    ("card", os.path.join(work, "cream.png"), 8, "end"),
]
inputs, filters, labels = [], [], []
at = 0
marks = {}
words = {}
for k, (kind, src, frames, mark) in enumerate(plan):
    if mark: marks[mark] = at / FPS
    if kind in ("card", "title") and mark and mark != "end": words[mark] = [round(at / FPS, 3), round((at + frames) / FPS, 3)]
    if kind == "gate": words[mark] = [round(at / FPS, 3), round((at + GATE_WORDS) / FPS, 3)]
    if kind == "talk": words["enough"] = [round((at + 80) / FPS, 3), round((at + frames) / FPS, 3)]
    if kind == "seq" and src.startswith(mdir):
        for i, (_, label) in enumerate(NAMED): words["label:" + label] = [round((at + i * HELD) / FPS, 3), round((at + (i + 1) * HELD) / FPS, 3)]
    marks[f"{kind}{k}"] = at / FPS
    if kind in ("card", "still"):
        inputs += ["-loop", "1", "-framerate", str(FPS), "-t", str(frames / FPS), "-i", src]
        filters.append(f"[{len(labels)}:v]scale={W}:{H},format=yuv420p,setsar=1[v{k}]")
    elif kind in ("title", "map"):
        # One take: the car setting off under the title (frames 20 to 55), then the whole country as the map draws out.
        inputs += ["-framerate", str(FPS), "-start_number", "20" if kind == "title" else "56", "-i", os.path.join(OUT, src)]
        # Tall: cut in from the top, where the sea's far edge still shows at the end of the pull (owner, 2026-11-28).
        inside = "crop=iw*0.92:ih*0.92:iw*0.04:ih*0.08," if TALL else ""
        over = f"[m{k}];movie={plate_path}:loop=0,setpts=N/{FPS}/TB[p{k}];[m{k}][p{k}]overlay=shortest=1" if kind == "title" else ""
        took = min(frames, 85 if kind == "map" else frames)     # the take has 85 frames of map; the rest is its last frame held
        hold = f"tpad=stop_mode=clone:stop_duration={(frames - took) / FPS}," if frames > took else ""
        filters.append(f"[{len(labels)}:v]trim=end_frame={took},{hold}{inside}scale={W}:{H}:flags=lanczos{over},format=yuv420p,setsar=1[v{k}]")
    elif kind == "gate":
        # In under the arch, from where the walk is under way.
        inputs += ["-framerate", str(FPS), "-start_number", "12", "-i", os.path.join(OUT, src)]
        filters.append(f"[{len(labels)}:v]trim=end_frame={frames},scale={W}:{H}[g{k}];movie={gplate_path}:loop=0,setpts=N/{FPS}/TB[q{k}];"
                       f"[g{k}][q{k}]overlay=shortest=1:enable='lt(n,{GATE_WORDS})',format=yuv420p,setsar=1[v{k}]")
    elif kind == "sink":
        # From the pull to the confetti, then out to the card's own cream before the result sheet comes up.
        inputs += ["-framerate", str(FPS), "-start_number", "30", "-i", os.path.join(OUT, src)]
        # Cut in a little from the top, past the stroke marker and the pause key (playback session, 2026-11-28).
        inside = "crop=iw*0.94:ih*0.94:iw*0.03:ih*0.06" if TALL else "crop=iw*0.9:ih*0.9:iw*0.05:ih*0.1"
        filters.append(f"[{len(labels)}:v]trim=end_frame={frames},{inside},scale={W}:{H}:flags=lanczos,fade=t=out:st={(frames - 12) / FPS}:d={12 / FPS}:color=0xFFF8E6,format=yuv420p,setsar=1[v{k}]")
    elif kind == "seq":
        inputs += ["-framerate", str(FPS), "-i", src if os.path.isabs(src) else os.path.join(OUT, src)]
        filters.append(f"[{len(labels)}:v]trim=end_frame={frames},scale={W}:{H},format=yuv420p,setsar=1[v{k}]")
    elif kind == "talk":
        inputs += ["-framerate", str(FPS), "-i", os.path.join(OUT, src)]
        # The longest shot, and a still one: a slow push toward the keeper and the bubble keeps it alive and brings the
        # line up to a size that reads. Drawn at twice the size first so the push does not shimmer.
        far, cx, cy = (1.18, 0.5, 0.52) if TALL else (1.22, 0.35, 0.48)
        push = (f"scale=iw*2:ih*2:flags=lanczos,zoompan=z='1+{far - 1}*(1-pow(1-on/{frames - 1},2))':x='(iw-iw/zoom)*{cx}':y='(ih-ih/zoom)*{cy}'"
                f":d=1:s={W}x{H}:fps={FPS}")
        filters.append(f"[{len(labels)}:v]trim=end_frame={frames},setpts=PTS-STARTPTS,{push}[t{k}];movie={stamp_path}:loop=0,setpts=N/{FPS}/TB[s{k}];[t{k}][s{k}]overlay=enable='gte(n,80)':shortest=1,format=yuv420p,setsar=1[v{k}]")
        marks["stamp"] = (at + 80) / FPS
    elif kind == "build":
        inputs += ["-framerate", str(FPS), "-i", os.path.join(OUT, src)]
        # Tall: the Workshop as a phone lays it out, whole, from its heading to the foot of the lane.
        cut = "crop=1080:1800:0:0" if TALL else "crop=1380:1380:820:200,scale=1000:1000:flags=lanczos"
        filters.append(f"[{len(labels)}:v]{cut},pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=0xFFF8E6,setpts=PTS/{184 / BUILD_FRAMES},fps={FPS},trim=end_frame={frames},format=yuv420p,setsar=1[v{k}]")
    elif kind == "play":
        inputs += ["-framerate", str(FPS), "-i", src]
        filters.append(f"[{len(labels)}:v]trim=end_frame={frames},format=yuv420p,setsar=1[v{k}]")
        marks["release"] = (at + 40) / FPS
        marks["stuck"] = (at + 72) / FPS
    labels.append(f"[v{k}]")
    at += frames
total = at / FPS
marks["total"] = total

# The sound: the game's loop under everything, stepping aside for a voice (as in the game) and stopping for the joke.
with wave.open(os.path.join(OUT, "intro-audio/loop.wav")) as wv:
    raw = np.frombuffer(wv.readframes(wv.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    if wv.getnchannels() == 2: raw = raw.reshape(-1, 2).mean(axis=1)
    assert wv.getframerate() == SR
music = raw[: int(total * SR)].copy()
gain = np.full(len(music), 1.0)
def dip(a, b, to, ramp=0.12):
    i0, i1 = int(a * SR), min(len(gain), int(b * SR))
    r = int(ramp * SR)
    shape = np.full(max(0, i1 - i0), to)
    if len(shape) > 2 * r:
        shape[:r] = np.linspace(1, to, r)
        shape[-r:] = np.linspace(to, 1, r)
    gain[i0:i1] = np.minimum(gain[i0:i1], shape)
voice = np.zeros(len(music))
def say(name, when, level=1.0):
    data = np.frombuffer(open(os.path.join(OUT, f"intro-audio/{name}.f32"), "rb").read(), dtype=np.float32).astype(np.float64)
    data = resample_poly(data, 147, 160)
    i0 = int(when * SR)
    i1 = min(len(voice), i0 + len(data))
    voice[i0:i1] += data[: i1 - i0] * level
    dip(when - 0.1, when + len(data) / SR + 0.15, 0.5)
say("title", marks["title"] + 0.25)
say("puttington", marks["puttington"] + 0.15)
say("nice", marks["nice"] + 0.12)
say("keeper", marks["keeper"] + 0.2)
say("enough", marks["stamp"] + 0.05)
say("golf", marks["golf"] + 0.12)
say("else", marks["else"] + 0.15)
say("more", marks["more"] + 0.12)
dip(marks["stuck"] + 0.2, marks["else"], 0.0, ramp=0.25)   # the stuck ball sits in silence
# The game's own sound effects (intro-sfx.js), where the film shows their cause: the putt, each knock, the stamp coming
# down, the ball in the cup. Only a little above the music, never loud (owner's rule); none in the silence.
import json as _json
sfx = np.zeros(len(music))
sfx_path = os.path.join(OUT, "intro-audio/sfx.json")
if os.path.exists(sfx_path):
    knocks = _json.load(open(sfx_path))["knocks"]
    floor = np.percentile(np.abs(music * 0.42), 99.5)
    def sound(name, when, level=1.2):
        data = np.frombuffer(open(os.path.join(OUT, f"intro-audio/sfx-{name}.f32"), "rb").read(), dtype=np.float32).astype(np.float64)
        data = resample_poly(data, 147, 160)
        data = data / max(1e-9, np.max(np.abs(data))) * floor * level
        i0 = int(when * SR)
        i1 = min(len(sfx), i0 + len(data))
        if i1 > i0: sfx[i0:i1] += data[: i1 - i0]
    sound("putt", marks["release"])
    for knock in knocks:
        when = marks["release"] + knock["tick"] / 60
        if when < marks["stuck"]: sound(knock["what"] if knock["what"] in ("flamingo", "gnome") else "wall", when)
    sound("stamp", marks["stamp"])
    sound("putt-soft", marks["sink"] + 6 / FPS)      # the closing stroke leaves the putter about frame 36 of its shot
    sound("holein", marks["sink"] + 29 / FPS, 0.85)      # and drops at frame 59
    # Knocks that land together must not add up to a loud one: the effects as a whole are held to that same ceiling.
    ceiling = floor * 1.25
    sfx = ceiling * np.tanh(sfx / ceiling)
fade = int(0.8 * SR)
gain[-fade:] *= np.linspace(1, 0, fade)
mix = music * gain * 0.42 + voice * 0.55
peak = np.max(np.abs(mix))   # the level is set before the effects go in, so they change nothing else
mix = mix + sfx
mix = mix / peak * 0.7
wav = os.path.join(work, "mix.wav")
with wave.open(wav, "w") as wv:
    wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR)
    wv.writeframes((mix * 32767).astype(np.int16).tobytes())

final = os.path.join(OUT, ("first-time-tall.mp4" if TALL else "first-time-wide.mp4") if CLEAN else "intro-rough.mp4")
graph = ";".join(filters) + ";" + "".join(labels) + (f"concat=n={len(labels)}:v=1[vv];[vv]scale={"720:1280" if TALL else "1280:720"}:flags=lanczos[v]" if CLEAN else f"concat=n={len(labels)}:v=1[v]")
cmd = ["ffmpeg", "-y", "-loglevel", "error", *inputs, "-i", wav, "-filter_complex", graph, "-map", "[v]", "-map", f"{len(labels)}:a",
       "-r", str(FPS), "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-movflags", "+faststart", "-t", str(total), final]
if CLEAN:
    # Sized to the game's limit: 1280x720, the picture at about 610 kbit/s and the sound at 96, under 3 MB for half a minute.
    cmd = cmd[: cmd.index("-map")] + ["-map", "[v]", "-map", f"{len(labels)}:a", "-r", str(FPS), "-c:v", "libx264", "-b:v", "610k", "-maxrate", "950k", "-bufsize", "1900k",
          "-preset", "slow", "-profile:v", "high", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-movflags", "+faststart", "-t", str(total), final]
subprocess.run(cmd, check=True)
json.dump({"total": round(total, 3), "fps": FPS, "words": words}, open(os.path.join(OUT, "first-time-marks.json" if CLEAN else os.path.join(work, "marks-words.json")), "w"), indent=2)
json.dump(marks, open(os.path.join(work, "marks.json"), "w"), indent=2)
print("total", round(total, 2), "s;", {k: round(v, 2) for k, v in marks.items() if not k[-1].isdigit()})
