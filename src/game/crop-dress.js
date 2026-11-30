// The vegetables on a garden plant (docs/design/produce-show.md, phase 1; owner, 2026-11-24). Five plants grow as one
// Polyfork plant (`bed-crop-plant`), told apart only by their leaves; each now carries its own vegetable, the very
// model the seed picker shows (`produce` in PLANTS), placed on the plant by this dressing, as src/game/car-finish.js
// dresses a car. The vegetables come in small and green as the plant fills out (its leafy stage), are ripe on the day
// it ripens, and keep growing, a little each day, for a week after (CROP_DAYS): more pods, more red, a bigger marrow.
// The carrot grows as carrots: its leaves give way to three or four carrots in the soil, their shoulders showing.
//
// PURE but for `dressCrop` (three.js passed in): a garden spot and a day in, the parts out. Every placement is seeded
// by the spot (its bed and place) and the day it was sown, so two plants of a kind never look the same and every
// device draws one plant the same.

import { createSeededRng } from "@/game/rng";
import { GROW_DAYS, PLANTS, growthOf } from "@/game/home-layout";
import { TONICS, hybridOf, isTonic } from "@/game/tonic-list";
import { applySurface } from "@/game/surface";

// Days a ripe plant keeps changing, then it stays as it is (owner, 2026-11-24: a week, not a month).
export const CROP_DAYS = GROW_DAYS;
// The growth (0 to 1) from which the vegetables show: the plant's leafy stage (stages sprout, young, leafy, ripe).
export const CROP_FROM = 2 / 3;
// Days a Giant (Grandma's Secret Feed) keeps growing, and how big it gets by then, over a plain one at its week's end.
export const GIANT_DAYS = 14;
export const GIANT_SIZE = 2.5;
// A show plate's top, and its size round the vegetables (phase 3).
const PLATE_TOP = 0.03;
const D = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const round = (n) => Math.round(n * 1000) / 1000;

// A garden spot on a day as its vegetables need it: { plant, growth, past (whole days since ripe, to CROP_DAYS), seed },
// or null for a plant that carries none. `where`: the spot's own name ("bed-1:0"), for the seed.
// `treat`: the tonics it was tended with (phase 2), which show once it is ripe; a Giant keeps growing to GIANT_DAYS.
export function cropOf(spot, today, where = "") {
  const plant = PLANTS[spot?.plant];
  if (!plant?.crop) return null;
  const { growth, ripe, age } = growthOf(spot, today);
  const treat = Array.isArray(spot.treat) ? spot.treat.filter(isTonic) : [];
  const past = ripe ? Math.min(treat.includes("giant") ? GIANT_DAYS : CROP_DAYS, Math.max(0, age - plant.days)) : 0;
  return { plant: spot.plant, growth: Math.round(growth * 100) / 100, ripe, past, seed: `crop|${where}|${spot.day}|${spot.plant}`, ...(treat.length ? { treat } : {}) };
}

// The tonics that show on a crop: only once it is ripe, and only those that suit the plant.
export function shownTonics(crop) {
  if (!crop?.ripe || !Array.isArray(crop.treat)) return [];
  return crop.treat.filter((id) => isTonic(id) && (!TONICS[id].only || TONICS[id].only === crop.plant));
}

