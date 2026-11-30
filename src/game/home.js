// The player's cottage and garden in 3D (Ministry Permits, docs/home.md): the fifth walkable scene, after the hole,
// Puttington, the map and the districts. Framework-free like the others: React (the layer's home screen) mounts it,
// passes the citizen and the day, and listens for events; everything inside the viewport is drawn here. three.js is
// INJECTED, for the reason given in cdn.js.
//
// What stands where comes from src/game/home-layout.js. Units are metres and models keep their real size. Every
// model has an understudy built from primitives, shown until the model arrives and kept if the CDN cannot be
// reached. The light is the player's own hour (lightFor), clouded by the day's weather; what falls is the weather's
// (src/game/weather-fx.js).
//
// createHomeEngine({ THREE, container, today: { hour, weather, season, homecoming }, layout, accessibility, quality, handlers })
// `layout` is the player's arrangement (src/game/home-layout.js, sanitizeLayout), null for the Ministry's.
// Events: "assets" { total, loaded, failed }, "camera" { away, dragged }, "moving" (bool), "walked" (the first walk),
// "arrived" (the citizen is in through the gate), "left" (out of the gate again), "citizen" { id, upgraded },
// "light" { phase, lamps }; in Arrange, "tile" { i, j, piece } (a tap: the tile, and the placed piece on it if any),
// "hover" { i, j } | null (the mouse over the garden), "paint" { i, j } (each tile a paint stroke crosses); at home,
// "piece" (the id of a placed piece tapped, or "mailbox"), "sat" (the seat sat on), "visitor" (the visitor tapped: their
// key), "visitorAt" ({ x, y, visible } where their head is on screen, every frame; null when they go), "companion" (a
// companion tapped: its id), "companionAt" ({ id, x, y, visible } where the companion the screen asked about is, every
// frame; null when there is none); "gate" ("citizen" | "visitor": someone through the gate, for its latch), "acted"
// ({ id, clip }: the citizen starting to do something at a piece, for its sound); in Arrange, "lifted" (a piece picked
// up) and "settled" (a piece set down, or come to rest where Undo put it).
import { TIERS, readSessionTier, startTier } from "@/lib/graphics-tier";
import { loadAssetModule, spawnAsset } from "./polyfork";
import { cropAssets, cropKey, cropParts, dressCrop, setCropWatcher } from "./crop-dress";
import { dressKeepsake, photoTexture, releaseKeepsake } from "./keepsake-dress";
import { createFigures } from "./figures";
import { createCompanions } from "./home-companions";
import { createModelFitter } from "./fit-model";
import { rimeColour } from "./seasons";
import { BED_SPOTS, FENCES, GARDEN_SEASONS, GROUND, HOME, PLANTS, homeEast, homeMiddleX, seasonalParams, seatOf, blockedTiles, cottageParams, defaultLayout, homeAssetIds, homeRoute, lightFor, onPlot, paintable, piecePlace, pieceSize, pieceTiles, resolveHomeTap, resolvePiece, tileAt, tileCentre, tileKey } from "./home-layout";
import { steerFrame } from "./steer";
import { canvasTexture, createRenderer } from "./scene-kit";
import { buildingStandIn } from "./stand-ins";
import { createKit, townPalette } from "./town/kit";
import { createMerger } from "./town/merge";
import { createWalkInput } from "./walk-input";
import { createWeatherFx } from "./weather-fx";
import { SURFACE_LOOKS, applySurface } from "@/game/surface";
import { placementLook } from "@/game/home-looks";

const TAU = Math.PI * 2;
const WALK_SPEED = 2.6; // metres a second: an amble, it is a garden
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a, b, k) => a + (b - a) * k;

