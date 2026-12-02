/* global URL, process, window, Buffer, console */
// Renders the pictures the flat screens show of things the world draws in 3D, from the same models, so a gnome's index
// card, a rosette on a screen and a keepsake in the tray are the very thing in the garden (2026-11-22; the fish have
// their own script, fish-pictures.mjs, the same shape). Run it again after changing a model or a look:
// `npm run model:pictures`.
//
//   public/gnomes/<id>.webp        each census gnome, in its own pose and coat (src/rpg/pastimes/gnome-cast.js)
//   public/rosettes/<place>.png    the owner's rosette in each place's colours (rosetteLook in src/lib/rosette.js),
//                                  its middle left plain: the screen writes the place on it (src/rpg/ui/Rosette.jsx)
//   public/keepsakes/<piece>.png   Volume One's keepsakes as the garden has them (src/game/home-layout.js)
//   public/cars/<id>.webp          each car in the motor pool in its factory colours (CARS in src/lib/garage.js), seen
//                                  from the front quarter (2026-11-22, replacing the flat drawings)
//   public/sketches/<place>.webp   each place's landmark (LANDMARKS in src/lib/game-data/landmarks.js; Puttington's
//                                  clock tower) as a pen sketch on clear ground, for its folio in the Census Book
//                                  (src/rpg/ui/Census.jsx; owner, 2026-11-24, layout A): ink outlines and edges over a
//                                  paper wash, hatched in shadow
//   public/ministry/rubber-stamp.png  the owner's rubber stamp, side on, for the stamping moment (set "stamp")
//   public/ministry/ink-pad.png, public/fishing/boot.png, public/keepsakes/sashstand.png
//                                  the owner's ink pad, old boot and sash on its stand (set "props", 2026-12-01)
//
// Only some: name the sets, `npm run model:pictures -- cars` (gnomes, rosettes, keepsakes, cars, sketches, stamp, props).
//
// The owner's models come from public/models. Polyfork's are fetched with curl, only read for the render and never
// copied into the repo (the licence forbids redistributing the files). The game's own three.js, a headless Chrome
// (playwright-core's own, or the one at CHROME_PATH).
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { chromium } from "playwright-core";
import { POLYFORK_CDN_BASE, THREE_VERSION } from "../src/game/cdn.js";
import { CAST, gnomeParams } from "../src/rpg/pastimes/gnome-cast.js";
import { HOME_PIECES } from "../src/game/home-layout.js";
import { ROSETTE_FRAME, ROSETTE_MIDDLE, ROSETTE_PLACES as PLACES, rosetteLook } from "../src/lib/rosette.js";
import { LANDMARKS } from "../src/lib/game-data/landmarks.js";

const root = new URL("..", import.meta.url).pathname;
// The motor pool, read from its file: src/lib/garage.js imports through the app's "@/" paths, which plain node cannot
// follow, and its list is plain data (ids, asset ids and knobs), read here as written.
const CARS = (() => {
  const text = readFileSync(join(root, "src/lib/garage.js"), "utf8");
  const start = text.indexOf("export const CARS = [");
  const end = text.indexOf("\n];", start);
  return new Function(`return ${text.slice(text.indexOf("[", start), end + 3)}`)();
})();
const work = mkdtempSync(join(tmpdir(), "model-pictures-"));
mkdirSync(join(work, "addons/utils"), { recursive: true });

// What is rendered. A rosette is framed exactly (ROSETTE_FRAME, in the model's metres), so its middle is always at the
// same place in the picture, where src/rpg/ui/Rosette.jsx writes the place.
const KEEPSAKES = ["sprinklejar", "sailscrap", "moonmilk"];
const CAR_PICTURE = { w: 200, h: 120, yaw: -0.95, lift: 0.32 };
// A folio's sketch: drawn at about twice the page's width for it, from the front quarter and a little above.
const SKETCH = { w: 480, h: 360, yaw: 0.65, lift: 0.3, sketch: true, type: "image/webp" };
// Puttington's is the Records Office's clock tower, the Census Book's own building (its colours do not matter in ink).
const SKETCHED = [["puttington", { asset: "clock-tower-752081", params: { storeys: 3 } }], ...Object.entries(LANDMARKS)];
// Plain shapes read better from their own angle (2026-11-24): the clam from higher up, so its seam and opening show;
// the cake with all its layers and drips, from a little above.
const SKETCH_LOOKS = {
  "soggy-bottom": { yaw: 0.2, lift: 0.9 },
  "fondant-hills": { yaw: 0.5, lift: 0.4, params: { layers: 4, drips: 8 } },
};