// The parts of a plant's crop: { hideHost, parts: [{ asset, s, x, y, z, rx, ry, rz, green }] }, in the plant model's
// own frame (before the garden scales it). `green`: an unripe vegetable, drawn green. `low`: how far below the soil the
// lowest part reaches (a carrot's root), so the garden does not lift the plant to stand it on its lowest point.
export function cropParts(crop) {
  const none = { hideHost: false, parts: [], low: 0 };
  const plant = PLANTS[crop?.plant];
  if (!plant?.crop || !plant.produce) return none;
  const asset = plant.produce;
  const rng = createSeededRng(crop.seed || crop.plant);
  const jitter = (n) => (rng() - 0.5) * 2 * n;
  const growing = !crop.ripe && crop.growth >= CROP_FROM;
  if (!crop.ripe && !growing) return none;
  const t = crop.ripe ? Math.min(1, (crop.past || 0) / CROP_DAYS) : 0;
  const day = crop.ripe ? Math.min(CROP_DAYS, crop.past || 0) : -1;
  const turn = jitter(25) * D; // the whole crop turned a little round the stem
  const around = (a, r, y, extra = {}) => {
    const ang = a * D + turn;
    return { asset, x: round(Math.cos(ang) * r), y: round(y), z: round(Math.sin(ang) * r), ...extra };
  };
  const parts = [];
  let hideHost = false;
  switch (crop.plant) {
    case "marrow": {
      // One zucchini, thumb-sized while the plant fills out; ripe, it fattens into a marrow (2.5x by the week's end),
      // and a second, smaller one comes up by day 4.
      const s = growing ? 0.6 : lerp(1.6, 3.6, t);
      parts.push({ asset, s: round(s), x: round(0.12 + s * 0.03), y: 0, z: round(0.18 + s * 0.04), ry: round((70 + jitter(15)) * D), rx: 0, rz: 0 });
      if (day >= 4) parts.push({ asset, s: round(lerp(1.0, 1.5, (day - 4) / 3)), x: -0.2, y: 0, z: 0.15, ry: round((-60 + jitter(15)) * D), rx: 0, rz: 0 });
      break;
    }
    case "chilli": {
      // Pods hung round the plant: two small green ones while it grows; ripe, three with two red, to seven all red.
      const count = growing ? 2 : [3, 3, 4, 5, 6, 6, 7, 7][day];
      const red = growing ? 0 : [2, 2, 3, 3, 4, 5, 6, 7][day];
      const s = growing ? 0.9 : lerp(1.5, 1.75, t);
      const start = rng() * 360;
      for (let i = 0; i < count; i += 1) {
        const a = start + (i / count) * 360 + jitter(10);
        parts.push(around(a, 0.2 + jitter(0.015), growing ? 0.12 : 0.2 + rng() * 0.04, { s: round(s), rx: 0, ry: round(-(a * D + turn)), rz: round(-80 * D), green: i >= red }));
      }
      break;
    }
    case "eggplant": {
      // A small green bud while it grows; ripe, two eggplants under the leaves, a third by day 4, all fattening.
      if (growing) {
        parts.push(around(60, 0.15, 0.16, { s: 0.6, rx: 0, ry: 0, rz: 0, green: true }));
        break;
      }
      const count = day >= 4 ? 3 : 2;
      const s = lerp(1.35, 1.75, t);
      [60, 190, 310].slice(0, count).forEach((a, i) => parts.push(around(a + jitter(12), 0.17 + jitter(0.01), [0.12, 0.16, 0.1][i], { s: round(s), rx: 0, ry: round(jitter(0.5)), rz: round((8 + jitter(6)) * D) })));
      break;
    }
    case "broccoli": {
      // A small green button in the heart while it grows; ripe, a head that swells to 1.6x by the week's end.
      parts.push({ asset, s: round(growing ? 0.9 : lerp(2.0, 3.2, t)), x: 0, y: growing ? 0.34 : 0.3, z: 0, rx: 0, ry: round(rng() * Math.PI * 2), rz: 0 });
      break;
    }
    case "carrot": {
      // Carrots in the soil, in place of the leaves: their tops only while they grow, then their orange shoulders, a
      // fourth coming up by day 4, all fattening (1.3x by the week's end).
      hideHost = true;
      const count = growing || day < 4 ? 3 : 4;
      const grow = growing ? 0.85 : lerp(1, 1.3, t);
      const spots = [[20, 0.17, 2.6], [140, 0.18, 2.4], [260, 0.16, 2.5], [0, 0, 2.8]];
      for (const [a, r, base] of spots.slice(0, count)) {
        const s = base * grow;
        // Sunk so the shoulder just shows when ripe; deeper while growing, so only the leaves are up.
        parts.push(around(a + jitter(12), r, -(growing ? 0.25 : 0.165) * s, { s: round(s), rx: 0, ry: round(jitter(Math.PI)), rz: round(jitter(6) * D) }));
      }
      break;
    }
    default:
      return none;
  }
  // What the tonics do to the layout (phase 2); colours, faces, finishes and motion are drawn by dressCrop.
  const tonics = shownTonics(crop);
  if (tonics.includes("giant")) {
    // Past the plain week's size, to GIANT_SIZE times it by GIANT_DAYS, spreading out as it swells.
    const g = 1 + (GIANT_SIZE - 1) * Math.max(0, Math.min(1, ((crop.past || 0) - CROP_DAYS / 2) / (GIANT_DAYS - CROP_DAYS / 2)));
    for (const p of parts) {
      p.s = round(p.s * g);
      p.x = round(p.x * Math.sqrt(g));
      p.z = round(p.z * Math.sqrt(g));
      p.y = round(p.y * (p.y < 0 ? g : 1));
    }
  }
  // Thimble Feed: twice as many, each about a quarter of the size (half as long).
  if (tonics.includes("tiny")) {
    const small = [];
    parts.forEach((p, i) => {
      const a = (i * 137 + 40) * D;
      const off = 0.05 + 0.012 * p.s;
      small.push({ ...p, s: round(p.s * 0.5), x: round(p.x + Math.cos(a) * off), z: round(p.z + Math.sin(a) * off) });
      small.push({ ...p, s: round(p.s * 0.5), x: round(p.x - Math.cos(a) * off), z: round(p.z - Math.sin(a) * off), ry: round((p.ry || 0) + 0.9) });
    });
    parts.splice(0, parts.length, ...small);
  }
  if (tonics.includes("curl") && crop.plant === "marrow") {
    // Snailchini: each zucchini wound into a flat spiral on the soil, the biggest in the middle.
    // Out in front of the leaves, so the coil shows: the bigger it grows, the further out.
    parts.forEach((p, i) => Object.assign(p, { curl: true, x: i ? -0.26 : 0.02, z: round(i ? 0.02 : 0.12 + 0.08 * p.s), y: 0, ry: 0, rx: 0, rz: 0 }));
  }
  if (tonics.includes("topsy") && crop.plant === "carrot") {
    // Upside-Down Carrot: root first out of the soil, the leaves underground.
    for (const p of parts) Object.assign(p, { rx: Math.PI, y: round(0.19 * p.s) });
  }
  if (tonics.includes("cloud") && crop.plant === "broccoli") {
    // Cloud Broccoli: the head comes loose and floats above the stalk.
    for (const p of parts) Object.assign(p, { y: round(p.y + 0.45), s: round(p.s * 1.1) });
  }
  // The named hybrids' layouts (phase 4b).
  const hybrid = hybridOf(crop.plant, tonics);
  if (hybrid === "bigcheese" && parts.length > 1) {
    // The Big Cheese: the biggest one bigger still, in the middle; the rest smaller, gathered round it and facing it.
    const order = [...parts].sort((a, b) => b.s - a.s);
    const [big, ...rest] = order;
    Object.assign(big, { s: round(big.s * 1.4), x: 0, z: 0.02 });
    rest.forEach((p, i) => {
      const a = (i / rest.length) * Math.PI * 2 + 0.9;
      const r = 0.2 + 0.06 * big.s;
      Object.assign(p, { s: round(p.s * 0.6), x: round(Math.cos(a) * r), z: round(Math.sin(a) * r), ry: round(Math.atan2(-Math.cos(a), -Math.sin(a))) });
    });
  }
  if (hybrid === "escapee") {
    // The Escapee: a little further from the bed each day past ripe, to the edge of the spot.
    const out = Math.min(0.55, 0.08 * (crop.past || 0) + 0.06);
    parts.forEach((p, i) => {
      const a = i * 2.1 + 0.5;
      Object.assign(p, { x: round(p.x + Math.cos(a) * out), z: round(p.z + Math.sin(a) * out) });
    });
  }
  if (hybrid === "hose") for (const p of parts) if (p.curl) p.hose = true;
  // On a show plate (the Produce Show, phase 3): off the plant and the soil, laid round the plate.
  if (crop.plate) {
    hideHost = true;
    const n = parts.length;
    const LIE = { carrot: [0, 0, Math.PI / 2], eggplant: [0, 0, Math.PI / 2], chilli: [0, 0, 0], marrow: null, broccoli: [0, 0, 0] };
    parts.forEach((p, i) => {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + 0.4;
      const r = n > 1 ? 0.07 + 0.02 * n : 0;
      const lie = p.curl ? null : LIE[crop.plant];
      Object.assign(p, { x: round(Math.cos(a) * r), z: round(Math.sin(a) * r), y: PLATE_TOP + (lie && lie[2] ? round(0.03 * p.s) : 0), ...(lie ? { rx: lie[0], ry: round(a), rz: lie[2] } : {}) });
    });
  }
  if (tonics.includes("float")) for (const p of parts) p.y = round(p.y + (p.y < 0 ? 0.15 + 0.165 * p.s : 0.35));
  // Flatiron Powder and Stretch Juice: drawn by dressCrop along each vegetable's own longest axis.
  const stretch = tonics.includes("stretch") ? 2 : tonics.includes("squash") ? 0.5 : 1;
  // A carrot stands in the soil: sunk by its new length, so its shoulder still shows.
  if (stretch !== 1) for (const p of parts) Object.assign(p, { stretch, y: p.y < 0 ? round(p.y * stretch) : p.y });
  // Carrot model: 0.29 m tall from its tip; the lowest any part reaches below the soil.
  const low = Math.max(0, ...parts.map((p) => -p.y));
  return { hideHost, parts, low, tonics, hybrid, plate: Boolean(crop.plate) };
}

