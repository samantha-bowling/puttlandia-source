// The world map in 3D: one country in the sea, Puttington in the middle, a province in every block, and the
// player's car to drive round it. Framework-free, like the hole engine and the town engine; React
// (src/components/game/WorldViewport.jsx) mounts it and draws the signs over it.
//
// What is where comes from src/lib/world.js; the lie of the land (heights, colours, roads, where a car may
// not go) from ./overworld-ground.js, which is plain arithmetic and is tested. This file draws it:
//   - the LAND, the sea, the roads and the greens are this engine's own geometry, so there is always a
//     world to drive round, whatever the CDN is doing. It is one country, not a set of islands: provinces
//     bleed into one another, with no line and no water between them;
//   - each open province's PLACE is the Polyfork kit's own composition (its village, its harbour, its moon
//     base), asked for from Polyfork's kit builder and stood in the middle of the province ON THE MAP'S
//     OWN GROUND: the kit's terrain is taken in (its heights and colours become the map's, and a pond it
//     holds inside it is kept), its sheet of sea is taken out, and anything that floated on that sea goes.
//     Until it arrives, and if it never does, an understudy of primitives stands there;
//   - the same kit's trees, bushes and rocks are SCATTERED over the rest of its province, between the place
//     and its road as well, and a little way into its neighbours, so borders mingle;
//   - PUTTINGTON is the town square of ./town-layout.js, at its real size;
//   - a locked province is under CLOUD, behind a toll gate on the road that leads to it;
//   - each green has its own SET DRESSING: props from the province's kit,
//     and a few clusters of the same props stand out in the province's country;
//   - the ROADS are country lanes that wander between provinces and past each green (no ring round a place);
//   - each province's LANDMARK, an oversized roadside attraction in its theme;
//   - the ROADSIDE: signs along the lanes between provinces and a few roadside stops (a diner, a filling
//     station, a motel...), from Polyfork's Roadside Americana kit (ROADSIDE below);
//   - LOST BALLS lie about for the car to collect, laid out afresh each day;
//   - the CAR is a Polyfork vehicle with turning wheels (a box on wheels until it arrives), drawn larger
//     than life so that it reads as a toy and the provinces are a short drive apart.
// The camera follows the car and can be turned, zoomed, and let go of to look round the map.
// The signs over the holes, places and gates are DOM buttons that the wrapper pins to the points this
// engine reports each frame.
//
// This file wires the parts in ./overworld/ together (each a createX({ deps }) factory), runs the frame loop,
// and is the API React uses: land.js, models.js, scatter.js, greens.js, places.js, roadside.js,
// puttington.js, car.js, balls.js, camera.js, labels.js, input.js, and constants.js for the numbers.
import { createSeededRng } from "@/game/rng";
import { BLOCK, HUB, slotCentre } from "@/lib/world";
import { frontAt } from "@/weather/weather";
import { createWeatherFx, sceneTint } from "./weather-fx";
import { grassy, placeSeason, rimeColour } from "./seasons";
import { TIERS, createTierMeter, readSessionTier, saveSessionTier, startTier } from "@/lib/graphics-tier";
import { COLOR } from "@/design/tokens";
import { ROAD_HALF_WIDTH, WATER, createGround } from "./overworld-ground";
import { createRenderer, createSceneKit } from "./scene-kit";
import { createBalls } from "./overworld/balls";
import { createCar } from "./overworld/car";
import { createGreens } from "./overworld/greens";
import { createLand } from "./overworld/land";
import { createMapCamera } from "./overworld/camera";
import { createBorderWatch } from "./overworld/border-watch";
import { createInput } from "./overworld/input";
import { createLabels } from "./overworld/labels";
import { createModels } from "./overworld/models";
import { createPlaces, hexRgb } from "./overworld/places";
import { createPuttington } from "./overworld/puttington";
import { createRoadside } from "./overworld/roadside";
import { createScatter } from "./overworld/scatter";
import { createWaterside } from "./overworld/waterside";
import { createWaterFx } from "./overworld/waterfx";
import { createPack } from "./overworld/pack";
import { capturePicture } from "./framing";
import { S, clamp, shortest } from "./overworld/constants";
import { afloatAt, dockNear, docksOf, joinedByWater } from "./overworld/boat";
import { outsideWater } from "../lib/waters";

