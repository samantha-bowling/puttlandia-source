// Close-ups of a menu screen's hero item for the first-time intro: the same screen, drawn three times as fine, cut
// to the pedestal. Stills only. Writes out/intro/hero-<name>.jpg.
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const TALL = /^1080x1920$/.test(process.env.TRAILER_SIZE || "");
// Tall: laid out a third the size, which is a phone, so the shop is its phone self and fills the frame (owner, 2026-11-28).
const rig = await openRig({ now: FILM_DAY, density: TALL ? 1 : 3, scale: TALL ? 3 : 1 });
const { page } = rig;
const folder = join(OUT, "intro");
mkdirSync(folder, { recursive: true });
// [name, path, settle, the 16:9 cut in page pixels]
const SCREENS = [
  ["shop", `/shop?${ON}`, 5000, { x: 280, y: 190, width: 640, height: 360 }],
  ["garage", `/garage?${ON}`, 7000, { x: 392, y: 140, width: 640, height: 360 }],
];
try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  await seedMinistry(page);
  for (const [name, path, settle, clip] of SCREENS.filter(([n]) => !process.env.HERO || process.env.HERO === n)) {
    await rig.small(true);
    await rig.goto(path);
    await rig.until("main, h1", { settle });
    await rig.small(false);
    await rig.until(() => true, { settle: 1500 });
    await rig.syncAnimations(true);
    await page.screenshot({ path: join(folder, `hero-${name}.jpg`), type: "jpeg", quality: 92, ...(TALL ? {} : { clip }) });
    if (name === "shop") {
      // The same screen with nothing above the pedestal (the heading, and on a phone the header and tabs), as the
      // heads-up display is put away for every other shot: the film's label is drawn there. Whole screen, cut in the edit.
      const hidden = await page.evaluate(() => {
        const heading = [...document.querySelectorAll("*")].find((el) => !el.children.length && /month.s grand prize/i.test(el.textContent || ""));
        if (!heading) return null;
        const line = heading.getBoundingClientRect().bottom + 2;
        let count = 0;
        for (const el of document.querySelectorAll("body *")) {
          const box = el.getBoundingClientRect();
          if (box.height > 0 && box.bottom <= line) { el.style.visibility = "hidden"; count++; }
        }
        return { line, count };
      });
      console.log("hidden:", JSON.stringify(hidden));
      await rig.until(() => true, { settle: 300 });
      await page.screenshot({ path: join(folder, "hero-shop-clean.jpg"), type: "jpeg", quality: 92 });
    }
    if (name === "shop") {
      // And the shelf, close (owner, 2026-11-29: "show the different items and the prices"): everything above the
      // shelf's own heading put away, and on a phone the heading brought to a third of the way down the screen.
      const shelf = await page.evaluate(async () => {
        const heading = [...document.querySelectorAll("*")].find((el) => !el.children.length && /shelf/i.test(el.textContent || "") && el.getBoundingClientRect().height > 0);
        if (!heading) return null;
        if (innerHeight > innerWidth) {
          heading.scrollIntoView({ block: "start" });
          let box = heading.parentElement;
          while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
          (box || document.scrollingElement).scrollTop -= innerHeight * 0.3;
        }
        const line = heading.getBoundingClientRect().top - 2;
        for (const el of document.querySelectorAll("body *")) {
          const r = el.getBoundingClientRect();
          if (r.height > 0 && r.bottom <= line) el.style.visibility = "hidden";
        }
        const r = heading.getBoundingClientRect();
        return { text: heading.textContent, x: r.x / innerWidth, y: r.y / innerHeight };
      });
      console.log("shelf:", JSON.stringify(shelf));
      await rig.until(() => true, { settle: 300 });
      await page.screenshot({ path: join(folder, "hero-shop-shelf.jpg"), type: "jpeg", quality: 92 });
    }
    console.log("still:", name);
  }
} finally {
  await rig.close();
}