// The models a plant's crop needs, to fetch alongside the plant.
export function cropAssets(crop) {
  const wear = crop?.dress && WEAR_KIND[crop.dress.accessory] ? [WEAR_ASSET] : [];
  return [...new Set([...cropParts(crop).parts.map((p) => p.asset), ...wear])];
}

// A key for the crop as drawn: two days that look the same share one.
export function cropKey(crop) {
  if (!crop) return "";
  const { hideHost, parts, tonics = [] } = cropParts(crop);
  const dress = crop.dress ? `|${crop.dress.accessory}:${(crop.dress.colours || []).join("+")}` : "";
  return parts.length ? `${hideHost ? "h" : ""}${crop.plate ? "p" : ""}${parts.map((p) => `${p.s}${p.green ? "g" : ""}`).join(",")}|${crop.seed}|${tonics.join("+")}${dress}` : "";
}

// A vegetable's own colours turned, keeping their light and shade: `turn(colour)` gives the new colour, or null to
// leave that vertex (a stalk, a calyx) as it is.
function recolour(THREE, model, turn) {
  const c = new THREE.Color();
  model.traverse((node) => {
    if (!node.isMesh) return;
    const colors = node.geometry?.attributes?.color;
    if (colors) {
      const own = colors.clone();
      for (let i = 0; i < own.count; i += 1) {
        c.setRGB(own.getX(i), own.getY(i), own.getZ(i));
        const to = turn(c);
        if (to) own.setXYZ(i, to[0], to[1], to[2]);
      }
      node.geometry = node.geometry.clone();
      node.geometry.setAttribute("color", own);
    } else if (node.material?.color) {
      const to = turn(node.material.color);
      if (!to) return;
      node.material = node.material.clone();
      node.material.color.setRGB(...to);
    }
  });
}
const light = (c) => Math.max(0.35, Math.min(1.25, (c.r + c.g + c.b) / 1.2));
const greenish = (c) => c.g >= c.r && c.g >= c.b;
const tint = (rgb, floor = 0.35) => (c) => (greenish(c) ? null : rgb.map((v) => v * Math.max(floor, light(c))));
// An unripe vegetable: leaf green. Actual Egg: an egg's cream. Ember Chilli: hot orange. Cloud Broccoli: cloud white
// (the head's green too).
const GREEN = [0.37, 0.66, 0.23];
const EGG = [0.86, 0.82, 0.72];
const EMBER = [1, 0.42, 0.12];
// Quail's Eggs: brown speckles, the same on every device (by vertex).
function speckled(THREE, veg) {
  veg.traverse((node) => {
    if (!node.isMesh) return;
    const colors = node.geometry?.attributes?.color;
    if (!colors) return;
    const own = colors.clone();
    for (let i = 0; i < own.count; i += 1) {
      const h = Math.sin(i * 12.9898) * 43758.5453;
      if (h - Math.floor(h) < 0.22) own.setXYZ(i, 0.45, 0.32, 0.2);
    }
    node.geometry = node.geometry.clone();
    node.geometry.setAttribute("color", own);
  });
}

// A vegetable's own copies of its materials, returned, so a tick can change one without the others.
function ownMaterials(veg) {
  const out = [];
  veg.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const copy = (m) => {
      const c = m.clone();
      out.push(c);
      return c;
    };
    node.material = Array.isArray(node.material) ? node.material.map(copy) : copy(node.material);
  });
  return out;
}

// A companion's accessory on a vegetable (phase 4b): the owner's companion wear (models/props/companion-wear.mjs), by the
// accessory's kind, as the garden's companions wear it (src/game/home-companions.js). Hats sit on top; the rest go at
// the front. Only these can be lent: the ones that sit on or in front of something, not round a neck.
export const WEAR_ASSET = "own-companion-wear";
export const WEAR_KIND = Object.freeze({ hat: "straw-boater", feathered: "little-hat", bobble: "bobble-hat", cap: "sports-cap", goggles: "goggles", partyhat: "party-hat", bow: "bow", bowtie: "bow-tie" });
const WEAR_HATS = new Set(["straw-boater", "little-hat", "bobble-hat", "sports-cap", "goggles", "party-hat"]);

