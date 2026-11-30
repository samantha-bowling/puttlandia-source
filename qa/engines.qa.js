// The browser check for the engine refactor (docs/refactor-plan.md, Phase 0, step 2). Opens the four 3D
// screens at three sizes in headless Chrome on a fixed day, and keeps for each: a screenshot, the draw calls
// per frame (counted at WebGL itself, so no game code is touched) and frame times.
//
//   npm run qa:engines                     compare with the committed baseline (qa/baseline/engines/)
//   ENGINES_QA=baseline npm run qa:engines  record a new baseline (only before a refactor phase, never during)
//
// Starts its own dev server. It is a coarse check by design (see MAX_CHANGED below): tests/engines.test.js is
// the exact one. Everything off this machine is refused (Polyfork, unpkg, Google Fonts), so every
// model is an understudy and text is in the fallback font: the same on every run, and a fair before-and-after.
// The page's clock is Playwright's fake one, stepped in small slices with short real pauses between them, so
// modules and failed requests settle while the scene's time stays the same from run to run. Math.random is
// seeded. Frame times come from a second, real-time look at each screen and are reported, not compared:
// software WebGL on a shared machine is too noisy to hold a refactor to them.
//
// Needs Chrome (`CHROME_PATH`, or /usr/bin/google-chrome); skipped without it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const HAVE_CHROME = existsSync(CHROME);
const RECORD = process.env.ENGINES_QA === "baseline";
const PORT = Number(process.env.ENGINES_QA_PORT || 5198);
const ORIGIN = `http://localhost:${PORT}`;
const BASE = new URL("./baseline/engines/", import.meta.url).pathname;
const OUT = new URL("./out/engines/", import.meta.url).pathname;
const METRICS = `${BASE}metrics.json`;
// `ENGINES_QA_ONLY=town` (or `town-390x844`) runs only the screens whose key starts with it.
const ONLY = process.env.ENGINES_QA_ONLY || "";

// The same day as tests/engines.test.js: a Windmill Friday, at noon UTC.
const NOW = "2026-11-06T12:00:00.000Z";
const SCREENS = [
  { id: "menu", path: "/", canvas: "three-keyart-viewport" },
  { id: "town", path: "/town", canvas: "three-town-viewport" },
  { id: "world", path: "/world", canvas: "three-world-viewport" },
  { id: "daily", path: "/play?mode=daily", canvas: "three-golf-viewport" },
];
const SIZES = [
  { id: "390x844", width: 390, height: 844, touch: true },
  { id: "320x568", width: 320, height: 568, touch: true },
  { id: "1280x800", width: 1280, height: 800, touch: false },
];
// Fake seconds the scene runs before the screenshot: past the curtain, the town's second batch (6 s), and the
// hole's opening camera.
const SETTLE_MS = 9000;
const STEP_MS = 100;
// How far a run may stray from the baseline before the check fails. This check is the coarse one: it is for
// what Node cannot see (a black screen, missing land, a broken layout); tests/engines.test.js is the exact
// one. Two runs of unchanged code on 2026-11-07 differed by up to 3% of pixels (the menu's rain) and up to 10%
// in draw calls per frame (what walkers and their shadows put in each frame), so the limits sit above that.
// A refactor that trips them gets its screenshots looked at side by side (qa/out/engines/).
const MAX_CHANGED = 0.05;
const PIXEL_TOLERANCE = 8;
const MAX_DRAW_DRIFT = 0.15;

// Installed before any page script: seeded Math.random and crypto, and a counter of every WebGL draw call.
const INIT = `(() => {
  let s = 7 >>> 0;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s; };
  Math.random = () => next() / 4294967296;
  // The device's own randomness too (the device id, the citizens dealt): seeded, the same every run.
  if (window.crypto) {
    crypto.getRandomValues = (array) => { const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength); for (let i = 0; i < bytes.length; i++) bytes[i] = next() >>> 24; return array; };
    crypto.randomUUID = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ ((next() >>> 24) & (15 >> (c / 4)))).toString(16));
  }
  window.__draws = 0;
  for (const proto of [window.WebGL2RenderingContext && WebGL2RenderingContext.prototype, window.WebGLRenderingContext && WebGLRenderingContext.prototype]) {
    if (!proto) continue;
    for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "drawRangeElements"]) {
      const original = proto[name];
      if (typeof original !== "function") continue;
      proto[name] = function (...args) { window.__draws += 1; return original.apply(this, args); };
    }
  }
})();`;

let server = null;
let chromium = null;
let browser = null;
const results = {};

async function waitForServer() {
  for (let i = 0; i < 240; i++) {
    try {
      const res = await fetch(`${ORIGIN}/`);
      if (res.ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("dev server did not start");
}

async function openScreen(screen, size, { fakeClock }) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 1,
    hasTouch: size.touch,
    isMobile: size.touch,
    reducedMotion: "no-preference",
    timezoneId: "UTC",
    locale: "en-US",
  });
  await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.abort());
  await context.addInitScript(INIT);
  const page = await context.newPage();
  // Requests in flight, so each step of the fake clock can wait for the page to go quiet (see `step`).
  page.inflight = 0;
  page.on("request", () => page.inflight++);
  page.on("requestfinished", () => page.inflight--);
  page.on("requestfailed", () => page.inflight--);
  if (fakeClock) await page.clock.install({ time: new Date(NOW) });
  else await page.clock.setFixedTime(new Date(NOW));
  await page.goto(`${ORIGIN}${screen.path}`, { waitUntil: "load", timeout: 180000 });
  return { context, page };
}

