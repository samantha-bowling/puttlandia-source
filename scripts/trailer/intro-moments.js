// Stills of many different moments for the first-time intro's fast cuts (owner, 2026-11-27: "a bunch of different
// moments ... show the breadth of the game"). Writes out/intro-moments/<name>.jpg.
//   node scripts/trailer/intro-moments.js a|b
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
// [name, path, settle, hide the HUD]
const SETS = {
  a: [
    ["district-dairy", "/district/lunar-dairy", 12000, true],
    ["district-atoll", "/district/pink-beak-atoll", 12000, true],
    ["home", "/home", 9000, true],
  ],
  b: [
    ["gazette", "/town?at=gazette&open=1", 9000, false],
    ["post", "/town?at=post&open=1", 9000, false],
  ],
};
// Set c: the Gazette and the Post Office drawn fine enough for a close-up (three times the pixels on a computer; a
// phone's own layout in a tall frame). Stills only.
SETS.c = [["gazette-close", "/town?at=gazette&open=1", 9000, false], ["post-close", "/town?at=post&open=1", 9000, false]];
const close = process.argv[2] === "c";
const tallFrame = /^(\d+)x(\d+)$/.test(process.env.TRAILER_SIZE || "") && Number(RegExp.$2) > Number(RegExp.$1);
const rig = await openRig(close ? (tallFrame ? { now: FILM_DAY, scale: 3 } : { now: FILM_DAY, density: 3 }) : { now: FILM_DAY });
const { page } = rig;
const folder = join(OUT, "intro-moments");
mkdirSync(folder, { recursive: true });
try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  await seedMinistry(page);
  for (const [name, path, settle, clean] of SETS[process.argv[2] || "a"]) {
    try {
      await rig.small(true);
      await rig.goto(`${path}${path.includes("?") ? "&" : "?"}${ON}`);
      await rig.until("canvas, main, h1", { settle });
      await rig.small(false);
      await rig.hud(!clean);
      await rig.until(() => true, { settle: 1200 });
      await rig.syncAnimations(true);
      await page.screenshot({ path: join(folder, `${name}.jpg`), type: "jpeg", quality: 90 });
      // And a moment of it moving, for the fast cuts.
      if (!close) await rig.film(join(OUT, "intro-clips", name), 14);
      console.log("still:", name, "::", await page.evaluate(() => document.body.innerText.slice(0, 90).replace(/\n+/g, " | ")));
    } catch (error) {
      console.log("failed:", name, error.message.slice(0, 120));
    }
  }
} finally {
  await rig.close();
}