// Where the player's citizen stands (world x and z), set each frame by the garden and the town so Hush Powder's
// vegetables can duck when they come near. Null when there is no one (a picture in the shop): then they duck and peek
// on a loop.
let watcher = null;
export function setCropWatcher(at) {
  watcher = at ? { x: at.x, z: at.z } : null;
}
const SHY_NEAR = 1.6;

// Phase 4a's colours: Paintbox's turn of colours, Midnight's near-black, Bleached's white, Stripes' cream.
const PAINTBOX = [
  [0.95, 0.36, 0.6],
  [0.3, 0.6, 0.95],
  [0.98, 0.82, 0.2],
  [0.6, 0.38, 0.9],
  [0.2, 0.78, 0.72],
  [1, 0.55, 0.2],
];
const MIDNIGHT = [0.16, 0.13, 0.26];
const SUNSET = [
  [0.95, 0.45, 0.25],
  [0.98, 0.42, 0.6],
  [1, 0.8, 0.3],
];
const STRIPE = { carrot: [0.25, 0.45, 0.95], chilli: [0.45, 0.92, 0.72], eggplant: [1, 0.86, 0.25], marrow: [0.98, 0.45, 0.7], broccoli: [0.98, 0.45, 0.7] };
const CREAM = [0.98, 0.94, 0.82];
const INSIDE = [0.95, 0.5, 0.15];
const CLOUD = (c) => [0.92, 0.92, 0.88].map((v) => v * Math.max(0.7, Math.min(1.15, light(c) + 0.25)));

// The Snailchini (Curl Cream; phase 5): a smooth tapered zucchini wound like a snail's shell, standing on the soil with
// its stalk end out in front like the snail's head. The Garden Hose (with Stretch Juice) lies flat instead, wound wide
// enough to loop round the bed. Built in the vegetable's own frame (the caller scales it by `s`), with vertex colours,
// so the colour tonics, the finishes and the fading work on it as on a model.
function snailCoil(THREE, s, hose = false) {
  const pts = [];
  const N = 90;
  const fat = 0.012 + 0.012 * s;
  if (hose) {
    for (let i = 0; i <= N; i += 1) {
      const t = i / N;
      const a = t * 3.4 * Math.PI * 2;
      const r = 0.06 + 0.16 * s * (1 - t);
      pts.push(new THREE.Vector3(Math.cos(a) * r, fat, Math.sin(a) * r));
    }
  } else {
    const big = 0.012 + 0.05 * s;
    const centre = big + fat;
    // The head: up and out in front, then down along the soil to the shell.
    pts.push(new THREE.Vector3(0.11 * s + 0.02, fat + 0.035 * s, 0.01), new THREE.Vector3(0.085 * s + 0.015, fat + 0.01 * s, 0.005), new THREE.Vector3(0.04 * s, fat, 0));
    for (let i = 0; i <= N; i += 1) {
      const t = i / N;
      const a = -Math.PI / 2 - t * 2.6 * Math.PI * 2;
      const r = 0.008 + (big - 0.008) * Math.pow(1 - t, 1.15);
      pts.push(new THREE.Vector3(Math.cos(a) * r, centre + Math.sin(a) * r, -t * fat * 0.6));
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const T = 160;
  const R = 10;
  const geometry = new THREE.TubeGeometry(curve, T, 1, R, false);
  const pos = geometry.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const dark = [0.2, 0.42, 0.16];
  const light = [0.5, 0.7, 0.3];
  const stalk = [0.62, 0.55, 0.3];
  for (let i = 0; i <= T; i += 1) {
    const t = i / T;
    const centre = curve.getPointAt(t);
    // Thick at the stalk end, thinning to the tip at the shell's middle (or the hose's).
    const width = fat * (t < 0.03 ? 0.7 + 10 * t : 1 - 0.65 * t);
    for (let j = 0; j <= R; j += 1) {
      const n = i * (R + 1) + j;
      v.fromBufferAttribute(pos, n).sub(centre).multiplyScalar(width).add(centre);
      pos.setXYZ(n, v.x / s, v.y / s, v.z / s);
      const h = Math.sin(n * 12.9898) * 43758.5453;
      const speck = h - Math.floor(h) < 0.12;
      const c = t < 0.03 ? stalk : j % 3 === 0 || speck ? light : dark;
      colours.set(c, n * 3);
    }
  }
  pos.needsUpdate = true;
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }));
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.name = "snailchini";
  group.add(mesh);
  return group;
}


// Vanishing Cream: only a faint outline of the vegetable, see-through.
function ghostly(veg, opacity = 0.28) {
  veg.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const fade = (m) => {
      const out = m.clone();
      out.transparent = true;
      out.opacity = opacity;
      out.depthWrite = false;
      return out;
    };
    node.material = Array.isArray(node.material) ? node.material.map(fade) : fade(node.material);
    node.castShadow = false;
  });
}

// Dragon's Breath: the pods glow.
function glowing(THREE, veg) {
  veg.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const warm = (m) => {
      const out = m.clone();
      if (out.emissive) {
        out.emissive = new THREE.Color(0xff6a1a);
        out.emissiveIntensity = 0.45;
      }
      return out;
    };
    node.material = Array.isArray(node.material) ? node.material.map(warm) : warm(node.material);
  });
}

const flat = (THREE, colour) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6, metalness: 0 });

