// The first-time intro's second and third beats, rough (2026-11-27).
//   node scripts/trailer/intro-beats23.js town   Puttington in three locked shots: out/intro-beat2/{above,front,side}
//   node scripts/trailer/intro-beats23.js talk   the Garage keeper's hello in the two-shot: out/intro-beat3/talk
import { join } from "node:path";
import { rmSync, writeFileSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const mode = process.argv[2] || "town";
const rig = await openRig({ now: FILM_DAY });
const { page } = rig;
const folder = join(OUT, mode === "town" ? "intro-beat2" : "intro-beat3");
rmSync(folder, { recursive: true, force: true });
const notes = { mode };

try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  await seedMinistry(page);
  await rig.small(true);
  await rig.goto(`/town?${ON}`);
  await rig.until('[data-testid="three-town-mount"] canvas', { settle: 12000 });
  if (!(await rig.engine('[data-testid="three-town-mount"]', ["walkTo", "talkTo"]))) throw new Error("no town engine handle");
  await page.evaluate(() => window.__trailerEngine.setCue?.(null));
  await rig.small(false);
  await rig.until(() => true, { settle: 800 });

  if (mode === "town") {
    notes.people = await page.evaluate(() => window.__trailerEngine.getState().people.map((p) => p.key));
    await rig.hud(false);
    await rig.until(() => true, { settle: 300 });
    // The game's own view from the rooftops: nothing moves but the town.
    await rig.film(join(folder, "above"), 50);
    // Front-on and level, from due south of the citizen, who stands still.
    await rig.track({ east: 0, up: 2.2, south: 10 });
    await rig.film(join(folder, "front"), 60);
    // In profile, from the east: the square crossing the frame.
    await rig.track({ east: 13, up: 2.0, south: 0 });
    await rig.film(join(folder, "side"), 50);
  }

  if (mode === "talk") {
    await page.evaluate(() => window.__trailerEngine.talkTo("keeper:garage"));
    await rig.until(() => true, { settle: 900 });
    if (!(await page.$('[data-testid="chat-key"]'))) throw new Error("no Chat key at the Garage keeper's bubble");
    await page.click('[data-testid="chat-key"]');
    // Filmed from the tap: the walk over, the camera coming round, the line typing. The edit takes what it wants.
    let opened = null;
    let arrived = null;
    await rig.film(join(folder, "talk"), 300, async (i) => {
      if (i % 3) return;
      const seen = await page.evaluate(() => ({ moving: window.__trailerEngine.getState().moving, text: document.querySelector('[data-testid="conversation"]')?.innerText.length || 0 }));
      if (arrived === null && i > 6 && !seen.moving) arrived = i;
      if (opened === null && seen.text > 0) opened = i;
    });
    notes.arrived = arrived;
    notes.opened = opened;
    notes.text = await page.evaluate(() => document.querySelector('[data-testid="conversation"]')?.innerText.replace(/\n+/g, " | ").slice(0, 300));
  }
  if (rig.errors.length) notes.errors = rig.errors.slice(0, 3);
} finally {
  writeFileSync(join(OUT, `intro-beats23-${mode}.json`), JSON.stringify(notes, null, 2));
  console.log("notes:", JSON.stringify(notes).slice(0, 900));
  await rig.close();
}
