// The first-time intro's spoken lines, rendered by the game's own voice (babble.js and voice-synth.js) exactly as the
// game renders a line: offline, at 48 kHz, levelled. Writes out/intro-audio/<name>.f32 (mono float32) and lines.json.
//   node scripts/trailer/intro-voices.js
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { FILM_DAY } from "./cast.js";
import { OUT, openRig } from "./rig.js";

// The cards are hummed by the student (owner, 2026-11-27); the Garage keeper says her own line.
const LINES = [
  ["title", "walker:student", "Welcome to Puttlandia."],
  ["puttington", "walker:student", "This is Puttington, capital of Puttlandia."],
  ["nice", "walker:student", "People are nice."],
  ["keeper", "keeper:garage", "Do not lean on the cars. They have had a long week."],
  ["enough", "walker:student", "Enough."],
  ["golf", "walker:student", "The golf? Also nice."],
  ["else", "walker:student", "Everything else?"],
  ["rpg", "walker:student", "There is also a whole RPG."],
  ["more", "walker:student", "And so much more."],
  ["find", "walker:student", "Let's find out."],
  ["start", "walker:student", "Let's get started."],
];
const rig = await openRig({ now: FILM_DAY, fakeClock: false });
const folder = join(OUT, "intro-audio");
mkdirSync(folder, { recursive: true });
try {
  await rig.goto("/terms");
  const made = await rig.page.evaluate(async (lines) => {
    const { scheduleLine, feelingOf } = await import("/src/lib/babble.js");
    const { buildVoice, levelled } = await import("/src/lib/voice-synth.js");
    const { voiceFor } = await import("/src/lib/voices.js");
    const out = [];
    for (const [name, who, text] of lines) {
      const voice = voiceFor(who);
      const schedule = scheduleLine(text, voice, { feeling: feelingOf(text) });
      const rate = 48000;
      const offline = new OfflineAudioContext(1, rate * 5, rate);
      const { end } = buildVoice(offline, offline.destination, { schedule, voice }, 0.01);
      const rendered = await offline.startRendering();
      const level = levelled(rendered) || rendered;
      const data = level.getChannelData(0).slice(0, Math.ceil((end + 0.25) * rate));
      let binary = "";
      const bytes = new Uint8Array(data.buffer);
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      out.push({ name, who, text, seconds: Number((data.length / rate).toFixed(2)), temperament: voice.temperament ?? null, base64: btoa(binary) });
    }
    return out;
  }, LINES);
  for (const line of made) {
    writeFileSync(join(folder, `${line.name}.f32`), Buffer.from(line.base64, "base64"));
    delete line.base64;
    console.log("voice:", JSON.stringify(line));
  }
  writeFileSync(join(folder, "lines.json"), JSON.stringify(made, null, 2));
} finally {
  await rig.close();
}