// Tickle Tonic and Moustache Wax: googly eyes and a moustache on a vegetable's front (+z), sized to it; Lullaby Feed
// closes the eyes, Choir Feed opens a mouth (`mouths` gathers them, for the tick). Each piece is fastened to the
// vegetable (`attach`, keeping where it is), so it moves with it.
function faceOn(THREE, group, veg, { eyes, closed, lidded = false, mouth, moustache }, made, mouths) {
  veg.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(veg);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const r = Math.max(0.012, Math.min(0.06, Math.min(size.x, size.y, size.z) * 0.2));
  const front = box.max.z;
  const y = centre.y + size.y * 0.12;
  const pieces = [];
  if (eyes && closed) {
    // Shut: a dark curve each, like a smile on its side.
    const lid = new THREE.TorusGeometry(r * 0.7, r * 0.16, 5, 10, Math.PI);
    made.push(lid);
    for (const side of [-1, 1]) {
      const shut = new THREE.Mesh(lid, made.black);
      shut.position.set(centre.x + side * r * 1.15, y, front + r * 0.1);
      shut.rotation.z = Math.PI;
      pieces.push(shut);
    }
  } else if (eyes) {
    const white = new THREE.IcosahedronGeometry(r, 1);
    const black = new THREE.IcosahedronGeometry(r * 0.5, 1);
    made.push(white, black);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(white, made.white);
      eye.position.set(centre.x + side * r * 1.15, y, front);
      const pupil = new THREE.Mesh(black, made.black);
      pupil.position.set(centre.x + side * r * 1.15 + side * r * 0.12, y - r * (lidded ? 0.35 : 0.15), front + r * 0.72);
      pieces.push(eye, pupil);
      // The Daydreamer's eyes are half shut: a lid over the top half of each.
      if (lidded) {
        const lid = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), made.lid);
        made.push(lid.geometry);
        lid.position.set(centre.x + side * r * 1.15, y, front);
        lid.rotation.x = 0.35;
        pieces.push(lid);
      }
    }
  }
  if (moustache) {
    const bar = new THREE.BoxGeometry(r * 1.6, r * 0.45, r * 0.5);
    made.push(bar);
    for (const side of [-1, 1]) {
      const half = new THREE.Mesh(bar, made.brown);
      half.position.set(centre.x + side * r * 0.75, y - r * (eyes ? 1.55 : 0.4), front + r * 0.2);
      half.rotation.z = side * 0.35;
      pieces.push(half);
    }
  }
  if (mouth) {
    const hole = new THREE.SphereGeometry(r * 0.55, 10, 8);
    made.push(hole);
    const open = new THREE.Mesh(hole, made.mouth);
    open.position.set(centre.x, y - r * (moustache ? 2.4 : 1.7), front + r * 0.25);
    open.scale.set(1, 1.2, 0.5);
    pieces.push(open);
    mouths.push(open);
  }
  for (const piece of pieces) {
    group.add(piece);
    piece.updateMatrixWorld(true);
    veg.attach(piece);
  }
  for (const m of mouths) if (m.userData.rx === undefined) Object.assign(m.userData, { rx: m.scale.x, ry: m.scale.y, rz: m.scale.z });
}

// A vegetable's longest axis in its own frame ("x", "y" or "z"), measured before it is scaled or turned.
function longestAxis(THREE, veg) {
  veg.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(veg).getSize(new THREE.Vector3());
  return size.x >= size.y && size.x >= size.z ? "x" : size.y >= size.z ? "y" : "z";
}

// Inside Out: the vegetable's own colour goes to its leaves and stalk, and leaf green to the vegetable.
function insideOut(THREE, veg, allOver = false) {
  const sum = [0, 0, 0];
  let n = 0;
  // A green vegetable (a zucchini, a broccoli) goes a carrot's orange, its stalk with it.
  if (allOver) {
    recolour(THREE, veg, (c) => INSIDE.map((v) => v * light(c)));
    return;
  }
  recolour(THREE, veg, (c) => {
    if (!greenish(c)) {
      sum[0] += c.r;
      sum[1] += c.g;
      sum[2] += c.b;
      n += 1;
    }
    return null;
  });
  const own = n ? sum.map((v) => v / n) : [0.9, 0.45, 0.1];
  const ownLight = Math.max(0.2, (own[0] + own[1] + own[2]) / 3);
  recolour(THREE, veg, (c) => {
    const k = light(c);
    return greenish(c) ? own.map((v) => (v / ownLight) * 0.45 * k) : GREEN.map((v) => v * k);
  });
}

// Stripes: bold bands round the vegetable along its longest axis, its own colour and its opposite on the colour wheel
// (a carrot's blue, a chilli's mint, an eggplant's yellow, a zucchini's and a broccoli's pink).
function striped(THREE, veg, allOver = false, plant = "") {
  const band = STRIPE[plant] || CREAM;
  const axis = longestAxis(THREE, veg);
  const box = new THREE.Box3().setFromObject(veg);
  const from = box.min[axis];
  const span = Math.max(1e-4, box.max[axis] - from);
  const v = new THREE.Vector3();
  veg.traverse((node) => {
    if (!node.isMesh) return;
    const colors = node.geometry?.attributes?.color;
    const pos = node.geometry?.attributes?.position;
    if (!colors || !pos) return;
    const own = colors.clone();
    const c = new THREE.Color();
    for (let i = 0; i < own.count; i += 1) {
      c.setRGB(own.getX(i), own.getY(i), own.getZ(i));
      if (greenish(c) && !allOver) continue;
      v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      if (Math.floor(((v[axis] - from) / span) * 6) % 2) own.setXYZ(i, ...band.map((k) => k * Math.max(0.75, light(c))));
    }
    node.geometry = node.geometry.clone();
    node.geometry.setAttribute("color", own);
  });
}

