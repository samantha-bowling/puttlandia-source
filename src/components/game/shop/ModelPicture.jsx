import { useEffect, useState } from "react";
import { loadAssetModule, loadThree, spawnAsset } from "@/game/polyfork";
import { applySurface } from "@/game/surface";
import { drawBallSkin } from "@/game/ball-skin";
import { dressCar, loadDecals, undressCar } from "@/game/car-finish";
import { cropAssets, cropKey, dressCrop } from "@/game/crop-dress";
import { cn } from "@/lib/utils";

// A model's picture on a shelf (the Home & Garden counter, phase 2): the real model in the look it sells in, drawn once
// into a picture and kept. A shelf holds a dozen or more, and a phone has room for few WebGL contexts, so every picture
// is drawn in turn by ONE renderer, shared and kept, never one canvas each; the piece the player opens turns live on a
// ModelStage. `fallback` stands until the picture is there, and for good if the model cannot be had.
const SIZE = 256;
const pictures = new Map(); // key -> data URL, or null when it could not be drawn
const waiting = new Map(); // key -> [resolve]
const queue = [];
let shared = null;
let working = false;
// The shared renderer is let go once the shelf is drawn (review of #316, 2026-11-23), so it never holds a WebGL context
// the garden or the town needs; the next picture makes a new one. A context the browser takes away (iOS does) is let go
// too, and the picture being drawn is not kept, so a blank one never stands in for the model.
const IDLE_MS = 3000;
let idle = 0;
function release() {
  if (!shared) return;
  const { renderer } = shared;
  shared = null;
  try {
    renderer.dispose();
    renderer.forceContextLoss();
  } catch {
    // Already gone.
  }
}

async function painter() {
  if (shared) return shared;
  const THREE = await loadThree();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (shared?.canvas === canvas) shared = null;
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ae9a, 1.6));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sun.position.set(-1.2, 2.5, 2);
  scene.add(sun);
  shared = { THREE, renderer, scene, canvas };
  return shared;
}

// The words and marks drawn on a model's named faces (as the ModelStage draws them): { name: { key, w, h, draw(g, w, h) } }.
function paintFaces(THREE, model, faces) {
  const made = [];
  for (const [name, spec] of Object.entries(faces || {})) {
    const face = model.getObjectByName(name);
    if (!face?.isMesh || !spec?.draw) continue;
    const w = spec.w || 256;
    const h = spec.h || 256;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    spec.draw(canvas.getContext("2d"), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    face.material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0 });
    made.push(face.material, texture);
  }
  return made;
}

const lookKey = (look) => (look ? JSON.stringify(look) : "");
const keyOf = (spec) =>
  spec.ball
    ? JSON.stringify(["ball", spec.ball.id || "", spec.ball.finish || ""])
    : JSON.stringify([spec.asset, spec.params || {}, spec.surface || "", Object.entries(spec.faces || {}).map(([name, face]) => [name, face?.key || ""]), spec.side ? "side" : "", cropKey(spec.crop), lookKey(spec.dress?.decal), lookKey(spec.dress?.trim)]);

// A ball look on the ball (the Golf counter, 2026-11-24): the sphere the piece page turns (LiveBall.jsx), its skin drawn
// by drawBallSkin, in the same material, held still.
function ballModel(THREE, item) {
  const skin = document.createElement("canvas");
  skin.width = 256;
  skin.height = 128;
  drawBallSkin(skin.getContext("2d"), 256, 128, item);
  const texture = new THREE.CanvasTexture(skin);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: item.pattern === "metallic" || item.finish ? 0.24 : 0.42,
    metalness: item.pattern === "metallic" ? 0.35 : item.finish ? 0.2 : 0,
    emissive: new THREE.Color(item.emissive || "#000000"),
    emissiveIntensity: 0.1,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), material);
  ball.rotation.y = -0.6;
  return { model: ball, made: [texture, material] };
}

