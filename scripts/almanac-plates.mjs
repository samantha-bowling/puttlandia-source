/* global console, process, Buffer, document, window, Image */
// The Provincial Almanack's plates (owner, 2026-12-01): each place's own district, filmed from above in fair weather,
// drawn over as a pen-and-wash engraving and pushed back towards the paper, for the page to set its landmark's Census
// sketch in front of (src/rpg/ui/Almanac.jsx). Writes public/almanac/<place>.webp, one for every place with a sketch
// (LANDMARKS in src/lib/game-data/landmarks.js; Puttington has no Almanack page). Run it again after changing a
// district, and for a new province once its line is approved: `npm run almanac:plates` (all of them, about a minute
// each where rendering is in software), or name some: `npm run almanac:plates -- fondant-hills tall-timbers`.
//
// It films with the trailer's rig (scripts/trailer/rig.js: a development server, headless Chrome, a fake clock), so it
// needs what the rig needs (Chrome; Polyfork reachable). Nothing it uses is shipped; the game reads only the pictures.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { APPROVED_TERRAIN } from "../src/lib/approved-terrain.js";
import { LANDMARKS } from "../src/lib/game-data/landmarks.js";
import { seedDevice } from "./trailer/cast.js";
import { ROOT, openRig } from "./trailer/rig.js";

// Each place is filmed on a fair day no earlier than its start: high summer for most, so trees are green and nothing
// is seasonal; a province that arrives later from its own month (it is not in the world before), and a fair in its
// own season (the fair's district is the season's).
const SUMMER = "2027-07-20";
// A season's fair is the season's district.
const FAIRS = { "harvest-fair": "2027-09-15", "frost-fair": "2027-12-15", "blossom-fair": "2027-04-01" };
// A province that arrives after July from its own month, as the district screen only opens once it has: a built-in
// one's `arrives` (read from the game in the page, below) or a dealt one's line's `releases`
// (src/lib/approved-terrain.js).
const ARRIVES = {};
function startOf(place) {
  if (FAIRS[place]) return FAIRS[place];
  const line = APPROVED_TERRAIN.find((entry) => `x-${entry.assetId}` === place);
  const month = line ? line.releases : ARRIVES[place];
  const own = /^\d{4}-\d{2}$/.test(month || "") ? `${month}-01` : "";
  return own > SUMMER ? own : SUMMER;
}
// The district's id on the day: a fair is the season's (`<season>-fair-<year>`, src/lib/world.js allProvinces).
const districtId = (place, day) => (/-fair$/.test(place) ? `${place}-${seasonYear(place, day)}` : place);
function seasonYear(place, day) {
  const [year, month] = day.split("-").map(Number);
  return place === "frost-fair" && month <= 2 ? year - 1 : year;
}
// The part of the frame that becomes the plate (1920 by 1080, three wide to one high), by default the middle band.
const CROP = { x: 160, y: 160, w: 1600, h: 533 };
const CROPS = {};
// The camera: the district's own, drawn back and up from the citizen standing in its middle.
const CAMERA = { forward: -16, right: 0, up: 8 };
const PLATE = { w: 900, h: 300 };

const asked = process.argv.slice(2);
const places = Object.keys(LANDMARKS).filter((place) => !asked.length || asked.includes(place));
if (!places.length) {
  console.error("No such place. Places:", Object.keys(LANDMARKS).join(" "));
  process.exit(1);
}

// 1. The days: a fair day (no special weather, no event) on or after each place's start.
const days = new Map();
{
  const rig = await openRig({ now: `${SUMMER}T12:00:00.000Z`, fakeClock: false });
  try {
    await rig.goto("/terms");
    Object.assign(
      ARRIVES,
      await rig.page.evaluate(async () => {
        const { allProvinces } = await import("/src/lib/world.js");
        return Object.fromEntries(allProvinces().filter((p) => p.arrives).map((p) => [p.id, p.arrives]));
      }),
    );
    const starts = [...new Set(places.map(startOf))];
    const found = await rig.page.evaluate(async (starts) => {
      const { weatherOn } = await import("/src/weather/weather.js");
      const out = {};
      for (const start of starts) {
        for (let d = 0; d < 60; d++) {
          const key = new Date(Date.parse(`${start}T12:00:00.000Z`) + d * 86400000).toISOString().slice(0, 10);
          const weather = weatherOn(key);
          if (weather.kind === "fair" && !weather.event) {
            out[start] = key;
            break;
          }
        }
      }
      return out;
    }, starts);
    for (const place of places) {
      const day = found[startOf(place)];
      if (!day) throw new Error(`no fair day within 60 days of ${startOf(place)}`);
      if (!days.has(day)) days.set(day, []);
      days.get(day).push(place);
    }
  } finally {
    await rig.close();
  }
}

