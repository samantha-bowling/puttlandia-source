// A postcard made in the game's own photo mode in Puttington (owner, 2026-11-29: "another option to show a postcard
// instead of the post office"): the camera key, the shutter, and the finished card as the game shows it.
// Writes out/intro-moments/postcard-frame.jpg (the view being framed) and postcard-card.jpg (the card made).
//   node scripts/trailer/intro-postcard.js
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const tall = /^(\d+)x(\d+)$/.test(process.env.TRAILER_SIZE || "") && Number(RegExp.$2) > Number(RegExp.$1);
const rig = await openRig(tall ? { now: FILM_DAY, scale: 3 } : { now: FILM_DAY, density: 2 });
const { page } = rig;
const folder = join(OUT, "intro-moments");
mkdirSync(folder, { recursive: true });
try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  await seedMinistry(page);
  await rig.small(true);
  await rig.goto(`/town?${ON}`);
  await rig.until("canvas, main, h1", { settle: 9000 });
  await rig.small(false);
  await rig.until(() => true, { settle: 1200 });
  await page.click('button[aria-label="Take a photo"]');
  await rig.until('[data-testid="photo-mode"]', { settle: 1500 });
  await page.screenshot({ path: join(folder, "postcard-frame.jpg"), type: "jpeg", quality: 92 });
  await page.click('button[aria-label="Take the picture"]');
  await rig.until('[data-testid="photo-mode"] [role="dialog"] img', { settle: 1500, limit: 3000 });
  await page.screenshot({ path: join(folder, "postcard-card.jpg"), type: "jpeg", quality: 92 });
  const img = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="photo-mode"] [role="dialog"] img');
    const r = el.getBoundingClientRect();
    return { x: r.x / innerWidth, y: r.y / innerHeight, w: r.width / innerWidth, h: r.height / innerHeight, natural: [el.naturalWidth, el.naturalHeight] };
  });
  console.log("card:", JSON.stringify(img));
} finally {
  await rig.close();
}
