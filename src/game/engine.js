// Puttlandia's 3D engine: a real three.js WebGL scene, dressed with Polyfork assets from the CDN.
//
// The engine is framework-free. React (src/components/game/GameViewport.jsx) mounts it into a <div>, passes
// the hole, and listens for events; everything drawn inside the viewport is drawn here, by WebGL.
//
// three.js is INJECTED (`THREE` option) instead of imported, because it must be the same instance the
// Polyfork modules use. See cdn.js for why.
//
// Layout of the world: the course is centred on the origin, the tee at +Z and the cup at -Z, turf at y=0.
// Units are "course units" (the ball is 0.28 in radius); Polyfork models are scaled to fit, per the manifest.
import { createSeededRng } from "@/game/rng";
import { TIERS, readSessionTier, startTier } from "@/lib/graphics-tier";
import { BUZZ, buzz } from "@/lib/haptics";
import { soundFX } from "@/lib/sound";
import { FLAG_MODEL, assetIdsForHole } from "./asset-manifest";
import { PHYS, ballHeight, createWorld, obstacleRadius, puttWorld, resetBall, stepWorld, windmillOpen } from "./physics";
import { isOn } from "./mechanisms";
import { placeProblem } from "./placing";
import { cloneWorld as copyWorld } from "./caddie";
import { aimGuide, hasAimGuide, holeDress } from "@/lib/hole-aids";
import { loadAssetModule, spawnAsset } from "./polyfork";
import { canvasTexture as makeCanvasTexture, createRenderer, createSceneKit } from "./scene-kit";
import { createOverlay } from "./hole/overlay";
import { createCourse, createFlag } from "./hole/course";
import { courseOf, onCourse } from "./course";
import { createDevices } from "./hole/devices";
import { createHeroes } from "./hole/heroes";
import { createMechanismModels } from "./hole/mechanism-models";
import { createModels } from "./hole/models";
import { createCelebration } from "./hole/celebration";
import { createFlavours } from "./hole/flavours";
import { createSpectator } from "./hole/spectator";
import { createHoleCamera } from "./hole/camera";
import { createHoleMoments } from "./hole/moments";
import { createGhostDrawing } from "./hole/ghost";
import { ballFrame, createRoll, layoutOf, playStroke, rebuildGhostSteps, replayWorthy, restKey, GHOST_MAX_SHOTS, GHOST_MAX_TICK } from "./hole/replay";
import { stageFor } from "@/lib/cinema";
import { createHoleInput } from "./hole/input";
import { createTerrainSlice } from "./hole/terrain-slice";
import { createFigures } from "./figures";
import { createModelFitter } from "./fit-model";
import { createLineup, lineupDistance, lineupInsets, lineupSlots, placeRow, sideStarts, slotsClear, featureSide, LINEUP_BODY, LINEUP_FEATURE_STEP, LINEUP_GAP, LINEUP_WALK_SECONDS } from "./lineup";
import { createShot, poseOf } from "./shot";
import { TAU, clamp, easeOutBack, lerp } from "./hole/util";
import { drawBallSkin } from "./ball-skin";
import { championParadeKind } from "@/lib/ace";
import { landmarkFor } from "@/lib/game-data/landmarks";
import { bossFinish } from "@/lib/world-progress";
import { provinceForTheme } from "@/lib/world";
import { placeSeason } from "./seasons";
import { oneTapShot } from "@/game/one-tap";
import { ROLL_LIMIT_TICKS, safetyStop } from "@/game/safety-stop";

const TRAIL_LENGTH = 18;


const HIT_QUIPS = {
  windmill: "quipWindmill",
  gnome: "quipGnome",
  flamingo: "quipFlamingo",
  bumper: "quipBumper",
};
const ZONE_QUIPS = { boost: "quipBoost", molasses: "quipMolasses" };
// Ticks within which a moving mechanism touching the ball again is the same knock (handleEvents' `knockedBy`).
const MOVER_TOUCH_TICKS = 10;

// How long after a hole starts its ace parade is made ready (celebration.js `warmParade`): after the opening sweep has
// begun, well before a first putt can drop.
const PARADE_WARM_MS = 1200;