const sets = process.argv.slice(2);
const wanted = (set) => !sets.length || sets.includes(set);
const jobs = [
  ...CAST.map((id) => ({ set: "gnomes", out: `public/gnomes/${id}.webp`, module: "own-gnome", opts: gnomeParams(id).model, view: { w: 140, h: 176, yaw: 0.45, lift: 0.25, type: "image/webp" } })),
  ...PLACES.map((place) => ({ set: "rosettes", out: `public/rosettes/${place}.png`, module: "own-prize-rosette", opts: rosetteLook(place), view: { w: 240, h: 377, yaw: 0, lift: 0, frame: ROSETTE_FRAME, type: "image/png" } })),
  ...KEEPSAKES.map((piece) => ({ set: "keepsakes", out: `public/keepsakes/${piece}.png`, module: HOME_PIECES[piece].asset, opts: HOME_PIECES[piece].params || {}, view: { w: 160, h: 160, yaw: 0.55, lift: 0.35, type: "image/png" } })),
  // Drawn at twice the motor pool's widest (78 px), for sharp phones.
  ...CARS.map((car) => ({ set: "cars", out: `public/cars/${car.id}.webp`, module: car.asset, opts: car.params || {}, view: { w: CAR_PICTURE.w, h: CAR_PICTURE.h, yaw: CAR_PICTURE.yaw, lift: CAR_PICTURE.lift, type: "image/webp" } })),
  ...SKETCHED.map(([place, mark]) => {
    const look = SKETCH_LOOKS[place] || {};
    return { set: "sketches", out: `public/sketches/${place}.webp`, module: mark.asset, opts: { ...(mark.params || {}), ...(look.params || {}) }, view: { ...SKETCH, ...(look.yaw === undefined ? {} : { yaw: look.yaw }), ...(look.lift === undefined ? {} : { lift: look.lift }) } };
  }),
  // Side on and a touch above, so its handle, ferrule, block and rubber all show as it comes down on the page.
  { set: "stamp", out: "public/ministry/rubber-stamp.png", module: "own-ministry-props", opts: { kind: "rubber-stamp" }, view: { w: 220, h: 264, yaw: 0, lift: 0.08, type: "image/png" } },
  // The owner's other ministry props, given places 2026-12-01: the ink pad in the visa page's corner while a stamp
  // lands, the old boot on the fishing card when one is reeled in, and the marshal's sash on its stand for the tray.
  // The ink pad as a strip of its lid opening (the model's `pad-lid` hinge, closed to open), stepped through on the page.
  { set: "props", out: "public/ministry/ink-pad.png", module: "own-ministry-props", opts: { kind: "ink-pad" }, view: { w: 160, h: 140, yaw: 0.45, lift: 0.5, type: "image/png", strip: { part: "pad-lid", axis: "x", from: 0, to: -100, frames: 8 } } },
  { set: "props", out: "public/fishing/boot.png", module: "own-ministry-props", opts: { kind: "old-boot" }, view: { w: 180, h: 160, yaw: 0.65, lift: 0.22, type: "image/png" } },
  { set: "props", out: "public/keepsakes/sashstand.png", module: "own-ministry-props", opts: HOME_PIECES.sashstand.params, view: { w: 160, h: 160, yaw: 0.55, lift: 0.35, type: "image/png" } },
].filter((job) => wanted(job.set));

