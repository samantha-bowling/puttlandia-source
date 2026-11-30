// The edit: the filmed beats joined into the trailer (the cut is the project doc "trailer.md"), with the title cards
// laid over them and the sound mixed under. Nothing is filmed here: every picture is a frame a beat script saved.
//
//   node scripts/trailer/titles.js     the cards, first
//   node scripts/trailer/cut.js        out/cut/NN-name.mp4, one per beat; out/cut/timeline.json; out/puttlandia-trailer.mp4
//   node scripts/trailer/cut.js 6 9    only the sixth and ninth beats again, then the join (the others are kept)
//   node scripts/trailer/cut.js still  no files: one still per beat with its cards, out/cut/stills.jpg
//
// How it is put together. Every scene change falls on a beat of the music (GRID), the larger ones on a bar. A beat is
// rendered once, with its cards, to a file of its own at a quality well above the trailer's; where two beats meet in
// a dissolve or a flash, each file carries a few frames past the meeting point (its handles) for the other to mix
// with. The join then mixes or cuts the files in one pass and encodes the trailer, with the sound mix.py renders
// from the timeline this writes.
import { execFileSync } from "node:child_process";
import { existsSync, linkSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { FPS, OUT, frameCount, note } from "./rig.js";
import { CARDS, cardFile } from "./titles.js";

const CUT = join(OUT, "cut");
const NAME = "puttlandia-trailer";
const frame = (folder, index) => join(OUT, folder, `${String(index).padStart(5, "0")}.jpg`);

// One beat of the bed (scripts/music/putt-lofi.py at 78 to the minute), in seconds, and the trailer's frame a count of
// beats falls on.
const GRID = 60 / 78;
const onBeat = (beats) => Math.round(beats * GRID * FPS);

// The catch, 111 frames: the wait and "Strike!" from the fishing screen's own camera, behind the citizen, then the
// landed fish from the side, where it can be seen (it hangs over the water in front of them, hidden by their back
// from behind; owner, 2026-11-17).
// From the far side (`catch far`), where the townsperson who walks over after a catch stands behind the citizen
// and not in front: the picture runs live for its whole length.
const CATCH_SIDE = ["beat9-catch-far", 2, 77];
const CATCH = [["beat9-fishing", 291, 34], CATCH_SIDE];

// A beat is its parts in order, the cards over it and the sounds the game makes in it.
//   until: the count of the music's beats at which it gives way to the next (the middle of a dissolve).
//   enter: how it arrives: nothing (a cut), ["mix", frames] (a dissolve) or ["flash", frames] (through white).
//   part:  [folder, first frame, frames, more]. The parts hold the beat's handles too: half the frames of the
//          transition it enters by before its first beat, half of the next one's after its last. In `more`:
//          `hold` freezes the last frame for that many more, pushing in on a point of it ([x, y] as fractions of the
//          frame, and how far); `mix` dissolves this part in over that many frames of the one before.
//   card:  [card, part of it, in, out, fade] in seconds from the beat's own start (after its lead handle). No `out`:
//          it stays to the end. `fade` is how long it takes to arrive (0.2 s unless given).
//   sound: [what, part number, frame of that part's own film, more]. mix.py knows each `what`.
//
// The order is the owner's (her notes on the cuts, 2026-11-17 and 18): the island and the wordmark, an ace and its
// front page, the map drawing out, the capital, a championship, the Workshop, the Ministry layer, the end card. So are the transitions: light ones between chapters, cuts where the energy is.

const BEATS = [
  { name: "wordmark", until: 6, parts: [["beat2", 6, 144]], cards: [["intro", "word", 0.9, undefined, 0.7], ["intro", "line", 1.8, undefined, 0.5]], sounds: [["bed", 0, 6, 2.2]] },
  {
    name: "ace",
    until: 14,
    enter: ["mix", 12],
    // The result sheet starts to rise at frame 184, so the stamp is held on its last clear frame.
    parts: [["beat6-ministry", 0, 184, { hold: 11, toward: [0.5, 0.185], zoom: 0.08 }]],
    cards: [["conquer", "word", 0.3, 2.5]],
    // The music is back in full as the paper comes up.
    sounds: [["putt", 0, 15, 0.875], ["ace", 0, 68, { pop: 85, cheer: 103, stamp: 168, back: 191 }]],
  },
  // The paper arrives through a flash, as if the picture had just been taken. It does not move, so after a moment it
  // is held and the edit pushes in on the headline and the picture.
  { name: "gazette", until: 18, enter: ["flash", 8], parts: [["gazette", 0, 16, { hold: 86, toward: [0.5, 0.42], zoom: 0.22 }]], cards: [["paper", "word", 0.5, 2.85]] },
  // The zoom drawn out over nine seconds of film (owner, 2026-11-17: slower), to the whole country at rest.
  { name: "map", until: 27, enter: ["mix", 12], parts: [["beat9-map", 34, 220]], cards: [["map", "line", 0.7, 6.3]] },
  { name: "capital", until: 33, enter: ["mix", 12], parts: [["beat9-heels", 0, 145]], cards: [["capital", "word", 0.4, 4.2], ["capital", "line", 1.0, 4.2]] },
  { name: "championship", until: 39, parts: [["beat7", 20, 138]], cards: [["crown", "word", 0.3, 4.3], ["crown", "line", 0.9, 4.3]], sounds: [["herald", 0, 26]] },
  {
    name: "workshop",
    until: 46,
    // The test play runs on to the citizen at the cup, and off before its result sheet.
    parts: [["beat8a", 42, 66], ["beat8b", 8, 103]],
    cards: [["build", "word", 0.3, 5.0], ["build", "line", 0.9, 5.0]],
    sounds: [["putt", 1, 12, 0.8], ["boost", 1, 16], ["cup", 1, 44], ["cheer", 1, 58, 1.6]],
  },
  {
    name: "ministry",
    until: 68,
    enter: ["mix", 14],
    // Twenty-two beats of the music, so each picture can be taken in and each card read (owner, 2026-11-18: it was
    // fifteen, and "the text disappears too quickly"). The bench from the citizen sitting down (6 beats); two
    // stretches of the one road shot, the town's outskirts and the open country (3 and 3.5: between them a hole's
    // marker swings across the lens and a road sign fills the frame, so they meet in a dissolve); the conversation
    // (5); the catch (4.5). The cards keep their own time: two of them run on across a change of picture.
    parts: [["beat9-bench", 48, 149], ["beat9-road", 0, 77, { mix: 8 }], ["beat9-road", 153, 85, { mix: 8 }], ["beat9-talk", 60, 115], ...CATCH],
    cards: [
      // The first card is held a beat of the music longer before the next (owner, 2026-11-18).
      ["stay", "word", 0.3, 3.5],
      ["stay", "line", 0.9, 3.5],
      ["discover", "word", 3.8, 6.7],
      ["roads", "word", 6.95, 9.45],
      ["locals", "word", 9.8, 13.3],
      ["locals", "line", 9.8, 13.3],
      ["fishing", "word", 13.65, 16.75],
    ],
    // The sounds the game makes in these scenes, and no others: a page for the reply chosen in the conversation
    // (src/rpg/conversation/session.js), and at the bank the gloop of the pull, the splash of the strike and the
    // pencil that logs the catch (src/rpg/ui/Fishing.jsx). The bench, the duck and the car are silent in the game.
    sounds: [["page", 3, 75], ["gloop", 4, 315], ["splash", 4, 325], ["pencil", 4, 332]],
  },
  {
    name: "end",
    until: 77,
    enter: ["mix", 14],
    parts: [["beat10", 0, 215]],
    // The wordmark, then the tagline in its two halves, then everything else at once (owner, 2026-11-17), with
    // time between them (owner, 2026-11-18).
    cards: [["end", "word", 0.4, undefined, 0.5], ["end", "come", 1.2, undefined, 0.6], ["end", "stay", 2.2, undefined, 0.6], ["end", "lines", 3.4, undefined, 0.5], ["end", "url", 3.4, undefined, 0.5], ["end", "credits", 3.4, undefined, 0.5]],
    sounds: [["close", 0, 7 + 126]],
  },
];

// A beat's handles, and how long its file is: the frames before its first beat (half of the transition it enters
// by), its own, and the frames after its last (half of the next beat's transition).
const lead = (index) => (BEATS[index].enter?.[1] || 0) / 2;
const tail = (index) => (BEATS[index + 1]?.enter?.[1] || 0) / 2;
const own = (index) => onBeat(BEATS[index].until) - (index ? onBeat(BEATS[index - 1].until) : 0);
const fileFrames = (index) => lead(index) + own(index) + tail(index);
// What a beat's parts come to: every frame, every held frame, less the frames two parts share in a dissolve.
const partFrames = (beat) => beat.parts.reduce((sum, [, , count, more]) => sum + count + (more?.hold || 0) - (more?.mix || 0), 0);

const HD = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
const ENCODE = ["-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", String(FPS), ...HD];
const FROM_JPEG = "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv";
const TO_709 = "scale=in_range=pc:out_color_matrix=bt709:out_range=tv";
// How far below its place a card starts, in pixels.
const RISE = 18;
const run = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: ["ignore", "inherit", "inherit"] });