// `world`: see ./overworld-ground.js, plus for each province { kit, kitParams, kitSkip, colors, pois: [{ id,
// x, z, state, stars }] }.
// `car`: { id, asset, params, standIn: { color, length, width, height } }.
// `balls`: { day, found: [ids] }: which day's lost balls to lay out, and the ones already collected.
// `quality`: the player's Graphics setting, "auto" | "smooth" | "detailed" (src/lib/graphics-tier.js).
// `weather`: the day's weather (src/weather/weather.js weatherOn): one system for the whole nation, over
// Puttington and drifting west to east through the day, so the provinces see it come and go.
// `ads`: build the roadside ad signs (src/game/overworld-ads.js); off unless the page asked for ads.
export function createOverworldEngine({ THREE, container, world: initialWorld, car: initialCar, balls: initialBalls, start, accessibility = {}, quality = "auto", handlers = {}, weather = null, ads = false }) {
  const emit = (name, ...args) => {
    const fn = handlers[name];
    if (fn) fn(...args);
  };
  const reducedMotion = Boolean(accessibility.reducedMotion);
  const highContrast = Boolean(accessibility.highContrast);

  const palette = {
    sky: highContrast ? "#f8fafc" : COLOR.sky,
    sea: "#4CC3C7",
    deep: "#2E9FB4",
    road: "#E9D6A6",
    shoulder: "#CDB57E",
    ink: "#1F1B4D",
    gold: "#FFC533",
    cream: "#FFF8E7",
    paper: "#EADFC4",
    cloud: "#FFFFFF",
    plaza: "#F6ECD2",
  };

  let world = initialWorld;
  // A frost season with no snow: a following place's grass a shade paler on the map too (src/game/seasons.js).
  const rimeOf = new Map();
  // The map never shows snow lying, so its rime holds on a snowy day too; never in high contrast.
  const groundColour = (id, colour) => (grassy(colour) ? rimeColour(THREE, colour, { season: placeSeason(id, weather?.season), highContrast, cache: placeSeason(id, weather?.season) ? rimeOf : null }) : colour);
  let ground = createGround(world, { groundColour });
  let disposed = false;
  let paused = false;
  let rafId = 0;
  let lastFrame = 0;
  let elapsed = 0;

  // ---------------------------------------------------------------------------------------------
  // Renderer, scene, camera, light
  // ---------------------------------------------------------------------------------------------
  const coarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  // How much to draw (src/lib/graphics-tier.js). What is built once (antialias, the ground's facets, the
  // scatter, the kits' people) follows the tier the visit starts on; pixel ratio and shadows follow the tier
  // as it changes.
  const session = typeof window !== "undefined" ? window.sessionStorage : null;
  const tierMeter = createTierMeter({ setting: quality, tier: startTier({ setting: quality, coarsePointer, sessionTier: readSessionTier(session) }), now: performance.now() });
  const built = TIERS[tierMeter.tier];
  let tier = built;
  const display = createRenderer(THREE, { antialias: built.antialias, pixelRatio: built.pixelRatio, shadows: built.shadows, testid: "three-world-viewport" });
  const { renderer, canvas } = display;
  // A companion at the car's window is clipped to it (src/game/companion-ride.js); nothing else is clipped.
  renderer.localClippingEnabled = true;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline-offset:-4px;";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  // The day's weather on the sky and the light. Near the system the sky and fog take its colour; the sun dims.
  const weatherLook = weather?.look || null;
  const weatherTint = weatherLook && !highContrast ? sceneTint(weatherLook) : null;
  const skyColour = weatherTint && !weatherTint.fair ? weatherTint.top : palette.sky;
  scene.background = new THREE.Color(skyColour);
  scene.fog = new THREE.Fog(weatherTint && !weatherTint.fair ? weatherTint.fog : palette.sky, 300 * S, 1100 * S);
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 4000);
  const projected = new THREE.Vector3();

  scene.add(new THREE.HemisphereLight("#ffffff", "#b9d99a", (highContrast ? 1.85 : 1.5) * (weatherTint?.fill ?? 1)));
  const sun = new THREE.DirectionalLight("#fff4d6", 1.9 * (weatherTint?.sun ?? 1));
  const SUN_OFFSET = new THREE.Vector3(85, 100, 55);
  // Rain, snow, bubbles or leaves round where the camera looks, and a rainbow over Puttington on Rainbow Day.
  const hubCentre = slotCentre(HUB.slot);
  const weatherFx = weatherLook ? createWeatherFx({ THREE, scene, look: weatherLook, coarsePointer, lowEnd: built.id === "light", reducedMotion, size: 160 * S, height: 60 * S }) : null;
  weatherFx?.placeRainbow(hubCentre.x, hubCentre.z - 40 * S, 120 * S, 0);
  sun.castShadow = built.shadows;
  sun.shadow.mapSize.set(coarsePointer ? 1024 : built.shadowMap, coarsePointer ? 1024 : built.shadowMap);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 400 * S;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.08;
  scene.add(sun, sun.target);

  const { standard, mesh, disposeTree } = createSceneKit(THREE, { roughness: 0.9, disposeMaterials: false });
  const shade = (hex, towards, amount) => `#${new THREE.Color(hex).lerp(new THREE.Color(towards), amount).getHexString()}`;

  // A seeded stream, so what is scattered where is the same every visit.
  const stream = (text) => createSeededRng(text);

  // --- The land: ground, sea, lanes, toll gates and cloud (overworld/land.js) --------------------------
  const country = createLand({ THREE, scene, palette, standard, mesh, stream, built, world: () => world, ground: () => ground });
  const { land, paintGround, refreshGround, buildRoads, buildGates, buildClouds } = country;

  // --- Polyfork models: slots, sizing, the loading count (overworld/models.js) -------------------------
  // Model builds, run a few milliseconds' worth a frame (owner, 2026-11-17: coming back to the map froze it for seconds
  // while every cached model was built in one go). A district's own build waits its turn here too (`pause`).
  const spawns = [];
  const SPAWN_BUDGET_MS = 6;
  const queueSpawn = (job) => spawns.push(job);
  const pause = () => new Promise((done) => spawns.push(done));
  const { progress: assetProgress, settle, shadows, slotFor } = createModels({ THREE, emit, disposeTree, disposed: () => disposed, queue: queueSpawn });

  // --- Scatter and distance culling (overworld/scatter.js) ---------------------------------------------
  const { cullable, cullByDistance, forgetLand, addTree, treeAt, treesChanged, forgetTrees, instances, scatter, scatterCounts, scatterFromPlace, setCommon } = createScatter({ THREE, scene, camera, standard, mesh, built, stream, world: () => world, ground: () => ground });

  // --- Greens and their set dressing (overworld/greens.js) ---------------------------------------------
  const greens = createGreens({ THREE, scene, palette, standard, mesh, disposeTree, shade, stream, built, reducedMotion, slotFor, addTree, instances, cullable, scatterFromPlace, world: () => world, ground: () => ground });

  const later = []; // jobs to run one a frame (a place's arrival, in stages)

  // --- Places (overworld/places.js) -------------------------------------------------------------------
  const places = createPlaces({ THREE, scene, palette, standard, mesh, disposeTree, shade, stream, built, reducedMotion, later, pause, settle, assetProgress, shadows, cullable, forgetTrees, scatterFromPlace, greens, paintGround, refreshGround, groundMesh: country.groundMesh, world: () => world, ground: () => ground, look: () => rig.look, car: () => car, disposed: () => disposed, season: weather?.season || null, groundColour });

  // --- Roadside, the Border Crossing, landmarks and billboards (overworld/roadside.js) --------------------
  const roadside = createRoadside({ THREE, palette, standard, mesh, slotFor, cullable, addTree, forgetTrees, world: () => world, ground: () => ground, land, ads });

  // --- Puttington (overworld/puttington.js) ---------------------------------------------------------
  const puttington = createPuttington({ THREE, scene, palette, standard, mesh, slotFor, cullable, scatter, scatterCounts, setCommon, scatterFromPlace, places, world: () => world, ground: () => ground, disposed: () => disposed, season: weather?.season || null });

  // --- The car (overworld/car.js) ---------------------------------------------------------------------
  const driving = createCar({ THREE, scene, standard, mesh, shade, shadows, disposeTree, settle, assetProgress, built, reducedMotion, emit, treeAt, start, camera: { yaw: () => rig.yaw, setLook: (on) => setLook(on), snap: () => (rig.snap = true), looking: () => rig.lookMode }, onMove: () => lostBalls.collect(), ground: () => ground, paused: () => paused || Boolean(rig.frame), elapsed: () => elapsed, disposed: () => disposed });
  const { car, blob, keys, setCar, driveTo, coachTo, stopRoute, updateCar } = driving;
  // The docks joined to the Mere's jetty by water (a river's head can be too shallow for the boat), worked out once
  // for each map.
  let docksFor = null;
  const floats = new Map(); // a placed float's id -> its last dip (for the rings: setPlaced)
  // The boat at anchor as a stop of its own (`boat`), for fishing from it: the citizen sat amidships facing over the
  // side with more water, the line a few metres out. Null while it is not at anchor.
  let boatSpot = null;
  function anchorBoat(on) {
    if (!on) {
      const ok = driving.anchor(false);
      boatSpot = null;
      return ok;
    }
    const water = waterUnder(car.x, car.z);
    if (!water || !driving.anchor(true)) return false;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    // Over whichever side has the deeper water.
    const reach = 5 * S;
    const left = ground.outsideWaters(car.x - fz * reach, car.z + fx * reach);
    const right = ground.outsideWaters(car.x + fz * reach, car.z - fx * reach);
    const side = left < right ? -1 : 1;
    const sx = fz * side;
    const sz = -fx * side;
    const y = WATER + 0.35;
    const seat = { x: car.x, z: car.z, y };
    boatSpot = {
      id: "boat",
      water,
      kind: "boat",
      seat,
      // Beside the citizen in the boat (the box and the rod): along its length from the seat, inside the hull
      // (waterside.js lays them out along `along`).
      bank: { x: car.x, z: car.z, y },
      along: { x: fx, z: fz },
      cast: { x: car.x + sx * reach, z: car.z + sz * reach },
      park: seat,
      yaw: Math.atan2(sx, sz),
    };
    return true;
  }
  // Lands the boat at a dock it is alongside (or, `force`, where it put out: the map redrawn under it).
  function landBoat(stopId, { force = false } = {}) {
    if (!driving.afloat() || !reachableDocks().some((d) => d.id === stopId)) return false;
    if (!force && dockNear(ground, car.x, car.z)?.id !== stopId) return false;
    const ok = driving.land(stopId);
    if (ok) {
      boatSpot = null;
      roadside.setLandmarkAway("mere-jetty:rowboat", false);
    }
    return ok;
  }
  // Which water the boat is on, or null.
  const waterUnder = (x, z) => (ground.waters?.shapes || []).find((shape) => outsideWater(shape, x, z) < 0)?.id || null;
  function reachableDocks() {
    if (docksFor?.ground === ground) return docksFor.list;
    const all = docksOf(ground);
    const home = all.find((d) => d.id === "mere-jetty") || all[0];
    const list = home ? all.filter((d) => d === home || joinedByWater(ground, home.berth, d.berth)) : [];
    docksFor = { ground, list };
    return list;
  }

  // --- Lost balls: golf balls lying about the map (overworld/balls.js) ----------------------------------
  const lostBalls = createBalls({ THREE, scene, palette, reducedMotion, initial: initialBalls, ground: () => ground, car, elapsed: () => elapsed, paused: () => paused, emit });

  // --- The camera (overworld/camera.js) ------------------------------------------------------------------
  // Anything the player touches wakes the camera from its rest pull-back (moment 12): a tap, a wheel, a key. Movement
  // and held keys are read from the car and the input as they are.
  let stirredAt = -1;
  const stir = () => (stirredAt = elapsed);
  container.addEventListener("pointerdown", stir);
  container.addEventListener("wheel", stir, { passive: true });
  window.addEventListener("keydown", stir);
  const view = createMapCamera({ THREE, camera, scene, sun, sunOffset: SUN_OFFSET, container, renderer, reducedMotion, weatherTint, emit, car, setStick: (next) => driving.setStick(next), ground: () => ground, active: () => elapsed - stirredAt < 0.25 || Math.abs(car.speed) > 0.01 || keys.size > 0 || Boolean(driving.stick()) || Boolean(driving.route()) || input.busy() });
  // Which province the car has driven into, for the roadside sign (moment 12): "province" with its id.
  const borderWatch = createBorderWatch();
  const { rig, resize, setZoom, setLook, lookAt } = view;
  // A layer's things at the nation's waters' stops (Ministry Permits' fishing): placed, posed and dipped there.
  // The water's look: the shallows, the foam, the shimmer, the rivers' flecks and rings on the water (overworld/waterfx.js).
  const waterFx = createWaterFx({ THREE, scene, sea: country.sea, palette, reducedMotion, highContrast, ground: () => ground, light: built.id === "light" });
  const waterside = createWaterside({ THREE, scene, standard, mesh, disposeTree, palette, reducedMotion, isDisposed: () => disposed, ground: () => ground, boatSpot: () => boatSpot, treeAt, treesChanged });
  waterside.refresh();
  // A layer's pack of rubber ducks on a river, and the flags at its checkpoints (Ministry Permits' marshal's drive).
  const pack = createPack({ THREE, scene, standard, mesh, slotFor, reducedMotion, ground: () => ground, stream, queue: queueSpawn, isDisposed: () => disposed });
  // A change of tier while playing: pixel ratio and shadows. (Antialias and what was built stay until the
  // next visit, which starts on the new tier.)
  function applyTier(next) {
    if (next === tier) return;
    const shadowsChanged = next.shadows !== tier.shadows;
    tier = next;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, next.pixelRatio));
    if (shadowsChanged) {
      renderer.shadowMap.enabled = next.shadows;
      sun.castShadow = next.shadows;
      blob.visible = !next.shadows;
      // Materials compile with or without shadows: they must be told.
      scene.traverse((node) => {
        const list = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
        for (const material of list) material.needsUpdate = true;
      });
    }
    resize();
  }

  // --- Signs: where each one goes on screen; React positions the buttons (overworld/labels.js) -----------
  const labels = createLabels({ THREE, camera, scene, emit, view: () => ({ width: rig.viewW, height: rig.viewH }), zoom: () => rig.zoom, world: () => world, ground: () => ground, border: roadside.borderSpots });

  // --- Input (overworld/input.js) ----------------------------------------------------------------------
  const input = createInput({ canvas, emit, view, driving, paused: () => paused || Boolean(rig.frame) });

  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(container);
  else window.addEventListener("resize", resize);

  // ---------------------------------------------------------------------------------------------
  // The world, set and reset
  // ---------------------------------------------------------------------------------------------
  // Everything that changes the shape of the land: which provinces there are, where, how big, open or not.
  // (And the month: the nation's waters arrive by month, src/lib/waters.js `arrives`.)
  const landKey = (w) => JSON.stringify([w.month || null, w.block, w.hub.x, w.hub.z, w.hub.ring, w.provinces.map((p) => [p.id, p.state, p.x, p.z, p.reach, p.ring, p.setting, p.parent, p.color, p.landmark?.asset || null])]);
  let currentLandKey = "";
  function setWorld(next) {
    world = next;
    const key = landKey(next);
    if (key !== currentLandKey) {
      currentLandKey = key;
      // The land redrawn (a province opened, the season's fair rolled over, the car put back at the town gate): the
      // place the car now stands in was not driven into, so its sign does not show.
      borderWatch.reset();
      const kept = places.arrived();
      ground = createGround(next, { groundColour });
      // The canal locks stand where the new ground's canals meet their rivers.
      waterside.refresh();
      // The places that have already arrived keep their colour and their ground on the new map.
      for (const entry of kept) {
        if (entry.turf) ground.setNearColor(entry.province.id, hexRgb(entry.turf));
        if (entry.grid) ground.setPlaceGround(entry.province.id, entry.grid);
      }
      for (const child of [...land.children]) {
        land.remove(child);
        disposeTree(child, { withMaterials: true });
      }
      forgetLand();
      country.rebuildGround();
      land.add(country.groundMesh(), buildRoads(), buildGates(), buildClouds(), roadside.buildRoadside(), roadside.buildLandmarks(), roadside.buildBorder(), roadside.buildWaters());
      roadside.rebuildAdSigns();
      waterFx.rebuild();
      // A boat out on a water that is no longer there (the map is redrawn as it stands, so this is a safeguard) is
      // landed where it put out; a car left somewhere it may no longer stand goes back to the town gate.
      const out = driving.afloat();
      if (out) {
        if (!afloatAt(ground, car.x, car.z)) landBoat(out.from, { force: true });
      } else if (ground.blockedAt(car.x, car.z, car.radius)) {
        car.x = ground.start.x;
        car.z = ground.start.z;
        car.heading = ground.start.heading;
        rig.snap = true;
      }
      stopRoute();
      lostBalls.build();
    }
    greens.build();
    places.sync();
    emit("assets", { ...assetProgress });
  }

  // Frames: how long they take (for the tier meter), whether anything is moving (when nothing is, every
  // other frame is skipped, which halves the battery a parked car costs), and small jobs spread one a frame.
  let frameCount = 0;
  let lastActive = 0;
  let lastRendered = 0;
  const IDLE_MS = 1500;
  const recent = new Float32Array(60);
  let recentAt = 0;
  let waterBusy = false;
  function busy() {
    return waterBusy || Math.abs(car.speed) > 0.01 || driving.route() || keys.size || driving.stick() || input.busy() || Math.abs(rig.zoomGoal - rig.zoom) > 0.002 || Math.abs(shortest(rig.yawGoal - rig.yaw)) > 0.002 || later.length || spawns.length || lostBalls.popping();
  }
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    frameCount += 1;
    if (busy()) lastActive = now;
    // Parked and still: draw at half rate.
    if (now - lastActive > IDLE_MS && frameCount % 2) return;
    // Timed only while things move: a parked car draws at half rate on purpose, which is not slowness.
    const ms = now - lastRendered;
    lastRendered = now;
    // A rolling frame rate over the last second or so, for the readout (?perf=1).
    if (ms > 0 && ms < 1000) {
      recent[recentAt] = ms;
      recentAt = (recentAt + 1) % recent.length;
    }
    const measuring = now - lastActive < IDLE_MS / 2 && frameCount % 2 === 0;
    if (!paused && document.visibilityState !== "hidden" && measuring) {
      const changed = tierMeter.feed(ms, now);
      if (changed) {
        applyTier(TIERS[changed]);
        saveSessionTier(session, changed);
        emit("tier", changed);
      }
    } else tierMeter.rest(now);
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    elapsed += dt;
    if (later.length) later.shift()();
    if (spawns.length) {
      const until = performance.now() + SPAWN_BUDGET_MS;
      do spawns.shift()();
      while (spawns.length && performance.now() < until);
    }
    if (frameCount % 6 === 0) cullByDistance();
    if (frameCount % 6 === 3 && !paused) {
      const entered = borderWatch.step(ground.zoneAt(car.x, car.z), elapsed);
      if (entered) emit("province", entered);
    }
    if (frameCount % 30 === 0 && places.waiting()) places.next();
    // Two short steps rather than one long one on a slow frame, so the car cannot step through anything.
    if (dt > 0.05) {
      updateCar(dt / 2);
      updateCar(dt / 2);
    } else updateCar(dt);
    if (weatherFx) {
      // What falls is strongest under the system and fades towards its edge.
      const now = new Date();
      const fraction = (now.getUTCHours() * 60 + now.getUTCMinutes()) / 1440;
      const front = frontAt(weather.day, fraction, BLOCK * 4);
      const away = Math.hypot(rig.look.x - (hubCentre.x + front.x), rig.look.z - (hubCentre.z + front.z)) / front.radius;
      weatherFx.setStrength(Math.max(0, Math.min(1, 1.6 - away * 1.6)));
      weatherFx.update(dt, { x: rig.look.x, z: rig.look.z });
    }
    if (!reducedMotion) {
      greens.update(elapsed, dt);
      country.bobClouds(elapsed);
      roadside.tick(elapsed, dt);
      places.tick(elapsed, rig.zoom);
    }
    lostBalls.update();
    lostBalls.updatePops(dt);
    if (waterside.count()) waterside.update(dt, elapsed);
    const out = driving.afloat();
    waterBusy = waterFx.update(dt, elapsed, out && !out.anchored ? car : null, out?.catches || 0);
    if (pack.active()) pack.update(dt, elapsed);
    view.update(dt);
    labels.update();
    const adsOnScreen = roadside.updateAds(camera, rig.viewW, rig.viewH);
    if (adsOnScreen) emit("ads", adsOnScreen);
    renderer.render(scene, camera);
  }

  puttington.build();
  setCar(initialCar);
  setWorld(initialWorld);
  resize();
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);

  return {
    canvas,
    three: { scene, camera, renderer },
    setWorld,
    setCar,
    // An instant drive under Calm camera sets the car down: no sign for where it lands (moment 12).
    driveTo: (target, options) => {
      const ok = driveTo(target, options);
      if (ok && reducedMotion) borderWatch.reset();
      return ok;
    },
    stop: stopRoute,
    // Fast travel and the delegation's coach set the car down: being put somewhere is not crossing a border.
    coachTo: (target) => {
      const ok = coachTo(target);
      if (ok) borderWatch.reset();
      return ok;
    },
    // The summons, on the map: a championship's pole comes up out of the ground (overworld/greens.js).
    raiseBoss: greens.raise,
    // The map's own camera keys wake it from its rest pull-back too (moment 12), so Zoom never ends up further out.
    zoomBy: (factor) => {
      stir();
      setZoom(rig.zoomGoal * factor);
    },
    setZoom: (value) => {
      stir();
      setZoom(value);
    },
    // Turns the view about what it is looking at, by so many radians (positive is clockwise from above).
    turnBy: (radians) => {
      stir();
      rig.yawGoal += radians;
    },
    setLook: (on) => {
      stir();
      setLook(on);
    },
    lookAt: (x, z, zoomTo) => {
      stir();
      lookAt(x, z, zoomTo);
    },
    setBalls: lostBalls.set,
    // For a layer that sends the car on errands (Ministry Permits' deliveries): where a drive to `target` would end
    // ({ x, z } or null); how far that is by road from a point, in metres (null if the road does not go there); where a
    // point on the ground is on the screen ({ x, y, visible }, in the canvas's pixels); and how the car is moving
    // ({ x, z, heading, speed, auto: following a route, gentle: at a careful pace, offRoad }).
    whereIs: (target) => ground.whereIs(target),
    wayLength(from, target) {
      const points = from && ground.routeTo({ x: from.x, z: from.z }, target);
      if (!points?.length) return null;
      let length = Math.hypot(points[0].x - from.x, points[0].z - from.z);
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
      return length;
    },
    screenOf(x, z) {
      projected.set(x, Math.max(0, ground.heightAt(x, z)), z).project(camera);
      const visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1.05 && Math.abs(projected.y) <= 1.05;
      return { x: (projected.x * 0.5 + 0.5) * rig.viewW, y: (-projected.y * 0.5 + 0.5) * rig.viewH, visible };
    },
    motion() {
      const route = driving.routeState();
      // Afloat, the car is parked where it was left: still, by hand, going nowhere (a ride or a drive is never out
      // while the boat is: src/rpg/ui/Boating.jsx).
      const parked = driving.afloat()?.parked;
      if (parked) return { x: parked.x, z: parked.z, heading: parked.heading, speed: 0, auto: false, gentle: false, offRoad: false, afloat: true };
      return { x: car.x, z: car.z, heading: car.heading, speed: car.speed, auto: Boolean(route), gentle: Boolean(route?.gentle), offRoad: ground.distRoad(car.x, car.z) > ROAD_HALF_WIDTH + 1.2 };
    },
    setInset(pixels) {
      const next = Math.max(0, Number(pixels) || 0);
      if (Math.abs(next - rig.inset) < 1) return;
      rig.inset = next;
      view.applyInset();
    },
    // Where the car sits in the view: 0 in the middle of what the card leaves open, up to 0.25 lower (src/routes/world.jsx
    // asks for the lower third on a phone while the car is moving). Drawing only.
    setLead(fraction) {
      view.rig.leadGoal = clamp(Number(fraction) || 0, 0, 0.25);
    },
    setPaused(value) {
      paused = Boolean(value);
      if (paused) {
        keys.clear();
        driving.setStick(null);
        input.dropPan();
        emit("stick", null);
      }
    },
    // For checks and for a console: press and release the driving keys.
    press: (key, down = true) => (down ? keys.add(key) : keys.delete(key)),
    getState: () => ({
      // Afloat, the car is where it waits (what the map keeps when the player leaves is never a place in the water).
      car: (() => {
        const parked = driving.afloat()?.parked;
        return { id: car.spec?.id || null, x: parked ? parked.x : car.x, z: parked ? parked.z : car.z, heading: parked ? parked.heading : car.heading, speed: parked ? 0 : car.speed, upgraded: car.upgraded, wheels: car.wheels.length };
      })(),
      // Boating: where the boat is, while it is out.
      boat: driving.afloat() ? { x: car.x, z: car.z, heading: car.heading, speed: car.speed, from: driving.afloat().from, rowing: driving.routeState()?.target?.id || null, water: waterUnder(car.x, car.z), anchored: Boolean(boatSpot) } : null,
      near: driving.near(),
      route: driving.routeState(),
      zoom: rig.zoom,
      yaw: rig.yaw,
      look: rig.lookMode ? { x: rig.free.x, z: rig.free.z } : null,
      balls: lostBalls.state(),
      places: places.state(),
      greens: ground.greens.length,
      gates: ground.gates.map((gate) => gate.id),
      assets: { ...assetProgress },
      renderer: "three.js r" + THREE.REVISION,
      tier: tier.id,
      fps: (() => {
        let sum = 0;
        let n = 0;
        for (const ms of recent) if (ms > 0) (sum += ms), (n += 1);
        return n ? Math.round(1000 / (sum / n)) : null;
      })(),
      pixelRatio: Number(renderer.getPixelRatio().toFixed(2)),
      frameMs: tierMeter.average === null ? null : Number(tierMeter.average.toFixed(1)),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      weatherFx?.dispose();
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", resize);
      container.removeEventListener("pointerdown", stir);
      container.removeEventListener("wheel", stir);
      window.removeEventListener("keydown", stir);
      input.dispose();
      roadside.dispose();
      disposeTree(scene, { withMaterials: true });
      greens.dispose();
      lostBalls.dispose();
      waterside.dispose();
      waterFx.dispose();
      pack.dispose();
      display.release();
    },
    // For an optional layer's car upgrades (Ministry Permits, step 3.5): how the car drives, { top, accel, grass,
    // straight }. Unset, every car drives as today.
    setTune: driving.setTune,
    // The Welcome Gate as this player sees it (src/lib/border-view.js): { spare, peregrine }.
    setBorderView: roadside.setBorderView,
    // Someone in the passenger seat (drawing only): a companion coming along, later a passenger. Null for nobody.
    seat: driving.seat,
    // The nation's waters' stops (src/lib/waters.js, worked out by the ground): [{ id, water, kind, park, bank, cast,
    // boatOnly? }]. `boatOnly`: a landing with no lane beside it for this player, reached only by boat.
    waterStops: () => (ground.waters?.stops || []).map(({ id, water, kind, park, bank, cast, boatOnly }) => ({ id, water, kind, park, bank, cast, ...(boatOnly ? { boatOnly: true } : {}) })),
    // Boating (src/game/overworld/boat.js): the docks a boat can reach from the Mere's jetty, the boat put out from one,
    // rowed by water to another, and landed (the car brought round). The engine emits "afloat" and "landed".
    docks: () => reachableDocks().map(({ id, water, kind, berth, boatOnly }) => ({ id, water, kind, berth: { x: berth.x, z: berth.z }, ...(boatOnly ? { boatOnly: true } : {}) })),
    // (While it is out, the Far Rower's boat is gone from its place at the Mere's jetty.)
    // Only from the stop the car is pulled up at, to a dock the boat can reach; landed only alongside one.
    // (`rower`: the player's citizen, { asset, params }, to row it.)
    board: (stopId, rower = null) => {
      const here = driving.near();
      const ok = here?.kind === "water" && here.id === stopId && reachableDocks().some((d) => d.id === stopId) && driving.board(stopId, rower);
      if (ok) roadside.setLandmarkAway("mere-jetty:rowboat", true);
      return Boolean(ok);
    },
    rowTo: (stopId) => reachableDocks().some((d) => d.id === stopId) && driving.rowTo(stopId),
    land: (stopId) => landBoat(stopId),
    skipRow: () => driving.skipRow(),
    // At anchor to fish from the boat (the stop `boat` for frameStop and setPlaced), or weighed. True when done.
    anchor: (on) => anchorBoat(Boolean(on)),
    // A layer's things at those stops (src/game/overworld/waterside.js says how an entry is read).
    // (A float landing or going under rings the water where it lies.)
    setPlaced: (list) => {
      for (const entry of list || []) {
        if (entry.params?.at !== "cast" || entry.params?.shape === "shadow") continue;
        const was = floats.get(entry.id);
        if (was === undefined || was !== entry.dip) {
          const at = waterside.stopOf(entry.spot)?.cast;
          if (at) waterFx.ring(at.x, at.z, was === undefined ? { to: 1.8 * S } : { to: 1.4 * S, life: 1.1, strength: 0.8 });
        }
      }
      floats.clear();
      for (const entry of list || []) if (entry.params?.at === "cast" && entry.params?.shape !== "shadow") floats.set(entry.id, entry.dip);
      waterside.set(list);
    },
    // A river's line from its start ([{ x, z }], or null), and a layer's pack of ducks floating down it with the flags at
    // its checkpoints (src/game/overworld/pack.js says how the spec is read; null for nothing).
    waterLine: (id) => pack.line(id),
    setPack: (spec) => pack.set(spec),
    // The bank camera at a stop (Ministry Permits' fishing): low behind the citizen, looking past the float, the car
    // held still while it lasts. `kind` "bank", "catch" (from the water at the citizen holding up a catch), "view" (the
    // Mere's postcard camera), or null (or no stop) for the view back. True when framed.
    frameStop(stopId, kind, { lift = false, close = false } = {}) {
      const stop = kind ? waterside.stopOf(stopId) : null;
      if (!stop) {
        view.setFrame(null);
        return false;
      }
      // The postcard camera at the Mere's jetty (milestone 5 3.9): from the jetty's foot, low, on the Far Rower's
      // boat, the plaque's post at the edge of the picture. `free`: the player turns it with a drag and comes closer
      // with a pinch or the wheel, within limits (input.js).
      if (kind === "view") {
        if (!stop.boat) return false;
        const fx = stop.shore.x - stop.boat.x;
        const fz = stop.shore.z - stop.boat.z;
        const yaw = Math.atan2(fx, fz) - 0.3;
        const width = 11 * S;
        view.setFrame({ x: stop.boat.x, z: stop.boat.z, yaw, width, pitch: 20, free: { width: [6 * S, 40 * S], pitch: [8, 55] } });
        setLook(false);
        return true;
      }
      const dx = stop.cast.x - stop.bank.x;
      const dz = stop.cast.z - stop.bank.z;
      // The catch (the owner, 2026-11-30): the other way round, from out over the water at the citizen stood holding
      // up what they caught, close, low and a little to one side, the picture centred a little out from them so they
      // sit in its upper part, clear of the panel.
      if (kind === "catch") {
        const yaw = Math.atan2(dx, dz) - 0.3;
        // With `lift` (the board up over the lower half), the picture centres further out towards the camera, so the
        // citizen stands higher in it.
        const out = lift ? 0.3 : 0.05;
        view.setFrame({ x: stop.bank.x + dx * out, z: stop.bank.z + dz * out, yaw, width: (close ? 5 : 7) * S, pitch: 14 });
        setLook(false);
        return true;
      }
      // From behind the citizen and a little to one side, so they sit to one side of the picture and the float
      // is above the middle.
      const yaw = Math.atan2(-dx, -dz) + 0.35;
      // A river's bank stop sits low on the grass: the picture centres nearer the citizen, so they stand clear of the
      // tin's card on a phone, as a citizen on a bridge's parapet does.
      const ahead = stop.kind === "bank" ? 0.1 : 0.55;
      view.setFrame({ x: stop.bank.x + dx * ahead, z: stop.bank.z + dz * ahead, yaw, width: 14 * S, pitch: 34 });
      setLook(false);
      return true;
    },
    // The picture as it is now (a JPEG Blob, or null), for a fish's photograph.
    capture: (aspect, options) => capturePicture({ renderer, scene, camera, canvas }, aspect, options),
    // A placed thing's box on screen: { x, y, width, height, inView }, or null.
    // A landmark of the map's own ("landmark:<stop>:rowboat", the Mere's postcard view) or a placed thing's box on
    // screen: { x, y, width, height, inView }, or null.
    boundsOf: (id) => (String(id).startsWith("landmark:") ? roadside.landmarkBounds(String(id).slice(9), camera, rig.viewW, rig.viewH) : waterside.boundsOf(id, camera, rig.viewW, rig.viewH)),
  };
}