// The modules: ours from public/models, Polyfork's fetched.
const curl = (url, to) => execFileSync("curl", ["-sSfL", "-o", to, url]);
for (const id of new Set(jobs.map((job) => job.module))) {
  if (id.startsWith("own-")) copyFileSync(join(root, "public/models", `${id.slice(4)}.mjs`), join(work, `${id}.mjs`));
  else curl(`${POLYFORK_CDN_BASE}${id}.mjs`, join(work, `${id}.mjs`));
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
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Lit like the town on a fair day; seen from the front, turned by \`yaw\` and from a little above (\`lift\`), filling
// the frame, or framed exactly (\`frame\`, straight on).
window.render = async (module, opts, view) => {
  const mod = await import("./" + module + ".mjs");
  const create = mod.createAsset || mod.default;
  renderer.setSize(view.w, view.h);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff8e7, 0x8a7f6a, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(1.5, 3, 2.5);
  scene.add(sun);
  const model = create(opts);
  scene.add(model);
  model.updateMatrixWorld(true);
  if (view.sketch) inkIn(model);
  // A strip (\`strip\`: a named part turned on its axis from \`from\` to \`to\` degrees over \`frames\`): the frames side by
  // side in one picture, all framed alike (round every pose), for the screen to step through.
  const strip = view.strip;
  const part = strip && model.getObjectByName(strip.part);
  const poseAt = (i) => {
    if (!part) return;
    part.rotation[strip.axis] = ((strip.from + ((strip.to - strip.from) * i) / (strip.frames - 1)) * Math.PI) / 180;
    model.updateMatrixWorld(true);
  };
  const aspect = view.w / view.h;
  let camera;
  if (view.frame) {
    const f = view.frame;
    camera = new THREE.OrthographicCamera(f.x0, f.x1, f.y1, f.y0, 0.01, 100);
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);
  } else {
    const box = new THREE.Box3().setFromObject(model);
    if (part) for (let i = 0; i < strip.frames; i++) {
      poseAt(i);
      box.union(new THREE.Box3().setFromObject(model));
    }
    const mid = box.getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(Math.sin(view.yaw), view.lift, Math.cos(view.yaw)).normalize();
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    camera.position.copy(mid).addScaledVector(dir, 10);
    camera.lookAt(mid);
    camera.updateMatrixWorld(true);
    // Fit: the box's corners as the camera sees them, with a little room.
    const inv = camera.matrixWorldInverse;
    let x = 0, y = 0;
    for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(cx, cy, cz).applyMatrix4(inv);
      x = Math.max(x, Math.abs(p.x));
      y = Math.max(y, Math.abs(p.y));
    }
    const half = Math.max(x / aspect, y) * 1.06;
    camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half;
    camera.updateProjectionMatrix();
  }
  if (part) {
    const sheet = document.createElement("canvas");
    sheet.width = view.w * strip.frames;
    sheet.height = view.h;
    const pen = sheet.getContext("2d");
    for (let i = 0; i < strip.frames; i++) {
      poseAt(i);
      renderer.render(scene, camera);
      pen.drawImage(renderer.domElement, i * view.w, 0);
    }
    return sheet.toDataURL(view.type, 0.9);
  }
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL(view.type, 0.9);
};
// A pen sketch (the Census Book's folios): every surface a paper wash in three tones by the light, the darkest
// hatched; an ink outline round each part (its back faces, pushed out a little) and ink along its sharp edges.
const INK = new THREE.Color("#3B2A1E");
const PAPER = new THREE.Color("#FBF4E4");
function inkIn(model) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const reach = Math.max(size.x, size.y, size.z);
  const wash = new THREE.ShaderMaterial({
    uniforms: { paper: { value: PAPER }, ink: { value: INK }, light: { value: new THREE.Vector3(0.5, 0.8, 0.35).normalize() } },
    vertexShader: "varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 paper; uniform vec3 ink; uniform vec3 light; varying vec3 vN; void main(){ float d = dot(normalize(vN), light); float t = d > 0.4 ? 0.0 : (d > -0.05 ? 0.16 : 0.3); float h = 0.0; if (t > 0.1 && mod(gl_FragCoord.x + gl_FragCoord.y, 7.0) < 1.6) h = 0.45; gl_FragColor = vec4(mix(paper, ink, t + h), 1.0); }",
  });
  const hull = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ink: { value: INK }, w: { value: reach * 0.006 } },
    vertexShader: "uniform float w; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * w, 1.0); }",
    fragmentShader: "uniform vec3 ink; void main(){ gl_FragColor = vec4(ink, 1.0); }",
  });
  const edges = new THREE.LineBasicMaterial({ color: INK });
  const meshes = [];
  model.traverse((o) => o.isMesh && meshes.push(o));
  for (const mesh of meshes) {
    mesh.material = wash;
    mesh.add(new THREE.Mesh(mesh.geometry, hull));
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 32), edges));
  }
}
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
  page.on("pageerror", (err) => console.error(err.message));
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.ready);
  for (const job of jobs) {
    const url = await page.evaluate(([m, o, v]) => window.render(m, o, v), [job.module, job.opts, job.view]);
    mkdirSync(join(root, job.out, ".."), { recursive: true });
    writeFileSync(join(root, job.out), Buffer.from(url.split(",")[1], "base64"));
  }
  console.log(`${jobs.length} pictures (${sets.length ? sets.join(", ") : "all"}; rosette middle ${ROSETTE_MIDDLE} up)`);
} finally {
  await browser.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
