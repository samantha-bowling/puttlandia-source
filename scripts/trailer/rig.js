// The capture rig for the contest trailer (the plan is the project doc "trailer.md"). It films the real game from a
// local development server in headless Chrome, one frame at a time, and changes nothing under src/.
//
// How it keeps a shot smooth and repeatable (the method of qa/engines.qa.js, taken further):
//   - the page's clock is Playwright's fake one, paused, and moved on by the rig: two sixtieths of a second per frame, so the engines, the
//     physics and every timer run in film time however long a frame takes to draw and save;
//   - CSS animations and transitions do not follow that clock, so each frame they are paused and set to film time
//     by hand (`syncAnimations`);
//   - Math.random and the device's randomness are seeded, the date is fixed, and the save is written before the page
//     reads it.
//
// What is served from this machine instead of the network, and why:
//   - Polyfork's models import a few three.js helpers from unpkg.com. Where that host cannot be reached (Claude's
//     cloud workspace), the same files are served from the `three` package of the same version, fetched once into
//     node_modules/.cache/ with `npm pack` (never installed: AGENTS.md, rule 3). Polyfork's own models still come from its CDN.
//   - Google Fonts, likewise: the game's five open-licence families from their @fontsource packages.
//
// Development builds only: the rig leans on `window.game` (GameViewport.jsx) and `?ministry=preview`, which exist
// only on a development server. Nothing here ships to players.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
// The checkout that is filmed: this one, or another (a branch in its own folder) named by TRAILER_ROOT.
export const ROOT = process.env.TRAILER_ROOT || join(HERE, "..", "..");
// Under node_modules so neither git nor the linter reads the fetched packages.
export const CACHE = join(ROOT, "node_modules", ".cache", "puttlandia-trailer");
// TRAILER_OUT films into another folder (the tall cut keeps its frames apart from the wide cut's).
export const OUT = process.env.TRAILER_OUT || join(HERE, "out");
export const FPS = 30;
export const FRAME_MS = 1000 / FPS;
export const SIZE = { width: 1920, height: 1080 };

const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const PORT = Number(process.env.TRAILER_PORT || 5197);
export const ORIGIN = `http://localhost:${PORT}`;
const THREE_VERSION = "0.180.0";