// 2. Film each day's places, and draw each over in the page.
const out = join(ROOT, "public", "almanac");
mkdirSync(out, { recursive: true });
let made = 0;
const failed = [];
for (const [day, list] of days) {
  const rig = await openRig({ now: `${day}T12:00:00.000Z` });
  try {
    const { page } = rig;
    await rig.goto("/terms");
    await seedDevice(page);
    for (const place of list) {
      const id = districtId(place, day);
      const refusedBefore = rig.refused.size;
      const errorsBefore = rig.errors.length;
      try {
        await rig.small(true);
        await rig.goto(`/district/${id}`);
        await rig.until(() => Boolean(document.querySelector("canvas")) && Boolean(window.district), { settle: 12000 });
        await page.evaluate(() => window.district.walkTo(0, 0));
        await rig.until(() => true, { settle: 800 });
        await rig.until(() => !window.district.getState().moving, { settle: 1500, limit: 900 });
        await rig.small(false);
        await rig.hud(false);
        await rig.dolly({ seconds: 1000, from: CAMERA, ...CAMERA });
        await rig.until(() => true, { settle: 1500 });
        await rig.tick();
        await rig.tick();
        // A model that could not be fetched would leave its stand-in in the picture: keep the plate already made.
        if (rig.refused.size > refusedBefore) {
          failed.push(place);
          console.warn("skipped", place, "(something could not be fetched):", [...rig.refused.keys()].slice(refusedBefore).join(" "));
          continue;
        }
        const crop = CROPS[place] || CROP;
        const shot = await page.screenshot({ type: "png", clip: { x: crop.x, y: crop.y, width: crop.w, height: crop.h } });
        const webp = await page.evaluate(engrave, { src: `data:image/png;base64,${shot.toString("base64")}`, ...PLATE });
        writeFileSync(join(out, `${place}.webp`), Buffer.from(webp.split(",")[1], "base64"));
        made++;
        const errors = rig.errors.slice(errorsBefore);
        console.log("plate", place, "from", id, "on", day, errors.length ? `(page errors, check the picture: ${errors.join(" | ").slice(0, 300)})` : "");
      } catch (error) {
        failed.push(place);
        console.warn("failed", place, String(error).slice(0, 200));
      }
    }
  } finally {
    await rig.close();
  }
}
console.log(`${made} plates in public/almanac`);
if (failed.length) {
  console.warn("not made:", failed.join(" "));
  process.exitCode = 1;
}

// The engraving, in the page (a 2D canvas): the still smoothed; ink where the colour changes (each part's outline,
// found in Lab so a pale edge counts as much as a dark one); a paper wash in three tones by brightness, the darkest
// hatched on the diagonal; then the whole pushed back towards the paper and faded out at the edges, so the landmark's
// sketch stands in front of it. Inks are the Census sketches' (scripts/model-pictures.mjs inkIn).
async function engrave({ src, w, h }) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.filter = "blur(1.2px)";
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = "none";
  const px = ctx.getImageData(0, 0, w, h);
  const d = px.data;
  const n = w * h;
  const L = new Float32Array(n);
  const A = new Float32Array(n);
  const B = new Float32Array(n);
  const gray = new Float32Array(n);
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  for (let i = 0; i < n; i++) {
    const r = d[i * 4] / 255;
    const g = d[i * 4 + 1] / 255;
    const b = d[i * 4 + 2] / 255;
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    const R = lin(r);
    const G = lin(g);
    const Bl = lin(b);
    const X = f((0.4124 * R + 0.3576 * G + 0.1805 * Bl) / 0.95047);
    const Y = f(0.2126 * R + 0.7152 * G + 0.0722 * Bl);
    const Z = f((0.0193 * R + 0.1192 * G + 0.9505 * Bl) / 1.08883);
    L[i] = (116 * Y - 16) * 2.55;
    A[i] = 500 * (X - Y);
    B[i] = 200 * (Y - Z);
  }
  const at = (arr, x, y) => arr[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  const line = new Float32Array(n);
  const tone = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let mag = 0;
      for (const arr of [L, A, B]) {
        const gx = at(arr, x + 1, y - 1) + 2 * at(arr, x + 1, y) + at(arr, x + 1, y + 1) - at(arr, x - 1, y - 1) - 2 * at(arr, x - 1, y) - at(arr, x - 1, y + 1);
        const gy = at(arr, x - 1, y + 1) + 2 * at(arr, x, y + 1) + at(arr, x + 1, y + 1) - at(arr, x - 1, y - 1) - 2 * at(arr, x, y - 1) - at(arr, x + 1, y - 1);
        mag = Math.max(mag, Math.hypot(gx, gy));
      }
      const i = y * w + x;
      line[i] = Math.min(1, Math.max(0, (mag - 38) / 60));
      tone[i] = gray[i] > 0.62 ? 0 : gray[i] > 0.42 ? 0.5 : 1;
    }
  }
  // A light blur of the wash's edges, so the tones meet softly.
  const soft = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sum += at(tone, x + dx, y + dy);
      soft[y * w + x] = sum / 25;
    }
  }
  const PAPER = [251, 244, 228];
  const WASH = [239, 227, 196];
  const INK = [59, 42, 30];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const mid = Math.min(soft[i], 0.5) * 2;
      const dark = Math.max(0, Math.min(soft[i] - 0.5, 0.5)) * 2;
      const hatch = (x + y) % 6 < 1.5 ? 0.55 * dark : 0;
      const edge = (at(line, x - 1, y) + at(line, x + 1, y) + at(line, x, y - 1) + at(line, x, y + 1) + 4 * line[i]) / 8;
      const vignette = Math.min(1, Math.max(0, (Math.max(Math.abs(x - w / 2) / (w / 2), Math.abs(y - h / 2) / (h / 2)) - 0.72) / 0.28));
      for (let c = 0; c < 3; c++) {
        let v = PAPER[c] * (1 - mid) + WASH[c] * mid;
        v = v * (1 - hatch) + INK[c] * hatch;
        v = v * (1 - edge) + INK[c] * edge;
        v = v * 0.55 + PAPER[c] * 0.45;
        v = v * (1 - vignette) + PAPER[c] * vignette;
        d[i * 4 + c] = v;
      }
      d[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(px, 0, 0);
  return canvas.toDataURL("image/webp", 0.82);
}