async function draw(spec) {
  const { asset, params, surface, faces, ball, dress, crop } = spec;
  if (dress) await loadDecals();
  // A plant's vegetables (src/game/crop-dress.js): their models, fetched with the plant's.
  const needs = crop ? cropAssets(crop) : [];
  const vegMods = needs.length ? await Promise.all(needs.map((id) => loadAssetModule(id))) : [];
  const [{ THREE, renderer, scene, canvas }, mod] = await Promise.all([painter(), ball ? null : loadAssetModule(asset)]);
  const built = ball ? ballModel(THREE, ball) : null;
  const model = built ? built.model : mod ? spawnAsset(mod, params || {}) : null;
  if (!model) return null;
  if (crop) dressCrop(THREE, model, crop, Object.fromEntries(needs.map((id, n) => [id, vegMods[n]]).filter(([, mod]) => mod)), spawnAsset);
  if (surface) applySurface(THREE, model, surface);
  // A car's decal and trim, as the Garage's turntable draws them (src/game/car-finish.js).
  if (dress) {
    model.updateMatrixWorld(true);
    dressCar(THREE, model, dress);
  }
  const painted = [...(built?.made || []), ...paintFaces(THREE, model, faces)];
  scene.add(model);
  // Three-quarters from the front right and a little above, as the ModelStage sees it.
  const box = new THREE.Box3().setFromObject(model);
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  // A ball fills its picture; a car is seen along its flank, where a decal and a trim show; anything else three-quarters.
  const radius = ball ? 1 : dress || spec.side ? Math.max(size.x, size.z) * 0.56 : size.length() / 2;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 200);
  const fit = (radius / Math.sin(THREE.MathUtils.degToRad(15))) * (ball ? 1.02 : 0.92);
  const along = size.z >= size.x; // the car's length runs along z: look from x
  if (ball) camera.position.set(centre.x, centre.y + fit * 0.18, centre.z + fit * 0.98);
  else if (dress || spec.side) camera.position.set(centre.x + (along ? fit * 0.86 : fit * 0.36), centre.y + fit * 0.3, centre.z + (along ? fit * 0.36 : fit * 0.86));
  else camera.position.set(centre.x + fit * 0.5, centre.y + fit * 0.38, centre.z + fit * 0.78);
  camera.lookAt(centre);
  renderer.render(scene, camera);
  // Drawn on a context that has since been lost: no picture (the stand-in stays), and the next one starts afresh.
  const lost = renderer.getContext()?.isContextLost?.() || shared?.canvas !== canvas;
  const url = lost ? null : canvas.toDataURL("image/png");
  scene.remove(model);
  if (dress) undressCar(model);
  model.traverse((node) => node.geometry?.dispose?.());
  for (const thing of painted) thing.dispose();
  return url;
}

async function work() {
  if (working) return;
  working = true;
  clearTimeout(idle);
  while (queue.length) {
    const job = queue.shift();
    let url = null;
    try {
      url = await draw(job);
    } catch {
      url = null;
    }
    // A picture that could not be drawn is not kept, so a later visit (back online, a new context) tries again.
    if (url) pictures.set(job.key, url);
    for (const resolve of waiting.get(job.key) || []) resolve(url);
    waiting.delete(job.key);
  }
  working = false;
  idle = setTimeout(release, IDLE_MS);
}

function pictureOf(spec) {
  const key = keyOf(spec);
  if (pictures.has(key)) return Promise.resolve(pictures.get(key));
  return new Promise((resolve) => {
    if (!waiting.has(key)) {
      waiting.set(key, []);
      queue.push({ ...spec, key });
    }
    waiting.get(key).push(resolve);
    work();
  });
}

// `spec`: { asset, params, surface, faces, dress } (src/game/home-preview.js; `faces` as the ModelStage's, keyed by `key`;
// `dress`: a car's { decal, trim, band }), or { ball } for a ball look. Decorative: the caller names the piece in words.
export default function ModelPicture({ spec, className, style, fallback = null }) {
  const key = spec ? keyOf(spec) : "";
  const [url, setUrl] = useState(() => (key && pictures.has(key) ? pictures.get(key) : undefined));
  useEffect(() => {
    if (!spec?.asset && !spec?.ball) return undefined;
    let live = true;
    if (pictures.has(key)) setUrl(pictures.get(key));
    else pictureOf(spec).then((found) => live && setUrl(found));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <span aria-hidden="true" className={cn("relative block", className)} style={style}>
      {url ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-contain" /> : fallback}
    </span>
  );
}