// One slice of fake time, then real time until the page is quiet: no request in flight for two looks running.
// Whatever a slice set off (a module load, a refused request, its catch) so lands in the same slice every run.
async function step(page) {
  await page.clock.runFor(STEP_MS);
  for (let quiet = 0, looks = 0; quiet < 2 && looks < 200; looks++) {
    await page.waitForTimeout(15);
    quiet = page.inflight > 0 ? 0 : quiet + 1;
  }
}

// Steps the fake clock until the engine's canvas is up (the hole worker runs in real time meanwhile), then a
// fixed SETTLE_MS more.
async function settle(page, screen) {
  const selector = `canvas[data-testid="${screen.canvas}"]`;
  for (let i = 0; i < 600 && !(await page.$(selector)); i++) {
    await step(page);
    await page.waitForTimeout(35);
  }
  if (!(await page.$(selector))) throw new Error(`${screen.id}: no ${screen.canvas}`);
  for (let t = 0; t < SETTLE_MS; t += STEP_MS) await step(page);
}

// Draw calls per frame, averaged over 60 frames of fake time.
async function drawsPerFrame(page) {
  const before = await page.evaluate(() => window.__draws);
  const frames = 60;
  for (let i = 0; i < frames; i++) await page.clock.runFor(1000 / 60);
  const after = await page.evaluate(() => window.__draws);
  return Math.round(((after - before) / frames) * 10) / 10;
}

// Frame times in real time: median and 95th percentile over three seconds.
async function frameTimes(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const times = [];
        let last = performance.now();
        const end = last + 3000;
        const tick = (now) => {
          times.push(now - last);
          last = now;
          if (now < end) requestAnimationFrame(tick);
          else {
            times.sort((a, b) => a - b);
            const at = (q) => Math.round(times[Math.min(times.length - 1, Math.floor(q * times.length))] * 10) / 10;
            resolve({ frames: times.length, median: at(0.5), p95: at(0.95) });
          }
        };
        requestAnimationFrame(tick);
      })
  );
}

// The share of pixels that differ between two PNGs, worked out in the browser (no image library needed).
async function changedShare(page, a, b) {
  return page.evaluate(
    async ({ a, b, tolerance }) => {
      const load = (src) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      if (ia.width !== ib.width || ia.height !== ib.height) return 1;
      const pixels = (img) => {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, c.width, c.height).data;
      };
      const pa = pixels(ia);
      const pb = pixels(ib);
      let changed = 0;
      for (let i = 0; i < pa.length; i += 4) {
        if (Math.abs(pa[i] - pb[i]) > tolerance || Math.abs(pa[i + 1] - pb[i + 1]) > tolerance || Math.abs(pa[i + 2] - pb[i + 2]) > tolerance) changed++;
      }
      return changed / (pa.length / 4);
    },
    { a, b, tolerance: PIXEL_TOLERANCE }
  );
}

const png = (path) => `data:image/png;base64,${readFileSync(path).toString("base64")}`;

describe.skipIf(!HAVE_CHROME)("the 3D screens in a browser (refactor baseline)", () => {
  beforeAll(async () => {
    mkdirSync(BASE, { recursive: true });
    mkdirSync(OUT, { recursive: true });
    server = spawn("npx", ["vite", "dev", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
    await waitForServer();
    ({ chromium } = await import("playwright-core"));
    browser = await chromium.launch({ executablePath: CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  }, 300000);

  afterAll(async () => {
    await browser?.close();
    if (server) {
      try {
        process.kill(-server.pid);
      } catch {
        server.kill();
      }
    }
    if (RECORD) writeFileSync(METRICS, `${JSON.stringify({ ...(existsSync(METRICS) ? JSON.parse(readFileSync(METRICS, "utf8")) : {}), ...results }, null, 2)}\n`);
    else writeFileSync(`${OUT}metrics.json`, `${JSON.stringify(results, null, 2)}\n`);
  });

  for (const screen of SCREENS) {
    for (const size of SIZES) {
      const key = `${screen.id}-${size.id}`;
      it.skipIf(!key.startsWith(ONLY))(`${screen.path} at ${size.id}`, async () => {
        const shot = `${RECORD ? BASE : OUT}${key}.png`;
        const { context, page } = await openScreen(screen, size, { fakeClock: true });
        try {
          await settle(page, screen);
          await page.screenshot({ path: shot });
          const draws = await drawsPerFrame(page);
          await context.close();

          const live = await openScreen(screen, size, { fakeClock: false });
          await live.page.waitForSelector(`canvas[data-testid="${screen.canvas}"]`, { timeout: 120000 });
          await live.page.waitForTimeout(4000);
          const times = await frameTimes(live.page);
          await live.context.close();

          results[key] = { draws, frameMs: times };
          if (RECORD) return;

          const baseline = JSON.parse(readFileSync(METRICS, "utf8"))[key];
          expect(baseline, `no baseline for ${key}: record one with ENGINES_QA=baseline`).toBeTruthy();
          const share = await (async () => {
            const scratch = await browser.newPage();
            try {
              return await changedShare(scratch, png(`${BASE}${key}.png`), png(shot));
            } finally {
              await scratch.close();
            }
          })();
          results[key].changed = Math.round(share * 10000) / 10000;
          results[key].baseline = baseline;
          expect(Math.abs(draws - baseline.draws) / baseline.draws, `${key}: draw calls per frame, ${draws} against ${baseline.draws}`).toBeLessThanOrEqual(MAX_DRAW_DRIFT);
          expect(share, `${key}: share of pixels changed (see qa/out/engines/${key}.png)`).toBeLessThanOrEqual(MAX_CHANGED);
        } finally {
          await context.close().catch(() => {});
        }
      }, 600000);
    }
  }
});