// The families the game asks Google Fonts for (src/routes/__root.jsx), as @fontsource packages and the weights used.
const FONTS = [
  { family: "DynaPuff", pack: "@fontsource/dynapuff", faces: [[500, "normal"], [600, "normal"], [700, "normal"]] },
  { family: "Atkinson Hyperlegible Next", pack: "@fontsource/atkinson-hyperlegible-next", faces: [[500, "normal"], [700, "normal"], [800, "normal"]] },
  { family: "Newsreader", pack: "@fontsource/newsreader", faces: [[500, "normal"], [700, "normal"], [800, "normal"], [500, "italic"]] },
  { family: "UnifrakturMaguntia", pack: "@fontsource/unifrakturmaguntia", faces: [[400, "normal"]] },
  { family: "Caveat", pack: "@fontsource/caveat", faces: [[600, "normal"], [700, "normal"]] },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- What is fetched once into the cache ---

function unpack(spec, folder) {
  const to = join(CACHE, folder);
  if (existsSync(join(to, "package", "package.json"))) return join(to, "package");
  mkdirSync(to, { recursive: true });
  const tarball = execFileSync("npm", ["pack", spec, "--silent"], { cwd: to, encoding: "utf8" }).trim().split("\n").pop();
  execFileSync("tar", ["-xzf", tarball], { cwd: to });
  return join(to, "package");
}

export function prepare() {
  mkdirSync(CACHE, { recursive: true });
  const three = unpack(`three@${THREE_VERSION}`, "three");
  let css = "";
  for (const font of FONTS) {
    const files = join(unpack(font.pack, font.pack.split("/").pop()), "files");
    const slug = font.pack.split("/").pop();
    for (const [weight, style] of font.faces) {
      const file = join(files, `${slug}-latin-${weight}-${style}.woff2`);
      if (!existsSync(file)) throw new Error(`trailer rig: no ${file}`);
      const data = readFileSync(file).toString("base64");
      css += `@font-face{font-family:"${font.family}";font-style:${style};font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2");}\n`;
    }
  }
  return { three, css };
}

// --- The server and the browser ---

async function startServer() {
  const server = spawn("npx", ["vite", "dev", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore", detached: true });
  for (let i = 0; i < 240; i++) {
    try {
      if ((await fetch(`${ORIGIN}/`)).ok) return server;
    } catch {
      // Not up yet.
    }
    await sleep(500);
  }
  process.kill(-server.pid);
  throw new Error("trailer rig: the dev server did not start");
}

// Installed before any page script: seeded randomness, as in qa/engines.qa.js.
const SEEDED = `(() => {
  let s = 7 >>> 0;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s; };
  Math.random = () => next() / 4294967296;
  if (window.crypto) {
    crypto.getRandomValues = (array) => { const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength); for (let i = 0; i < bytes.length; i++) bytes[i] = next() >>> 24; return array; };
    crypto.randomUUID = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ ((next() >>> 24) & (15 >> (c / 4)))).toString(16));
  }
})();`;

// What the device holds before the page reads it: { "puttlandia_save_v1": {...}, ... }. Written once per page load,
// and only where the key is not there yet, so what the game stores during a shot survives a reload.
const stored = (device) => `(() => {
  const device = ${JSON.stringify(device)};
  try { for (const [key, value] of Object.entries(device)) if (localStorage.getItem(key) === null) localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value)); } catch {}
})();`;

// `scale` 1.5 lays the page out at 1280x720 and draws it at one and a half times the size: the film is still
// 1920x1080, and a screen made for a laptop fills it with its controls large enough to read.
// `size` is the film's frame: SIZE (16:9) unless given, or TRAILER_SIZE=1080x1920 in the environment for the tall cut.
export function frameSize(given) {
  const env = /^(\d+)x(\d+)$/.exec(process.env.TRAILER_SIZE || "");
  return given || (env ? { width: Number(env[1]), height: Number(env[2]) } : SIZE);
}

// `density` draws the same layout with more pixels (a close-up cut out of a screen stays sharp): the page is laid
// out at the frame's size and a screenshot's `clip` is that many times larger.
export async function openRig({ now, device = {}, fakeClock = true, scale = 1, size, density = 1 } = {}) {
  const frame = frameSize(size);
  const view = { width: Math.round(frame.width / scale), height: Math.round(frame.height / scale) };
  // The waiting size keeps the frame's shape, a quarter of its width.
  const waiting = { width: Math.round(view.width / 4), height: Math.round(view.height / 4) };
  const { three, css } = prepare();
  const server = await startServer();
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ executablePath: CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--hide-scrollbars"] });
  const context = await browser.newContext({ viewport: view, deviceScaleFactor: scale * density, reducedMotion: "no-preference", timezoneId: "UTC", locale: "en-US" });

  // three.js helpers and the fonts, from this machine. Anything else off this machine goes to the network as usual,
  // and what fails is kept in `refused` so a shot can say what it lacked.
  await context.route(`https://unpkg.com/three@${THREE_VERSION}/**`, (route) => {
    const file = join(three, new URL(route.request().url()).pathname.replace(`/three@${THREE_VERSION}/`, ""));
    if (!existsSync(file)) return route.abort();
    return route.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: readFileSync(file) });
  });
  await context.route("https://fonts.googleapis.com/**", (route) => route.fulfill({ status: 200, contentType: "text/css", headers: { "access-control-allow-origin": "*" }, body: css }));
  await context.addInitScript(SEEDED);
  await context.addInitScript(stored(device));

  const page = await context.newPage();
  const refused = new Map();
  page.inflight = 0;
  page.on("request", () => page.inflight++);
  page.on("requestfinished", () => page.inflight--);
  page.on("requestfailed", (request) => {
    page.inflight--;
    const url = request.url();
    if (!url.startsWith(ORIGIN)) refused.set(url.slice(0, 160), request.failure()?.errorText || "failed");
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
  if (now) {
    // Installed, the fake clock still runs with real time; paused, it moves only when a shot moves it. A second is
    // skipped because a pause must be at or after the clock's own time.
    if (fakeClock) {
      await page.clock.install({ time: new Date(now) });
      await page.clock.pauseAt(new Date(Date.parse(now) + 1000));
    } else await page.clock.setFixedTime(new Date(now));
  }

  // The page's frames, taken in hand. Playwright's fake requestAnimationFrame fires every 16 ms of its clock, which
  // against a thirtieth of a second gives two frames mostly and three now and then: a judder, and the physics (sixty
  // steps a second) drifting against it. So after each page load the rig swaps in its own queue and runs it itself,
  // exactly a sixtieth of a second apart: two of the game's frames, and two physics steps, to every frame of film.
  const TICK_MS = 1000 / 60;
  async function goto(path) {
    await page.goto(`${ORIGIN}${path}`, { waitUntil: "load", timeout: 180000 });
    if (!fakeClock) return;
    await page.evaluate(() => {
      const queue = new Map();
      let last = 0;
      window.requestAnimationFrame = (callback) => {
        queue.set(++last, callback);
        return last;
      };
      window.cancelAnimationFrame = (handle) => queue.delete(handle);
      window.__trailerTick = () => {
        const due = [...queue.values()];
        queue.clear();
        const filmNow = performance.now();
        for (const callback of due) callback(filmNow);
      };
    });
  }
  async function tick() {
    await page.clock.runFor(TICK_MS);
    await page.evaluate(() => window.__trailerTick?.());
  }

  // A slice of film time, then real time until the page is quiet, so whatever the slice set off (a model, a module)
  // lands in the same slice every run.
  async function step(ms = 100) {
    for (let t = 0; t < ms - 1; t += TICK_MS) await tick();
    for (let quiet = 0, looks = 0; quiet < 2 && looks < 400; looks++) {
      await page.waitForTimeout(15);
      quiet = page.inflight > 0 ? 0 : quiet + 1;
    }
  }

  // Steps until `ready` (a selector, or a function run in the page) holds, then `settle` ms of film time more.
  async function until(ready, { settle = 0, limit = 1200, slice = 100 } = {}) {
    const holds = () => (typeof ready === "string" ? page.$(ready).then(Boolean) : page.evaluate(ready));
    for (let i = 0; i < limit && !(await holds()); i++) {
      await step(slice);
      await page.waitForTimeout(25);
    }
    if (!(await holds())) throw new Error(`trailer rig: never ready: ${ready}`);
    for (let t = 0; t < settle; t += slice) await step(slice);
  }

  // CSS animations and transitions held to film time: each is paused when first seen and moved on by hand.
  // What was already on the page before filming began is old news: a finite one is finished (it would be, by now,
  // in film time), and one that loops carries on from here.
  const syncAnimations = (settle = false) =>
    page.evaluate(
      ({ frameMs, settle }) => {
        const seen = (window.__trailerAnimations ||= new WeakMap());
        const filmNow = performance.now();
        for (const animation of document.getAnimations()) {
          if (!seen.has(animation)) {
            const endless = animation.effect?.getComputedTiming?.().iterations === Infinity;
            if (settle && !endless) {
              try {
                animation.finish();
              } catch {
                // Nothing to finish.
              }
              continue;
            }
            seen.set(animation, filmNow - (settle ? Number(animation.currentTime) || 0 : frameMs / 2));
          }
          animation.pause();
          animation.currentTime = filmNow - seen.get(animation);
        }
      },
      { frameMs: FRAME_MS, settle }
    );

  // Waiting is done small: software rendering draws a full-size frame slowly, and nobody films the wait.
  async function small(on) {
    await page.setViewportSize(on ? waiting : view);
    if (await page.evaluate(() => Boolean(window.__trailerTick))) for (let i = 0; i < 4; i++) await tick();
  }

  // Films `count` frames into `folder` as JPEGs. `each(i)` runs before a frame's slice of time (to press, to putt).
  async function film(folder, count, each) {
    mkdirSync(folder, { recursive: true });
    await syncAnimations(true);
    for (let i = 0; i < count; i++) {
      if (each) await each(i);
      await tick();
      await tick();
      await syncAnimations();
      await page.screenshot({ path: join(folder, `${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
    }
  }

  // Everything but the 3D picture hidden (or shown again): the HUD, the signs, the hints.
  // `keep`: a selector for furniture that stays (the map's signs, say), where it is showing.
  async function hud(shown, keep = "") {
    await page.evaluate(
      ({ on, keep }) => {
        document.getElementById("trailer-hud")?.remove();
        if (on) return;
        const style = document.createElement("style");
        style.id = "trailer-hud";
        const kept = keep ? `:not(${keep}):not(${keep} *)` : "";
        style.textContent = `body *:not(canvas):not(:has(canvas))${kept}{visibility:hidden !important}`;
        document.head.appendChild(style);
      },
      { on: shown, keep }
    );
  }

  // A camera move laid over the engine's own camera, with nothing in the engine changed. three.js's renderer brings
  // the camera's matrices up to date just before it draws (Camera.updateMatrixWorld), so that one method is patched
  // in the page (the same module the engines use, through loadThree): the camera is shifted along its own axes for
  // the update and put straight back, so the picture moves while the engine goes on placing its camera exactly as it
  // always does, its own sway and framing included. Shadow cameras are left alone: they are square, and the screen's
  // camera never is here. `forward`, `right` and `up` are the shift in the scene's units at the end of the move,
  // reached over `seconds` of film time from when this is called, starting from the shift `from` (none, unless given:
  // a shot that opens already off the engine's framing). A shot that is cut into moves at a steady speed; `ease`
  // starts and ends it gently, for a shot that begins or ends at rest.
  async function dolly({ seconds, forward = 0, right = 0, up = 0, ease = false, from = {} }) {
    return page.evaluate(
      async ({ seconds, forward, right, up, ease, from }) => {
        if (!window.__trailerDolly) {
          const { loadThree } = await import("/src/game/polyfork.js");
          const THREE = await loadThree();
          const update = THREE.Camera.prototype.updateMatrixWorld;
          const axis = new THREE.Vector3();
          const kept = new THREE.Vector3();
          const keptTurn = new THREE.Quaternion();
          const at = new THREE.Vector3();
          const turn = new THREE.Quaternion();
          const size = new THREE.Vector3();
          window.__trailerDolly = { moved: 0, THREE };
          THREE.Camera.prototype.updateMatrixWorld = function updateMatrixWorld(force) {
            const move = window.__trailerDolly;
            if (!this.isPerspectiveCamera || this.parent || Math.abs(this.aspect - 1) < 0.01) return update.call(this, force);
            if (move.chase) {
              // Riding with something: the camera is placed beside it, in its own frame, and looks at it.
              const { object, offset, look } = move.chase;
              keptTurn.copy(this.quaternion);
              kept.copy(this.position);
              if (object) {
                object.updateWorldMatrix(true, false);
                object.matrixWorld.decompose(at, turn, size);
                this.position.copy(axis.set(offset[0], offset[1], offset[2]).applyQuaternion(turn)).add(at);
              } else {
                // Alongside the citizen, at a fixed bearing: a tracking shot.
                const citizen = window.__trailerEngine.getState().citizen;
                at.set(citizen.x, 0, citizen.z);
                this.position.set(at.x + offset[0], offset[1], at.z + offset[2]);
              }
              const aim = move.chase.aim || [0, 0];
              this.lookAt(at.x + aim[0], at.y + look, at.z + aim[1]);
              update.call(this, true);
              // Where a point in the world falls in the filmed frame (0 to 1 across and down), for anything the page
              // pins to the scene by the engine's own camera (a speech bubble) and the film wants pinned by this one.
              if (move.probe) {
                axis.set(move.probe[0], move.probe[1], move.probe[2]).applyMatrix4(this.matrixWorldInverse).applyMatrix4(this.projectionMatrix);
                move.seen = { x: (axis.x + 1) / 2, y: (1 - axis.y) / 2 };
              }
              this.position.copy(kept);
              this.quaternion.copy(keptTurn);
              move.moved += 1;
              return undefined;
            }
            if (!move.seconds) return update.call(this, force);
            const t = Math.min(1, Math.max(0, (performance.now() - move.from) / (move.seconds * 1000)));
            const eased = move.ease ? t * t * (3 - 2 * t) : t;
            kept.copy(this.position);
            const along = (key) => (move.start[key] || 0) + (move[key] - (move.start[key] || 0)) * eased;
            this.position.addScaledVector(axis.set(0, 0, -1).applyQuaternion(this.quaternion), along("forward"));
            this.position.addScaledVector(axis.set(1, 0, 0).applyQuaternion(this.quaternion), along("right"));
            this.position.addScaledVector(axis.set(0, 1, 0).applyQuaternion(this.quaternion), along("up"));
            update.call(this, true);
            this.position.copy(kept);
            move.moved += 1;
            return undefined;
          };
        }
        Object.assign(window.__trailerDolly, { seconds, forward, right, up, ease, start: from, from: performance.now() });
        return window.__trailerDolly.moved;
      },
      { seconds, forward, right, up, ease, from }
    );
  }

  // A camera that rides with something in the scene (the car on the map), for a shot the engine's own camera never
  // takes. The car is found in the engine's scene (rig.engine first) from its wheels (`part` is what their names
  // start with), and
  // the camera sits at `side`, `up` and `ahead` of it, in lengths of the thing itself, looking at it `look` lengths
  // above its base. As with `dolly`, the engine's own camera is put straight back after each draw.
  async function chase({ part, side = 0.9, up = 0.55, ahead = 1.3, look = 0.3 }) {
    await dolly({ seconds: 0 });
    return page.evaluate(
      ({ part, side, up, ahead, look }) => {
        const { THREE } = window.__trailerDolly;
        const scene = window.__trailerEngine?.three?.scene;
        // The part nearest the player's own car (the map has other cars with wheels), then up to the smallest group
        // that holds four of them: the car.
        const car = window.__trailerEngine?.getState?.().car;
        const where = new THREE.Vector3();
        let found = null;
        let nearest = Infinity;
        scene?.traverse((object) => {
          if (!String(object.name).startsWith(part)) return;
          object.getWorldPosition(where);
          const far = car ? Math.hypot(where.x - car.x, where.z - car.z) : 0;
          if (far < nearest) {
            nearest = far;
            found = object;
          }
        });
        if (!found) return null;
        const named = (object) => {
          let count = 0;
          object.traverse((child) => {
            if (String(child.name).startsWith(part)) count += 1;
          });
          return count;
        };
        while (found.parent && found.parent !== scene && named(found) < 4) found = found.parent;
        const box = new THREE.Box3().setFromObject(found);
        const length = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
        window.__trailerDolly.chase = { object: found, offset: [side * length, up * length, ahead * length], look: look * length };
        return { length, height: box.max.y - box.min.y };
      },
      { part, side, up, ahead, look }
    );
  }

  // A tracking shot of the citizen in town: the camera keeps `east`, `up` and `south` metres from them as they walk,
  // looking at them `look` metres up (rig.engine first: the town's own state says where the citizen is).
  // `aim`: where it looks, as [east, south] of the citizen, when that is not the citizen themselves.
  async function track({ east = 6, up = 2.4, south = 3, look = 1, aim = [0, 0] }) {
    await dolly({ seconds: 0 });
    await page.evaluate(({ east, up, south, look, aim }) => {
      window.__trailerDolly.chase = { object: null, offset: [east, up, south], look, aim };
    }, { east, up, south, look, aim });
  }

  // An engine's own handle (the object its screen keeps in a ref), found from the mount's React fibre: the first ref
  // on the way up whose value has every method named. Development builds only, like the rest of the rig. Kept as
  // window.__trailerEngine for a shot to call; true if found.
  async function engine(mount, methods) {
    return page.evaluate(
      ({ mount, methods }) => {
        const node = document.querySelector(mount);
        const key = node && Object.keys(node).find((k) => k.startsWith("__reactFiber$"));
        for (let fibre = key ? node[key] : null; fibre; fibre = fibre.return) {
          for (let hook = fibre.memoizedState, n = 0; hook && n < 300; hook = hook.next, n++) {
            const value = hook.memoizedState;
            const held = value && typeof value === "object" && "current" in value ? value.current : null;
            if (held && typeof held === "object" && methods.every((method) => typeof held[method] === "function")) {
              window.__trailerEngine = held;
              return true;
            }
          }
        }
        return false;
      },
      { mount, methods }
    );
  }

  async function close() {
    await browser.close();
    try {
      process.kill(-server.pid);
    } catch {
      // Already gone.
    }
  }

  return { page, context, goto, tick, step, until, film, hud, small, dolly, chase, track, engine, syncAnimations, refused, errors, close };
}

// --- From frames to a file ---

// One beat's frames as an H.264 file, with the settings every beat shares so the beats join without re-encoding.
export function encode(folder, file) {
  const part = file.replace(/\.mp4$/, ".part.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(folder, "%05d.jpg"), "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", part]);
  execFileSync("mv", [part, file]);
  return file;
}

export function clean(folder) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
}

export function frameCount(folder) {
  return existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith(".jpg")).length : 0;
}

export function note(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}