// Sunset Syrup: the vegetable fades along its length from its own colour to a sunset, pink at the middle and gold at
// the tip.
function sunset(THREE, veg, allOver = false) {
  const axis = longestAxis(THREE, veg);
  const box = new THREE.Box3().setFromObject(veg);
  const from = box.min[axis];
  const span = Math.max(1e-4, box.max[axis] - from);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  veg.traverse((node) => {
    if (!node.isMesh) return;
    const colors = node.geometry?.attributes?.color;
    const pos = node.geometry?.attributes?.position;
    if (!colors || !pos) return;
    const own = colors.clone();
    for (let i = 0; i < own.count; i += 1) {
      c.setRGB(own.getX(i), own.getY(i), own.getZ(i));
      if (greenish(c) && !allOver) continue;
      v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      const k = (v[axis] - from) / span;
      const to = k < 0.5 ? SUNSET[0].map((x, n) => x + (SUNSET[1][n] - x) * (k * 2)) : SUNSET[1].map((x, n) => x + (SUNSET[2][n] - x) * ((k - 0.5) * 2));
      const mix = Math.min(1, k * 1.4);
      const kk = Math.max(0.7, light(c));
      own.setXYZ(i, c.r + (to[0] * kk - c.r) * mix, c.g + (to[1] * kk - c.g) * mix, c.b + (to[2] * kk - c.b) * mix);
    }
    node.geometry = node.geometry.clone();
    node.geometry.setAttribute("color", own);
  });
}

