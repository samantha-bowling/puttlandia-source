/* global URL, process, window, Buffer, console */
// Renders the speakers' own portraits (public/portraits/<slug>.webp) from their Polyfork bodies, built with the knobs
// they have in the world (src/rpg/portraits.js), and lists each with the look it was made from in
// src/rpg/portraits.json. Run it again after changing anyone's look: `npm run portraits`.
//
// As scripts/fish-pictures.mjs: it fetches the bodies (and the three.js add-ons they use) with curl, so it works behind
// the same proxy as the rest of the tooling, serves them with the game's own three.js to a headless Chrome, and saves
// each render. The Polyfork modules are only read for the render; they are never copied into the repo (the licence
// forbids redistributing the files). The game's own modules are read through Vite, for its "@/" paths.
// Chrome: playwright-core's own, or the one at CHROME_PATH.
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { chromium } from "playwright-core";
import { createServer as createVite } from "vite";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "public/portraits");
const work = mkdtempSync(join(tmpdir(), "portraits-"));
mkdirSync(out, { recursive: true });

const vite = await createVite({ configFile: false, root, logLevel: "error", resolve: { alias: { "@": join(root, "src") } }, server: { middlewareMode: true }, appType: "custom" });
let looks;
let base;
let version;
let citizenParams;
let helpersBase;
let helpers;
try {
  ({ portraitLooks: looks } = await vite.ssrLoadModule("/src/rpg/portraits.js"));
  looks = looks();
  ({ POLYFORK_CDN_BASE: base, POLYFORK_HELPERS_BASE: helpersBase, THREE_VERSION: version } = await vite.ssrLoadModule("/src/game/cdn.js"));
  ({ citizenParams } = await vite.ssrLoadModule("/src/game/citizens.js"));
} finally {
  await vite.close();
}

const curl = (url, to) => {
  mkdirSync(dirname(to), { recursive: true });
  execFileSync("curl", ["-sSfL", "-o", to, url]);
};
const addons = new Set();
for (const body of new Set(looks.map((l) => l.body))) {
  const file = join(work, `${body}.mjs`);
  curl(`${base}${body}.mjs`, file);
  for (const [, path] of readFileSync(file, "utf8").matchAll(/from\s+['"]three\/addons\/([^'"]+)['"]/g)) addons.add(path);
}
for (const path of addons) {
  const to = join(work, "addons", path);
  try {
    curl(`https://unpkg.com/three@${version}/examples/jsm/${path}`, to);
  } catch {
    // Where unpkg cannot be reached, the same file from the npm registry's copy of the release.
    if (!existsSync(join(work, "package"))) {
      execFileSync("npm", ["pack", `three@${version}`, "--silent", "--pack-destination", work]);
      execFileSync("tar", ["xzf", join(work, `three-${version}.tgz`), "-C", work, "package/examples/jsm"]);
    }
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(work, "package/examples/jsm", path), to);
  }
}
// Polyfork's clips helper and its Idle clip, served beside the bodies.
helpers = helpersBase;
curl(`${helpers}clips.mjs`, join(work, "clips.mjs"));
curl(`${helpers}anim-idle.json`, join(work, "anim-idle.json"));
for (const file of ["three.module.min.js", "three.core.min.js"]) copyFileSync(join(root, `public/vendor/three-${version}`, file), join(work, file));

writeFileSync(
  join(work, "index.html"),
  `<!doctype html><script type="importmap">{"imports":{"three":"./three.module.min.js","three/addons/":"./addons/"}}</script>
<script type="module">
import * as THREE from "three";
const W = 320, H = 400;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Head and shoulders, front on, standing at ease (Polyfork's Idle clip), lit like the town on a fair day (as the
// mockup the owner chose, 2026-11-24). Framed on the Head bone, so a hat or a pack does not throw it.
const { animate } = await import("./clips.mjs");
window.render = async (body, params) => {
  const { createAsset } = await import("./" + body + ".mjs");
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a98a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(1.5, 3, 4);
  scene.add(sun);
  let model;
  try { model = createAsset(params); } catch { model = createAsset(); }
  scene.add(model);
  try {
    const anim = await animate(model, { clips: ["Idle"], base: location.origin + "/" });
    for (let t = 0; t < 12; t++) anim.update(0.05);
  } catch { /* not one of Polyfork's humanoids: as built */ }
  model.updateMatrixWorld(true);
  let headBone = null;
  let hips = null;
  model.traverse((o) => {
    if (o.isBone && o.name === "Head" && !headBone) headBone = o;
    if (o.isBone && o.name === "Hips" && !hips) hips = o;
  });
  const box = new THREE.Box3().setFromObject(model);
  const h = box.max.y - box.min.y;
  const head = headBone ? headBone.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y - h * 0.16, (box.min.z + box.max.z) / 2);
  // The figure's height from its feet to its head bone (a hat or a pack's bedroll left out), for the distance.
  const tall = Math.max(0.5, head.y - box.min.y + 0.15 * h);
  const y = head.y + tall * 0.02;
  const camera = new THREE.PerspectiveCamera(24, W / H, 0.05, 50);
  camera.position.set(head.x, y, head.z + tall * 1.15);
  camera.lookAt(head.x, y - tall * 0.06, head.z);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/webp", 0.88);
};
window.ready = true;
</script>`,
);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };
const server = createServer((req, res) => {
  try {
    const path = join(work, decodeURIComponent(new URL(req.url, "http://x").pathname));
    const body = readFileSync(path);
    res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ["--no-proxy-server", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.ready);
  const made = {};
  for (const look of looks) {
    const params = { ...citizenParams(look.body), ...look.params };
    const url = await page.evaluate(([b, p]) => window.render(b, p), [look.body, params]);
    writeFileSync(join(out, `${look.slug}.webp`), Buffer.from(url.split(",")[1], "base64"));
    made[look.slug] = look.hash;
  }
  // Pictures of people who no longer speak go.
  for (const file of readdirSync(out)) if (file.endsWith(".webp") && !made[file.slice(0, -5)]) rmSync(join(out, file));
  writeFileSync(join(root, "src/rpg/portraits.json"), JSON.stringify(made, null, 2) + "\n");
  console.log(`${looks.length} portraits in public/portraits`);
} finally {
  await browser.close();
  server.close();
}