export function createHomeEngine({ THREE, container, today = {}, layout: startLayout = null, accessibility = {}, quality = "auto", handlers = {}, pencil = false, framedCard = false, keepsakes = {}, volumeTwo = null }) {
  // What the keepsakes show (src/game/keepsake-dress.js): the Rosette Board's rosettes, newest first; the cabinet's
  // curios (`curios`: their kinds, newest first, the first dozen).
  const keepsakeLook = {
    rosettes: Array.isArray(keepsakes.rosettes) ? keepsakes.rosettes : [],
    curios: Array.isArray(keepsakes.curios) ? keepsakes.curios.slice(0, 12) : [],
    // The cabinet's brass plate (its name), and the newest champion's card for the frame on the sill.
    plate: typeof keepsakes.plate === "string" ? keepsakes.plate : "",
    card: framedCard && typeof framedCard === "object" ? framedCard : null,
    // Volume Two's case file: RACE RESUMED stamped over SUSPENDED once the finale is done (src/game/keepsake-dress.js).
    resumed: Boolean(volumeTwo?.resumed),
    caseWords: volumeTwo?.words && typeof volumeTwo.words === "object" ? volumeTwo.words : {},
    kits: {}, // the modules a model's dressing uses (a spec's `needs`: the curio kit), by asset id, once they have come
  };
  const emit = (name, ...args) => {
    const fn = handlers[name];
    if (fn) fn(...args);
  };
  const reducedMotion = Boolean(accessibility.reducedMotion);
  const highContrast = Boolean(accessibility.highContrast);
  const palette = { ...townPalette(highContrast), lawn: highContrast ? "#15803d" : "#A9DC8E", soil: "#7A5233", stone: "#D9D2C3", stoneDark: "#B9B0A0" };
  const look = today.weather?.look || null;
  // The season (docs/home.md 9): the trees beyond the fence and the garden's built pieces follow it (seasonalParams in
  // home-layout.js), and a frost season's lawn is rimed when no snow lies. None given: summer, as it has always been.
  const season = GARDEN_SEASONS.includes(today.season) ? today.season : null;
  // How glad the companions are to see the citizen in at the gate (0, 1 or 2: src/rpg/homecoming.js).
  const homecoming = Math.max(0, Math.min(2, Math.floor(Number(today.homecoming) || 0)));
  let hour = Number.isFinite(today.hour) ? today.hour : 12;
  let light = lightFor(hour, look, { highContrast });
  let disposed = false;
  let paused = false;
  let rafId = 0;
  let elapsed = 0;
  let lastFrame = 0;

  // ---------------------------------------------------------------------------------------------
  // Renderer, scene, camera
  // ---------------------------------------------------------------------------------------------
  const coarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const tier = TIERS[startTier({ setting: quality, coarsePointer, sessionTier: typeof window !== "undefined" ? readSessionTier(window.sessionStorage) : null })];
  const lowEnd = tier.id === "light";
  const display = createRenderer(THREE, { antialias: tier.antialias, pixelRatio: tier.pixelRatio, shadows: !lowEnd, testid: "three-home-viewport" });
  const { renderer, canvas } = display;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline-offset:-4px;cursor:pointer;";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  const kit = createKit(THREE);
  const { standard, mesh, decal, disposeTree } = kit;

  // ---------------------------------------------------------------------------------------------
  // Sky and light: redrawn whenever the hour's light changes (applyLight)
  // ---------------------------------------------------------------------------------------------
  let skyColours = { top: "", horizon: "", ground: "" };
  const skyTexture = canvasTexture(THREE, 4, 256, (ctx, w, h) => paintSky(ctx, w, h));
  function paintSky(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, skyColours.top || light.top);
    grad.addColorStop(0.55, skyColours.horizon || light.horizon);
    grad.addColorStop(1, skyColours.ground || palette.grass);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  scene.background = skyTexture;
  scene.fog = new THREE.Fog(light.fog, 40, 120);
  const hemi = new THREE.HemisphereLight("#ffffff", palette.grass, light.fill);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(light.sun, light.sunStrength);
  sun.castShadow = !lowEnd;
  sun.shadow.mapSize.set(coarsePointer ? 1024 : 2048, coarsePointer ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.target.position.set(0, 0, -2);
  scene.add(sun, sun.target);
  // The lamps: the lamp post's lantern and the porch light. Always in the scene (so nothing is recompiled when the
  // hour turns); dark by day.
  const lampLights = [];
  function addLamp(x, y, z, colour, strength) {
    const point = new THREE.PointLight(colour, 0, 7, 1.6);
    point.position.set(x, y, z);
    scene.add(point);
    const bulb = mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: colour }), { cast: false });
    bulb.position.set(x, y, z);
    bulb.visible = false;
    scene.add(bulb);
    lampLights.push({ point, bulb, strength });
  }
  addLamp(HOME.door.x + 1.15, 2.35, HOME.door.z - 0.35, "#FFD98A", 3.2);

  function applyLight() {
    light = lightFor(hour, look, { highContrast });
    const snow = look?.fall === "snow";
    skyColours = { top: light.top, horizon: light.horizon, ground: light.ground || (snow ? "#EEF2F5" : palette.grass) };
    const ctx = skyTexture.image?.getContext?.("2d");
    if (ctx) {
      paintSky(ctx, skyTexture.image.width, skyTexture.image.height);
      skyTexture.needsUpdate = true;
    }
    scene.fog.color.set(light.fog);
    const fogScale = look?.fogScale ?? 1;
    scene.fog.near = 40 * fogScale;
    scene.fog.far = 120 * Math.max(0.5, fogScale);
    hemi.intensity = light.fill;
    hemi.groundColor.set(light.ground || palette.grass);
    sun.color.set(light.sun);
    sun.intensity = light.sunStrength;
    // The sun's place round the garden: `sunBearing` round from behind the camera, `sunHeight` up.
    const up = 6 + light.sunHeight * 30;
    const across = 34 * Math.cos(light.sunHeight * 1.2);
    sun.position.set(Math.sin(light.sunBearing) * across, up, Math.cos(light.sunBearing) * across - 2);
    for (const lamp of lampLights) {
      lamp.point.intensity = light.lamps ? lamp.strength : 0;
      lamp.bulb.visible = light.lamps;
    }
    lightPieces();
    renderer.toneMappingExposure = light.phase === "night" ? 0.95 : 1;
    relightCottage();
    glintFor(light);
    emit("light", { phase: light.phase, lamps: light.lamps });
  }

  // ---------------------------------------------------------------------------------------------
  // The ground: the village's grass, the lane, the garden's lawn, the path and the pond
  // ---------------------------------------------------------------------------------------------
  const snowy = look?.fall === "snow";
  // A frost season with no snow on the ground: the grass a shade paler, rimed (never in high contrast).
  // The same rime as the town, the districts and the map (rimeColour in src/game/seasons.js).
  const rime = new Map();
  const rimed = (colour) => rimeColour(THREE, colour, { season, snowy, highContrast, cache: rime });
  const grass = mesh(new THREE.CircleGeometry(160, 40), standard(snowy ? "#E9EEF1" : rimed(palette.grass), { flatShading: false }), { cast: false, receive: true });
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.06;
  scene.add(grass);
  // The lane past the gate, east to west, in the village's sand.
  const lane = decal(new THREE.PlaneGeometry(120, HOME.lane.width), palette.sand, -0.04, { order: 1 });
  lane.position.z = HOME.lane.z;
  scene.add(lane);
  // A spur from the lane to the gate.
  const spur = decal(new THREE.PlaneGeometry(1.2, HOME.lane.z - HOME.gate.z + 0.6), palette.sand, -0.035, { order: 1 });
  spur.position.set(HOME.gate.x, -0.035, (HOME.lane.z + HOME.gate.z) / 2 - 0.3);
  scene.add(spur);
  // The lawn inside the fence: a shade greener than the village's, the player's own.
  const lawn = mesh(new THREE.BoxGeometry(HOME.width, 0.06, HOME.depth + 0.4), standard(snowy ? "#F1F4F6" : rimed(palette.lawn)), { cast: false, receive: true });
  lawn.position.set(homeMiddleX(), -0.03, 0.2);
  scene.add(lawn);
  // The path from the gate to the porch: stone slabs, one to a tile, with the grass showing between.
  {
    const slabs = [];
    for (let j = 0; j < HOME.rows; j += 1) for (let i = HOME.path.from; i <= HOME.path.to; i += 1) slabs.push(tileCentre(i, j));
    const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(HOME.tile * 0.86, 0.05, HOME.tile * 0.86), standard(palette.stone), slabs.length);
    const m = new THREE.Matrix4();
    slabs.forEach((at, n) => {
      m.makeRotationY(((n * 37) % 7) * 0.012 - 0.036);
      m.setPosition(at.x, 0.02, at.z);
      slab.setMatrixAt(n, m);
    });
    slab.receiveShadow = true;
    scene.add(slab);
  }
  // The pond: water in an ellipse of edge stones, two lily pads.
  {
    const { pond } = HOME;
    const water = mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: snowy ? "#CFE3EA" : "#5FC3C9", roughness: 0.15, metalness: 0.1 }), { cast: false, receive: true });
    water.rotation.x = -Math.PI / 2;
    water.scale.set(pond.rx, pond.rz, 1);
    water.position.set(pond.x, 0.01, pond.z);
    scene.add(water);
    const deep = decal(new THREE.CircleGeometry(1, 32), "#3FA3B4", 0.012, { opacity: 0.5, order: 2 });
    deep.scale.set(pond.rx * 0.6, pond.rz * 0.6, 1);
    deep.position.set(pond.x + 0.1, 0.012, pond.z - 0.05);
    scene.add(deep);
    const count = 26;
    const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.17, 0), standard(palette.stoneDark), count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let n = 0; n < count; n += 1) {
      const a = (n / count) * TAU;
      const wobble = 1 + ((n * 53) % 9) / 60;
      p.set(pond.x + Math.cos(a) * (pond.rx + 0.08), 0.04, pond.z + Math.sin(a) * (pond.rz + 0.08));
      q.setFromEuler(e.set(n * 0.7, n * 1.3, 0));
      s.set(wobble * 1.15, 0.55, wobble);
      stones.setMatrixAt(n, m.compose(p, q, s));
    }
    stones.castShadow = true;
    stones.receiveShadow = true;
    scene.add(stones);
    for (const [dx, dz, r] of [
      [-0.6, 0.2, 0.2],
      [0.5, -0.35, 0.15],
    ]) {
      const pad = decal(new THREE.CircleGeometry(r, 14, 0.4, TAU - 0.5), "#4F9E52", 0.02, { order: 3 });
      pad.position.set(pond.x + dx, 0.02, pond.z + dz);
      scene.add(pad);
    }
  }
  // The pond alive (docs/home.md 3 and 9): rings spreading on the water now and then (a fish, a breath of wind), many
  // and quick on a rainy day, none on ice; and at dawn and golden hour a warm glint of the low sun on it. Calm motion:
  // no rings, and the glint holds still.
  const rainy = look?.fall === "rain";
  const RIPPLES = rainy ? 7 : 3;
  const rippleMaterial = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0, depthWrite: false });
  const rippleGeometry = new THREE.RingGeometry(0.86, 1, 28);
  const ripples = snowy || reducedMotion ? [] : Array.from({ length: RIPPLES }, (_, n) => {
    const ring = new THREE.Mesh(rippleGeometry, rippleMaterial.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 3;
    ring.visible = false;
    scene.add(ring);
    // Staggered from the start, so they never all spread at once.
    return { ring, age: -n * (rainy ? 0.45 : 2.6), life: rainy ? 1.3 : 2.6, size: rainy ? 0.28 : 0.5, n };
  });
  let rippleCount = 0;
  function startRipple(r) {
    // A spot well inside the stones, from a fixed sequence (the same garden draws the same water).
    const k = (rippleCount += 1);
    const a = ((k * 2.39996) % 1) * TAU;
    const d = 0.25 + ((k * 0.618034) % 1) * 0.45;
    r.ring.position.set(HOME.pond.x + Math.cos(a) * HOME.pond.rx * d, 0.03, HOME.pond.z + Math.sin(a) * HOME.pond.rz * d);
    r.age = 0;
  }
  const glintTexture = canvasTexture(THREE, 64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,226,160,1)");
    g.addColorStop(0.45, "rgba(255,196,110,0.45)");
    g.addColorStop(1, "rgba(255,180,90,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glintTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  glint.rotation.x = -Math.PI / 2;
  glint.position.set(HOME.pond.x, 0.028, HOME.pond.z);
  glint.scale.set(HOME.pond.rx * 0.9, HOME.pond.rz * 0.42, 1);
  glint.renderOrder = 3;
  glint.visible = false;
  scene.add(glint);
  let glintStrength = 0;
  // On the light's change: a glint only with the sun low and out (not under heavy cloud, not on ice), lying along the
  // sun's bearing.
  function glintFor(next) {
    const low = next.phase === "golden" || next.phase === "dawn";
    glintStrength = low && !snowy && !highContrast && (!look || look.sun >= 0.8) ? 0.32 : 0;
    glint.visible = glintStrength > 0;
    glint.rotation.z = -next.sunBearing;
    glint.material.opacity = glintStrength;
  }
  function updatePond(dt) {
    for (const r of ripples) {
      r.age += dt;
      if (r.age < 0) continue;
      if (!r.ring.visible) {
        startRipple(r);
        r.ring.visible = true;
      }
      const t = r.age / r.life;
      if (t >= 1) {
        // A pause before the next, longer on a still day.
        r.age = rainy ? -0.2 - (r.n % 3) * 0.15 : -2 - (r.n % 3) * 1.3;
        r.ring.visible = false;
        continue;
      }
      const s = 0.06 + r.size * t;
      r.ring.scale.set(s, s, 1);
      r.ring.material.opacity = 0.42 * (1 - t) * Math.min(1, t * 6);
    }
    if (glintStrength > 0 && !reducedMotion) glint.material.opacity = glintStrength * (0.78 + 0.22 * Math.sin(elapsed * 2.3) * Math.sin(elapsed * 0.9 + 1));
  }

  // ---------------------------------------------------------------------------------------------
  // Polyfork models and their understudies. A model is asked for once; a piece placed later (Arrange) gets it at once
  // if it has come, or when it comes.
  // ---------------------------------------------------------------------------------------------
  const tickers = [];
  const fitModel = createModelFitter(THREE, tickers);
  const assetProgress = { total: 0, loaded: 0, failed: 0 };
  const modules = new Map(); // asset id -> { mod, state: "loading" | "ready" | "failed", waiting: [{ slot, spec }] }
  const tappableOutside = []; // beyond the fence, what a tap still finds (the mailbox): never merged
  const propSlots = []; // what the merger bakes: the trees and shrubs beyond the fence (nothing else here stands still for good)

  function want(assetId, slot, spec) {
    slot.userData.spec = spec;
    let entry = modules.get(assetId);
    if (!entry) {
      entry = { mod: null, state: "loading", waiting: [] };
      modules.set(assetId, entry);
      request(assetId, entry, spec.needs);
    }
    if (entry.state === "ready") place(slot, entry.mod, spec, assetId);
    else if (entry.state === "loading") entry.waiting.push({ slot, spec });
  }
  // `needs`: the other modules its dressing uses (the cabinet's curio kit), fetched alongside; the model waits for them,
  // and a dressing without one falls back on its own (src/game/keepsake-dress.js).
  function request(assetId, entry, needs = []) {
    assetProgress.total += 1;
    const kits = (Array.isArray(needs) ? needs : []).map((id) =>
      loadAssetModule(id).then((kit) => {
        if (kit) keepsakeLook.kits[id] = kit;
      }),
    );
    Promise.all([loadAssetModule(assetId), ...kits]).then(([mod]) => {
      if (disposed) return;
      entry.mod = mod;
      entry.state = mod ? "ready" : "failed";
      for (const { slot } of entry.waiting.splice(0)) if (!slot.userData.gone) place(slot, mod, slot.userData.spec, assetId);
      if (mod) assetProgress.loaded += 1;
      else assetProgress.failed += 1;
      emit("assets", { ...assetProgress });
      if (assetProgress.loaded + assetProgress.failed === assetProgress.total) merger.mergeStatic();
    });
  }
  function place(slot, mod, spec, assetId) {
    if (!mod) return false;
    try {
      return upgrade(slot, mod, spec);
    } catch (err) {
      console.warn(`[puttlandia] Could not place Polyfork asset "${assetId}", keeping the stand-in.`, err);
      return false;
    }
  }
  function upgrade(slot, mod, spec) {
    const model = spawnAsset(mod, spec.params);
    if (!model || disposed) return false;
    // A finish over the whole model (src/game/surface.js): a bought piece's, or a champion's band.
    if (spec.surface) applySurface(THREE, model, spec.surface);
    // A keepsake's dressing (src/game/keepsake-dress.js), on the model before it is fitted.
    if (spec.dress) dressKeepsake(THREE, model, spec.dress, keepsakeLook);
    // A plant's vegetables (src/game/crop-dress.js), on the model before it is fitted.
    if (spec.crop) dressCrop(THREE, model, spec.crop, spec.cropKits, spawnAsset);
    const holder = fitModel(model, spec);
    // A short fence run: the 4 m run, squeezed along its length.
    if (spec.squeeze && spec.squeeze !== 1) holder.scale.x *= spec.squeeze;
    for (const child of [...slot.children]) {
      slot.remove(child);
      releaseKeepsake(child);
      disposeTree(child, { withMaterials: false });
    }
    slot.add(holder);
    slot.userData.upgraded = true;
    // Something set on the model once it stands (the shelf's keepsakes on its board, the bunting at the pickets' top).
    spec.onPlaced?.(holder);
    return true;
  }
  const box = (g, w, h, d, colour, x = 0, y = h / 2, z = 0) => {
    const part = mesh(new THREE.BoxGeometry(w, h, d), standard(colour));
    part.position.set(x, y, z);
    g.add(part);
    return part;
  };
  function treeStandIn(height) {
    const g = new THREE.Group();
    const trunk = mesh(new THREE.CylinderGeometry(0.12, 0.16, height * 0.45, 8), standard(palette.bark));
    trunk.position.y = height * 0.225;
    const crown = mesh(new THREE.SphereGeometry(height * 0.28, 12, 9), standard(palette.leafLight));
    crown.position.y = height * 0.62;
    g.add(trunk, crown);
    return g;
  }
  // An understudy for something beyond the fence, or for one of the garden's pieces (by its piece id).
  function standInFor(item) {
    const g = new THREE.Group();
    const h = item.fit?.height || item.height || 1;
    if (item.kind === "tree" || item.piece === "apple") return treeStandIn(h);
    if (item.kind === "bush") {
      const ball = mesh(new THREE.SphereGeometry(h * 0.55, 10, 8), standard(palette.leaf));
      ball.position.y = h * 0.5;
      g.add(ball);
      return g;
    }
    if (item.piece === "bed") {
      box(g, 1, 0.12, 1, palette.soil);
      return g;
    }
    if (item.piece === "bench" || item.piece === "picnic" || item.piece === "potting") {
      const w = item.fit?.maxWidth || 1.7;
      box(g, w, 0.08, 0.45, palette.wood, 0, 0.45);
      box(g, w, 0.4, 0.06, palette.wood, 0, 0.75, -0.2);
      box(g, 0.08, 0.45, 0.4, palette.ink, -w * 0.42, 0.22);
      box(g, 0.08, 0.45, 0.4, palette.ink, w * 0.42, 0.22);
      return g;
    }
    if (item.piece === "flowers") {
      box(g, 0.95, 0.2, 0.95, palette.soil);
      for (const [x, z, c] of [
        [-0.25, -0.2, palette.pop],
        [0.2, 0.15, palette.gold],
        [0.25, -0.25, "#C7A7F0"],
        [-0.2, 0.25, palette.pop],
      ]) {
        const bloom = mesh(new THREE.SphereGeometry(0.12, 8, 6), standard(c));
        bloom.position.set(x, 0.3, z);
        g.add(bloom);
      }
      return g;
    }
    if (item.piece === "lamp") {
      box(g, 0.08, 2, 0.08, palette.ink, 0, 1);
      box(g, 0.24, 0.3, 0.24, palette.gold, 0, 2.05);
      return g;
    }
    if (item.piece === "stone") {
      const slab = mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 10), standard(palette.stone), { cast: false, receive: true });
      slab.position.y = 0.025;
      g.add(slab);
      return g;
    }
    // Milestone 7's cabinet of curiosities (B19), while the owner's model is on its way (or if it cannot come): a wooden case on feet, three shelves
    // behind a pane of glass, a curio for each counted province (newest first, four a shelf, top shelf first) and a
    // paper tag on the shelf's edge below each.
    if (item.piece === "curiocabinet") {
      const W = 0.9;
      const H = 1.6;
      const D = 0.42;
      const wood = "#574836";
      box(g, W, 0.06, D, wood, 0, 0.1);
      box(g, W, 0.06, D, wood, 0, H - 0.03);
      box(g, W + 0.08, 0.05, D + 0.06, "#4A3B2B", 0, H + 0.02);
      box(g, 0.05, H - 0.1, D, wood, -W / 2 + 0.025, H / 2 + 0.04);
      box(g, 0.05, H - 0.1, D, wood, W / 2 - 0.025, H / 2 + 0.04);
      box(g, W, H - 0.1, 0.03, wood, 0, H / 2 + 0.04, -D / 2 + 0.015);
      for (const [x, z] of [[-W / 2 + 0.06, D / 2 - 0.06], [W / 2 - 0.06, D / 2 - 0.06], [-W / 2 + 0.06, -D / 2 + 0.06], [W / 2 - 0.06, -D / 2 + 0.06]]) box(g, 0.06, 0.08, 0.06, "#33312f", x, 0.04, z);
      const shelves = [1.12, 0.7, 0.28];
      for (const y of shelves) box(g, W - 0.1, 0.03, D - 0.06, "#7c6a4e", 0, y, 0);
      const CURIO = { glove: "#b63735", shell: "#f9f5ec", stone: "#8a7d6e", acorn: "#7c6a4e", jar: "#CFE6FF", card: "#f9f5ec", packet: "#e8a825", token: "#2a3f8f", ribbon: "#b63735", stick: "#7c6a4e", spoon: "#e8e4de", spool: "#b63735", lantern: "#e1af0f", cone: "#e8a825" };
      keepsakeLook.curios.forEach((held, i) => {
        const kind = typeof held === "string" ? held : held?.kind;
        const shelf = shelves[Math.floor(i / 4)];
        const x = -W / 2 + 0.14 + (i % 4) * ((W - 0.28) / 3);
        const tall = kind === "stick" || kind === "lantern" || kind === "cone" || kind === "jar";
        const h = tall ? 0.16 : 0.08;
        const curio = mesh(kind === "stone" || kind === "acorn" || kind === "token" ? new THREE.SphereGeometry(0.05, 8, 6) : new THREE.BoxGeometry(0.08, h, 0.06), standard(CURIO[kind] || "#f9f5ec"));
        curio.position.set(x, shelf + 0.015 + (kind === "stone" || kind === "acorn" || kind === "token" ? 0.05 : h / 2), 0);
        g.add(curio);
        box(g, 0.06, 0.03, 0.005, "#f9f5ec", x, shelf - 0.035, D / 2 - 0.03);
      });
      const glass = mesh(new THREE.PlaneGeometry(W - 0.1, H - 0.2), standard("#dfeef5", { transparent: true, opacity: 0.22 }));
      glass.position.set(0, H / 2 + 0.04, D / 2 - 0.01);
      g.add(glass);
      box(g, 0.04, H - 0.2, 0.03, wood, 0, H / 2 + 0.04, D / 2 - 0.01);
      return g;
    }
    // Volume One's keepsakes: no model of their own yet, so these are what stands in the garden.
    if (item.piece === "sprinklejar") {
      const jar = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 14), standard("#F4EFE6", { transparent: true, opacity: 0.85 }));
      jar.position.y = 0.15;
      const lid = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 14), standard("#C8322B"));
      lid.position.y = 0.33;
      g.add(jar, lid);
      for (const [x, y, z, c] of [
        [0.1, 0.08, 0.05, palette.pop],
        [-0.08, 0.14, 0.08, palette.gold],
        [0.04, 0.2, -0.1, "#5B8DEF"],
        [-0.1, 0.24, -0.03, "#6FA45C"],
      ]) {
        const fleck = mesh(new THREE.BoxGeometry(0.035, 0.012, 0.012), standard(c));
        fleck.position.set(x, y, z);
        g.add(fleck);
      }
      return g;
    }
    if (item.piece === "sailscrap") {
      box(g, 0.06, 1.4, 0.06, palette.wood, 0, 0.7);
      const sail = mesh(new THREE.PlaneGeometry(0.42, 0.3), standard("#F2E6CC", { side: THREE.DoubleSide }));
      sail.position.set(0.22, 1.25, 0);
      sail.rotation.set(0, -0.35, 0.08);
      g.add(sail);
      const stripe = mesh(new THREE.PlaneGeometry(0.42, 0.05), standard("#1B2F5E", { side: THREE.DoubleSide }));
      stripe.position.set(0, 0.06, 0.001);
      sail.add(stripe);
      return g;
    }
    if (item.piece === "moonmilk") {
      const glass = standard("#E8EEF7", { transparent: true, opacity: 0.6, metalness: 0.1, roughness: 0.15 });
      const body = mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.28, 14), glass);
      body.position.y = 0.14;
      const neck = mesh(new THREE.CylinderGeometry(0.045, 0.08, 0.1, 12), glass);
      neck.position.y = 0.33;
      const cap = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), standard("#7A3FA0"));
      cap.position.y = 0.395;
      g.add(body, neck, cap);
      return g;
    }
    if (item.asset === "mailbox-8e36e8") {
      box(g, 0.08, 1, 0.08, palette.wood, 0, 0.5);
      box(g, 0.28, 0.24, 0.45, "#5B8DEF", 0, 1.1);
      return g;
    }
    const size = item.fit?.maxWidth || item.fit?.width || 0.4;
    box(g, size * 0.8, Math.min(h, 1.2), size * 0.6, palette.wood);
    return g;
  }

  // The cottage stays a model of its own (never merged): its windows light up when the hour turns dark, and the player
  // paints it; either means building it again.
  let cottageSlot = null;
  let cottagePaint = {};
  let cottageLit = light.windows;
  const cottageSpec = () => ({ maxWidth: HOME.cottage.width, params: { ...cottageParams(cottagePaint), ...(cottageLit ? { pane: "#F2D89A" } : {}) } });
  function rebuildCottage() {
    const entry = modules.get(HOME.cottage.asset);
    if (entry?.state === "ready") place(cottageSlot, entry.mod, cottageSpec(), HOME.cottage.asset);
    else cottageSlot.userData.spec = cottageSpec();
  }
  function relightCottage() {
    if (cottageLit === light.windows || !cottageSlot) return;
    cottageLit = light.windows;
    rebuildCottage();
  }
  {
    const { cottage } = HOME;
    const slot = new THREE.Group();
    slot.position.set(cottage.x, 0, cottage.z);
    slot.add(buildingStandIn(THREE, kit, palette, { w: cottage.width - 0.4, h: 6.4, d: cottage.depth - 1.2, wall: "#E8D9B5", roof: "#5A5F73" }));
    scene.add(slot);
    cottageSlot = slot;
  }

  // The fence: runs down both sides and along the front either side of the gate bay; a short run closes the west
  // corner between the cottage and the side fence. (The east one went when the cottage was set 1.55 m east over the
  // path: it stood along the cottage's front, through the porch's corner; the owner, 2026-11-25. The cottage now
  // reaches to within half a metre of the east fence.) Its style is the player's (picket, board, hedge); the gate bay stays.
  function fenceStandIn(length) {
    const g = new THREE.Group();
    box(g, length, 0.07, 0.05, palette.cream, 0, 0.75);
    box(g, length, 0.07, 0.05, palette.cream, 0, 0.35);
    const posts = Math.max(2, Math.round(length / 0.5));
    for (let n = 0; n <= posts; n += 1) box(g, 0.08, 1, 0.06, palette.cream, -length / 2 + (n * length) / posts, 0.5);
    return g;
  }
  const fenceRuns = [];
  {
    // The garden runs from x = -6 to 9 (widened 3 m east, 2026-11-28): the gate bay in line with the path and the door
    // (x -2 to 2), one 4 m run west of it, and east of it a 4 m run and a 3 m one (the 4 m run, squeezed). Down each side
    // two 4 m runs, and at the back a 2 m run each side closing the corner to the cottage, the same on both sides now
    // that the cottage stands in the middle of its garden.
    const west = HOME.west;
    const east = homeEast();
    const front = HOME.depth / 2;
    const back = HOME.cottage.z + HOME.cottage.depth / 2;
    fenceRuns.push({ x: -4, z: front, yaw: 0, length: 4, piece: "run" });
    fenceRuns.push({ x: 0, z: front, yaw: 0, length: 4, piece: "gate" });
    fenceRuns.push({ x: 4, z: front, yaw: 0, length: 4, piece: "run" });
    fenceRuns.push({ x: (6 + east) / 2, z: front, yaw: 0, length: east - 6, piece: "run" });
    for (const x of [west, east]) for (const z of [front - 2, front - 6]) fenceRuns.push({ x, z, yaw: Math.PI / 2, length: 4, piece: "run" });
    fenceRuns.push({ x: west + 1, z: back, yaw: 0, length: 2, piece: "run" });
    fenceRuns.push({ x: east - 1, z: back, yaw: 0, length: 2, piece: "run" });
    for (const run of fenceRuns) {
      run.slot = new THREE.Group();
      run.slot.position.set(run.x, 0, run.z);
      run.slot.rotation.y = run.yaw;
      run.slot.add(fenceStandIn(run.length));
      scene.add(run.slot);
    }
  }
  let fenceStyle = null;
  function setFence(style) {
    const next = FENCES[style] ? style : "picket";
    if (next === fenceStyle) return;
    fenceStyle = next;
    for (const run of fenceRuns) {
      const spec = run.piece === "gate" ? HOME.fence.gate : { ...FENCES[next], length: 4 };
      want(spec.asset, run.slot, { width: spec.length || 4, params: spec.params, squeeze: run.length / 4 });
    }
  }

  // Beyond the fence: trees, shrubs, the mailbox at the lane.
  HOME.outside.forEach((item) => {
    const slot = new THREE.Group();
    // The mailbox at the gate answers a tap like a piece ("mailbox": the letters).
    if (item.asset === "mailbox-8e36e8") {
      slot.userData.piece = "mailbox";
      tappableOutside.push(slot);
    }
    slot.position.set(item.x, 0, item.z);
    slot.rotation.y = ((item.ry || 0) * Math.PI) / 180;
    slot.add(standInFor(item));
    scene.add(slot);
    if (!slot.userData.piece) propSlots.push({ prop: item, slot, motion: null });
    want(item.asset, slot, { height: item.height, params: seasonalParams(item.asset, item.params, season) });
  });

  // The garden's own pieces: one slot per placement, built from what the piece is (several copies in a row for a bed,
  // several models for a set), moved and turned in place, taken away when stored. A lamp's light is one of a few kept
  // in the scene from the start, lent to the lit pieces in order (so placing a lamp recompiles nothing).
  const pieceSlots = new Map(); // id -> { slot, piece, key }
  const LIT_PIECES = 3;
  const pieceLights = Array.from({ length: LIT_PIECES }, () => {
    const point = new THREE.PointLight("#FFD98A", 0, 6, 1.6);
    scene.add(point);
    return point;
  });
  let blocked = new Set();
  let placements = [];
  function buildPiece(placement) {
    const piece = resolvePiece(placement);
    const slot = new THREE.Group();
    slot.userData.piece = placement.id;
    const parts = piece.parts || Array.from({ length: piece.tiles || 1 }, (_, n) => ({ asset: piece.asset, x: (n - ((piece.tiles || 1) - 1) / 2) * (piece.fit?.width || 1), z: 0, ry: 0, fit: piece.fit }));
    // A furnishing bought at the Home & Garden counter (src/game/home-looks.js): its model in the look it sold in.
    const look = placementLook(placement);
    const looked = piece.asset || piece.parts?.[0]?.asset;
    for (const part of parts) {
      const holder = new THREE.Group();
      // `y`: a part hung above the ground (the pergola's festoon lights under its beams), set down there as it is.
      holder.position.set(part.x, part.y || 0, part.z);
      holder.rotation.y = ((part.ry || 0) * Math.PI) / 180;
      holder.add(standInFor({ ...piece, fit: part.fit }));
      slot.add(holder);
      const params = seasonalParams(part.asset, look.params && part.asset === looked ? look.params : part.params || piece.params, season, { inGarden: true });
      if (part.asset) want(part.asset, holder, { ...part.fit, params, dress: part.dress || piece.dress || null, needs: part.needs || piece.needs || null, noShadow: Boolean(piece.flat), ...(look.surface && SURFACE_LOOKS[look.surface] ? { surface: look.surface } : {}) });
    }
    scene.add(slot);
    return slot;
  }
  function dropPiece(entry) {
    scene.remove(entry.slot);
    entry.slot.traverse((node) => {
      node.userData.gone = true;
    });
    releaseKeepsake(entry.slot);
    disposeTree(entry.slot, { withMaterials: false });
  }
  function setPieces(list) {
    placements = list.filter((placement) => resolvePiece(placement));
    const keep = new Set(placements.map((p) => p.id));
    for (const [id, entry] of pieceSlots) {
      if (keep.has(id)) continue;
      dropPiece(entry);
      pieceSlots.delete(id);
    }
    for (const placement of placements) {
      let entry = pieceSlots.get(placement.id);
      if (entry && (entry.piece !== placement.piece || entry.look !== (placement.look || null))) {
        dropPiece(entry);
        entry = null;
      }
      let fresh = false;
      if (!entry) {
        entry = { slot: buildPiece(placement), piece: placement.piece, look: placement.look || null };
        pieceSlots.set(placement.id, entry);
        fresh = true;
      }
      placeEntry(placement.id, entry, placement, fresh);
    }
    blocked = blockedTiles(placements);
    // A bed built afresh lost its plants: put them back.
    if (typeof setPlants === "function" && plants.length) setPlants(plants);
    // Lamps for the lit pieces, the first few.
    const lit = placements.map((placement) => ({ placement, piece: resolvePiece(placement) })).filter(({ piece }) => piece.light);
    pieceLights.forEach((point, n) => {
      const one = lit[n];
      point.userData.on = Boolean(one);
      point.userData.id = one ? one.placement.id : null;
      if (!one) return;
      const at = piecePlace(one.placement);
      point.position.set(at.x, one.piece.light.y, at.z);
      point.color.set(one.piece.light.colour);
    });
    lightPieces();
    // The citizen never ends up inside something just put down: out to the nearest free tile.
    if (citizen && phase === "home") {
      const t = tileAt(position.x, position.z);
      if (blocked.has(tileKey(t.i, t.j))) {
        const free = resolveHomeTap(position, blocked);
        position.x = free.x;
        position.z = free.z;
        route = [];
      }
    }
  }
  // The patch: a plant on each sown spot of a bed, a child of the bed's slot (so it moves with it), rebuilt when it
  // grows. `list`: [{ bed, spot, plant, params }] (plantParams in home-layout.js).
  const plantSlots = new Map(); // "bed:spot" -> { holder, key, bed }
  let plants = [];
  function setPlants(list = []) {
    plants = Array.isArray(list) ? list.filter((entry) => PLANTS[entry.plant]) : [];
    const wanted = new Set();
    for (const entry of plants) {
      const bed = pieceSlots.get(entry.bed);
      if (!bed || bed.piece !== "bed") continue;
      const id = `${entry.bed}:${entry.spot}`;
      const key = `${entry.plant}|${JSON.stringify(entry.params)}|${entry.rise ?? ""}|${entry.surface || ""}|${cropKey(entry.crop)}`;
      wanted.add(id);
      const was = plantSlots.get(id);
      if (was && was.key === key && was.holder.parent === bed.slot) continue;
      if (was) dropPlant(was);
      const holder = new THREE.Group();
      holder.position.set((entry.spot - (BED_SPOTS - 1) / 2) * 1, 0.06, 0);
      const sprout = mesh(new THREE.ConeGeometry(0.12, 0.3, 6), standard(palette.leafLight));
      sprout.position.y = 0.15;
      holder.add(sprout);
      holder.userData.piece = entry.bed;
      bed.slot.add(holder);
      // A plant that rises out of the soil (an Odd Seed with no knob to grow by) is drawn smaller until it is ripe.
      const fit = PLANTS[entry.plant].fit;
      const rise = Number.isFinite(entry.rise) ? Math.min(1, Math.max(0.3, entry.rise)) : 1;
      const spec = { ...fit, ...(rise < 1 && fit.fixedScale ? { fixedScale: fit.fixedScale * rise } : {}), params: entry.params, ...(SURFACE_LOOKS[entry.surface] ? { surface: entry.surface } : {}) };
      // A plant that carries its vegetables (src/game/crop-dress.js): their models fetched first, then the plant dressed.
      const needs = entry.crop ? cropAssets(entry.crop) : [];
      if (needs.length) {
        const crop = entry.crop;
        Promise.all(needs.map((id) => loadAssetModule(id))).then((mods) => {
          if (disposed || holder.userData.gone) return;
          const kits = Object.fromEntries(needs.map((id, n) => [id, mods[n]]).filter(([, mod]) => mod));
          want(PLANTS[entry.plant].asset, holder, { ...spec, crop, cropKits: kits, sunk: cropParts(crop).low });
        });
      } else want(PLANTS[entry.plant].asset, holder, spec);
      plantSlots.set(id, { holder, key, bed: entry.bed });
    }
    for (const [id, was] of plantSlots) {
      if (wanted.has(id)) continue;
      dropPlant(was);
      plantSlots.delete(id);
    }
  }
  function dropPlant(was) {
    was.holder.parent?.remove(was.holder);
    was.holder.traverse((node) => {
      node.userData.gone = true;
      // A plant whose vegetables move (a tonic's bobbing or sparks) stops ticking with it.
      const at = node.userData.ticker ? tickers.indexOf(node.userData.ticker) : -1;
      if (at >= 0) tickers.splice(at, 1);
    });
    releaseKeepsake(was.holder);
    disposeTree(was.holder, { withMaterials: false });
  }

  // Lamps the player has switched off (by placement id), until they switch them on again or leave.
  const lampsOff = new Set();
  function lightPieces() {
    for (const point of pieceLights) point.intensity = point.userData.on && light.lamps && !lampsOff.has(point.userData.id) ? 2.4 : 0;
  }

  // The ground's paint: one tile of colour on each tile of the garden off the path, recoloured as it is painted. A
  // little lighter and darker from tile to tile, so a painted path reads as laid by hand.
  const groundTiles = [];
  for (let i = 0; i < HOME.cols; i += 1) for (let j = 0; j < HOME.rows; j += 1) if (paintable(i, j)) groundTiles.push([i, j]);
  const groundColours = new Float32Array(groundTiles.length * 6 * 3);
  const groundMesh = (() => {
    const pos = new Float32Array(groundTiles.length * 6 * 3);
    const h = HOME.tile / 2;
    groundTiles.forEach(([i, j], n) => {
      const c = tileCentre(i, j);
      const corners = [
        [c.x - h, c.z - h],
        [c.x - h, c.z + h],
        [c.x + h, c.z + h],
        [c.x - h, c.z - h],
        [c.x + h, c.z + h],
        [c.x + h, c.z - h],
      ];
      corners.forEach(([x, z], k) => pos.set([x, 0.004, z], (n * 6 + k) * 3));
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(groundColours, 3));
    geometry.computeVertexNormals();
    const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    ground.receiveShadow = true;
    scene.add(ground);
    return ground;
  })();
  const tint = new THREE.Color();
  let groundPaint = {};
  function setGround(ground) {
    groundPaint = { ...ground };
    groundTiles.forEach(([i, j], n) => {
      const surface = groundPaint[tileKey(i, j)] || "grass";
      const base = surface === "grass" ? (snowy ? "#F1F4F6" : rimed(GROUND[surface].colour)) : GROUND[surface].colour;
      const wobble = surface === "grass" ? 0 : ((((i * 73856093) ^ (j * 19349663)) >>> 0) % 7) / 100 - 0.03;
      tint.set(base).offsetHSL(0, 0, wobble);
      for (let k = 0; k < 6; k += 1) groundColours.set([tint.r, tint.g, tint.b], (n * 6 + k) * 3);
    });
    groundMesh.geometry.attributes.color.needsUpdate = true;
  }

  const merger = createMerger({ scene, tickers, coarsePointer, disposeTree, isDisposed: () => disposed, buildingSlots: new Map(), propSlots });

  // The whole arrangement at once: pieces, ground, cottage, fence (sanitizeLayout's shape).
  function setLayout(next) {
    const layout = next || defaultLayout();
    setPieces(layout.pieces || []);
    setGround(layout.ground || {});
    const paint = layout.cottage || {};
    if (JSON.stringify(paint) !== JSON.stringify(cottagePaint) || !cottageSlot.userData.spec) {
      cottagePaint = { ...paint };
      if (!cottageSlot.userData.spec) want(HOME.cottage.asset, cottageSlot, cottageSpec());
      else rebuildCottage();
    }
    setFence(layout.fence);
    onLayout?.();
  }
  // What else follows a new arrangement (the companions' fairy ring), once the companions are made.
  let onLayout = null;

  // ---------------------------------------------------------------------------------------------
  // The weather: what falls, and a rainbow over the cottage on a rainbow day
  // ---------------------------------------------------------------------------------------------
  const weatherFx = look ? createWeatherFx({ THREE, scene, look, coarsePointer, lowEnd, reducedMotion, size: 34, height: 18 }) : null;
  if (look?.rainbow) weatherFx?.placeRainbow(-10, -70, 40, 0.3);

  // ---------------------------------------------------------------------------------------------
  // The citizen: in at the gate, up the path; tap the garden to stroll; out at the gate to leave
  // ---------------------------------------------------------------------------------------------
  // The garden's own clips: sitting down, and the bits of gardening.
  const CLIPS = ["Sitting", "Planting", "Watering", "Harvesting", "Interact", "Talking"];
  const { makeFigure } = createFigures({ THREE, kit, palette, reducedMotion, fitModel, emit, isDisposed: () => disposed, clips: CLIPS });

  // The companions (src/game/home-companions.js): they go wherever the citizen could, round what is placed.
  const companions = createCompanions({
    THREE,
    scene,
    kit,
    reducedMotion,
    isDisposed: () => disposed,
    place: (point) => resolveHomeTap(point, blocked),
    route: (from, to) => homeRoute(from, to, blocked),
    pond: HOME.pond,
    gate: HOME.gate,
    door: HOME.door,
    bounds: { west: HOME.west, east: homeEast(), z: HOME.depth / 2 },
  });
  onLayout = () => companions.relayout();
  // The companion whose place on the screen the screen wants (for its bubble), and the one the camera frames.
  let watched = null;
  let framed = null;
  let framePoint = null; // a point on the ground to frame close (Form C's three), when no companion is framed
  const outside = { x: HOME.gate.x, z: HOME.lane.z - 0.2 };
  const standing = { x: 0, z: 0.75 };
  const position = { ...outside };
  let facing = Math.PI; // up the path, towards the cottage
  let citizen = null;
  let citizenShown = true;
  // Peregrine's pencil on the windowsill (Volume One's keepsake), when the screen says the player has it: Polyfork's
  // pencil, with a primitive understudy until it arrives.
  if (pencil) {
    const held = new THREE.Group();
    const understudy = new THREE.Group();
    const shaft = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 6), standard("#F2C230"));
    shaft.rotation.z = Math.PI / 2;
    const tip = mesh(new THREE.ConeGeometry(0.018, 0.03, 6), standard("#E8C89A"));
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.08;
    const rubber = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.02, 6), standard("#E0457B"));
    rubber.rotation.z = Math.PI / 2;
    rubber.position.x = -0.075;
    understudy.add(shaft, tip, rubber);
    understudy.position.y = 0.018;
    held.add(understudy);
    held.position.set(HOME.sill.x, HOME.sill.y, HOME.sill.z);
    held.rotation.y = 0.3;
    scene.add(held);
    want(HOME.pencil.asset, held, { ...HOME.pencil.fit, params: HOME.pencil.params });
  }
  // The newest champion's framed card on the windowsill right of the door (milestone 7's keepsake, B19): a gilt frame
  // leaning on its stand, a cream card in it, until the owner's model (HOME.framedCard) comes, with the card drawn on it.
  if (framedCard) {
    const held = new THREE.Group();
    const frame = mesh(new THREE.BoxGeometry(0.16, 0.2, 0.025), standard("#c9a24a"));
    frame.position.y = 0.1;
    const card = mesh(new THREE.PlaneGeometry(0.11, 0.14), standard("#f9f5ec"));
    card.position.set(0, 0.1, 0.0135);
    const lean = new THREE.Group();
    lean.add(frame, card);
    lean.rotation.x = -0.2;
    held.add(lean);
    held.position.set(HOME.sillRight.x, HOME.sillRight.y, HOME.sillRight.z);
    held.rotation.y = -0.25;
    scene.add(held);
    want(HOME.framedCard.asset, held, { ...HOME.framedCard.fit, params: HOME.framedCard.params, dress: HOME.framedCard.dress });
  }
  // ---------------------------------------------------------------------------------------------
  // Volume Two's keepsakes (docs/design/m8-volume-two.md 6.2), the player's own cottage only: the shelf by the door and
  // what is on it, the photograph on the wall, the bunting on the front fence, the buoy on the pond's stones. Polyfork's
  // and the owner's models, each with a primitive understudy until it comes. `volumeTwo`: { shelf: [ids in order],
  // photo, bunting: [colours] | null, buoy, resumed, ribbons: [years] }.
  // ---------------------------------------------------------------------------------------------
  const v2 = volumeTwo && typeof volumeTwo === "object" ? volumeTwo : null;
  const shelfIds = Array.isArray(v2?.shelf) ? v2.shelf.filter((id) => HOME.shelfItems[id]).slice(0, 4) : [];
  if (shelfIds.length) {
    const shelf = new THREE.Group();
    shelf.position.set(HOME.shelf.x, HOME.shelf.y, HOME.shelf.z);
    const board = new THREE.Group();
    box(board, HOME.shelf.fit.width, 0.04, 0.26, "#6B4A32", 0, -0.02, 0.13);
    shelf.add(board);
    // The keepsakes in a row on the board's top, which the model's own height says once it stands.
    const row = new THREE.Group();
    row.position.set(0, 0, 0.1);
    shelf.add(row);
    shelfIds.forEach((id, i) => {
      const item = HOME.shelfItems[id];
      const slot = new THREE.Group();
      // Four places along the board, a quarter of its width apart.
      slot.position.set((i - 1.5) * (HOME.shelf.row / 4), 0, 0);
      slot.rotation.y = item.turn || 0;
      box(slot, 0.22, 0.26, 0.06, id === "bell" ? "#C9B48C" : id === "case-file" ? "#c9a97a" : id === "lock-key" ? "#8A7D6E" : "#F9F5EC", 0, 0.13, 0);
      if (item.tap) {
        slot.userData.piece = item.tap;
        tappableOutside.push(slot);
      }
      row.add(slot);
      want(item.asset, slot, { ...item.fit, params: item.params, dress: item.dress });
    });
    scene.add(shelf);
    want(HOME.shelf.asset, board, {
      ...HOME.shelf.fit,
      params: HOME.shelf.params,
      onPlaced: (holder) => {
        holder.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(holder);
        // The model's back is on the wall plane: the row stands at the board's top, half its depth out from the wall.
        row.position.set(0, b.max.y - shelf.position.y, (b.max.z + b.min.z) / 2 - shelf.position.z);
      },
    });
  }
  if (v2?.photo) {
    const held = new THREE.Group();
    const h = HOME.wallPhoto.fit.height;
    box(held, h * 0.8, h, 0.04, "#c9a24a", 0, h / 2, 0);
    // The card face shows the photograph already, as the model's does once it comes.
    const map = photoTexture(THREE);
    const face = mesh(new THREE.PlaneGeometry(h * 0.6, h * 0.75), map ? new THREE.MeshStandardMaterial({ map, roughness: 0.9 }) : standard("#e9dcc4"));
    face.position.set(0, h / 2, 0.024);
    if (map) face.userData.keepsakeOwned = true;
    held.add(face);
    held.position.set(HOME.wallPhoto.x, HOME.wallPhoto.y, HOME.wallPhoto.z);
    scene.add(held);
    want(HOME.wallPhoto.asset, held, { ...HOME.wallPhoto.fit, params: HOME.wallPhoto.params, dress: HOME.wallPhoto.dress });
  }
  if (Array.isArray(v2?.bunting) && v2.bunting.length) {
    const spec = HOME.fenceBunting;
    const flags = [0, 1, 2, 3].map((i) => v2.bunting[i % v2.bunting.length]);
    for (const x of spec.runs) {
      const held = new THREE.Group();
      held.position.set(x, 0, HOME.depth / 2 + spec.ahead);
      // Its understudy, until the model comes: a cord along the pickets' top and a row of pennants in the colours.
      const cord = mesh(new THREE.BoxGeometry(spec.width, 0.02, 0.02), standard("#7E6E59"));
      cord.position.y = spec.top;
      held.add(cord);
      for (let k = 0; k < 9; k++) {
        const flag = mesh(new THREE.ConeGeometry(0.13, 0.32, 3), standard(flags[k % 4]));
        flag.rotation.x = Math.PI;
        flag.position.set(-spec.width / 2 + ((k + 0.5) * spec.width) / 9, spec.top - 0.17, 0);
        held.add(flag);
      }
      scene.add(held);
      // Hung, not stood: tied along the pickets' top by its cord's ends, so nothing floats (as the town hangs its).
      want(spec.asset, held, { hung: { span: spec.width, at: spec.top, sag: spec.sag }, params: { ...spec.params, flagA: flags[0], flagB: flags[1], flagC: flags[2], flagD: flags[3] } });
    }
  }
  if (v2?.buoy) {
    const held = new THREE.Group();
    // Its understudy: the tether and the float on top, as the model stands.
    const h = HOME.pondBuoy.fit.height;
    const line = mesh(new THREE.CylinderGeometry(0.03, 0.03, h * 0.6, 6), standard("#6e777b"));
    line.position.y = h * 0.3;
    const float = mesh(new THREE.CylinderGeometry(h * 0.12, h * 0.12, h * 0.4, 12), standard("#ffb96b"));
    float.position.y = h * 0.78;
    held.add(line, float);
    held.position.set(HOME.pondBuoy.x, 0, HOME.pondBuoy.z);
    held.rotation.z = 0.12;
    scene.add(held);
    want(HOME.pondBuoy.asset, held, { ...HOME.pondBuoy.fit, params: HOME.pondBuoy.params });
  }

  // The race ribbons rack (m8 6.2): one rosette a year, five to a board (the owner's prize rosette, `board` form, stood
  // on its feet on the ground before the front wall), boards side by side. `volumeTwo.ribbons`: the years, oldest first. A primitive board with rosettes until the model comes.
  const ribbonYears = Array.isArray(v2?.ribbons) ? v2.ribbons.filter((y) => Number.isInteger(y)).slice(-HOME.ribbons.perBoard * HOME.ribbons.boards) : [];
  if (ribbonYears.length) {
    const spec = HOME.ribbons;
    const boards = Math.ceil(ribbonYears.length / spec.perBoard);
    const w = spec.fit.width;
    // The model's board is 0.62 wide and stands 0.455 tall, feet and all; 0.38 without them (`feet: false`, hung).
    const feet = spec.feet !== false;
    const h = w * ((feet ? 0.455 : 0.38) / 0.62);
    const ry = spec.ry || 0;
    for (let b = 0; b < boards; b++) {
      const years = ribbonYears.slice(b * spec.perBoard, (b + 1) * spec.perBoard);
      const colors = years.map((_, i) => spec.colours[(b * spec.perBoard + i) % spec.colours.length]);
      const held = new THREE.Group();
      // Further boards along the board's own width (`step` metres apart) or one under another (`stepY`).
      const step = spec.step || 0;
      held.position.set(spec.x + Math.cos(ry) * b * step, spec.y + b * (spec.stepY || 0), spec.z - Math.sin(ry) * b * step);
      held.rotation.y = ry;
      // Its understudy: a wooden board in its frame (on two feet, if it has them), a rosette per year in a row across it.
      const foot = feet ? h * 0.16 : 0;
      box(held, w, h - foot, 0.03, "#C99A5B", 0, foot + (h - foot) / 2, 0);
      box(held, w + 0.04, 0.03, 0.04, "#6B4A32", 0, h, 0);
      box(held, w + 0.04, 0.03, 0.04, "#6B4A32", 0, foot, 0);
      if (feet) for (const fx of [-0.3, 0.3]) box(held, 0.06, foot, 0.2, "#3B2A20", fx * w, foot / 2, 0);
      years.forEach((_, i) => {
        const x = (i - 2) * (w / 5.4);
        const disc = mesh(new THREE.CylinderGeometry(w * 0.065, w * 0.065, 0.02, 16), standard(colors[i]));
        disc.rotation.x = Math.PI / 2;
        disc.position.set(x, foot + (h - foot) * 0.55, 0.03);
        const button = mesh(new THREE.CylinderGeometry(w * 0.03, w * 0.03, 0.022, 12), standard("#FFC533"));
        button.rotation.x = Math.PI / 2;
        button.position.set(x, foot + (h - foot) * 0.55, 0.042);
        const tails = mesh(new THREE.BoxGeometry(w * 0.06, h * 0.3, 0.01), standard(colors[i]));
        tails.position.set(x, foot + (h - foot) * 0.25, 0.028);
        held.add(disc, button, tails);
      });
      scene.add(held);
      want(spec.asset, held, { width: w, params: { form: "board", count: years.length, colors, button: "#FFC533", feet } });
    }
  }

  let route = [];
  let moving = false;
  let hasWalked = false;
  let phase = "arriving"; // "arriving" | "home" | "leaving" | "gone"

  function setCitizen(spec) {
    if (!spec) return;
    if (citizen && citizen.spec.id === spec.id) return citizen.setWear(spec.wear);
    if (citizen) citizen.dispose();
    citizen = makeFigure(spec);
    citizen.root.visible = citizenShown;
    citizen.root.position.set(position.x, 0, position.z);
    citizen.root.rotation.y = facing;
    scene.add(citizen.root);
  }
  // In through the gate and up the path: walked by the frame loop as soon as there is a citizen.
  route = [{ x: HOME.gate.x, z: HOME.gate.z - 0.2 }, standing];

  const tapMark = decal(new THREE.RingGeometry(0.2, 0.3, 24), palette.ink, 0.03, { opacity: 0.6, order: 4 });
  tapMark.visible = false;
  scene.add(tapMark);
  let tapFade = 0;

  // What the citizen does when the walk ends: sit on a seat, or do something for a moment ({ kind: "sit", id } |
  // { kind: "act", clip, seconds, face }), and what they are doing now.
  let pending = null;
  let doing = null; // { kind: "sit", id } | { kind: "act", left }
  function standUp() {
    if (!doing) return;
    if (doing.kind === "sit") {
      const placement = placements.find((p) => p.id === doing.id);
      if (placement) {
        const free = resolveHomeTap(frontOf(placement), blocked);
        position.x = free.x;
        position.z = free.z;
      }
    }
    doing = null;
    citizen?.act(null);
  }
  // Just in front of a piece, on the side it faces.
  function frontOf(placement) {
    const at = piecePlace(placement);
    const [w, d] = pieceSize(placement);
    const reach = ((placement.turn % 2 ? w : d) * HOME.tile) / 2 + 0.35;
    return { x: at.x + Math.sin(at.yaw) * reach, z: at.z + Math.cos(at.yaw) * reach };
  }
  function walkTo(point, then = null) {
    if (phase !== "home" || mode !== "home") return false;
    standUp();
    pending = then;
    const target = resolveHomeTap(point, blocked);
    const way = homeRoute(position, target, blocked);
    if (!way) return false;
    route = way.slice(1);
    if (!hasWalked) {
      hasWalked = true;
      emit("walked");
    }
    return true;
  }
  // Out of the gate: down the path from wherever the citizen is, then "left".
  function leave() {
    if (phase === "leaving" || phase === "gone") return;
    if (phase === "arriving") {
      phase = "leaving";
      route = [{ x: HOME.gate.x, z: HOME.gate.z - 0.2 }, outside];
      return;
    }
    const way = homeRoute(position, { x: HOME.gate.x, z: HOME.depth / 2 - 0.25 }, blocked) || [position];
    phase = "leaving";
    route = [...way.slice(1), { x: HOME.gate.x, z: HOME.gate.z }, outside];
  }

  // Walking by a held way (keys; src/game/steer.js), in the garden only: on the plot, off the pond and the pieces,
  // with a little room round the citizen so they do not walk into the corner of a planter.
  const freeTile = (x, z) => {
    const t = tileAt(x, z);
    return onPlot(t.i, t.j) && !blocked.has(tileKey(t.i, t.j));
  };
  const ROOM = 0.22;
  const canStandHome = (p) => freeTile(p.x, p.z) && freeTile(p.x + ROOM, p.z) && freeTile(p.x - ROOM, p.z) && freeTile(p.x, p.z + ROOM) && freeTile(p.x, p.z - ROOM);
  const onTheGarden = (p) => {
    const t = tileAt(p.x, p.z);
    return onPlot(t.i, t.j);
  };
  let steering = false;
  function steerCitizen(dt) {
    const hold = phase === "home" && mode === "home" ? input.steer() : null;
    if (!hold || (!hold.side && !hold.forward)) {
      steering = false;
      return false;
    }
    if (!steering) {
      steering = true;
      route = [];
      pending = null;
      standUp();
      if (!hasWalked) {
        hasWalked = true;
        emit("walked");
      }
    }
    const step = steerFrame({ hold, kind: "screen", heading: view.base + view.goalYaw, facing, from: position, dt, speed: WALK_SPEED * (hold.jog ? 1.6 : 1), canStand: canStandHome, escape: onTheGarden, reducedMotion });
    position.x = step.x;
    position.z = step.z;
    facing = step.facing;
    return step.moved > 1e-4;
  }

  // The gate's latch (docs/home.md 3, "Sound"): "gate" when someone passes through it, the citizen or a visitor.
  const throughGate = (fromZ, x, z) => (fromZ > HOME.gate.z) !== (z > HOME.gate.z) && Math.abs(x - HOME.gate.x) < 1.4;
  function updateCitizen(dt) {
    if (!citizen) return;
    const fromZ = position.z;
    let budget = WALK_SPEED * dt;
    let stepped = steerCitizen(dt);
    if (steering) budget = 0;
    while (route.length && budget > 0) {
      const next = route[0];
      const dx = next.x - position.x;
      const dz = next.z - position.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d <= budget) {
        position.x = next.x;
        position.z = next.z;
        budget -= d;
        route.shift();
      } else {
        position.x += (dx / d) * budget;
        position.z += (dz / d) * budget;
        budget = 0;
      }
      if (d > 1e-4) {
        const diff = wrapAngle(Math.atan2(dx, dz) - facing);
        facing += reducedMotion ? diff : diff * Math.min(1, dt * 10);
      }
      stepped = true;
    }
    if (stepped !== moving) {
      moving = stepped;
      emit("moving", moving);
    }
    if (throughGate(fromZ, position.x, position.z)) emit("gate", "citizen");
    if (!route.length) {
      if (phase === "arriving") {
        phase = "home";
        emit("arrived");
        // Heard the gate: each companion comes to meet the citizen.
        for (const id of companions.ids()) companions.greet(id, homecoming);
      } else if (phase === "leaving") {
        phase = "gone";
        emit("left");
      }
    }
    // Standing still at home: turn to face the garden (and the camera), not the cottage door.
    if (!stepped && phase === "home") {
      const diff = wrapAngle(0 - facing);
      if (Math.abs(diff) > 0.01 && !route.length && !hasWalked) facing += reducedMotion ? diff : diff * Math.min(1, dt * 4);
    }
    // At the end of a walk: sit, or do the thing.
    if (!route.length && pending && phase === "home") {
      const next = pending;
      pending = null;
      if (next.kind === "sit") {
        const placement = placements.find((p) => p.id === next.id);
        const seat = placement && seatOf(placement);
        if (seat) {
          position.x = seat.x;
          position.z = seat.z;
          facing = seat.facing;
          doing = { kind: "sit", id: next.id };
          citizen.act("Sitting");
          emit("sat", next.id);
        }
      } else if (next.kind === "act") {
        if (next.face) facing = Math.atan2(next.face.x - position.x, next.face.z - position.z);
        doing = { kind: "act", left: next.seconds || 2.5 };
        citizen.act(next.clip);
        // What is being done there ("Planting", "Watering", "Harvesting"...), for its sound.
        emit("acted", { id: next.id || null, clip: next.clip });
      }
    }
    if (doing?.kind === "act") {
      doing.left -= dt;
      if (doing.left <= 0) {
        doing = null;
        citizen.act(null);
      }
    }
    citizen.speed = stepped ? WALK_SPEED : 0;
    citizen.root.position.set(position.x, doing?.kind === "sit" && !citizen.upgraded ? 0.25 : 0, position.z);
    citizen.root.rotation.y = facing;
  }

  // The seat nearest the pond, if one is close enough to care for a swimmer from (within POND_SEAT of the stones),
  // and free of the visitor: { id, at }.
  const POND_SEAT = 1.4;
  function seatByPond() {
    const { pond } = HOME;
    let best = null;
    for (const placement of placements) {
      const seat = seatOf(placement);
      // The visitor's seat, sat on or on the way to it, is theirs (review A13).
      if (!seat || visitor?.seat === placement.id) continue;
      const r = Math.hypot((seat.x - pond.x) / pond.rx, (seat.z - pond.z) / pond.rz);
      const fromStones = (r - 1) * Math.min(pond.rx, pond.rz);
      if (fromStones <= POND_SEAT && (!best || fromStones < best.d)) best = { id: placement.id, at: { x: seat.x, z: seat.z }, d: fromStones };
    }
    return best;
  }

  // Sit on a seat (the bench, a deckchair...): walk to its front, then sit; any other tap stands up.
  function sit(id) {
    const placement = placements.find((p) => p.id === id);
    if (!placement || !seatOf(placement)) return false;
    if (doing?.kind === "sit" && doing.id === id) return true;
    if (visitor?.seated && visitor.seat === id) return false;
    return walkTo(frontOf(placement), { kind: "sit", id });
  }
  // ---------------------------------------------------------------------------------------------
  // The visitor (docs/home.md 6.3): a friend from town comes in at the gate, sits on a seat the citizen is not on (or
  // stands by the pond), and says something when tapped. One at a time; the screen says who and when.
  // ---------------------------------------------------------------------------------------------
  let visitor = null; // { key, figure, position, facing, route, seat, seated }
  function setVisitor(spec) {
    if (visitor && spec && visitor.key === spec.key) return;
    if (visitor) {
      visitor.figure.dispose();
      visitor = null;
      emit("visitorAt", null);
    }
    if (!spec || !spec.id) return;
    const figure = makeFigure({ id: spec.id, params: spec.params || {} });
    const start = { x: HOME.gate.x + 0.5, z: HOME.lane.z };
    figure.root.position.set(start.x, 0, start.z);
    figure.root.rotation.y = Math.PI;
    scene.add(figure.root);
    // A seat the citizen is not on, nor on their way to.
    const mine = doing?.kind === "sit" ? doing.id : pending?.kind === "sit" ? pending.id : null;
    const seat = placements.find((p) => seatOf(p) && p.id !== mine);
    const goal = seat ? frontOf(seat) : { x: HOME.pond.x - HOME.pond.rx - 0.7, z: HOME.pond.z };
    const free = resolveHomeTap(goal, blocked);
    const inside = { x: HOME.gate.x, z: HOME.depth / 2 - 0.25 };
    const way = homeRoute(inside, free, blocked) || [inside, free];
    visitor = { key: spec.key, figure, position: { ...start }, facing: Math.PI, route: [{ x: HOME.gate.x, z: HOME.gate.z }, ...way], seat: seat ? seat.id : null, seated: false };
  }
  function updateVisitor(dt) {
    if (!visitor) return;
    const v = visitor;
    const fromZ = v.position.z;
    let budget = WALK_SPEED * 0.85 * dt;
    let stepped = false;
    while (v.route.length && budget > 0) {
      const next = v.route[0];
      const dx = next.x - v.position.x;
      const dz = next.z - v.position.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d <= budget) {
        v.position.x = next.x;
        v.position.z = next.z;
        budget -= d;
        v.route.shift();
      } else {
        v.position.x += (dx / d) * budget;
        v.position.z += (dz / d) * budget;
        budget = 0;
      }
      if (d > 1e-4) {
        const diff = wrapAngle(Math.atan2(dx, dz) - v.facing);
        v.facing += reducedMotion ? diff : diff * Math.min(1, dt * 10);
      }
      stepped = true;
    }
    if (throughGate(fromZ, v.position.x, v.position.z)) emit("gate", "visitor");
    if (!stepped && !v.seated) {
      const placement = v.seat && placements.find((p) => p.id === v.seat);
      const seat = placement && seatOf(placement);
      if (seat && !(doing?.kind === "sit" && doing.id === v.seat)) {
        v.position.x = seat.x;
        v.position.z = seat.z;
        v.facing = seat.facing;
        v.figure.act("Sitting");
      } else v.facing = Math.atan2(position.x - v.position.x, position.z - v.position.z);
      v.seated = true;
    }
    v.figure.speed = stepped ? WALK_SPEED * 0.85 : 0;
    v.figure.root.position.set(v.position.x, v.seated && v.seat && !v.figure.upgraded ? 0.25 : 0, v.position.z);
    v.figure.root.rotation.y = v.facing;
    v.figure.update(dt);
  }
  const headPoint = new THREE.Vector3();
  // Where the visitor's head is on the screen, for the speech bubble ({ x, y, visible } in pixels).
  function visitorScreen() {
    if (!visitor) return null;
    headPoint.set(visitor.position.x, 2.1, visitor.position.z).project(camera);
    const visible = headPoint.z > -1 && headPoint.z < 1 && Math.abs(headPoint.x) < 1.1 && Math.abs(headPoint.y) < 1.1;
    return { x: (headPoint.x * 0.5 + 0.5) * viewW, y: (-headPoint.y * 0.5 + 0.5) * viewH, visible };
  }
  function visitorNear(clientX, clientY, rect) {
    const at = visitorScreen();
    if (!at) return false;
    headPoint.set(visitor.position.x, 1, visitor.position.z).project(camera);
    const x = rect.left + (headPoint.x * 0.5 + 0.5) * rect.width;
    const y = rect.top + (-headPoint.y * 0.5 + 0.5) * rect.height;
    return Math.hypot(x - clientX, (y - clientY) * 0.6) < 48;
  }

  // Walk to a piece and do something there for a moment (one of CLIPS): plant, water, pick.
  function actAt(id, clip, seconds = 2.5) {
    const placement = placements.find((p) => p.id === id);
    if (!placement || !CLIPS.includes(clip)) return false;
    const at = piecePlace(placement);
    return walkTo(frontOf(placement), { kind: "act", clip, seconds, face: at, id });
  }

  // ---------------------------------------------------------------------------------------------
  // The camera: a dollhouse view of the whole garden from the lane, turned, tilted and zoomed by the player
  // ---------------------------------------------------------------------------------------------
  const ZOOM_MIN = 0.5;
  const ZOOM_MAX = 1.6;
  const TILT_MIN = 0.6;
  const TILT_MAX = 1.5;
  const YAW_MAX = Math.PI * 0.8;
  const view = { yaw: 0, zoom: 1, tilt: 1, goalYaw: 0, goalZoom: 1, goalTilt: 1, away: false, dragged: false, base: 0, near: 0 };
  // The middle of the garden across (the cottage stands over it), towards the cottage.
  const look3 = new THREE.Vector3(homeMiddleX(), 0.4, -3.3);
  const lookNow = look3.clone();
  let viewW = 1;
  let viewH = 1;
  // What the screen's own bars cover, top and bottom (pixels): the picture is moved so the garden sits in between.
  const insets = { top: 0, bottom: 0, right: 0 };
  function resize() {
    viewW = Math.max(1, container.clientWidth);
    viewH = Math.max(1, container.clientHeight);
    renderer.setSize(viewW, viewH, false);
    camera.aspect = viewW / viewH;
    camera.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(21)) / Math.min(1, camera.aspect))), 36, 64);
    const shift = Math.round(clamp((insets.bottom - insets.top) / 2, -viewH * 0.2, viewH * 0.2));
    const across = Math.round(clamp(insets.right / 2, 0, viewW * 0.25));
    if (shift || across) camera.setViewOffset(viewW, viewH, across, shift, viewW, viewH);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function reportView() {
    const away = Math.abs(wrapAngle(view.goalYaw)) > 0.12 || Math.abs(view.goalZoom - 1) > 0.08 || Math.abs(view.goalTilt - 1) > 0.08;
    if (away === view.away) return;
    view.away = away;
    emit("camera", { away, dragged: view.dragged });
  }
  const cam = {
    view,
    turn(dYaw, dTilt = 0) {
      view.goalYaw = clamp(view.goalYaw + dYaw, -YAW_MAX, YAW_MAX);
      view.goalTilt = clamp(view.goalTilt + dTilt, TILT_MIN, TILT_MAX);
      reportView();
    },
    zoom(factor) {
      view.goalZoom = clamp(view.goalZoom * factor, ZOOM_MIN, ZOOM_MAX);
      reportView();
    },
    recenter() {
      view.goalYaw = 0;
      view.goalZoom = 1;
      view.goalTilt = 1;
      reportView();
    },
    size: () => ({ width: viewW, height: viewH }),
  };
  function updateCamera(dt) {
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 8);
    view.yaw += (view.goalYaw - view.yaw) * k;
    view.zoom += (view.goalZoom - view.zoom) * k;
    view.tilt += (view.goalTilt - view.tilt) * k;
    // Far enough back that the garden fills the width of the screen, fence to fence, on a phone held upright.
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
    const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
    const fit = Math.max((HOME.width / 2 + 1.4) / Math.tan(halfH), 11.5 / Math.tan(halfV));
    // Framing a companion being cared for: closer, looking at it and the citizen together.
    const pet = framed ? companions.where(framed) : framePoint;
    const goalLook = pet ? (framed ? { x: (pet.x + position.x) / 2, y: camera.aspect < 1 ? 0.8 : 0.45, z: (pet.z + position.z) / 2 } : { x: pet.x, y: 0.35, z: pet.z }) : look3;
    lookNow.x += (goalLook.x - lookNow.x) * k;
    lookNow.y += (goalLook.y - lookNow.y) * k;
    lookNow.z += (goalLook.z - lookNow.z) * k;
    view.near += ((pet ? 1 : 0) - view.near) * k;
    // Close: about four metres off, lower, so the animals are the size of the mockups.
    // A wide screen has room beside: a step further back there.
    // On a phone held upright a companion being cared for is framed further back, looking a little higher, so the
    // citizen's head clears the garden's title and both stand above the care card (sweep #12).
    const close = (framed ? (camera.aspect < 1 ? 5.6 : 3.6) : 4.4) * (camera.aspect > 1 ? 1.25 : 1);
    const distance = lerp(clamp(fit, 13, 40), close, view.near) * view.zoom;
    const elevation = clamp(0.74 * view.tilt, 0.4, 1.3) * (1 - view.near * 0.45);
    camera.position.set(lookNow.x + Math.sin(view.yaw) * Math.cos(elevation) * distance, lookNow.y + Math.sin(elevation) * distance, lookNow.z + Math.cos(view.yaw) * Math.cos(elevation) * distance);
    camera.lookAt(lookNow);
  }

  // ---------------------------------------------------------------------------------------------
  // Taps: on the garden, walk there; a quick second tap on the same spot brings the view back
  // ---------------------------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHit = new THREE.Vector3();
  let lastTap = null;
  function tapAt(clientX, clientY) {
    if (mode === "arrange") {
      arrangeTap(clientX, clientY);
      return;
    }
    const now = performance.now();
    if (lastTap && now - lastTap.t < 320 && Math.hypot(clientX - lastTap.x, clientY - lastTap.y) < 30) {
      lastTap = null;
      cam.recenter();
      return;
    }
    lastTap = { t: now, x: clientX, y: clientY };
    // Photo: a tap only frames (dragging and pinching, in the input); nothing is walked to or opened.
    if (mode === "photo") return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    // A piece: the screen says what it does (a bed's sheet, a seat); the citizen strolls over.
    // A piece, or the ground it stands on (a low piece is easy to miss).
    let piece = pieceUnder();
    if (!piece && raycaster.ray.intersectPlane(groundPlane, groundHit)) {
      const t = tileAt(groundHit.x, groundHit.z);
      piece = placements.find((p) => pieceTiles(p).some(([i, j]) => i === t.i && j === t.j))?.id || null;
    }
    if (piece) {
      emit("piece", piece);
      return;
    }
    // A companion: the screen opens its care.
    const pet = companions.under(clientX, clientY, rect, camera);
    if (pet) {
      emit("companion", pet);
      return;
    }
    // The visitor, if one is in: they say something.
    if (visitor && visitorNear(clientX, clientY, rect)) {
      emit("visitor", visitor.key);
      return;
    }
    if (!raycaster.ray.intersectPlane(groundPlane, groundHit)) return;
    if (groundHit.x < HOME.west - 0.5 || groundHit.x > homeEast() + 0.5 || Math.abs(groundHit.z) > HOME.depth / 2 + 0.5) return;
    if (!walkTo({ x: groundHit.x, z: groundHit.z })) return;
    const target = route[route.length - 1];
    tapMark.position.set(target.x, 0.03, target.z);
    tapMark.material.opacity = 0.6;
    tapMark.visible = true;
    tapFade = 0.7;
  }
  const input = createWalkInput({
    canvas,
    cam,
    emit,
    isPaused: () => paused,
    isActive: () => true,
    onTap: tapAt,
    // The thumbstick, on a touch screen, while the citizen can walk the garden (owner, 2026-11-24); never while arranging.
    stickHere: () => phase === "home" && mode === "home",
  });

  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(container);
  else window.addEventListener("resize", resize);

  // ---------------------------------------------------------------------------------------------
  // Arrange (docs/home.md 4.2): the grid shows, a tap names a tile (and the piece on it) for the screen to act on, the
  // screen marks tiles green or pink, a picked-up piece lifts, and with the paint tool a drag paints instead of turning
  // the view. The view squares up to the garden a quarter turn at a time.
  // ---------------------------------------------------------------------------------------------
  let mode = "home"; // "home" | "arrange" | "photo"
  let tool = "select"; // "select" | "paint"
  let lifted = null;
  const grid = (() => {
    const pts = [];
    const x0 = HOME.west;
    const z0 = -HOME.depth / 2;
    for (let i = 0; i <= HOME.cols; i += 1) pts.push(x0 + i * HOME.tile, 0.012, z0, x0 + i * HOME.tile, 0.012, z0 + HOME.depth);
    for (let j = 0; j <= HOME.rows; j += 1) pts.push(x0, 0.012, z0 + j * HOME.tile, x0 + HOME.width, 0.012, z0 + j * HOME.tile);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 }));
    lines.visible = false;
    scene.add(lines);
    return lines;
  })();
  const MARKS = 64;
  const TONES = { fit: new THREE.Color("#12B886"), clash: new THREE.Color("#F0527A"), chosen: new THREE.Color("#FFC533") };
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(HOME.tile * 0.94, HOME.tile * 0.94), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), MARKS);
  marks.rotation.x = -Math.PI / 2;
  marks.position.y = 0.02;
  marks.renderOrder = 5;
  marks.count = 0;
  marks.frustumCulled = false;
  scene.add(marks);
  const markMatrix = new THREE.Matrix4();
  // [{ i, j, tone: "fit" | "clash" | "chosen" }]: tiles to colour, at most MARKS.
  function setMarks(list = []) {
    const shown = (Array.isArray(list) ? list : []).slice(0, MARKS);
    shown.forEach((mark, n) => {
      const c = tileCentre(mark.i, mark.j);
      // The plane lies flat (the mesh is turned): x across, y is -z.
      markMatrix.makeTranslation(c.x, -c.z, 0);
      marks.setMatrixAt(n, markMatrix);
      marks.setColorAt(n, TONES[mark.tone] || TONES.fit);
    });
    marks.count = shown.length;
    marks.instanceMatrix.needsUpdate = true;
    if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
  }
  // The piece in hand (docs/home.md 9, "Placement feel"): picked up, it rises with a soft shadow under it ("lifted"),
  // glides from tile to tile while it is moved and turned, and set down it drops, squashes a little and puffs dust
  // ("settled"). A piece the player moves without lifting (Undo, back to the Ministry's layout) glides and settles too.
  // Calm motion: every move is at once, with no squash and no dust; the events still come, so the sounds do. Outside
  // Arrange a piece is simply where it is.
  const LIFT = 0.18;
  function setLifted(id, { quiet = false } = {}) {
    const next = id && pieceSlots.get(id) ? id : null;
    if (next === lifted) return;
    const down = lifted && pieceSlots.get(lifted);
    if (down) {
      if (quiet) {
        down.slot.position.y = 0;
        down.landing = false;
      } else down.landing = true;
    }
    lifted = next;
    if (lifted) {
      const up = pieceSlots.get(lifted);
      up.landing = false;
      if (!quiet) emit("lifted", lifted);
    }
    if (reducedMotion || quiet) {
      for (const entry of pieceSlots.values()) settleAtOnce(entry);
    }
  }
  // Where a piece stands, from its placement: at once outside Arrange (or for calm motion), otherwise eased there.
  function placeEntry(id, entry, placement, fresh) {
    const at = piecePlace(placement);
    const was = entry.home;
    entry.home = { x: at.x, z: at.z, yaw: at.yaw, size: pieceSize(placement) };
    const live = mode === "arrange" && !reducedMotion;
    if (!was || !live) {
      entry.slot.position.set(at.x, live || lifted === id ? entry.slot.position.y : 0, at.z);
      entry.slot.rotation.y = at.yaw;
      entry.glide = false;
      // Put down from the tray: it pops up into the hand.
      if (fresh && live) entry.pop = 0;
      if (!live) settleAtOnce(entry);
      return;
    }
    if (was.x !== at.x || was.z !== at.z || was.yaw !== at.yaw) {
      entry.glide = true;
      if (lifted !== id) entry.landing = true;
    }
  }
  function settleAtOnce(entry) {
    const id = entry.slot.userData.piece;
    if (entry.home) {
      entry.slot.position.set(entry.home.x, lifted === id ? LIFT : 0, entry.home.z);
      entry.slot.rotation.y = entry.home.yaw;
    }
    entry.glide = false;
    entry.pop = null;
    entry.squash = null;
    entry.slot.scale.set(1, 1, 1);
    if (entry.landing && lifted !== id) {
      entry.landing = false;
      if (mode === "arrange") emit("settled", id);
    }
  }
  // The soft shadow under the piece in hand, and the dust it puffs on landing: drawn from two small canvases.
  const softDot = (inner, outer) =>
    canvasTexture(THREE, 64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  const liftShadowTexture = softDot("rgba(31,27,77,0.85)", "rgba(31,27,77,0)");
  const liftShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: liftShadowTexture, transparent: true, depthWrite: false, opacity: 0 }));
  liftShadow.rotation.x = -Math.PI / 2;
  liftShadow.position.y = 0.025;
  liftShadow.renderOrder = 4;
  liftShadow.visible = false;
  scene.add(liftShadow);
  const dustTexture = softDot("rgba(255,255,255,0.95)", "rgba(255,255,255,0)");
  const DUST = 12;
  const dust = Array.from({ length: DUST }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexture, color: snowy ? "#FFFFFF" : "#E9DCC2", transparent: true, depthWrite: false, opacity: 0 }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, age: 0, life: 0, vx: 0, vz: 0, size: 0 };
  });
  let dustNext = 0;
  function puffDust(entry) {
    if (reducedMotion) return;
    const [w, d] = entry.home.size;
    const rx = (w * HOME.tile) / 2;
    const rz = (d * HOME.tile) / 2;
    const n = Math.min(8, 4 + w + d);
    for (let k = 0; k < n; k += 1) {
      const mote = dust[dustNext];
      dustNext = (dustNext + 1) % DUST;
      const a = (k / n) * TAU + ((k * 37) % 11) * 0.05;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      mote.sprite.position.set(entry.home.x + cx * rx * 0.9, 0.06, entry.home.z + cz * rz * 0.9);
      mote.vx = cx * 0.7;
      mote.vz = cz * 0.7;
      mote.age = 0;
      mote.life = 0.5 + (k % 3) * 0.08;
      mote.size = 0.16 + Math.min(rx, rz) * 0.18;
      mote.sprite.visible = true;
    }
  }
  function updateDust(dt) {
    for (const mote of dust) {
      if (!mote.sprite.visible) continue;
      mote.age += dt;
      const t = mote.age / mote.life;
      if (t >= 1) {
        mote.sprite.visible = false;
        mote.sprite.material.opacity = 0;
        continue;
      }
      mote.sprite.position.x += mote.vx * dt * (1 - t);
      mote.sprite.position.z += mote.vz * dt * (1 - t);
      mote.sprite.position.y += 0.25 * dt;
      const s = mote.size * (0.6 + t * 0.9);
      mote.sprite.scale.set(s, s, s);
      mote.sprite.material.opacity = 0.75 * (1 - t);
    }
  }
  const SQUASH_SECONDS = 0.26;
  const POP_SECONDS = 0.24;
  function updateFeel(dt) {
    if (mode === "arrange" && !reducedMotion) {
      const k = 1 - Math.exp(-dt * 16);
      for (const [id, entry] of pieceSlots) {
        const { slot, home } = entry;
        if (!home) continue;
        if (entry.glide) {
          slot.position.x += (home.x - slot.position.x) * k;
          slot.position.z += (home.z - slot.position.z) * k;
          slot.rotation.y += wrapAngle(home.yaw - slot.rotation.y) * k;
          if (Math.abs(home.x - slot.position.x) < 0.004 && Math.abs(home.z - slot.position.z) < 0.004 && Math.abs(wrapAngle(home.yaw - slot.rotation.y)) < 0.004) {
            slot.position.x = home.x;
            slot.position.z = home.z;
            slot.rotation.y = home.yaw;
            entry.glide = false;
          }
        }
        const goal = lifted === id ? LIFT : 0;
        const y = slot.position.y;
        slot.position.y = Math.abs(goal - y) < 0.002 ? goal : y + (goal - y) * (1 - Math.exp(-dt * (goal > y ? 14 : 20)));
        if (entry.landing && !entry.glide && goal === 0 && slot.position.y < 0.004) {
          slot.position.y = 0;
          entry.landing = false;
          entry.squash = 0;
          puffDust(entry);
          emit("settled", id);
        }
        let sy = 1;
        let sxz = 1;
        if (entry.pop != null) {
          entry.pop += dt;
          const t = Math.min(1, entry.pop / POP_SECONDS);
          // From 0.6 to a little past full size, then back (an ease out with overshoot).
          const u = t - 1;
          sxz = sy = 0.6 + 0.4 * (1 + 2.70158 * u * u * u + 1.70158 * u * u);
          if (t >= 1) entry.pop = null;
        }
        if (entry.squash != null) {
          entry.squash += dt;
          const t = Math.min(1, entry.squash / SQUASH_SECONDS);
          const bump = Math.sin(t * Math.PI) * (1 - t * 0.4);
          sy *= 1 - 0.13 * bump;
          sxz *= 1 + 0.06 * bump;
          if (t >= 1) entry.squash = null;
        }
        slot.scale.set(sxz, sy, sxz);
      }
    }
    // The shadow under the piece in hand, darker the higher it is.
    const held = lifted && pieceSlots.get(lifted);
    if (held?.home && mode === "arrange") {
      // The footprint as it stands on the grid (pieceSize has already turned it): across x, deep along z.
      const [w, d] = held.home.size;
      liftShadow.position.x = held.slot.position.x;
      liftShadow.position.z = held.slot.position.z;
      liftShadow.scale.set(w * HOME.tile + 0.35, d * HOME.tile + 0.35, 1);
      liftShadow.material.opacity = 0.32 * Math.min(1, held.slot.position.y / LIFT);
      liftShadow.visible = liftShadow.material.opacity > 0.01;
    } else liftShadow.visible = false;
    updateDust(dt);
  }
  function setMode(next) {
    mode = next === "arrange" || next === "photo" ? next : "home";
    grid.visible = mode === "arrange";
    if (mode === "arrange") {
      route = [];
      // Square up: the nearest quarter turn, looking down a little more.
      const quarter = Math.PI / 2;
      view.goalYaw = clamp(Math.round(view.goalYaw / quarter) * quarter, -YAW_MAX, YAW_MAX);
      view.goalTilt = 1.3;
      view.goalZoom = 1;
    } else {
      tool = "select";
      setMarks([]);
      setLifted(null, { quiet: true });
      for (const entry of pieceSlots.values()) {
        entry.landing = false;
        settleAtOnce(entry);
      }
      if (mode === "home") view.goalTilt = 1;
      else {
        // Photo: the citizen stops where they are, and nothing on the ground is marked.
        route = [];
        tapMark.visible = false;
      }
      lastHover = null;
    }
    reportView();
  }
  function tileUnder(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(groundPlane, groundHit)) return null;
    const t = tileAt(groundHit.x, groundHit.z);
    return t.i >= -2 && t.j >= -2 && t.i < HOME.cols + 2 && t.j < HOME.rows + 2 ? t : null;
  }
  function pieceUnder() {
    const hits = raycaster.intersectObjects([...[...pieceSlots.values()].map((entry) => entry.slot), ...tappableOutside], true);
    for (const hit of hits) {
      let node = hit.object;
      while (node && !node.userData.piece) node = node.parent;
      if (node) return node.userData.piece;
    }
    return null;
  }
  function arrangeTap(clientX, clientY) {
    const t = tileUnder(clientX, clientY);
    const piece = pieceUnder();
    if (!t && !piece) return;
    let at = t;
    if (piece) {
      const placement = placements.find((p) => p.id === piece);
      if (placement && (!t || !pieceTiles(placement).some(([i, j]) => i === t.i && j === t.j))) at = { i: placement.at[0], j: placement.at[1] };
    }
    emit("tile", { i: at.i, j: at.j, piece });
  }
  // The mouse over the garden, for a piece being placed to follow it (a phone has no hover; it taps).
  let lastHover = null;
  function onHover(event) {
    if (mode !== "arrange" || paused || event.pointerType === "touch" || event.buttons) return;
    const t = tileUnder(event.clientX, event.clientY);
    const key = t ? tileKey(t.i, t.j) : "";
    if (key === lastHover) return;
    lastHover = key;
    emit("hover", t);
  }
  // A paint stroke: pressed on the garden with the paint tool, each tile it crosses is painted. Caught before the
  // view's own handling (capture), so it never turns the view.
  let stroke = null;
  function onStrokeDown(event) {
    if (mode !== "arrange" || tool !== "paint" || paused) return;
    const t = tileUnder(event.clientX, event.clientY);
    if (!t || !paintable(t.i, t.j)) return;
    event.stopImmediatePropagation?.();
    stroke = { id: event.pointerId, last: tileKey(t.i, t.j) };
    try {
      canvas.setPointerCapture?.(event.pointerId);
    } catch {
      // A synthetic pointer: painting still works over the canvas.
    }
    emit("paint", t);
  }
  function onStrokeMove(event) {
    if (!stroke || stroke.id !== event.pointerId) return;
    event.stopImmediatePropagation?.();
    const t = tileUnder(event.clientX, event.clientY);
    if (!t || !paintable(t.i, t.j)) return;
    const key = tileKey(t.i, t.j);
    if (key === stroke.last) return;
    stroke.last = key;
    emit("paint", t);
  }
  function onStrokeUp(event) {
    if (!stroke || stroke.id !== event.pointerId) return;
    event.stopImmediatePropagation?.();
    stroke = null;
  }
  canvas.addEventListener("pointerdown", onStrokeDown, { capture: true });
  canvas.addEventListener("pointermove", onStrokeMove, { capture: true });
  canvas.addEventListener("pointerup", onStrokeUp, { capture: true });
  canvas.addEventListener("pointercancel", onStrokeUp, { capture: true });
  canvas.addEventListener("pointermove", onHover);

  setLayout(startLayout);

  // ---------------------------------------------------------------------------------------------
  // The loop
  // ---------------------------------------------------------------------------------------------
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    // A controller is read every frame, paused or not, so a button held to close a dialog is not taken as pressed
    // again the moment the scene comes back.
    input.update(dt);
    if (!paused) {
      elapsed += dt;
      updateCitizen(dt);
      if (citizen) citizen.update(dt);
      updateVisitor(dt);
      companions.update(dt, { citizen: citizen && phase === "home" ? { x: position.x, z: position.z } : null, night: hour >= 22 || hour < 6, dusk: hour >= 19 || hour < 6 });
      // Caring for one: the citizen turns to it.
      const pet = framed && !route.length && !doing ? companions.where(framed) : null;
      if (pet) {
        const diff = wrapAngle(Math.atan2(pet.x - position.x, pet.z - position.z) - facing);
        facing += reducedMotion ? diff : diff * Math.min(1, dt * 6);
      }
      setCropWatcher(citizen && phase === "home" ? position : null);
      for (const tick of tickers) tick(elapsed, dt);
      updateFeel(dt);
      updatePond(dt);
      if (weatherFx) weatherFx.update(dt, { x: 0, z: -1 });
      if (tapMark.visible) {
        tapFade -= dt;
        tapMark.material.opacity = Math.max(0, tapFade / 0.7) * 0.6;
        if (tapFade <= 0) tapMark.visible = false;
      }
    }
    updateCamera(dt);
    if (visitor) emit("visitorAt", visitorScreen());
    if (watched) {
      const at = companions.screenOf(watched, camera, viewW, viewH);
      emit("companionAt", at ? { id: watched, ...at } : null);
    }
    renderer.render(scene, camera);
  }

  applyLight();
  resize();
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
  emit("assets", { ...assetProgress });

  const piecePoint = new THREE.Vector3();
  return {
    canvas,
    three: { scene, camera, renderer },
    setCitizen,
    walkTo,
    // Walk out of the gate; "left" when through it.
    leave,
    // The hour on the player's clock (0 to 23): the light follows. The screen checks it every minute.
    setHour(value) {
      const next = ((Math.floor(Number(value) || 0) % 24) + 24) % 24;
      if (next === hour) return;
      hour = next;
      applyLight();
    },
    // Pixels the screen's bars cover at the top, the bottom and the right (Arrange's tray on a computer): the garden
    // is framed between them.
    setInsets(top = 0, bottom = 0, right = 0) {
      insets.top = Math.max(0, Number(top) || 0);
      insets.bottom = Math.max(0, Number(bottom) || 0);
      insets.right = Math.max(0, Number(right) || 0);
      resize();
    },
    // Home, Arrange or Photo ("home" | "arrange" | "photo"), and Arrange's tool ("select" | "paint").
    setMode,
    setTool(next) {
      tool = next === "paint" ? "paint" : "select";
    },
    // The player's arrangement: pieces, ground, cottage, fence (sanitizeLayout's shape; null for the Ministry's).
    setLayout,
    // What grows in the beds: [{ bed, spot, plant, params }].
    setPlants,
    // At home: sit on a seat (by placement id); walk to a piece and do something there ("Planting", "Watering"...);
    // switch a lamp on or off; let a visitor in ({ key, id, params } of a townsperson) or see them off (null).
    sit,
    actAt,
    setLamp(id, on) {
      if (on) lampsOff.delete(id);
      else lampsOff.add(id);
      lightPieces();
    },
    setVisitor,
    // Companions (src/game/home-companions.js): who is in the garden ([{ id, asset, params, size, standIn, x?, z?,
    // heading? }]); one comes to the citizen to be cared for and is framed close (`careFor(id)`, `careFor(null)` lets
    // it go); a reaction ("loved", "polite", "glad", or a trick: "sit", "sitPretty", "spin", "bow"); hold one still
    // where it stands, facing the camera, as Form C's three wait (`hold(id, true)`, `hold(id, false)`); which one's
    // place on the screen to report ("companionAt"); and its portrait.
    setCompanions: (list) => companions.set(list),
    careFor(id) {
      if (framed && framed !== id) companions.hold(framed, null);
      framed = id && companions.has(id) ? id : null;
      if (!framed) return;
      // A swimmer is cared for at the pond's edge. A seat beside the pond (the bench, wherever Arrange has put it): the
      // citizen sits there and it comes to the water nearest the seat. Otherwise the citizen goes to the stones nearest
      // them, and it comes there.
      if (companions.swims(framed)) {
        const { pond } = HOME;
        const bySeat = seatByPond();
        if (bySeat) {
          sit(bySeat.id);
          companions.comeFor(framed, bySeat.at);
          return;
        }
        const a = Math.atan2((position.z - pond.z) / pond.rz, (position.x - pond.x) / pond.rx);
        const edge = { x: pond.x + Math.cos(a) * (pond.rx + 0.55), z: pond.z + Math.sin(a) * (pond.rz + 0.55) };
        const far = Math.hypot(edge.x - position.x, edge.z - position.z) > 0.4;
        if (far) walkTo(edge);
        companions.comeFor(framed, far ? edge : { x: position.x, z: position.z });
        return;
      }
      companions.comeFor(framed, { x: position.x, z: position.z });
    },
    reactCompanion: (id, how) => companions.react(id, how),
    // Fish food on the water when a swimmer is fed (nothing for anyone else).
    feedCompanion: (id) => companions.scatterFood(id),
    // Frame a point on the ground close ({ x, z }), or let the view go back (null).
    frameAt(point) {
      framePoint = point && Number.isFinite(point.x) && Number.isFinite(point.z) ? { x: point.x, z: point.z } : null;
    },
    // Where a companion's head is on the screen now ({ x, y, visible } in pixels), or null.
    companionScreen: (id) => companions.screenOf(id, camera, viewW, viewH),
    // Where a placed piece stands on the screen ({ x, y, visible } in the view's pixels), for the keyboard's ring
    // ("Things here", milestone 5 final review M5F-04). Null for a piece not placed.
    pieceScreen(id) {
      const placement = placements.find((p) => p.id === id);
      if (!placement) return null;
      const at = piecePlace(placement);
      piecePoint.set(at.x, 0.6, at.z).project(camera);
      const visible = piecePoint.z > -1 && piecePoint.z < 1 && Math.abs(piecePoint.x) < 1.05 && Math.abs(piecePoint.y) < 1.05;
      return { x: (piecePoint.x * 0.5 + 0.5) * viewW, y: (-piecePoint.y * 0.5 + 0.5) * viewH, visible };
    },
    holdCompanion(id, still, pose = null) {
      const at = companions.where(id);
      if (!at) return;
      // `still`: true faces the camera (the lane); a point { x, z } faces that.
      const face = still && Number.isFinite(still.x) ? { x: still.x, z: still.z } : still ? { x: at.x, z: at.z + 10 } : null;
      companions.hold(id, face, pose);
    },
    watchCompanion(id) {
      watched = id || null;
      if (!watched) emit("companionAt", null);
    },
    // A square portrait of a companion, a little from the front and above: a PNG data URL, or null.
    companionPortrait(id, px = 320) {
      const at = companions.where(id);
      if (!at) return null;
      try {
        // A head-and-shoulders portrait: a little from the front and to one side, the head high in the frame.
        const lens = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
        const ahead = 0.35 + at.size * 1.15;
        lens.position.set(at.x + Math.sin(at.heading + 0.45) * ahead, at.size * 0.78, at.z + Math.cos(at.heading + 0.45) * ahead);
        lens.lookAt(at.x + Math.sin(at.heading) * at.size * 0.25, at.size * 0.55, at.z + Math.cos(at.heading) * at.size * 0.25);
        const target = new THREE.WebGLRenderTarget(px, px, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
        const was = scene.background;
        scene.background = new THREE.Color("#9BC98A");
        const fog = scene.fog;
        scene.fog = null;
        const citizenWas = citizen ? citizen.root.visible : false;
        if (citizen) citizen.root.visible = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, lens);
        const pixels = new Uint8Array(px * px * 4);
        renderer.readRenderTargetPixels(target, 0, 0, px, px, pixels);
        renderer.setRenderTarget(null);
        scene.background = was;
        scene.fog = fog;
        if (citizen) citizen.root.visible = citizenWas && citizenShown;
        target.dispose();
        const out = document.createElement("canvas");
        out.width = out.height = px;
        const ctx = out.getContext("2d");
        const image = ctx.createImageData(px, px);
        // Rows come bottom first.
        for (let y = 0; y < px; y++) image.data.set(pixels.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
        ctx.putImageData(image, 0, 0);
        return out.toDataURL("image/png");
      } catch {
        renderer.setRenderTarget(null);
        return null;
      }
    },
    // Tiles to colour in Arrange: [{ i, j, tone: "fit" | "clash" | "chosen" }].
    setMarks,
    // The placed piece that is picked up (it lifts a little), or null.
    setLifted,
    recenterCamera: cam.recenter,
    turnCamera: (radians) => cam.turn(Number(radians) || 0),
    zoomCamera: (factor) => cam.zoom(Number(factor) || 1),
    setPaused(value) {
      paused = Boolean(value);
      if (paused) input.reset();
    },
    // Whether the player's citizen is in the picture (Photo's "Me in it").
    setCitizenShown(value) {
      citizenShown = value !== false;
      if (citizen) citizen.root.visible = citizenShown;
    },
    // The picture as it is now, cropped to `aspect` (width over height) inside the part of the screen the bars leave
    // clear: a JPEG Blob, or null. Drawn straight after a render, so the drawing buffer is still there to read.
    capture(aspect = 4 / 5) {
      try {
        renderer.render(scene, camera);
        const scale = canvas.width / viewW;
        const clearTop = insets.top * scale;
        const clearH = Math.max(1, canvas.height - (insets.top + insets.bottom) * scale);
        const clearW = Math.max(1, canvas.width - insets.right * scale);
        let w = clearW;
        let h = w / aspect;
        if (h > clearH) {
          h = clearH;
          w = h * aspect;
        }
        const out = document.createElement("canvas");
        out.width = Math.round(Math.min(1600, w));
        out.height = Math.round(out.width / aspect);
        out.getContext("2d").drawImage(canvas, (clearW - w) / 2, clearTop + (clearH - h) / 2, w, h, 0, 0, out.width, out.height);
        return new Promise((resolve) => out.toBlob((blob) => resolve(blob || null), "image/jpeg", 0.9));
      } catch {
        return Promise.resolve(null);
      }
    },
    getState: () => ({
      phase,
      hour,
      light: light.phase,
      lamps: light.lamps,
      citizen: citizen ? { id: citizen.spec.id, upgraded: citizen.upgraded, x: position.x, z: position.z } : null,
      moving,
      routeLegs: route.length,
      mode,
      tool,
      lifted,
      marks: marks.count,
      pieces: [...pieceSlots.keys()],
      ground: Object.keys(groundPaint).length,
      plants: plantSlots.size,
      doing: doing ? doing.kind : null,
      visitor: visitor ? { key: visitor.key, seated: visitor.seated, seat: visitor.seat } : null,
      companions: companions.state(),
      framed,
      fence: fenceStyle,
      camera: { yaw: view.goalYaw, zoom: view.goalZoom, tilt: view.goalTilt, away: view.away },
      assets: { ...assetProgress },
      assetIds: homeAssetIds(placements).length,
      renderer: "three.js r" + THREE.REVISION,
      drawCalls: renderer.info.render.calls,
      merged: merger.count(),
      triangles: renderer.info.render.triangles,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", resize);
      input.dispose();
      canvas.removeEventListener("pointerdown", onStrokeDown, { capture: true });
      canvas.removeEventListener("pointermove", onStrokeMove, { capture: true });
      canvas.removeEventListener("pointerup", onStrokeUp, { capture: true });
      canvas.removeEventListener("pointercancel", onStrokeUp, { capture: true });
      canvas.removeEventListener("pointermove", onHover);
      if (citizen) citizen.gone = true;
      if (visitor) visitor.figure.gone = true;
      weatherFx?.dispose();
      companions.dispose();
      disposeTree(scene);
      skyTexture.dispose();
      liftShadowTexture.dispose();
      glintTexture.dispose();
      rippleGeometry.dispose();
      rippleMaterial.dispose();
      dustTexture.dispose();
      display.release();
    },
  };
}