// Dress a freshly spawned plant model with its crop. `mods`: { [assetId]: the loaded Polyfork module }, `spawn`: how to
// make one (polyfork.js's spawnAsset); a part whose module is missing is left out (the plant still stands). Returns the
// group added, or null. A carrot's plant loses its leaves for good, so a model is dressed once: spawn another to redo.
// Once ripe, a plant's tonics (phase 2) colour, curl, fade, light, float and face its vegetables, and a finish tonic
// draws its finish on them; anything that moves is set as the model's `userData.tick` (the garden ticks it).
export function dressCrop(THREE, model, crop, mods = {}, spawn) {
  if (!THREE || !model) return null;
  undressCrop(model);
  const { hideHost, parts, tonics = [], plate, hybrid = null } = cropParts(crop);
  if (!parts.length) return null;
  const group = new THREE.Group();
  group.name = "crop";
  // The show plate: a white dish with a blue rim, wide enough for what is on it.
  if (plate) {
    const reach = Math.max(0.2, ...parts.map((p) => Math.hypot(p.x, p.z) + 0.12 * p.s));
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(reach, reach * 0.82, PLATE_TOP, 32), new THREE.MeshStandardMaterial({ color: 0xfaf6ec, roughness: 0.4 }));
    dish.position.y = PLATE_TOP / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(reach, 0.008, 6, 40), new THREE.MeshStandardMaterial({ color: 0x2a3f8f, roughness: 0.5 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = PLATE_TOP;
    dish.name = "plate";
    group.add(dish, rim);
  }
  const has = (id) => tonics.includes(id);
  const vegs = [];
  for (const part of parts) {
    const mod = mods[part.asset];
    // The Snailchini is its own smooth coil (phase 5), not the zucchini model bent: it stood up like a snail's shell.
    const veg = part.curl ? snailCoil(THREE, part.s, part.hose) : mod && spawn ? spawn(mod, {}) : null;
    if (!veg) continue;
    // Squashed or stretched along its own longest axis, the other two the other way (the Garden Hose is stretched already).
    const axis = part.stretch && !part.curl ? longestAxis(THREE, veg) : null;
    veg.scale.setScalar(part.s);
    if (axis) {
      const across = 1 / Math.sqrt(part.stretch);
      veg.scale.multiply(new THREE.Vector3(...["x", "y", "z"].map((k) => (k === axis ? part.stretch : across))));
    }
    veg.rotation.set(part.rx || 0, part.ry || 0, part.rz || 0);
    veg.position.set(part.x, part.y, part.z);
    if (part.green) recolour(THREE, veg, tint(GREEN));
    if (has("egg") && crop.plant === "eggplant") recolour(THREE, veg, tint(EGG, 0.95));
    // Quail's Eggs (Hen's Blessing and Thimble Feed): small speckled eggs.
    if (hybrid === "quail") speckled(THREE, veg);
    if (has("cloud") && crop.plant === "broccoli") recolour(THREE, veg, CLOUD);
    if (has("dragon") && crop.plant === "chilli") {
      recolour(THREE, veg, tint(EMBER));
      glowing(THREE, veg);
    }
    // The colour tonics (phase 4a). Paintbox: each vegetable its own colour, in turn.
    // A zucchini and a broccoli are green all over, so all of them takes the colour; the others keep their green stalks.
    const allOver = crop.plant === "marrow" || crop.plant === "broccoli";
    const paint = (rgb, floor) => (allOver ? (c) => rgb.map((v) => v * Math.max(floor, light(c))) : tint(rgb, floor));
    if (has("paint")) recolour(THREE, veg, paint(PAINTBOX[vegs.length % PAINTBOX.length], 0.6));
    if (has("midnight")) recolour(THREE, veg, paint(MIDNIGHT, 0.7));
    if (has("sunset")) sunset(THREE, veg, allOver);
    if (has("inside")) insideOut(THREE, veg, allOver);
    if (has("stripes")) striped(THREE, veg, allOver, crop.plant);
    group.add(veg);
    vegs.push(veg);
  }
  if (!vegs.length) return null;
  // A finish tonic, on the vegetables only.
  const finish = tonics.map((id) => TONICS[id]?.finish).find(Boolean);
  if (finish) applySurface(THREE, group, finish);
  if (has("ghost")) for (const veg of vegs) ghostly(veg, hybrid === "haunt" ? 0.03 : 0.28);
  // The Disco (Paintbox and Glitter): each vegetable's own materials, so each can flash its own colour.
  const disco = hybrid === "disco" ? vegs.map((veg) => ownMaterials(veg)) : null;
  // Faces go on after the finish and the fading, so they stay as they are (a Ghost with a face is two eyes in the bed).
  // Each is fastened to its vegetable, so it hops, spins and wobbles with it.
  const sleepy = has("sleepy");
  const singing = has("sing");
  const mouths = [];
  if (has("face") || has("moustache") || sleepy || singing) {
    const made = [];
    made.white = flat(THREE, 0xfaf6ec);
    made.black = flat(THREE, 0x211f1d);
    made.brown = flat(THREE, 0x574836);
    made.mouth = flat(THREE, 0x5a1e24);
    group.updateMatrixWorld(true);
    made.lid = flat(THREE, 0xc9b8e8);
    for (const veg of vegs) faceOn(THREE, group, veg, { eyes: has("face") || singing || sleepy, closed: sleepy, lidded: hybrid === "daydreamer", mouth: singing, moustache: has("moustache") }, made, mouths);
  }
  // A companion's accessory lent to the biggest vegetable (phase 4b): a hat on top, a bow or a bow tie at the front.
  const wearMod = crop.dress ? mods[WEAR_ASSET] : null;
  if (wearMod && spawn && vegs.length) {
    const kind = WEAR_KIND[crop.dress.accessory];
    const [main, detail] = crop.dress.colours || [];
    const worn = kind ? spawn(wearMod, { kind, ...(main ? { main } : {}), ...(detail ? { detail } : {}) }) : null;
    if (worn) {
      group.updateMatrixWorld(true);
      const big = vegs.reduce((a, b) => (b.scale.x > a.scale.x ? b : a));
      const box = new THREE.Box3().setFromObject(big);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const hat = WEAR_HATS.has(kind);
      worn.scale.setScalar(Math.max(0.6, (Math.max(size.x, size.z) * (hat ? 0.6 : 0.45)) / 0.08));
      worn.position.set(centre.x, hat ? box.max.y - size.y * 0.04 : centre.y - size.y * 0.15, hat ? centre.z : box.max.z);
      worn.name = "dress";
      group.add(worn);
      worn.updateMatrixWorld(true);
      big.attach(worn);
    }
  }
  // The Bonfire (Dragon's Breath and Glow Feed): a small flame on every pod.
  const flames = [];
  if (hybrid === "bonfire") {
    const cone = new THREE.ConeGeometry(0.025, 0.08, 6);
    const hot = [new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: new THREE.Color(0xff7a10), emissiveIntensity: 1.2 }), new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: new THREE.Color(0xffd040), emissiveIntensity: 1.4 })];
    group.updateMatrixWorld(true);
    vegs.forEach((veg, i) => {
      const box = new THREE.Box3().setFromObject(veg);
      for (let k = 0; k < 2; k += 1) {
        const flame = new THREE.Mesh(cone, hot[k]);
        flame.position.set((box.min.x + box.max.x) / 2 + (k ? 0.012 : -0.008), box.max.y + 0.03 - k * 0.012, (box.min.z + box.max.z) / 2);
        flame.scale.setScalar(k ? 0.6 : 1);
        flame.userData.seed = i * 2 + k;
        group.add(flame);
        flame.updateMatrixWorld(true);
        veg.attach(flame);
        flames.push(flame);
      }
    });
  }
  // What moves: floating vegetables bob, a cloud drifts, Dragon's Breath sends up sparks; and from phase 4a a jelly
  // wobble, a slow turn, a shy duck, a hop, a bob in time with notes rising, a sleeper's breathing and a singer's mouth.
  const bobbing = has("float") || (has("cloud") && crop.plant === "broccoli");
  const moving = ["wobble", "spin", "shy", "hop", "music"].filter(has);
  const sparks = [];
  if (has("dragon") && crop.plant === "chilli") {
    const spark = new THREE.IcosahedronGeometry(0.012, 0);
    const hot = new THREE.MeshStandardMaterial({ color: 0xffd04a, emissive: new THREE.Color(0xffa020), emissiveIntensity: 1 });
    for (let i = 0; i < 9; i += 1) {
      const one = new THREE.Mesh(spark, hot);
      one.userData.seed = i;
      one.castShadow = false;
      sparks.push(one);
      group.add(one);
    }
  }
  const notes = [];
  if (has("music")) {
    const many = hybrid === "choir" ? 8 : 4;
    const head = new THREE.SphereGeometry(0.03, 8, 6);
    const stem = new THREE.BoxGeometry(0.008, 0.08, 0.008);
    const ink = flat(THREE, 0x211f1d);
    for (let i = 0; i < many; i += 1) {
      const note = new THREE.Group();
      const blob = new THREE.Mesh(head, ink);
      blob.scale.set(1.2, 0.85, 0.8);
      const bar = new THREE.Mesh(stem, ink);
      bar.position.set(0.027, 0.04, 0);
      note.add(blob, bar);
      note.userData.seed = i;
      notes.push(note);
      group.add(note);
    }
  }
  const drifting = hybrid === "daydreamer" || hybrid === "fog";
  if (bobbing || sparks.length || notes.length || moving.length || sleepy || mouths.length || flames.length || disco || drifting) {
    const rest = vegs.map((veg) => ({ x: veg.position.x, y: veg.position.y, z: veg.position.z, q: veg.quaternion.clone(), s: veg.scale.clone(), size: Math.max(veg.scale.x, veg.scale.y, veg.scale.z) }));
    const waltz = hybrid === "waltz";
    const ring = Math.max(0.12, ...rest.map((r) => Math.hypot(r.x, r.z)));
    const disco_ = new THREE.Color();
    const spin = new THREE.Quaternion();
    const UP = new THREE.Vector3(0, 1, 0);
    const reach = Math.max(0.2, ...vegs.map((veg) => Math.hypot(veg.position.x, veg.position.z)));
    const here = new THREE.Vector3();
    model.userData.tick = (t, dt = 0.016) => {
      vegs.forEach((veg, i) => {
        const r = rest[i];
        let y = r.y;
        let sx = 1;
        let sy = 1;
        if (bobbing) y += Math.sin(t * 1.6 + i * 1.9) * 0.035;
        if (has("hop")) {
          // A hop every couple of seconds, out of step with the others, and a squash as it lands.
          const k = ((t * 0.42 + i * 0.37) % 1 + 1) % 1;
          if (k < 0.18) y += Math.sin((k / 0.18) * Math.PI) * 0.16;
          else if (k < 0.24) sy *= 1 - 0.18 * Math.sin(((k - 0.18) / 0.06) * Math.PI);
        }
        if (has("shy")) {
          // Ducks out of sight while the citizen is near, and peeks back up a moment after they go; with no one about
          // (a picture), on a loop.
          let want;
          if (watcher) {
            veg.getWorldPosition(here);
            const near = Math.hypot(here.x - watcher.x, here.z - watcher.z) < SHY_NEAR;
            const peek = Math.sin(t * 0.9 + i * 1.7) > 0.93;
            want = near && !peek ? 1 : 0;
          } else {
            const k = ((t * 0.22 + i * 0.13) % 1 + 1) % 1;
            want = k < 0.35 ? 1 : 0;
          }
          r.duck = (r.duck || 0) + (want - (r.duck || 0)) * Math.min(1, dt * (want ? 9 : 2.5));
          y -= r.duck * (0.1 + 0.02 * r.size);
        }
        if (has("music")) {
          y += Math.abs(Math.sin(t * 3.4 + i * 0.5)) * 0.03;
          veg.rotation.z = 0;
        }
        if (has("wobble")) {
          // A jelly's jiggle, set off every few seconds and dying away.
          const since = ((t + i * 0.6) % 3.2 + 3.2) % 3.2;
          const a = 0.16 * Math.exp(-since * 3.2) * Math.sin(since * 22);
          sx *= 1 + a;
          sy *= 1 - a;
        }
        if (sleepy) {
          const breath = Math.sin(t * 1.1 + i) * 0.03;
          sx *= 1 + breath * 0.5;
          sy *= 1 + breath;
        }
        let x = rest[i].x;
        let z = rest[i].z;
        // The Daydreamer drifts about, now and then bumping into the others; Fog drifts across the garden and back.
        if (hybrid === "daydreamer") {
          x += Math.sin(t * 0.45 + i * 1.3) * 0.07;
          z += Math.cos(t * 0.31 + i * 2.1) * 0.05;
        }
        if (hybrid === "fog") x += Math.sin(t * 0.18) * 0.6;
        // The Waltz: round and round the plant, turning as they go.
        if (waltz) {
          const a = t * 0.6 + (i / vegs.length) * Math.PI * 2;
          x = Math.cos(a) * ring;
          z = Math.sin(a) * ring;
        }
        veg.position.set(x, y, z);
        veg.scale.set(r.s.x * sx, r.s.y * sy, r.s.z * sx);
        veg.quaternion.copy(r.q);
        if (has("spin")) veg.quaternion.premultiply(spin.setFromAxisAngle(UP, t * 0.9 + i * 0.4));
        else if (has("music")) veg.quaternion.premultiply(spin.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 3.4 + i * 0.5) * 0.12));
      });
      // The Choir sings in turn, wider; a singer alone opens and shuts.
      mouths.forEach((mouth, i) => {
        const open = hybrid === "choir" ? 0.3 + 0.9 * Math.max(0, Math.sin(t * 2.4 - i * 1.1)) : 0.45 + 0.55 * Math.abs(Math.sin(t * 3 + i));
        mouth.scale.set(mouth.userData.rx, mouth.userData.ry * open, mouth.userData.rz);
      });
      for (const flame of flames) {
        const f = 0.8 + 0.3 * Math.sin(t * 13 + flame.userData.seed * 1.7) + 0.15 * Math.sin(t * 29 + flame.userData.seed);
        flame.scale.set(flame.userData.base ?? (flame.userData.base = flame.scale.x), (flame.userData.base ?? 1) * f, flame.userData.base);
      }
      if (disco)
        disco.forEach((materials, i) => {
          disco_.setHSL(((t * 0.35 + i / disco.length) % 1 + 1) % 1, 1, 0.5);
          for (const m of materials) if (m.emissive) {
            m.emissive.copy(disco_);
            m.emissiveIntensity = 0.35 + 0.25 * Math.abs(Math.sin(t * 4 + i));
          }
        });
      for (const one of sparks) {
        const k = ((t * 0.35 + one.userData.seed * 0.111) % 1 + 1) % 1;
        const a = one.userData.seed * 2.4;
        one.position.set(Math.sin(a) * 0.18, 0.35 + k * 0.45, Math.cos(a) * 0.18);
        one.scale.setScalar(1 - k * 0.7);
      }
      for (const note of notes) {
        const k = ((t * 0.3 + note.userData.seed / notes.length) % 1 + 1) % 1;
        const a = note.userData.seed * 1.7 + 0.6;
        note.position.set(Math.sin(a) * reach * 0.9 + Math.sin(t * 2 + note.userData.seed) * 0.04, 0.35 + k * 0.6, Math.cos(a) * reach * 0.9);
        note.scale.setScalar(Math.sin(k * Math.PI));
      }
    };
    model.userData.tick(0);
  }
  // The carrot's leaves give way to the carrots: the plant's own parts are taken off (not hidden), so nothing measures
  // or frames the plant by leaves no one sees.
  if (hideHost) {
    for (const child of [...model.children]) {
      child.removeFromParent();
      child.traverse((node) => {
        if (node.isMesh) node.geometry?.dispose?.();
      });
    }
  }
  model.add(group);
  return group;
}
function nearest(vegs, node) {
  let best = 0;
  let far = Infinity;
  vegs.forEach((veg, i) => {
    const d = veg.position.distanceTo(node.position);
    if (d < far) {
      far = d;
      best = i;
    }
  });
  return best;
}

export function undressCrop(model) {
  const group = model?.getObjectByName?.("crop");
  if (!group) return;
  group.traverse((node) => {
    if (node.isMesh) node.geometry?.dispose?.();
  });
  group.removeFromParent();
}
