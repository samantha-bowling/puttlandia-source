/* global URL, process, window, Buffer, console */
// Renders the fish's pictures for the tin (public/fish/<id>.webp) from their bodies, built with the looks in
// src/rpg/pastimes/fish-looks.js, so the pictures and the fish held up in 3D are the same fish, and the plain pictures
// the generated fish are tinted from (_koi, _<kind>-<pattern>). Run it again after changing a look:
// `npm run fish:pictures`, or `npm run fish:pictures -- <name> <name>` for only those (a fish's id, or a plain
// picture's name such as `_trout-stripe`). The owner's fish kit is read from public/models/, the Polyfork bodies
// fetched.
//
// It fetches the bodies (and the one three.js add-on they use) with curl, so it works behind the same proxy as the
// rest of the tooling, serves them with the game's own three.js to a headless Chrome, and saves each render. The
// Polyfork modules are only read for the render; they are never copied into the repo (the licence forbids
// redistributing the files). Chrome: playwright-core's own, or the one at CHROME_PATH.
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { chromium } from "playwright-core";
import { POLYFORK_CDN_BASE, THREE_VERSION } from "../src/game/cdn.js";
import { FISH_KIT, GEN_PICTURES, LOOKS, PLAIN_KOI, lookOf } from "../src/rpg/pastimes/fish-looks.js";
// Our own models ("own-<name>", src/game/polyfork.js OWN_PREFIX) are served from public/models/<name>.mjs.
const OWN_PREFIX = "own-";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "public/fish");
const work = mkdtempSync(join(tmpdir(), "fish-"));
mkdirSync(out, { recursive: true });
mkdirSync(join(work, "addons/utils"), { recursive: true });

const curl = (url, to) => execFileSync("curl", ["-sSfL", "-o", to, url]);
// Only the fish asked for (all of them when none are named), and the plain koi only with all of them.
const only = process.argv.slice(2);
const chosen = Object.keys(LOOKS).filter((id) => !only.length || only.includes(id));
const unknown = only.filter((name) => !LOOKS[name] && !GEN_PICTURES.some((p) => p.name === name));
if (unknown.length) throw new Error(`No fish or plain picture called: ${unknown.join(", ")}`);
const bodies = [...new Set([...chosen.map((id) => LOOKS[id][0]), ...(only.length ? [] : ["koi-base", FISH_KIT])])];
for (const body of bodies) {
  if (body.startsWith(OWN_PREFIX)) copyFileSync(join(root, "public/models", `${body.slice(OWN_PREFIX.length)}.mjs`), join(work, `${body}.mjs`));
  else curl(`${POLYFORK_CDN_BASE}${body}.mjs`, join(work, `${body}.mjs`));
}
const ADDON = "examples/jsm/utils/BufferGeometryUtils.js";
try {
  curl(`https://unpkg.com/three@${THREE_VERSION}/${ADDON}`, join(work, "addons/utils/BufferGeometryUtils.js"));
} catch {
  // Where unpkg cannot be reached, the same file from the npm registry's copy of the release.
  execFileSync("npm", ["pack", `three@${THREE_VERSION}`, "--silent", "--pack-destination", work]);
  execFileSync("tar", ["xzf", join(work, `three-${THREE_VERSION}.tgz`), "-C", work, `package/${ADDON}`]);
  copyFileSync(join(work, "package", ADDON), join(work, "addons/utils/BufferGeometryUtils.js"));
}
for (const file of ["three.module.min.js", "three.core.min.js"]) copyFileSync(join(root, `public/vendor/three-${THREE_VERSION}`, file), join(work, file));

writeFileSync(
  join(work, "index.html"),
  `<!doctype html><script type="importmap">{"imports":{"three":"./three.module.min.js","three/addons/":"./addons/"}}</script>
<script type="module">
import * as THREE from "three";
const W = 384, H = 192;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// The fish side on, nose to the left, lit like the town on a fair day, filling the frame.
window.render = async (body, look) => {
  const { createAsset } = await import("./" + body + ".mjs");
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff8e7, 0x8a7f6a, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 3, 1.5);
  scene.add(sun);
  const model = createAsset(look);
  scene.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  // Every body faces along z (Polyfork's animals and the owner's kit), so it is framed side on along z, whichever way is
  // longer: a sea turtle is wider across its flippers than it is long, and framed by its width it was seen head on.
  const span = Math.max(size.z, size.y * 2) * 0.54;
  const camera = new THREE.OrthographicCamera(-span, span, span / 2, -span / 2, 0.01, 100);
  camera.position.set(mid.x + 5, mid.y + 0.6 * size.y, mid.z);
  camera.lookAt(mid);
  renderer.render(scene, camera);
  // (Whether its longest side across is x, not z: such a body is still framed along z, but worth a look.)
  return { url: renderer.domElement.toDataURL("image/webp", 0.9), alongX: size.x > size.z };
};
window.ready = true;
</script>`,
);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript" };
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
  const save = async (name, body, look) => {
    const { url, alongX } = await page.evaluate(([b, l]) => window.render(b, l), [body, look]);
    if (alongX) console.warn(`${name}: ${body} is longer across x than along z; it is framed along z (side on), so check the picture`);
    writeFileSync(join(out, `${name}.webp`), Buffer.from(url.split(",")[1], "base64"));
  };
  for (const id of chosen) await save(id, LOOKS[id][0], lookOf({ id }));
  // The plain pictures the generated fish are tinted from: the koi, and the kit fish of each kind and pattern.
  if (!only.length) await save("_koi", "koi-base", PLAIN_KOI);
  const plains = GEN_PICTURES.filter((p) => !only.length || only.includes(p.name));
  if (plains.length && !bodies.includes(FISH_KIT)) copyFileSync(join(root, "public/models", `${FISH_KIT.slice(OWN_PREFIX.length)}.mjs`), join(work, `${FISH_KIT}.mjs`));
  for (const plain of plains) await save(plain.name, FISH_KIT, plain.look);
  console.log(`${chosen.length + plains.length + (only.length ? 0 : 1)} pictures in public/fish`);
} finally {
  await browser.close();
  server.close();
}