// Options:
//   interactive  false for a scene that is only looked at (the main menu): no input, no focus, no game.
//   camera       "follow" chases the ball (the default), "orbit" turns slowly around the whole hole,
//                "overview" holds one fixed shot of the whole hole. Reduced motion never follows or turns.
//   ace          () => ({ kind: "full" | "short", citizen }): read when a hole in one drops. `kind` is the
//                parade's length (src/lib/ace.js); `citizen` the player's own, who stands beside the cup.
export function createGolfEngine({
  THREE,
  container,
  hole,
  cosmetics = {},
  accessibility = {},
  handlers = {},
  interactive = true,
  camera: cameraOption,
  // Fraction of the view, from the top, that the "orbit" shot keeps clear of the hole (for a title).
  topReserve = 0,
  // The player's Graphics setting: "auto" | "smooth" | "detailed".
  quality = "auto",
  ace = null,
  // The day's season (seasonFor in src/lib/clock.js), for the scenery round the hole; drawing only. None: summer.
  season: daySeason = null,
}) {
  const emit = (name, ...args) => {
    const fn = handlers[name];
    if (fn) fn(...args);
  };

  const reducedMotion = Boolean(accessibility.reducedMotion);
  const highContrast = Boolean(accessibility.highContrast);
  const colorblind = Boolean(accessibility.colorblind);
  const cameraMode = cameraOption === "orbit" ? "orbit" : reducedMotion || cameraOption === "overview" ? "overview" : "follow";
  const theme = hole.theme || {};
  const skin = cosmetics.skin || { color: "#ffffff", emissive: "#e2e8f0", pattern: "dimple" };
  const trailStyle = cosmetics.trail || { color: "#34d399", particleShape: "circle" };
  const celebration = cosmetics.celebration || { id: "cel-fanfare", color: "#f59e0b" };
  // The equipped Ace Party (a hole in one), or none.
  const aceParty = cosmetics.ace_party || null;

  const palette = {
    turf: highContrast ? "#15803d" : theme.turfColor || "#10b981",
    wall: highContrast ? "#0f172a" : theme.wallColor || "#f43f5e",
    floor: highContrast ? "#ffffff" : theme.floorColor || "#fef3c7",
    accent: highContrast ? "#facc15" : theme.accentColor || "#f59e0b",
    cream: "#fff7e6",
    ink: "#1e1b4b",
    // The pin's pennant. A theme can set `flagColor` when royal gold would vanish against its ground.
    flag: highContrast ? "#facc15" : theme.flagColor || "#facc15",
    sky: highContrast ? "#f8fafc" : "#bae6fd",
  };

  const halfW = hole.width / 2;
  const halfL = hole.length / 2;
  const world = createWorld(hole);
  const rng = createSeededRng(`${hole.seed}|scenery`);
  // The world the hole is DRAWN from: the world the ball rolls in, except while a replay plays, when it is the replay's
  // own copy (docs/cinema.md, moment 2), so the windmills turn as the replayed ball met them. The drawing modules read
  // it through `drawn`; nothing that plays ever reads it (AGENTS.md, rule 4).
  let shown = world;
  const drawn = new Proxy(world, { get: (_, key) => Reflect.get(shown, key) });

  let disposed = false;
  let paused = false;
  let rafId = 0;
  let elapsed = 0;
  let accumulator = 0;
  let lastFrame = 0;

  // ---------------------------------------------------------------------------------------------
  // Renderer, scene, camera
  // ---------------------------------------------------------------------------------------------
  const coarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  // How much to draw: the player's Graphics setting, or on "auto" the tier the world map settled on this
  // visit (src/lib/graphics-tier.js). A hole is a small scene; it does not measure for itself.
  const sessionTier = typeof window !== "undefined" ? readSessionTier(window.sessionStorage) : null;
  const tier = TIERS[startTier({ setting: quality, coarsePointer, sessionTier })];
  const lowEnd = tier.id === "light";

  const display = createRenderer(THREE, { antialias: tier.antialias, pixelRatio: tier.pixelRatio, shadows: !lowEnd, testid: "three-golf-viewport" });
  const { renderer, canvas } = display;
  if (interactive) {
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline-offset:-4px;cursor:grab;";
  } else {
    // Scenery only: taps and scrolls pass straight through to the page.
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "display:block;width:100%;height:100%;pointer-events:none;";
  }
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 220);

  const { standard, mesh, decal, disposeTree } = createSceneKit(THREE, { roughness: 0.82 });
  const flat = (color, options = {}) => new THREE.MeshBasicMaterial({ color, ...options });
  const canvasTexture = (width, height, draw) => makeCanvasTexture(THREE, width, height, draw);

  // Sky: a vertical gradient that melts into the province's ground colour at the horizon.
  const skyTexture = canvasTexture(4, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, palette.sky);
    grad.addColorStop(0.52, palette.floor);
    grad.addColorStop(1, palette.floor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  scene.background = skyTexture;
  scene.fog = new THREE.Fog(palette.floor, 46, 120);

  scene.add(new THREE.HemisphereLight("#ffffff", palette.floor, highContrast ? 1.9 : 1.55));
  const sun = new THREE.DirectionalLight("#fff4d6", 1.9);
  sun.position.set(9, 18, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarsePointer ? 1024 : 2048, coarsePointer ? 1024 : 2048);
  sun.shadow.camera.left = -(halfW + 6);
  sun.shadow.camera.right = halfW + 6;
  sun.shadow.camera.top = halfL + 6;
  sun.shadow.camera.bottom = -(halfL + 6);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 60;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  // --- The course: ground, lane, walls, tee and cup, interior walls, planters, ponds (hole/course.js) ----
  const { course, ground, hills, capMaterial, ripples, GROUND_Y, PLANTER_H, groundAt, setGroundAt, surfaceAt, timedWalls, timedPonds, landmarks, hazardMeshes } = createCourse({ THREE, scene, hole, palette, highContrast, colorblind, standard, mesh, flat, decal, rng });

  // --- Polyfork models, the obstacles and the scenery (hole/models.js) ------------------------------------
  const { tickers, pops, fitModel, popIn, visuals, upgradeObstacle, sceneryPlan, sceneryAnchors, sceneryTaken, spawnScenery } = createModels({ THREE, scene, hole, world, theme, season: placeSeason(hole.world?.provinceId || provinceForTheme(theme.id), daySeason), palette, colorblind, reducedMotion, rng, standard, mesh, flat, decal, canvasTexture, disposeTree, course, capMaterial, ripples, GROUND_Y, PLANTER_H, surfaceAt });

  // --- The flag (hole/course.js) --------------------------------------------------------------------------
  // --- The mechanisms: geysers, currents, phantom walls and the rest, with their tells (hole/devices.js) ------
  const devices = createDevices({ THREE, hole, world: drawn, course, palette, highContrast, reducedMotion, standard, mesh, flat, surfaceAt, timedWalls, timedPonds });
  // --- The heroes (version 4): the owner's models over their stand-ins, moving with the physics (hole/heroes.js) ---
  const heroes = createHeroes({ THREE, hole, world: drawn, course, surfaceAt, hazardMeshes, standIns: devices.standIns, reducedMotion, popIn });
  // The mechanisms' models over their stand-ins (owner, 2026-11-26; hole/mechanism-models.js): drawing only.
  const mechanismModels = createMechanismModels({ THREE, hole, world: drawn, course, surfaceAt, standIns: devices.standIns, timedWalls, reducedMotion, popIn });

  const flag = createFlag({ THREE, hole, course, standard, mesh, disposeTree, fitModel, popIn, tickers, palette });
  // An optional layer's dress (src/lib/hole-aids.js): drawing only, read once as the hole is built.
  const flavours = createFlavours({ THREE, hole, scene, course, visuals, flag, standard, mesh, flat, decal, surfaceAt, reducedMotion, dress: holeDress() });

  // Request every module at once; the browser fetches them in parallel and caches them for the next hole.
  const assetIds = assetIdsForHole(hole);
  // A shaped hole's set piece is its province's own landmark, the one on the world map, at hole size
  // (src/lib/game-data/landmarks.js). The stand-in hole/shaped.js put there stays until it arrives.
  const landmark = hole.setPiece && landmarks.length ? landmarkFor({ provinceId: hole.world?.provinceId, themeId: hole.theme?.id }) : null;
  if (landmark && !assetIds.includes(landmark.asset)) assetIds.push(landmark.asset);
  function upgradeLandmark(mod) {
    const holder = landmarks[0];
    const model = spawnAsset(mod, landmark.params || {});
    if (!model) return;
    // As tall as the plot is wide, give or take, and never spilling out of its plot.
    const plot = Math.min(hole.setPiece.w, hole.setPiece.d);
    const fitted = fitModel(model, landmark.height ? { height: clamp(landmark.height * 0.3, 2.6, 5) } : { width: plot * 0.75 });
    const box = new THREE.Box3().setFromObject(fitted);
    const across = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    // Shrunk inside its holder, which popIn grows from nothing to full size.
    if (across > plot * 0.85) {
      const inner = fitted.userData.model;
      const k = (plot * 0.85) / across;
      inner.scale.multiplyScalar(k);
      inner.position.y *= k;
    }
    disposeTree(holder, { withMaterials: false });
    holder.clear();
    // A low plinth in the province's wall colour, as the map's pedestals are.
    const plinth = mesh(new THREE.CylinderGeometry(plot * 0.42, plot * 0.46, 0.4, 10), standard(palette.wall), { receive: true });
    plinth.position.y = 0.2;
    fitted.position.y += 0.4;
    holder.add(plinth, fitted);
    if (landmark.spin?.part) {
      const part = fitted.getObjectByName(landmark.spin.part);
      if (part) tickers.push((t, dt) => (part.rotation[landmark.spin.axis || "z"] += landmark.spin.speed * (dt || 0.016)));
    }
    if (landmark.spin?.self) tickers.push((t, dt) => (fitted.rotation.y += landmark.spin.speed * (dt || 0.016)));
    if (fitted.userData.tick) tickers.push(fitted.userData.tick);
    popIn(fitted);
  }
  const assetProgress = { loaded: 0, failed: 0, total: assetIds.length + (hole.terrain?.asset ? 1 : 0) };
  emit("assets", { ...assetProgress });

  // --- The terrain slice: a world hole on its piece of its province (hole/terrain-slice.js) ---------------
  const terrainSlice = createTerrainSlice({ THREE, scene, hole, palette, standard, mesh, canvasTexture, disposeTree, emit, assetProgress, ground, hills, GROUND_Y, setGroundAt, sceneryPlan, sceneryAnchors, disposed: () => disposed });

  for (const assetId of assetIds) {
    loadAssetModule(assetId).then((mod) => {
      if (disposed) return;
      if (mod) {
        assetProgress.loaded += 1;
        for (const visual of visuals) if (visual.spec.asset === assetId) upgradeObstacle(visual, mod);
        if (FLAG_MODEL.asset === assetId) flag.upgrade(mod);
        if (landmark && landmark.asset === assetId) upgradeLandmark(mod);
        spawnScenery(assetId, mod);
      } else {
        assetProgress.failed += 1;
      }
      emit("assets", { ...assetProgress });
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Ball, with the equipped skin
  // ---------------------------------------------------------------------------------------------
  const ballTexture = canvasTexture(256, 128, (ctx, w, h) => drawBallSkin(ctx, w, h, skin));

  const ballRoot = new THREE.Group(); // position
  const ballSquash = new THREE.Group(); // heading + squash and stretch
  const ballMesh = mesh(
    new THREE.SphereGeometry(PHYS.ballRadius, 28, 18),
    new THREE.MeshStandardMaterial({
      map: ballTexture,
      roughness: skin.pattern === "metallic" || skin.finish ? 0.24 : 0.42,
      metalness: skin.pattern === "metallic" ? 0.35 : skin.finish ? 0.2 : 0,
      emissive: new THREE.Color(skin.emissive || "#000000"),
      emissiveIntensity: 0.1,
    })
  );
  ballSquash.add(ballMesh);
  ballRoot.add(ballSquash);
  scene.add(ballRoot);

  // A soft blob under the ball keeps it readable when real shadows are off (low-end phones).
  const blobTexture = canvasTexture(64, 64, (ctx) => {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(15,23,42,0.5)");
    grad.addColorStop(1, "rgba(15,23,42,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  });
  const ballBlob = decal(new THREE.PlaneGeometry(0.95, 0.95), flat("#ffffff", { map: blobTexture, transparent: true }), 0.011, 5);
  scene.add(ballBlob);

  // The ball's parent group faces the direction of travel, so rolling is always about that group's X axis.
  const rollAxis = new THREE.Vector3(1, 0, 0);
  let squash = 0; // >0 stretch along travel (putt), <0 squash (impact)
  let sinkT = 0; // 0..1 as the ball drops into the cup
  let heading = 0;

  // ---------------------------------------------------------------------------------------------
  // Trail, with the equipped particle shape
  // ---------------------------------------------------------------------------------------------
  let trailGeometry;
  if (trailStyle.particleShape === "square") {
    trailGeometry = new THREE.PlaneGeometry(0.34, 0.34);
  } else if (trailStyle.particleShape === "star") {
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.24 : 0.1;
      const a = (i / 10) * TAU;
      if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    star.closePath();
    trailGeometry = new THREE.ShapeGeometry(star);
  } else {
    trailGeometry = new THREE.CircleGeometry(0.19, 14);
  }
  const trailDots = [];
  for (let i = 0; i < TRAIL_LENGTH; i++) {
    const dot = decal(trailGeometry, flat(trailStyle.color || "#34d399", { transparent: true, opacity: 0 }), 0.013, 6);
    dot.visible = false;
    scene.add(dot);
    trailDots.push({ mesh: dot, life: 0 });
  }
  let trailCursor = 0;

  // --- What is drawn over the hole that is not the hole: the splash and the aim (hole/overlay.js) -------
  const overlay = createOverlay({ THREE, scene, decal, flat });

  const aim = { active: false, source: null, angle: Math.PI, power: 0, startX: 0, startY: 0, pointerId: null };
  // The aim an optional layer's guide was last worked out for (src/lib/hole-aids.js).
  const guideAim = { angle: null, power: null, walls: "" };
  // Which walls on a clock are up now, as a key: an aiming aid is asked again when one comes or goes (a line to a wall
  // that has dropped would be out of date while the aim is held still).
  const clockWalls = world.walls.filter((wall) => wall.timed);
  const wallsKey = () => (clockWalls.length ? clockWalls.map((wall) => (isOn(wall.timed, world.time) ? "1" : "0")).join("") : "");


  // --- The celebration: confetti, the ace parade, the champion (hole/celebration.js) ---------------------
  // A companion beside the tee, for an optional layer (Ministry Permits milestone 6): drawing only, and nothing at all
  // until the layer asks (src/game/hole/spectator.js). The ace parade takes the same spec.
  const spectator = createSpectator({ THREE, scene, hole, world, lowEnd, interactive, reducedMotion, fitModel, disposeTree, standard, mesh, groundAt: (x, z) => groundAt(x, z), isFree: (x, z, r) => sceneryTaken.every((p) => Math.hypot(p.x - x, p.z - z) > p.r * 0.8 + r) });
  const party = createCelebration({ THREE, scene, camera, renderer, hole, world, celebration, aceParty, ace, interactive, reducedMotion, lowEnd, tier, cameraMode, emit, fitModel, disposeTree, sceneryTaken, groundAt, view: { cutTo: (frame) => cutTo(frame), shake: (amount) => (rig.shake = Math.max(rig.shake, amount)), width: () => rig.viewW, height: () => rig.viewH }, elapsed: () => elapsed, disposed: () => disposed, companion: () => spectator.spec() });

  // --- The camera (hole/camera.js) -----------------------------------------------------------------------
  const view = createHoleCamera({ THREE, camera, renderer, container, hole, world, cameraMode, topReserve, reducedMotion, emit, party, elapsed: () => elapsed, surfaceAt });
  const { rig, resize, cutTo, frameWholeCourse, setPeek, initCamera } = view;
  // The hole's cinematic moments (docs/cinema.md): the lip-out, the birdie, the pipe's exit, the championship's stakes.
  // Drawing only. The card is read through `cardOf` (below), as the round reads it.
  // The Overview camera option never follows the ball, so its moments play as Calm camera's do (review of 2026-11-27).
  const moments = createHoleMoments({ THREE, camera, hole, world, view, emit, interactive, reducedMotion: reducedMotion || cameraMode === "overview", surfaceAt, copyWorld, cardOf: (strokes) => cardOf(strokes) });

  // --- The applicants' lineup at the cup (src/game/lineup.js, shared with Puttington's square) ----------------------
  // After the entry hole (or a challenge, for a newcomer who arrived by a link): three applicants walk in from beyond the
  // back board and stand in a row behind the cup, facing a camera that has eased round to frame them, and the player
  // picks who they are. Drawing only: the round is over, nothing here touches the ball or the world (rule 4).
  // Calm camera, reduced motion and the Overview camera: a cut, and they are simply there.
  const lineupCalm = reducedMotion || cameraMode === "overview";
  // A citizen stands about 2.35 course units tall here, as in the ace parade; the lineup works in metres.
  const LINEUP_SCALE = 2.35 / 1.75;
  let lineup = null;
  let lineupOn = false;
  // The granted citizen's step aside from the standing pin, in the hole's units (featureApplicant).
  let lineupSide = 0;
  let lineupInsetsPx = { top: 0, bottom: 0, left: 0 };
  // The camera's goal for the lineup, mutated in place so the shot follows a new size of view or panel.
  const lineupPose = { eye: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 } };
  const lineupPoint = new THREE.Vector3();
  const lineupTags = [];
  // Behind the cup when that is clear, in front of it otherwise (placeRow in src/game/lineup.js): clear of the hole's
  // obstacles, boards, blocks and water, by where they were placed.
  // What stands on the hole, as the lineup's clearance checks take it (by where things were placed).
  function lineupSolids() {
    return {
      circles: (hole.obstacles || []).map((obs) => ({ x: obs.x, z: obs.z, r: obstacleRadius(obs.type) })),
      segments: hole.walls || [],
      rects: [...world.blocks, ...world.water],
    };
  }
  function lineupPlace() {
    const rowGap = Math.max(1.3, Math.min(LINEUP_GAP, (hole.width / LINEUP_SCALE - 1.1) / 2));
    const reach = (rowGap + 0.5) * LINEUP_SCALE;
    const rowX = reach >= halfW ? 0 : clamp(hole.cup.x, -halfW + reach, halfW - reach);
    const solids = lineupSolids();
    const offsets = lineupSlots(3, rowGap * LINEUP_SCALE);
    const placed = placeRow({ cup: hole.cup, halfL, teeZ: hole.tee?.z, x: rowX, offsets, body: LINEUP_BODY * LINEUP_SCALE, solids });
    // A shaped hole's turf is its pads, not the whole rectangle: a row placed by the rectangle can stand off it, in the
    // air beside a pad (a challenge newcomer on a route hole; review of 2026-11-28, C). Then the nearest clear row on
    // the turf round the cup, a little closer together if it must be.
    const shapedRow = lineupOnTurf(placed, offsets, rowGap, solids);
    const row = shapedRow || placed;
    const gap = shapedRow ? shapedRow.gap : rowGap;
    const slots = shapedRow ? lineupSlots(3, gap * LINEUP_SCALE) : offsets;
    // In front of the cup they come in over the side boards, each by a way clear of what stands on the hole.
    const starts =
      row.side === "front"
        ? sideStarts({ slots: slots.map((dx) => row.x + dx), z: row.z, left: -halfW - 2.1, right: halfW + 2.1, body: 0.35 * LINEUP_SCALE, solids })
        : null;
    return { x: row.x, y: surfaceAt(row.x, row.z), z: row.z, gap, side: row.side, starts };
  }
  // On a shaped hole, the row `placed` if all three stand on the turf (null: keep it); otherwise the nearest row round the
  // cup that does, clear of what stands there, at the row's gap or closer (to 1.3 m). Null too for a straight lane, or
  // when nowhere fits (then the row stays where placeRow put it, as before).
  function lineupOnTurf(placed, offsets, rowGap, solids) {
    const turf = courseOf(hole);
    if (!turf.shaped) return null;
    const body = LINEUP_BODY * LINEUP_SCALE;
    const fits = (x, z, slots) => slots.every((dx) => onCourse(turf, x + dx, z, body * 0.6)) && slotsClear({ x, z, offsets: slots, body, ...solids });
    if (fits(placed.x, placed.z, offsets)) return null;
    const cup = hole.cup;
    for (const gap of [rowGap, (rowGap + 1.3) / 2, 1.3]) {
      const slots = lineupSlots(3, gap * LINEUP_SCALE);
      for (let r = 0.9; r <= 8; r += 0.3) {
        // Behind the cup first (as placeRow prefers), then round to the sides and in front.
        for (let k = 0; k < 16; k++) {
          const angle = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8) - Math.PI / 2;
          const x = cup.x + Math.cos(angle) * r;
          const z = cup.z + Math.sin(angle) * r;
          if (fits(x, z, slots)) return { x, z, gap, side: z < cup.z ? "back" : "front" };
        }
      }
    }
    return null;
  }
  function frameLineup() {
    if (!lineup) return;
    const at = lineup.root.position;
    const slide = lineupInsets({ width: rig.viewW, height: rig.viewH, ...lineupInsetsPx });
    const halfHFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    // Granted: closer in on the one chosen, a step in front of the row.
    const granted = lineup.featured >= 0;
    const { distance, lookY } = lineupDistance({ halfHFov, fovDeg: camera.fov, freeW: slide.freeW, freeH: slide.freeH, gap: granted ? 0.9 : lineup.gap });
    const d = distance * LINEUP_SCALE;
    // Granted, the camera follows the chosen one if they stepped aside from the pin (featureApplicant).
    const side = granted ? lineupSide : 0;
    lineupPose.look.x = at.x + side;
    lineupPose.look.y = at.y + lookY * LINEUP_SCALE;
    lineupPose.look.z = at.z + (granted ? LINEUP_FEATURE_STEP * LINEUP_SCALE : 0);
    lineupPose.eye.x = at.x + side;
    // Higher than the square's view (about 30 degrees down): over the hole's obstacles, as the parade's shot is.
    lineupPose.eye.y = lineupPose.look.y + d * 0.5;
    lineupPose.eye.z = at.z + d * 0.87;
    view.setNudge({ x: slide.x, y: slide.y });
  }
  // `specs`: the applicants. `walk`: whether they walk in (otherwise they are simply there).
  function showLineup(specs, { walk = true } = {}) {
    if (!Array.isArray(specs) || !specs.length) return false;
    if (!lineup) {
      const { makeFigure } = createFigures({ THREE, kit: { standard, mesh, disposeTree }, palette, reducedMotion, fitModel: createModelFitter(THREE, tickers), emit, isDisposed: () => disposed });
      const place = lineupPlace();
      lineup = createLineup({ THREE, parent: scene, makeFigure, at: place, scale: LINEUP_SCALE, gap: place.gap, ringColor: palette.flag, reducedMotion: lineupCalm });
      lineup.gap = place.gap;
      lineup.side = place.side;
      lineup.starts = place.starts;
    }
    const wasOn = lineupOn;
    lineupOn = true;
    paused = false;
    input.cancelAim();
    overlay.clearAim();
    // Behind the cup, the clerk takes the pin out: it would stand in front of the middle applicant. In front of the cup,
    // it stays, behind them. The crowd, if any, ducks down.
    flag.root.visible = lineup.side !== "back";
    party.standDown();
    const walking = walk && !lineupCalm && !wasOn;
    lineup.show(specs, walking ? { walk: lineupWalk() } : {});
    frameLineup();
    if (!wasOn) view.play(createShot({ from: poseOf(camera), to: lineupPose, seconds: 1.3, hold: 1e9, calm: lineupCalm }));
    emit("lineup", { walking: lineup.walking });
    return true;
  }
  // How they walk in, in the row's metres: behind the cup, from beyond the back board, over it; in front of it, from
  // either side, over the side boards, so nobody walks through what stands by the cup.
  function lineupWalk() {
    const at = lineup.root.position;
    const hop = 0.55 / LINEUP_SCALE + 0.05;
    if (lineup.side === "back") {
      const board = (-halfL - at.z) / LINEUP_SCALE;
      return { from: { x: 0, z: board - 2.4 }, seconds: LINEUP_WALK_SECONDS, over: { z: board, height: hop } };
    }
    // Each from beyond a side board, by a way worked out when the row was placed (sideStarts).
    const local = (p) => ({ x: (p.x - at.x) / LINEUP_SCALE, z: (p.z - at.z) / LINEUP_SCALE });
    const start = (i) => lineup.starts?.[i] || { x: halfW + 2.1, z: at.z };
    return {
      from: (slot, i) => local(start(i)),
      over: (slot, i) => ({ x: ((start(i).x < at.x ? -halfW : halfW) - at.x) / LINEUP_SCALE, height: hop }),
      seconds: LINEUP_WALK_SECONDS,
    };
  }
  function clearLineup() {
    if (!lineupOn) return;
    lineupOn = false;
    if (lineup) lineup.clear();
    flag.root.visible = true;
    view.setNudge(null);
    view.stopShot();
    lineupTags.length = 0;
    emit("lineupTags", []);
  }
  function updateLineup(dt) {
    if (!lineupOn || !lineup) return;
    const walking = lineup.walking;
    lineup.update(dt);
    if (walking && !lineup.walking) emit("lineup", { walking: false });
    lineupTags.length = 0;
    camera.updateMatrixWorld();
    lineup.tags((id, x, y, z) => {
      lineupPoint.set(x, y, z).project(camera);
      lineupTags.push({ id, x: (lineupPoint.x * 0.5 + 0.5) * rig.viewW, y: (-lineupPoint.y * 0.5 + 0.5) * rig.viewH, visible: lineupPoint.z < 1 && Math.abs(lineupPoint.x) < 1.2 });
    });
    emit("lineupTags", lineupTags);
  }

  // --- The replay and the ghost ball (docs/cinema.md, moments 2 and 3; hole/replay.js, hole/ghost.js) ---------------
  // Drawing only. The round's strokes are noted as [tick, vx, vz], the tick counted from the hole being made, so the
  // round can be played again from a fresh world (the ghost); the last stroke keeps a copy of the world from just before
  // it was struck (the replay). A round the ball was moved in by hand (a referee's hand, below) is never kept.
  const ghost = createGhostDrawing({ THREE, scene, surfaceAt, reducedMotion, ballRadius: PHYS.ballRadius, disposeTree });
  let steps = 0; // physics ticks since the hole was made
  let shots = []; // this round's strokes
  let handled = false; // the ball was placed, taken back or walked in this round
  let lastShot = null; // { before, vx, vz }: the last stroke, for its replay
  let worthy = null; // the replay's verdict, worked out once a round
  let replay = null; // { world, roll, ended, hold, release, line } while one plays
  // The Overview camera plays the replay as Calm camera does (its one fixed shot never moves), as it plays every moment.
  const calmReplay = reducedMotion || cameraMode === "overview";
  // The hole's layout, kept with its ghost (src/lib/ghosts.js `h`).
  const layout = layoutOf(hole);
  let rebuilding = null; // the ghost's rebuild in progress: { steps, done, timer }

  // ---------------------------------------------------------------------------------------------
  // Game flow
  // ---------------------------------------------------------------------------------------------
  function result() {
    return { strokes: world.strokes, par: hole.par, seed: hole.seed, obstaclesHit: world.obstaclesHit, penalties: world.penalties };
  }

  // The card for these swings, when an optional layer's dispensations change it (`setCard`): the champion's parade is
  // decided by the card, as the round is (src/lib/round.js), never by the swings. With nothing set, the swings.
  let cardOf = (swung) => swung;
  function setCard(fn) {
    cardOf = typeof fn === "function" ? fn : (swung) => swung;
  }

  // `given`: the ball was walked in by a referee (an optional layer's gimme, `holeOut`): never an ace.
  function finishHole({ given = false } = {}) {
    const strokes = world.strokes;
    const card = Math.max(1, Math.floor(Number(cardOf(strokes)) || strokes));
    const isAce = strokes === 1 && !given;
    // The cup's chime (owner, 2026-11-16): the bright five-note one, which aces had before their fanfare, for any hole in
    // par or better (by the card, as the round is); the plain one over par.
    soundFX.playHoleIn(isAce || card <= hole.par);
    emit("moving", false);
    emit("quip", isAce ? "quipAce" : strokes <= hole.par ? "quipPar" : "quipOverPar", { strokes });
    flag.bend(true);
    flavours.finish(card);
    party.celebrate(isAce);
    buzz(BUZZ.cup);
    party.fullSpeed();
    // A championship won (or won better): the champion's celebration, built on the parade.
    const champion = party.readAce().champion;
    const championKind = champion ? championParadeKind(champion.before, bossFinish(card, hole.par)) : null;
    // A birdie or better that is no ace and no champion's parade: the settle shot and the claps (moments.js). The
    // screen hears it ("moment") before "complete", and holds the sheet back for it.
    moments.holed({ strokes, card, given, parade: Boolean(championKind && party.hasParade()) });
    if (championKind && party.hasParade()) party.startAce(championKind);
    else if (isAce && party.hasParade()) party.startAce();
    // The chip fanfare is the ace's own (owner, 2026-11-16), played with its parade. An ace with no parade still has it.
    else if (isAce) soundFX.playHoleMusic("holed");
    emit("complete", given ? { ...result(), given: true } : result());
  }

  // Where the last stroke was struck from, and the penalties before it: what a take-back returns to.
  let lastStrike = null;
  // Ticks the ball has been rolling since it was last at rest (the safety stop's count).
  let rollTicks = 0;

  function putt(vx, vz) {
    if (replay) return false;
    const from = { x: world.ball.x, z: world.ball.z, stroke: world.strokes + 1, penalties: world.penalties };
    const before = interactive ? copyWorld(world) : null;
    if (!puttWorld(world, vx, vz)) return false;
    lastStrike = from;
    // The replay's copy and the ghost's note (drawing only: the copy is never this world).
    lastShot = before ? { before, vx, vz } : null;
    worthy = null;
    if (shots.length < GHOST_MAX_SHOTS && steps <= GHOST_MAX_TICK) shots.push([steps, vx, vz]);
    else handled = true;
    ghost.struck(shots.length);
    if (rig.peek !== null) setPeek(null);
    view.behindBall();
    if (rig.flight) view.flyOver(false);
    const speed = Math.hypot(vx, vz);
    squash = 1;
    heading = Math.atan2(vx, vz);
    aim.active = false;
    overlay.clearAim();
    soundFX.playPutt(Math.min(1, speed / 0.45));
    buzz(BUZZ.putt);
    // Where it was played from: a championship counts the strokes taken in each of its sections.
    emit("stroke", world.strokes, { x: world.ball.x, z: world.ball.z });
    emit("moving", true);
    emit("aim", null);
    // What this putt earns (moments.js): looked ahead on a copy of the world, never this one.
    moments.struck();
    return true;
  }

  function canPutt() {
    return !lineupOn && !world.sunk && !world.moving;
  }

  // One-tap putts (src/game/one-tap.js), for players who cannot or would rather not drag: toward the cup, turned by
  // `nudges`, at a power's `factor`. `setQuickAim` shows where that putt goes while the ball is still (null hides it).
  let quickAim = null;
  function quickPutt({ factor = 1, nudges = 0 } = {}) {
    if (paused || !canPutt()) return false;
    const shot = oneTapShot(world.ball, hole.cup, { factor, nudges });
    return putt(shot.vx, shot.vz);
  }
  function setQuickAim(next) {
    quickAim = next ? { factor: Number(next.factor) || 1, nudges: Number(next.nudges) || 0 } : null;
    if (!quickAim && !aim.active) overlay.clearAim();
  }

  // ---- A referee's hand, for an optional layer (Ministry Permits' dispensations, docs/design/m3a-ground.md 2) ----------
  // These place the ball, as a referee would, and never change how it rolls: physics is untouched. The engine still
  // counts every swing and penalty in `world.strokes`; what the card makes of them is src/lib/round.js's.
  const atRest = () => !world.sunk && !world.moving && !paused;

  // The last stroke, taken back: the ball goes back to where it was struck from. Once per stroke. Returns the stroke
  // and the penalties it took, or null.
  function takeBack() {
    if (!atRest() || !lastStrike || world.strokes === 0) return null;
    handled = true;
    const strike = lastStrike;
    lastStrike = null;
    world.ball.x = strike.x;
    world.ball.z = strike.z;
    world.ball.vx = 0;
    world.ball.vz = 0;
    world.lastRest = { x: strike.x, z: strike.z };
    aim.active = false;
    overlay.clearAim();
    emit("placed", { x: strike.x, z: strike.z, kind: "takeBack" });
    return { stroke: strike.stroke, penalty: Math.max(0, world.penalties - strike.penalties) };
  }

  const canTakeBack = () => atRest() && Boolean(lastStrike) && world.strokes > 0;

  // Whether the ball may be placed at { x, z } (src/game/placing.js): null, or why not.
  const canPlace = (to) => (paused ? "moving" : placeProblem(world, to));

  function placeAt(to) {
    if (canPlace(to) !== null) return false;
    handled = true;
    world.ball.x = to.x;
    world.ball.z = to.z;
    world.ball.vx = 0;
    world.ball.vz = 0;
    world.lastRest = { x: to.x, z: to.z };
    aim.active = false;
    overlay.clearAim();
    emit("placed", { x: to.x, z: to.z, kind: "place" });
    return true;
  }

  // The ball walked into the cup from where it rests, `reach` metres at most: a gimme. No stroke is added here (the
  // card adds it); never an ace, never the parade.
  // Whether `holeOut` would walk the ball in now: asked before anything is written on the card.
  function canHoleOut({ reach = 0.9 } = {}) {
    return atRest() && world.strokes > 0 && Math.hypot(world.ball.x - hole.cup.x, world.ball.z - hole.cup.z) <= reach;
  }
  function holeOut({ reach = 0.9 } = {}) {
    if (!canHoleOut({ reach })) return false;
    handled = true;
    world.ball.x = hole.cup.x;
    world.ball.z = hole.cup.z;
    world.sunk = true;
    world.moving = false;
    finishHole({ given: true });
    return true;
  }

  // Where a point on the course is on the screen, in the canvas's CSS pixels (null behind the camera), and where on
  // the course a point on the screen is: for a layer's labels and its hand on the ball.
  const projected = new THREE.Vector3();
  function screenOf({ x, z, y = null }) {
    projected.set(x, y ?? surfaceAt(x, z), z).project(camera);
    if (projected.z > 1) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: ((projected.x + 1) / 2) * rect.width, y: ((1 - projected.y) / 2) * rect.height };
  }
  const picker = new THREE.Raycaster();
  const pickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const picked = new THREE.Vector3();
  function courseAt({ x, y }) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    picker.setFromCamera(new THREE.Vector2((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2), camera);
    pickPlane.constant = -surfaceAt(world.ball.x, world.ball.z);
    return picker.ray.intersectPlane(pickPlane, picked) ? { x: picked.x, z: picked.z } : null;
  }

  function reset() {
    clearLineup();
    stopReplay();
    lastStrike = null;
    shots = [];
    handled = false;
    lastShot = null;
    worthy = null;
    ghost.reset();
    moments.reset();
    party.reset();
    ballRoot.scale.setScalar(1);
    ballRoot.rotation.y = 0;
    resetBall(world);
    view.behindBall();
    squash = 0;
    sinkT = 0;
    rig.shake = 0;
    flag.bend(false);
    flavours.reset();
    if (cameraMode === "overview") frameWholeCourse();
    for (const dot of trailDots) {
      dot.life = 0;
      dot.mesh.visible = false;
    }
    aim.active = false;
    overlay.clearAim();
    ballRoot.visible = true;
    ballSquash.scale.setScalar(1);
    emit("reset");
  }

  function sinkNow() {
    if (world.sunk) return;
    handled = true;
    world.ball.x = hole.cup.x;
    world.ball.z = hole.cup.z;
    world.ball.vx = 0;
    world.ball.vz = 0;
    if (world.strokes === 0) {
      world.strokes = 1;
      emit("stroke", 1);
    }
    world.sunk = true;
    world.moving = false;
    finishHole();
  }

  // A moving mechanism's knock (bug of 2026-11-28: a turnstile's arm threw here, losing the rest of the tick).
  // A ball knocked off an arm or a bob often meets it again a few ticks later: a touch on the same mover within
  // MOVER_TOUCH_TICKS of its last is the same knock, so it is heard and felt once. Drawing and
  // sound only; the physics has already moved the ball.
  const lastTouch = new WeakMap();
  function knockedBy(mover) {
    const last = lastTouch.get(mover);
    lastTouch.set(mover, steps);
    heading = Math.atan2(world.ball.vx, world.ball.vz);
    if (last !== undefined && steps - last <= MOVER_TOUCH_TICKS) return;
    squash = -0.95;
    // The wooden tap a wall gives, as the replay already plays for these (replayTick).
    soundFX.playBounce("wall");
    if (!reducedMotion) rig.shake = Math.max(rig.shake, 0.09);
    emit("quip", "quipBoing");
    // The mover's kind ("spinner", "rover", "pendulum"), never an obstacle type: play.jsx listens only for the gnome.
    emit("obstacleHit", mover.kind, world.obstaclesHit);
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event.type === "wall") {
        squash = -0.7;
        soundFX.playBounce("wall");
        if (!reducedMotion) rig.shake = Math.max(rig.shake, 0.05);
      } else if (event.type === "hit" && !event.obstacle) {
        // A moving mechanism (a turnstile's or a cog's arm, a tumbleweed, a pendulum's bob): the physics reports it as
        // `{ type: "hit", mechanism }`, with no obstacle. The same knock an obstacle gives, once per touch.
        if (event.mechanism) knockedBy(event.mechanism);
      } else if (event.type === "hit") {
        const type = event.obstacle.type;
        const visual = visuals.find((v) => v.obs === event.obstacle);
        if (visual) {
          visual.bonk = 1;
          const d = Math.hypot(world.ball.x - event.obstacle.x, world.ball.z - event.obstacle.z) || 1;
          visual.bonkX = (event.obstacle.x - world.ball.x) / d;
          visual.bonkZ = (event.obstacle.z - world.ball.z) / d;
        }
        squash = -0.95;
        heading = Math.atan2(world.ball.vx, world.ball.vz);
        soundFX.playBounce(type);
        if (!reducedMotion) rig.shake = Math.max(rig.shake, 0.09);
        emit("quip", HIT_QUIPS[type] || "quipBoing");
        emit("obstacleHit", type, world.obstaclesHit);
      } else if (event.type === "zone") {
        const type = event.obstacle?.type;
        if (type === "boost") soundFX.playBounce("boost");
        if (ZONE_QUIPS[type]) emit("quip", ZONE_QUIPS[type]);
      } else if (event.type === "launch") {
        // Off the ramp and into the air.
        squash = 1;
        soundFX.playBounce("boost");
        emit("quip", "quipRamp");
      } else if (event.type === "land") {
        squash = -0.9;
        soundFX.playBounce("wall");
        if (!reducedMotion) rig.shake = Math.max(rig.shake, 0.06);
      } else if (event.type === "water") {
        // One penalty stroke, and physics has already put the ball back where it was hit from.
        soundFX.playSplash();
        overlay.splash(event.x, event.z, surfaceAt(event.x, event.z));
        // Where it went in, for an optional layer's armband (before the stroke, so the card can waive it first).
        emit("water", { x: event.x, z: event.z, penalties: world.penalties });
        emit("stroke", world.strokes, { x: world.ball.x, z: world.ball.z });
        emit("quip", "quipWater");
        moments.stopped();
      } else if (event.type === "pipe-in") {
        moments.pipeIn(event.pipe);
      } else if (event.type === "stopped") {
        moments.stopped();
        emit("moving", false);
      } else if (event.type === "sunk") {
        finishHole();
      }
    }
  }

  // ---- The replay (docs/cinema.md, moment 2) ---------------------------------------------------------------------------
  // The obstacle a visual draws, in the world as drawn (the replay's copy keeps the world's obstacles in order).
  const obstacleIndex = new Map(world.obstacles.map((obs, i) => [obs, i]));
  const shownObstacle = (obs) => (shown === world ? obs : shown.obstacles[obstacleIndex.get(obs)] || obs);

  // Whether the stroke that holed it offers "Watch it again" (the owner's rule, hole/replay.js replayWorthy): played
  // once on a copy to see what it did. A copy that does not drop as the ball did is never offered.
  function replayable() {
    if (worthy !== null) return worthy;
    worthy = false;
    if (!interactive || !world.sunk || !lastShot || handled) return worthy;
    const played = playStroke(lastShot.before, lastShot.vx, lastShot.vz, copyWorld);
    worthy = Boolean(played) && replayWorthy(played.stats, { ace: world.strokes === 1, hero: Boolean(hole.hero) });
    return worthy;
  }

  // Plays the last stroke again on its copy. A low camera beside the cup, a little up the approach, turns to keep the
  // ball in frame; Calm camera keeps its one shot and draws the putt's line instead, held until it is tapped away.
  // Emits "replay" { phase: "start" | "end" }. Returns false when there is nothing to replay or the stage is taken.
  function playReplay() {
    if (replay || !replayable()) return false;
    const release = stageFor("play").claim("replay");
    if (!release) return false;
    const copy = copyWorld(lastShot.before);
    puttWorld(copy, lastShot.vx, lastShot.vz);
    replay = { world: copy, roll: createRoll(copy), ended: false, hold: 0, release, line: null };
    if (calmReplay) {
      // The line the ball took, ending in the cup: worked out on another copy, the replay's own left as it is.
      const played = playStroke(lastShot.before, lastShot.vx, lastShot.vz, copyWorld);
      replay.line = ghost.pathLine([ballFrame(copy), ...played.frames], { end: hole.cup, opacity: 0.85 });
      ghost.showLine(replay.line);
      replay.ended = true;
      emit("replay", { phase: "start", calm: true });
      return true;
    }
    const path = playStroke(lastShot.before, lastShot.vx, lastShot.vz, copyWorld).frames;
    shown = copy;
    sinkT = 0;
    ballRoot.visible = true;
    view.play(replayShot(path), () => stopReplay());
    emit("replay", { phase: "start", calm: false });
    return true;
  }

  // The replay's camera: low beside the cup, a little way up the line the ball came in on (its last second before the
  // drop), turned round the cup until nothing solid stands between it and the cup, so it is never behind a wall.
  function replayShot(path) {
    const cup = hole.cup;
    const inAt = path[Math.max(0, path.length - 60)] || lastShot.before.ball;
    const base = Math.atan2(inAt.x - cup.x, inAt.z - cup.z);
    const segments = [...(world.walls || []), ...(world.edges || [])];
    const crosses = (x1, z1, x2, z2) =>
      segments.some((seg) => {
        const rx = x2 - x1;
        const rz = z2 - z1;
        const denom = rx * seg.ez - rz * seg.ex;
        if (Math.abs(denom) < 1e-9) return false;
        const t = ((seg.ax - x1) * seg.ez - (seg.az - z1) * seg.ex) / denom;
        const u = ((seg.ax - x1) * rz - (seg.az - z1) * rx) / denom;
        return t > 0 && t < 1 && u >= 0 && u <= 1;
      });
    // Obstacles (a windmill's house, a gnome) and planters: neither the camera nor its view of the cup may be in one.
    const lumps = [
      ...world.obstacles.filter((obs) => !obs.isZone).map((obs) => ({ x: obs.baseX ?? obs.x, z: obs.baseZ ?? obs.z, r: (obs.radius || 0.5) + 0.9 })),
      ...(world.blocks || []).map((b) => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, r: Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 0.6 })),
    ];
    const nearLine = (x1, z1, x2, z2, p) => {
      const rx = x2 - x1;
      const rz = z2 - z1;
      const t = Math.max(0, Math.min(1, ((p.x - x1) * rx + (p.z - z1) * rz) / (rx * rx + rz * rz || 1)));
      return Math.hypot(x1 + rx * t - p.x, z1 + rz * t - p.z) < p.r;
    };
    const clear = (x, z) => !crosses(x, z, cup.x, cup.z) && !lumps.some((lump) => nearLine(x, z, cup.x, cup.z, lump));
    let eye = null;
    for (const turn of [0.9, -0.9, 1.2, -1.2, 0.6, -0.6, 1.5, -1.5, 0.3, -0.3]) {
      for (const reach of [5.5, 4.4, 3.4]) {
        const x = cup.x + Math.sin(base + turn) * reach;
        const z = cup.z + Math.cos(base + turn) * reach;
        if (clear(x, z)) {
          eye = { x, z };
          break;
        }
      }
      if (eye) break;
    }
    if (!eye) eye = { x: cup.x + Math.sin(base + 0.5) * 3.2, z: cup.z + Math.cos(base + 0.5) * 3.2 };
    const ground = surfaceAt(eye.x, eye.z);
    const look = { x: cup.x, y: surfaceAt(cup.x, cup.z), z: cup.z };
    return {
      sample(dt) {
        const ball = shown.ball;
        // The ball, with the cup kept in frame (a third of the way to it); the cup alone once it drops or is in a pipe.
        const cupAt = { x: cup.x, y: surfaceAt(cup.x, cup.z), z: cup.z };
        const target = shown.sunk || ball.pipe ? cupAt : { x: ball.x + (cupAt.x - ball.x) * 0.35, y: surfaceAt(ball.x, ball.z) + PHYS.ballRadius, z: ball.z + (cupAt.z - ball.z) * 0.35 };
        const k = Math.min(1, (dt || 0) * 5);
        look.x += (target.x - look.x) * k;
        look.y += (target.y - look.y) * k;
        look.z += (target.z - look.z) * k;
        return { eye: { x: eye.x, y: ground + 2.4, z: eye.z }, look: { ...look } };
      },
      get done() {
        return Boolean(replay?.ended);
      },
      skip() {
        return this.sample(0);
      },
    };
  }

  // One physics tick of the replay's copy, as the engine's own tick plays the world. A beat after it drops, it ends.
  function replayTick() {
    const r = replay;
    if (!r || r.ended || calmReplay) return;
    if (r.world.moving && !r.world.sunk) {
      const wasMoving = r.world.moving;
      for (const event of r.roll.step()) {
        if (event.type === "wall") soundFX.playBounce("wall");
        else if (event.type === "hit") soundFX.playBounce(event.obstacle?.type || "wall");
        else if (event.type === "sunk") soundFX.playHoleIn(true);
      }
      if (wasMoving && !r.world.sunk && !r.world.ball.pipe) {
        const dot = trailDots[trailCursor];
        trailCursor = (trailCursor + 1) % TRAIL_LENGTH;
        dot.life = 1;
        dot.mesh.position.set(r.world.ball.x, surfaceAt(r.world.ball.x, r.world.ball.z) + 0.013, r.world.ball.z);
        dot.mesh.visible = true;
      }
      return;
    }
    // Dropped (or, never, stopped): the windmills keep turning while the beat is held.
    r.roll.step();
    r.hold += 1;
    if (r.hold >= 60) r.ended = true;
  }

  // Ends a replay: the live world is drawn again, as it was (the ball in the cup). Safe to call at any time.
  function stopReplay() {
    const r = replay;
    if (!r) return false;
    replay = null;
    if (r.line) ghost.removeLine(r.line);
    shown = world;
    sinkT = world.sunk ? 1 : 0;
    if (view.playing()) view.stopShot();
    r.release();
    emit("replay", { phase: "end" });
    return true;
  }

  // ---- The ghost ball (docs/cinema.md, moment 3) ------------------------------------------------------------------------
  // This round, as a ghost would keep it (src/lib/ghosts.js), or null: a round the ball was moved in by hand, a round with
  // no strokes, or a ball still rolling.
  function roundRecord() {
    if (handled || !shots.length || world.moving) return null;
    // `n` is the card (water's penalty strokes count, as on the card); `h` the layout it was played on.
    return { s: shots.map((shot) => [...shot]), n: world.strokes, f: world.sunk ? 1 : 0, e: restKey(world.ball), h: layout || undefined };
  }
  // A kept round to play beside the player: rebuilt from a fresh world, a slice a frame (a long wait between strokes is
  // many ticks to step), and drawn only if it ends where it was kept. Calls `done(shown)` once it knows; returns false at
  // once for a round that cannot be this hole's (another layout), true when the rebuild has started.
  function setGhost(round, done = () => {}) {
    cancelRebuild();
    if (!interactive || !round || (round.h && layout && round.h !== layout)) {
      ghost.set(null);
      done(false);
      return false;
    }
    const steps = rebuildGhostSteps(hole, round.s);
    const job = { timer: null };
    rebuilding = job;
    const finishWith = (rebuilt) => {
      if (rebuilding !== job) return;
      rebuilding = null;
      const last = rebuilt?.strokes[rebuilt.strokes.length - 1];
      if (!last || Boolean(last.rest.sunk) !== Boolean(round.f) || restKey(last.rest) !== round.e) {
        ghost.set(null);
        done(false);
        return;
      }
      ghost.set(rebuilt);
      // Strokes already struck this round: the ghost catches up to the same stroke.
      if (shots.length) ghost.struck(shots.length);
      done(true);
    };
    const slice = () => {
      if (rebuilding !== job || disposed) return;
      // A few slices at most in one go, then the frame is handed back.
      const until = performance.now() + 6;
      for (;;) {
        const next = steps.next();
        if (next.done) return finishWith(next.value);
        if (performance.now() >= until) break;
      }
      job.timer = setTimeout(slice, 0);
    };
    slice();
    return true;
  }
  function cancelRebuild() {
    if (rebuilding?.timer) clearTimeout(rebuilding.timer);
    rebuilding = null;
  }

  function tick() {
    steps += 1;
    if (replay) replayTick();
    ghost.tick();
    const wasMoving = world.moving;
    rollTicks = wasMoving ? rollTicks + 1 : 0;
    if (wasMoving && rollTicks >= ROLL_LIMIT_TICKS) safetyStop(world);
    // The windmills and bumpers always keep time, as the robot that rated the hole saw them: reduced motion
    // changes how they are drawn, not how they play.
    handleEvents(stepWorld(world));
    moments.tick();
    party.foreseeAce();
    if (wasMoving && !world.sunk && !reducedMotion) {
      const dot = trailDots[trailCursor];
      trailCursor = (trailCursor + 1) % TRAIL_LENGTH;
      dot.life = 1;
      dot.mesh.position.set(world.ball.x, surfaceAt(world.ball.x, world.ball.z) + 0.013, world.ball.z);
      dot.mesh.rotation.z = Math.random() * TAU;
      dot.mesh.visible = true;
    }
    for (const dot of trailDots) {
      if (dot.life <= 0) continue;
      dot.life -= 0.05;
      if (dot.life <= 0) {
        dot.mesh.visible = false;
      } else {
        dot.mesh.material.opacity = dot.life * 0.75;
        dot.mesh.scale.setScalar(0.35 + dot.life * 0.65);
      }
    }
    // Roll the ball along its direction of travel (the replay's ball while one plays).
    const { ball } = shown;
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed > PHYS.stopSpeed && !shown.sunk) {
      heading = Math.atan2(ball.vx, ball.vz);
      ballMesh.rotateOnWorldAxis(rollAxis, speed / PHYS.ballRadius);
    }
    squash = Math.abs(squash) > 0.01 && !reducedMotion ? squash * 0.85 : 0;
  }

  let ballFloor = 0;
  function updateVisuals(dt) {
    devices.update();
    heroes.update();
    mechanismModels.update();
    // The ball and the obstacles as drawn: the world's, or a replay's copy while one plays.
    const { ball } = shown;

    // Ball: hop over ramps, squash and stretch, drop into the cup.
    let hop = 0;
    for (const visual of visuals) {
      if (!visual.hop) continue;
      const obs = shownObstacle(visual.obs);
      const d = Math.hypot(ball.x - obs.x, ball.z - obs.z) / (obs.radius + 0.25);
      if (d < 1) hop = Math.max(hop, visual.hop * (1 - d * d));
    }
    hop = Math.max(hop, ballHeight(shown));
    if (shown.sunk) sinkT = Math.min(1, sinkT + dt * 3.2);
    const drop = sinkT * sinkT;
    // The turf under the ball: followed exactly on the ground; in the air, eased toward wherever it will land, so a
    // jump between pads at different heights is a smooth arc rather than a step.
    const under = surfaceAt(ball.x, ball.z);
    ballFloor = ball.air > 0 ? ballFloor + (under - ballFloor) * Math.min(1, dt * 6) : under;
    ballRoot.position.set(ball.x, ballFloor + PHYS.ballRadius + hop - drop * 0.75, ball.z);
    // In a pipe the ball is out of sight until it comes out of the exit.
    ballRoot.visible = sinkT < 1 && !ball.pipe;
    const championBall = shown === world ? party.championBall() : null;
    if (championBall) {
      // Up out of the cup, turning, for everyone to see its finish.
      ballRoot.visible = true;
      ballRoot.position.set(hole.cup.x, PHYS.ballRadius + championBall.lift, hole.cup.z);
      ballRoot.scale.setScalar(1 + championBall.lift * 0.9);
      ballRoot.rotation.y = championBall.spin;
    }
    ballSquash.rotation.y = heading;
    const stretch = 1 + squash * 0.3;
    const cross = 1 / Math.sqrt(Math.max(0.4, stretch));
    const shrink = 1 - drop * 0.35;
    ballSquash.scale.set(cross * shrink, cross * shrink, stretch * shrink);
    ballBlob.position.set(ball.x, 0.011, ball.z);
    ballBlob.visible = !shown.sunk;
    ballBlob.scale.setScalar(Math.max(0.35, 1 - hop * 0.45));

    // Obstacles.
    for (const visual of visuals) {
      const { slot, spec } = visual;
      const obs = shownObstacle(visual.obs);
      // Drawn where physics has it. A bumper slides on x or z (`axis: "z"` across a leg running east or west), so both
      // follow, and it stays on the ground as it goes; only following x left a z-slider wiggling on its start spot while
      // the real one patrolled unseen.
      visual.root.position.x = obs.x;
      if (obs.type === "bumper") {
        visual.root.position.z = obs.z;
        visual.root.position.y = surfaceAt ? surfaceAt(obs.x, obs.z) : 0;
      }
      // Reduced motion: the sails stand still and the shutters change without rolling; the lamp shows the state.
      if (visual.spinNode && spec.spin) visual.spinNode.rotation[spec.spin.axis] = (reducedMotion ? 0 : obs.bladeAngle) + (spec.spin.offset || 0);
      if (visual.gates.length) {
        const open = windmillOpen(obs.bladeAngle) ? 1 : 0;
        for (const gate of visual.gates) gate.scale.y = reducedMotion ? (open ? 0.06 : 1) : lerp(gate.scale.y, open ? 0.06 : 1, 1 - Math.pow(0.55, dt * 60));
        if (visual.lamp) {
          visual.lamp.color.set(open ? "#4ade80" : "#f43f5e");
          visual.lamp.emissive.set(open ? "#16a34a" : "#9f1239");
        }
      }
      visual.chevrons.forEach((arrow, i) => {
        arrow.material.opacity = reducedMotion ? 0.85 : 0.3 + 0.7 * Math.abs(Math.sin(elapsed * 4 - i * 0.9));
      });
      if (obs.isZone) continue;
      let scaleY = 1;
      let scaleXZ = 1;
      let lean = 0;
      let lift = spec.lift || 0;
      if (!reducedMotion) {
        if (spec.idle === "bob") lift += Math.abs(Math.sin(elapsed * 2.2 + visual.phase)) * 0.09;
        if (spec.idle === "wiggle") slot.rotation.y = Math.sin(elapsed * 3.1 + visual.phase) * 0.35;
        if (visual.bonk > 0.01) {
          // A rubbery wobble: squashed by the hit, then springing back past upright.
          const wobble = Math.sin(visual.bonk * 14) * visual.bonk;
          scaleY = 1 - wobble * 0.22;
          scaleXZ = 1 + wobble * 0.14;
          lean = wobble * 0.3;
          visual.bonk *= Math.pow(0.9, dt * 60);
        }
      }
      slot.position.y = lift;
      slot.scale.set(scaleXZ, scaleY, scaleXZ);
      slot.rotation.x = visual.bonkZ * lean;
      slot.rotation.z = -visual.bonkX * lean;
    }

    overlay.update(dt, reducedMotion);

    // The pin bends when the ball rattles in.
    flag.update(dt, elapsed);
    flavours.update(dt, elapsed, world);

    for (let i = pops.length - 1; i >= 0; i--) {
      const pop = pops[i];
      pop.t += dt / 0.55;
      pop.object.scale.setScalar(Math.max(0.001, easeOutBack(Math.min(1, pop.t))));
      if (pop.t >= 1) pops.splice(i, 1);
    }

    for (const ticker of tickers) ticker(elapsed, dt);
    // Aiming lets go of a championship's opening hold on the cup, whatever the card is doing (camera.js, holdOnCup).
    if (aim.active && view.rig.onCup) view.holdOnCup(false);
    if (aim.active) {
      overlay.setAim({ at: { x: world.ball.x, z: world.ball.z, y: surfaceAt(world.ball.x, world.ball.z) }, angle: aim.angle, power: aim.power });
      // An optional layer's aiming aid (src/lib/hole-aids.js), worked out on a copy of the world only when the aim
      // changes. Nothing is asked, or drawn, unless a layer has registered one.
      const walls = hasAimGuide() ? wallsKey() : "";
      if (hasAimGuide() && (aim.angle !== guideAim.angle || aim.power !== guideAim.power || walls !== guideAim.walls)) {
        guideAim.angle = aim.angle;
        guideAim.power = aim.power;
        guideAim.walls = walls;
        overlay.setGuide(aim.power > 0.04 ? aimGuide(() => copyWorld(world), { angle: aim.angle, power: aim.power }) : null, surfaceAt);
      }
    } else {
      if (guideAim.angle !== null) {
        guideAim.angle = null;
        guideAim.power = null;
        overlay.setGuide(null);
      }
      if (quickAim && canPutt() && !paused) {
        const shot = oneTapShot(world.ball, hole.cup, quickAim);
        overlay.setAim({ at: { x: world.ball.x, z: world.ball.z, y: surfaceAt(world.ball.x, world.ball.z) }, angle: shot.angle, power: shot.power });
      } else if (quickAim) overlay.clearAim();
    }
    ghost.update(dt);
    party.update(dt);
    party.updateAce(dt);
    updateLineup(dt);
    spectator.update(dt, { aceOn: Boolean(party.state().ace) });
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    input.update(dt);
    if (paused) {
      // Time stands still, but keep drawing so a resized window is never left blank.
      renderer.render(scene, camera);
      return;
    }
    elapsed += dt;
    accumulator += dt * party.timeScale();
    while (accumulator >= PHYS.tick) {
      tick();
      accumulator -= PHYS.tick;
    }
    updateVisuals(dt);
    view.update(dt);
    // With the applicants at the cup, the paper wash lies between the hole and them (src/game/lineup.js).
    if (!(lineupOn && lineup?.render(renderer, scene, camera))) renderer.render(scene, camera);
    party.snapshot();
  }

  // --- Input (hole/input.js) -------------------------------------------------------------------------------
  const input = createHoleInput({ canvas, hole, world, interactive, emit, overlay, aim, view, putt, canPutt, paused: () => paused });

  function setPaused(value) {
    paused = Boolean(value);
    if (paused) input.cancelAim();
  }

  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(container);
  else window.addEventListener("resize", resize);

  initCamera();
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
  // A moment after the hole is up, its ace parade is made ready, piece by piece, on every hole alike (celebration.js).
  const warmTimer = setTimeout(() => {
    if (!disposed) party.warmParade();
  }, PARADE_WARM_MS);

  return {
    canvas,
    // The live three.js objects, for debugging from the console.
    three: { scene, camera, renderer },
    putt,
    quickPutt,
    setQuickAim,
    reset,
    sinkNow,
    // During a hole-in-one parade: everyone up at once, straight to the stamp.
    skipAce: party.skipAce,
    // The applicants' lineup at the cup (above): shown, a pick, the one granted, a tap on the scene (the index of the
    // applicant nearest it, or -1), the walk skipped, the panels' pixels to keep the row clear of, and gone.
    showLineup,
    selectApplicant: (index) => lineup?.select(index),
    featureApplicant: (index) => {
      if (!lineupOn || !lineup || lineup.featured === index) return;
      // Where the shot would stand with them in the middle; if the standing pin would then rise out of their head, half
      // a step to one side, where it is clear (featureSide, slotsClear in src/game/lineup.js).
      lineupSide = 0;
      lineup.feature(index);
      frameLineup();
      if (flag.root.visible) {
        const at = lineup.root.position;
        const z = at.z + LINEUP_FEATURE_STEP * LINEUP_SCALE;
        const halfHFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
        lineupSide = featureSide({
          pin: { x: hole.cup.x, z: hole.cup.z },
          eye: lineupPose.eye,
          halfHFov,
          viewW: rig.viewW,
          clear: (dx) => slotsClear({ x: at.x + dx, z, offsets: [0], body: LINEUP_BODY * LINEUP_SCALE, ...lineupSolids() }),
        });
        if (lineupSide) {
          lineup.aside(lineupSide / LINEUP_SCALE);
          frameLineup();
        }
      }
      view.play(createShot({ from: poseOf(camera), to: lineupPose, seconds: 0.9, hold: 1e9, calm: lineupCalm }));
    },
    pickApplicant: (clientX, clientY) => (lineupOn && lineup ? lineup.pick(camera, canvas.getBoundingClientRect(), clientX, clientY) : -1),
    skipLineup: () => {
      if (!lineupOn || !lineup) return;
      lineup.settle();
      view.play(createShot({ from: lineupPose, to: lineupPose, seconds: 0, hold: 1e9, calm: true }));
      emit("lineup", { walking: false });
    },
    // The paper wash over the hole behind the applicants (0 to 1; 0 while they walk in).
    setLineupScrim: (opacity) => lineup?.setWash(opacity),
    setLineupInsets: ({ top = 0, bottom = 0, left = 0 } = {}) => {
      lineupInsetsPx = { top: Math.max(0, Number(top) || 0), bottom: Math.max(0, Number(bottom) || 0), left: Math.max(0, Number(left) || 0) };
      frameLineup();
    },
    clearLineup,
    // The hole's cinematic moments (docs/cinema.md): a tap or a key ends the one playing.
    skipMoment: () => moments.skip(),
    // A camera shot (src/game/shot.js createShot) drawn instead of the follow camera until it is done or stopped, then
    // handed back; `onDone` is called once either way. For the moments, and the replay. Returns false on the menu's
    // turning diorama. Drawing only.
    playShot: (shot, onDone) => view.play(shot, onDone),
    stopShot: () => view.stopShot(),
    // The replay of the stroke that holed it (docs/cinema.md, moment 2): whether it is offered, then played on its copy
    // ("replay" events say when it starts and ends) and stopped (a tap or a key). Drawing only.
    replayable,
    playReplay,
    stopReplay,
    // The ghost ball (moment 3): this round as a ghost keeps it (src/lib/ghosts.js), a kept round to play beside the
    // player (false when it cannot be played on this hole), and the pause menu's switch.
    roundRecord,
    setGhost,
    showGhost: (on) => ghost.setShown(on),
    canPutt,
    // A long lane's camera: look at a spot along the lane (null: back to the ball), and zoom.
    lookAlong: (z) => setPeek(z),
    // A shaped hole's camera: the fly-over (false stops it), looking round, and the moves while looking.
    // Each returns false on a hole that has none (an old-style lane, the overview camera, reduced motion).
    flyOver: (on = true) => view.flyOver(on),
    // A championship's card with no fly-over: the camera stays on the cup until it goes (false: back to the ball).
    holdOnCup: (on = true) => view.holdOnCup(on),
    lookAround: (on = true) => view.lookAround(on),
    behindBall: () => view.behindBall(),
    lookAtSection: (index) => view.lookAtSection(index),
    orbitBy: (yaw, pitch) => view.orbitBy(yaw, pitch),
    slideBy: (right, away) => view.slideBy(right, away),
    shaped: view.shaped,
    zoomBy: (factor) => {
      if (rig.look) return view.zoomLook(factor);
      rig.zoom = clamp(rig.zoom * factor, 0.7, 1.8);
    },
    setPaused,
    // A copy of the world as it stands, for an optional layer's labels (src/lib/hole-aids.js): never the world itself.
    worldCopy: () => copyWorld(world),
    // A referee's hand, for an optional layer (above): nothing calls these with the layer off.
    takeBack,
    canTakeBack,
    canPlace,
    placeAt,
    holeOut,
    canHoleOut,
    setCard,
    // The engine's number of the last stroke struck (penalties counted), or null: what a take-back would strike.
    lastStroke: () => lastStrike?.stroke ?? null,
    screenOf,
    courseAt,
    // A companion to watch from beside the tee and join the ace parade (Ministry Permits milestone 6): drawing only;
    // null takes it away. Nothing calls it with the layer off.
    setSpectator: (spec) => spectator.set(spec),
    getState: () => ({
      seed: hole.seed,
      holeName: hole.name,
      par: hole.par,
      strokes: world.strokes,
      sunk: world.sunk,
      moving: world.moving,
      ballPos: { x: world.ball.x, y: surfaceAt(world.ball.x, world.ball.z) + PHYS.ballRadius, z: world.ball.z },
      cupPos: { x: hole.cup.x, z: hole.cup.z },
      obstaclesCount: world.obstacles.length,
      layout: hole.layout || "custom",
      terrain: { walls: world.walls.length, planters: world.blocks.length, ponds: world.water.length },
      terrainSlice: terrainSlice.state(),
      airborne: world.ball.air > 0,
      ...party.state(),
      // Only while the applicants stand at the cup, so a hole's state reads as it always has otherwise.
      ...(lineupOn && lineup ? { lineup: lineup.state() } : {}),
      assets: { ...assetProgress },
      renderer: "three.js r" + THREE.REVISION,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(warmTimer);
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", resize);
      input.dispose();
      moments.dispose();
      stopReplay();
      cancelRebuild();
      ghost.dispose();
      heroes.dispose();
      mechanismModels.dispose();
      party.dispose();
      if (lineup) lineup.dispose();
      spectator.dispose();
      disposeTree(scene);
      skyTexture.dispose();
      display.release();
    },
  };
}
