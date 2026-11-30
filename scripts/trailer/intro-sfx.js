// The first-time intro's sound effects: the game's own (src/lib/sound.js), each rendered offline at 48 kHz exactly as
// the game makes it, and the planned putt played again in the game's physics for the moment of each knock.
// Writes out/intro-audio/sfx-<name>.f32 (mono float32) and sfx.json.
//   node scripts/trailer/intro-sfx.js
import { join } from "node:path";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { FILM_DAY } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const plan = JSON.parse(readFileSync(join(OUT, "intro-beat4-plan.json"), "utf8"));
const rig = await openRig({ now: FILM_DAY, fakeClock: false });
const folder = join(OUT, "intro-audio");
mkdirSync(folder, { recursive: true });
try {
  await rig.goto("/terms");
  const made = await rig.page.evaluate(async (plan) => {
    const { soundFX } = await import("/src/lib/sound.js");
    const rate = 48000;
    const render = async (name, play, seconds = 1) => {
      const offline = new OfflineAudioContext(1, rate * seconds, rate);
      soundFX.ctx = offline;
      soundFX.muted = false;
      soundFX.warmHoleMusic = () => {};
      play(soundFX);
      const data = (await offline.startRendering()).getChannelData(0);
      let binary = "";
      const bytes = new Uint8Array(data.buffer);
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v));
      return { name, peak: Number(peak.toFixed(3)), base64: btoa(binary) };
    };
    const sounds = [
      await render("putt", (s) => s.playPutt(1)),
      await render("putt-soft", (s) => s.playPutt(0.5)),
      await render("flamingo", (s) => s.playBounce("flamingo")),
      await render("gnome", (s) => s.playBounce("gnome")),
      await render("wall", (s) => s.playBounce("wall")),
      await render("holein", (s) => s.playHoleIn(true)),
      await render("stamp", (s) => s.playPaper("stamp")),
    ];
    // The planned putt, again: which tick each thing is knocked on (60 ticks a second).
    const { draftToHole } = await import("/src/lib/holes.js");
    const { PHYS, createWorld, stepWorld, puttWorld } = await import("/src/game/physics.js");
    const hole = draftToHole({ title: "", par: 3, themeId: "candyland-duchy", obstacles: plan.obstacles });
    const world = createWorld(hole);
    const angle = (plan.deg * Math.PI) / 180;
    const speed = plan.power * PHYS.maxPuttSpeed;
    puttWorld(world, Math.sin(angle) * speed, Math.cos(angle) * speed);
    const knocks = [];
    let last = -99;
    let ticks = 0;
    for (; ticks < 2400 && world.moving; ticks++) {
      for (const event of stepWorld(world)) {
        if (event.type === "hit" || event.type === "wall") {
          const what = event.type === "wall" ? "wall" : event.obstacle?.type;
          if (ticks - last > 12 || knocks.at(-1)?.what !== what) knocks.push({ tick: ticks, what, id: event.obstacle?.id ?? null });
          last = ticks;
        }
      }
    }
    return { sounds, knocks, ticks };
  }, plan);
  for (const sound of made.sounds) {
    writeFileSync(join(folder, `sfx-${sound.name}.f32`), Buffer.from(sound.base64, "base64"));
    delete sound.base64;
    console.log("sound:", JSON.stringify(sound));
  }
  console.log("knocks:", JSON.stringify(made.knocks), "ticks:", made.ticks);
  writeFileSync(join(folder, "sfx.json"), JSON.stringify({ sounds: made.sounds, knocks: made.knocks, ticks: made.ticks }, null, 2));
} finally {
  await rig.close();
}