// A beat filmed before the rig kept its frames: they are taken back out of its file.
function framesOf(folder) {
  if (frameCount(join(OUT, folder))) return;
  const file = join(OUT, `${folder}.mp4`);
  if (!existsSync(file)) throw new Error(`cut: no frames and no file for ${folder}. Film it first.`);
  mkdirSync(join(OUT, folder), { recursive: true });
  run(["-i", file, "-q:v", "1", "-start_number", "0", join(OUT, folder, "%05d.jpg")]);
}

// The beat's frames, in order, in one folder: links to the filmed frames, and new pictures where the edit makes them
// (a held frame pushed in on, two parts dissolving).
function gather(index, folder) {
  const beat = BEATS[index];
  if (partFrames(beat) !== fileFrames(index)) throw new Error(`cut: ${beat.name} has ${partFrames(beat)} frames in its parts and needs ${fileFrames(index)} (${lead(index)} + ${own(index)} + ${tail(index)})`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const slot = (n) => join(folder, `${String(n).padStart(5, "0")}.jpg`);
  const sources = [];
  const blends = [];
  let at = 0;
  for (const [from, first, count, more] of beat.parts) {
    framesOf(from);
    const mix = more?.mix || 0;
    for (let i = 0; i < count; i++) {
      const source = frame(from, first + i);
      if (!existsSync(source)) throw new Error(`cut: ${from} has no frame ${first + i}`);
      if (i < mix) {
        // Over the last frames of the part before, more of this one each frame.
        const n = at - mix + i;
        blends.push({ under: sources[n], over: source, out: slot(n), share: (i + 1) / (mix + 1) });
        continue;
      }
      sources[at] = source;
      linkSync(source, slot(at++));
    }
    if (more?.hold) {
      const [x, y] = more.toward;
      // Drawn at twice the size and brought back down, so the push moves by less than a pixel a frame.
      run(["-i", frame(from, first + count - 1), "-vf", `scale=3840:2160,zoompan=z='1+${more.zoom}*on/${more.hold}':x='(iw-iw/zoom)*${x}':y='(ih-ih/zoom)*${y}':d=${more.hold + 1}:s=1920x1080:fps=${FPS}`, "-frames:v", String(more.hold), "-q:v", "1", "-start_number", "0", join(folder, "hold-%05d.jpg")]);
      for (let i = 0; i < more.hold; i++) {
        const held = join(folder, `hold-${String(i).padStart(5, "0")}.jpg`);
        sources[at] = held;
        execFileSync("mv", [held, slot(at++)]);
      }
    }
  }
  // Blended frames are saved with the filmed frames' own chroma sampling (4:2:0). With any other, ffmpeg sees the
  // picture's format change part-way through a beat and starts its filters again, and every card after that is lost.
  if (blends.length) {
    for (const blend of blends) rmSync(blend.out);
    execFileSync("python3", ["-c", "import json,sys\nfrom PIL import Image\nfor b in json.load(sys.stdin):\n    Image.blend(Image.open(b['under']).convert('RGB'), Image.open(b['over']).convert('RGB'), b['share']).save(b['out'], quality=95, subsampling=2)"], { input: JSON.stringify(blends) });
  }
  return at;
}

// One beat: its frames with its cards faded in and out over them.
function render(index) {
  const beat = BEATS[index];
  const tag = `${String(index + 1).padStart(2, "0")}-${beat.name}`;
  const folder = join(CUT, tag);
  const frames = gather(index, folder);
  const seconds = frames / FPS;
  const early = lead(index) / FPS;
  const cards = beat.cards || [];
  const inputs = ["-framerate", String(FPS), "-i", join(folder, "%05d.jpg")];
  // The filmed frames are JPEGs (full range, the BT.601 matrix). The trailer is HD video, which players read as
  // BT.709 and video range, so the picture is converted and the file says which it is: the game's colours stay the
  // game's on YouTube.
  const steps = [`[0:v]${FROM_JPEG},format=yuv420p[base]`];
  let last = "base";
  cards.forEach(([card, part, from, to, fade = 0.2], i) => {
    if (!CARDS[card] || !existsSync(cardFile(card, part))) throw new Error(`cut: no card ${card} ${part}`);
    inputs.push("-framerate", String(FPS), "-i", cardFile(card, part));
    const fadeOut = to === undefined ? "" : `,fade=t=out:st=${(early + to - 0.15).toFixed(3)}:d=0.15:alpha=1`;
    const arrives = (early + from).toFixed(3);
    steps.push(`[${i + 1}:v]format=rgba,loop=-1:1,trim=duration=${(seconds + 1).toFixed(4)},fade=t=in:st=${arrives}:d=${fade}:alpha=1${fadeOut},${TO_709},format=yuva420p[c${i}]`);
    // It eases in as it fades: it starts a little low and settles, quickly at first.
    steps.push(`[${last}][c${i}]overlay=x=0:y='${RISE}*pow(max(0\\,1-(t-${arrives})/${(fade + 0.15).toFixed(3)})\\,2)'[v${i}]`);
    last = `v${i}`;
  });
  const part = join(CUT, `${tag}.part.mp4`);
  const filter = ["-filter_complex", steps.join(";"), "-map", `[${last}]`];
  if (process.env.CUT_SHOW) console.log(steps.join(";\n"));
  run([...inputs, ...filter, "-frames:v", String(frames), ...ENCODE, part]);
  execFileSync("mv", [part, join(CUT, `${tag}.mp4`)]);
  return tag;
}

// Where every beat starts and every sound falls, in seconds of the trailer, for mix.py.
function timeline() {
  const beats = [];
  const sounds = [];
  BEATS.forEach((beat, index) => {
    const start = index ? onBeat(BEATS[index - 1].until) : 0;
    const starts = [];
    let frames = -lead(index);
    for (const [, first, count, more] of beat.parts) {
      frames -= more?.mix || 0;
      starts.push({ at: (start + frames) / FPS, first });
      frames += count + (more?.hold || 0);
    }
    for (const [what, part, filmed, more] of beat.sounds || []) {
      const when = (frame_) => Number((starts[part].at + (frame_ - starts[part].first) / FPS).toFixed(4));
      const also = more && typeof more === "object" ? Object.fromEntries(Object.entries(more).map(([key, value]) => [key, when(value)])) : { amount: more };
      sounds.push({ what, at: when(filmed), ...also });
    }
    beats.push({ name: beat.name, at: Number((start / FPS).toFixed(4)), seconds: Number((own(index) / FPS).toFixed(4)), enter: beat.enter || ["cut", 0] });
  });
  return { fps: FPS, seconds: Number((onBeat(BEATS.at(-1).until) / FPS).toFixed(4)), beats, sounds };
}

// One still per beat, with every card it has shown at once, to look at before a render.
function stills() {
  mkdirSync(CUT, { recursive: true });
  const files = [];
  BEATS.forEach((beat, index) => {
    const folder = join(CUT, `${String(index + 1).padStart(2, "0")}-${beat.name}`);
    const frames = gather(index, folder);
    const cards = beat.cards || [];
    // The frame where the last card has just arrived, or the middle of a beat with none.
    const wanted = cards.length ? Math.min(own(index) - 1, Math.round((Math.max(...cards.map(([, , from]) => from)) + 0.5) * FPS)) : Math.floor(own(index) / 2);
    const picked = join(folder, `${String(Math.min(frames - 1, lead(index) + wanted)).padStart(5, "0")}.jpg`);
    const shown = cards.filter(([, , from, to]) => from * FPS <= wanted && (to === undefined || to * FPS > wanted));
    const inputs = ["-i", picked, ...shown.flatMap(([card, part]) => ["-i", cardFile(card, part)])];
    const steps = shown.map((_, i) => `[${i ? `v${i - 1}` : "0:v"}][${i + 1}:v]overlay[v${i}]`);
    const file = join(CUT, `still-${index + 1}.jpg`);
    run([...inputs, ...(steps.length ? ["-filter_complex", steps.join(";"), "-map", `[v${shown.length - 1}]`] : []), "-frames:v", "1", "-q:v", "2", file]);
    files.push(file);
  });
  const layout = files.map((_, i) => `${(i % 2) * 960}_${Math.floor(i / 2) * 540}`).join("|");
  run([...files.flatMap((file) => ["-i", file]), "-filter_complex", `${files.map((_, i) => `[${i}:v]scale=960:540[s${i}]`).join(";")};${files.map((_, i) => `[s${i}]`).join("")}xstack=inputs=${files.length}:layout=${layout}[out]`, "-map", "[out]", "-frames:v", "1", "-q:v", "3", join(CUT, "stills.jpg")]);
  console.log(`cut: ${join(CUT, "stills.jpg")}`);
}

// The join: the beats' files cut or mixed into one picture, up from black at the start, encoded once with the sound.
function joined(tags, sound, file) {
  const steps = tags.map((_, i) => `[${i}:v]settb=AVTB,fps=${FPS},format=yuv420p[b${i}]`);
  let last = "b0";
  let frames = fileFrames(0);
  for (let i = 1; i < tags.length; i++) {
    const [kind, span] = BEATS[i].enter || ["cut", 0];
    if (kind === "cut") steps.push(`[${last}][b${i}]concat=n=2:v=1:a=0,settb=AVTB,fps=${FPS}[j${i}]`);
    else steps.push(`[${last}][b${i}]xfade=transition=${kind === "flash" ? "fadewhite" : "fade"}:duration=${(span / FPS).toFixed(4)}:offset=${((frames - span) / FPS).toFixed(4)}[j${i}]`);
    frames += fileFrames(i) - span;
    last = `j${i}`;
  }
  steps.push(`[${last}]fade=t=in:st=0:d=0.4[picture]`);
  const part = file.replace(/\.mp4$/, ".part.mp4");
  run([...tags.flatMap((tag) => ["-i", join(CUT, `${tag}.mp4`)]), "-i", sound, "-filter_complex", steps.join(";"), "-map", "[picture]", "-map", `${tags.length}:a`, "-frames:v", String(frames), "-c:v", "libx264", "-crf", "15", "-preset", "slow", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", String(FPS), ...HD, "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", part]);
  execFileSync("mv", [part, file]);
  return frames;
}

// The mix at the loudness YouTube plays at (-14 LUFS). It is turned up by one even gain and its few tall peaks (the
// fanfare, the chimes) are held under -2.5 dB by a limiter (the AAC encode puts about a decibel back), so the balance of the music against the celebration stays
// as mixed. Measured, set, and measured again; a second, smaller gain makes up what the limiter took.
function loud(mix, file) {
  const measure = (wav) => {
    const said = String(execFileSync("sh", ["-c", `ffmpeg -hide_banner -nostats -i "${wav}" -af ebur128=peak=true -f null - 2>&1 | tail -12`]));
    return { lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(said)?.[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(said)?.[1]) };
  };
  const before = measure(mix);
  // The mix is one channel; played from two it is 3 LU louder, so that much less gain is wanted. It is made two
  // channels here, by hand, because ffmpeg's own way of doing it takes 3 dB off each.
  let gain = -14 - (before.lufs + 3);
  let after = before;
  for (let pass = 0; pass < 3; pass++) {
    run(["-i", mix, "-af", `aresample=48000,pan=stereo|c0=c0|c1=c0,volume=${gain.toFixed(2)}dB,alimiter=limit=0.75:level=false:attack=3:release=60`, file]);
    after = measure(file);
    if (Math.abs(-14 - after.lufs) < 0.3) break;
    gain += -14 - after.lufs;
  }
  return { before, after, gain: Number(gain.toFixed(2)) };
}

function main() {
  const asked = process.argv.slice(2);
  if (asked[0] === "still") return stills();
  mkdirSync(CUT, { recursive: true });
  const only = asked.map(Number).filter(Boolean);
  const tags = BEATS.map((beat, index) => {
    const tag = `${String(index + 1).padStart(2, "0")}-${beat.name}`;
    if (only.length && !only.includes(index + 1) && existsSync(join(CUT, `${tag}.mp4`))) return tag;
    console.log(`cut: beat ${index + 1}, ${beat.name}, ${(own(index) / FPS).toFixed(2)} s`);
    return render(index);
  });
  const times = timeline();
  note(join(CUT, "timeline.json"), times);
  const sound = join(CUT, "mix.wav");
  execFileSync("python3", [join(import.meta.dirname, "mix.py"), join(CUT, "timeline.json"), join(OUT, "audio", "loop.wav"), sound], { stdio: "inherit" });
  const level = join(CUT, "mix-loud.wav");
  const heard = loud(sound, level);
  console.log(`cut: the mix measured ${heard.before.lufs} LUFS (peak ${heard.before.peak} dB); turned up ${heard.gain} dB to ${heard.after.lufs} LUFS (peak ${heard.after.peak} dB)`);
  times.loudness = heard;
  note(join(CUT, "timeline.json"), times);
  const frames = joined(tags, level, join(OUT, `${NAME}.mp4`));
  // The thumbnail: the wordmark and its line over the island, just before the first dissolve.
  run(["-ss", "4.1", "-i", join(OUT, `${NAME}.mp4`), "-frames:v", "1", "-vf", "scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc", "-q:v", "1", join(OUT, `${NAME}-thumbnail.jpg`)]);
  for (const each of readdirSync(CUT)) if (each.endsWith(".part.mp4")) rmSync(join(CUT, each));
  console.log(`cut: ${frames} frames, ${times.seconds} s, ${join(OUT, `${NAME}.mp4`)}`);
}

main();
