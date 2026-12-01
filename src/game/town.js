// Puttington in 3D: the town square a player lands in, drawn with three.js and dressed with Polyfork models.
//
// Like the hole engine (engine.js) this is framework-free. React (src/components/game/TownViewport.jsx)
// mounts it, passes a citizen, and listens for events; everything inside the viewport is drawn here.
// three.js is INJECTED, for the reason given in cdn.js.
//
// What is where comes from town-layout.js (pure data). Units are metres and Polyfork models keep their real
// size, because the thing walking among them is a person, not a golf ball.
//
// Every model has an understudy built from primitives, shown until the model arrives and kept if the CDN
// cannot be reached. A citizen's understudy is only swapped out once BOTH its model and Polyfork's
// animation clips have arrived: a model without clips would slide about in a T-pose.
import { CROWN_MODEL, CUE_MODEL } from "./asset-manifest";
import { TIERS, readSessionTier, startTier } from "@/lib/graphics-tier";
import { BUZZ, buzz } from "@/lib/haptics";
import { citizenParams, standInLook } from "@/game/citizens";
import { loadAssetModule, loadHelperModule, spawnAsset } from "./polyfork";
import { findArms, poseArms } from "./pose";
import {
  TOWN,
  TOWN_BALL,
  buildingById,
  bearingYaw,
  buildingFront,
  buildingPosition,
  doorPoint,
  keeperSpot,
  plotSpot,
  statuePosition,
  townAssetIds,
  townBallStep,
  townObstacles,
} from "./town-layout";
import { RESIDENTS_OUT, RESIDENTS_OUT_LOW, RESIDENTS_OUT_PHONE, tappableHomes, townPeople } from "../people/registry";
import { canStandInTown, createWalkerMind, gatherRing, nearTownWalks, planWalk, resolveTap, townNetwork, wayBack } from "./town-nav";
import { nearestAhead, steerFrame } from "./steer";
import { padInUse } from "./gamepad";
import { EYE, createTownCamera } from "./town/camera";
import { createWeatherFx, sceneTint } from "./weather-fx";
import { fallingLeaves, placeSeason } from "./seasons";
import { hashString } from "./rng";
import { APPLICANT_Z } from "./town/constants";
import { createLineup } from "./lineup";
import { buildGround } from "./town/ground";
import { createKit, townPalette } from "./town/kit";
import { createRenderer } from "./scene-kit";
import { createMerger } from "./town/merge";
import { createTownModels } from "./town/models";
import { createFigures } from "./figures";
import { createWalkInput } from "./walk-input";
import { createPlacedScene, projectBox } from "./placed-scene";
import { capturePicture, speakingPoint, TALK_LENS } from "./framing";
import { townPlacedPoint, townSpotPoint, townSpotSubject } from "./town/spots";
import { createFollower } from "./follower";

const TAU = Math.PI * 2;
const WALK_SPEED = 3.4; // metres a second: a purposeful stroll
// A long walk to a door the player picked by name (a sign, the directory) breaks into a jog (owner, 2026-11-16: the
// outer ring to a shop took twenty seconds): up to JOG times the stroll once the first steps are taken, easing back
// to a stroll for the last few metres. A walk tapped on the ground, and a short one, stays a stroll.
const JOG = 2.2;
const JOG_FROM = 12; // metres: a walk shorter than this is not worth a jog
// At street level, a building's sign shows within this many metres of the camera (town/camera.js, "street" and "eye").
const SIGN_NEAR = 20;
// Through the citizen's eyes their own figure is not drawn: it goes on this layer, which the camera does not show.
const UNSEEN_LAYER = 3;
// How close the camera must be to the citizen's eyes (metres) before their own figure goes.
const EYE_REACHED = 0.9;
// The townsfolk's models: how long they wait for the square's at most, and how many load at once after.
const CROWD_AFTER_MS = 6000;
const CROWD_AT_ONCE = 2;
const CROWD_GAP_MS = 60;
const CROWD_GIVE_UP_MS = 20000;
const JOG_RAMP = 3; // metres to get up to speed, and to slow down again before the door
export function walkPace(walked, left, hurry) {
  if (!hurry) return WALK_SPEED;
  const ease = Math.max(0, Math.min(1, walked / JOG_RAMP, left / JOG_RAMP));
  return WALK_SPEED * (1 + (JOG - 1) * ease);
}

// `today` = { event, colours: { wall, accent, flag } }: what today's hole lends the square, as in the key
// art. Today's event goes on show by the Starter's Booth; anything with a `tint` takes the province colours.
// `start`: where the citizen comes in. "plot" is the end of the garden path of the plot behind the golf ball (coming
// out of the player's own cottage, Ministry Permits); otherwise the fountain, as ever.
// `view`: the player's view of the square (town/camera.js TOWN_VIEWS), "overhead" unless they chose another.
export function createTownEngine({ THREE, container, accessibility = {}, quality = "auto", today = {}, labels: words = {}, start = null, handlers = {}, view: startView = "overhead" }) {
  const boardText = words.arch || "TO THE PROVINCES";
  const boardBackText = words.archBack || "TO THE SQUARE";
  const emit = (name, ...args) => {
    const fn = handlers[name];
    if (fn) fn(...args);
  };

  const reducedMotion = Boolean(accessibility.reducedMotion);
  const highContrast = Boolean(accessibility.highContrast);

  const palette = townPalette(highContrast);

  const obstacles = townObstacles();
  let disposed = false;
  let paused = false;
  let rafId = 0;
  let elapsed = 0;
  let lastFrame = 0;

  // ---------------------------------------------------------------------------------------------
  // Renderer, scene, camera
  // ---------------------------------------------------------------------------------------------
  const coarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  // How much to draw: the player's Graphics setting, or on "auto" the tier this visit has settled on, a phone
  // starting light (src/lib/graphics-tier.js). The world map is where it is measured.
  const tier = TIERS[startTier({ setting: quality, coarsePointer, sessionTier: typeof window !== "undefined" ? readSessionTier(window.sessionStorage) : null })];
  const lowEnd = tier.id === "light";

  const display = createRenderer(THREE, { antialias: tier.antialias, pixelRatio: tier.pixelRatio, shadows: !lowEnd, testid: "three-town-viewport" });
  // A companion at a parked car's window is clipped to it (src/game/companion-ride.js); nothing else is clipped.
  display.renderer.localClippingEnabled = true;
  const { renderer, canvas } = display;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline-offset:-4px;cursor:pointer;";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 400);

  const kit = createKit(THREE);
  const follower = createFollower({ THREE, scene, kit, reducedMotion, isDisposed: () => disposed });
  const { standard, mesh, decal, disposeTree } = kit;

  // The sky, the light and the ground: see town/ground.js
  // The day's weather (src/weather/weather.js, passed in as today.weather): the sky, the light, the fog, what lies
  // on the ground, what falls, and who comes out. It never changes how anything plays.
  const weatherLook = today.weather?.look || null;
  const tint = weatherLook ? sceneTint(weatherLook) : null;
  const { sun, skyTexture } = buildGround({ THREE, scene, kit, palette, highContrast, coarsePointer, tint, weather: weatherLook, season: placeSeason("puttington", today.weather?.season) });
  const weatherFx = weatherLook ? createWeatherFx({ THREE, scene, look: weatherLook, coarsePointer, lowEnd, reducedMotion, size: 70, height: 26, seasonLeaves: fallingLeaves("puttington", today.weather?.season, weatherLook) }) : null;
  // A rainbow stands over the north of town, behind the Records Office, where the camera looks first.
  weatherFx?.placeRainbow(0, -110, 80, 0);



  // ---------------------------------------------------------------------------------------------
  // Polyfork models: see town/models.js
  // ---------------------------------------------------------------------------------------------
  const models = createTownModels({
    THREE,
    scene,
    kit,
    palette,
    today,
    reducedMotion,
    coarsePointer,
    emit,
    isDisposed: () => disposed,
    boardText,
    boardBackText,
    onSettled: () => whenSettled(),
  });
  const { tickers, assetProgress, fitModel, buildingSlots, propSlots, archGroup } = models;
  const startOutskirts = models.startOutskirts;
  // ---------------------------------------------------------------------------------------------
  // Citizens: an understudy at first, a Polyfork humanoid once its model and the clips have both arrived
  // (src/game/figures.js). A figure's spec: { id, params, look, delay }.
  // ---------------------------------------------------------------------------------------------
  const { figureStandIn, makeFigure } = createFigures({ THREE, kit, palette, reducedMotion, fitModel, emit, isDisposed: () => disposed });

  // ---------------------------------------------------------------------------------------------
  // The statue: the player's own citizen in gold, arms up, on a plinth by the fountain, once they have a
  // hole in one (TOWN.statue). A star on the plinth's band for each province they have aced in. Its
  // understudy is the citizen's own peg figure, gilded; the model replaces it when it and the clips arrive.
  // ---------------------------------------------------------------------------------------------
  const statueRoot = new THREE.Group();
  {
    const at = statuePosition();
    statueRoot.position.set(at.x, 0, at.z);
    // Facing the way into town, where a visitor first sees it.
    statueRoot.rotation.y = Math.atan2(TOWN.spawn.x - at.x, TOWN.spawn.z - at.z);
    statueRoot.visible = false;
    scene.add(statueRoot);
  }
  const gilt = new THREE.MeshStandardMaterial({ color: palette.gold, metalness: 0.55, roughness: 0.32 });
  let statue = null; // { id, figure, stars, starGroup, gone }

  function gild(root) {
    root.traverse((node) => {
      if (node.isMesh) {
        node.material = gilt;
        node.castShadow = true;
      }
    });
  }

  function statueStars(count) {
    const group = new THREE.Group();
    const { radius, height } = TOWN.statue.plinth;
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.075 : 0.032;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    const shown = Math.min(count, 24);
    // Round the band from the front: the first star faces the way into town.
    for (let i = 0; i < shown; i++) {
      const step = shown <= 1 ? 0 : (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 0.32;
      const star = new THREE.Mesh(geometry, gilt);
      star.position.set(Math.sin(step) * (radius + 0.012), height * 0.52, Math.cos(step) * (radius + 0.012));
      star.rotation.y = step;
      group.add(star);
    }
    return group;
  }

  function buildStatue(spec, stars) {
    const holder = new THREE.Group();
    const { radius, height } = TOWN.statue.plinth;
    for (const [top, bottom, tall, y, colour] of [
      [radius * 1.12, radius * 1.18, height * 0.22, height * 0.11, palette.cream],
      [radius, radius, height * 0.56, height * 0.5, palette.pop],
      [radius * 1.1, radius * 1.04, height * 0.22, height * 0.89, palette.cream],
    ]) {
      const drum = mesh(new THREE.CylinderGeometry(top, bottom, tall, 24), standard(colour), { receive: true });
      drum.position.y = y;
      holder.add(drum);
    }
    const starGroup = statueStars(stars);
    holder.add(starGroup);
    const figureSlot = new THREE.Group();
    figureSlot.position.y = height;
    holder.add(figureSlot);
    // The understudy: the citizen's own peg figure, gilded, arms up.
    const stand = figureStandIn(standInLook(spec.id));
    gild(stand.group);
    stand.armL.rotation.x = Math.PI * 0.92;
    stand.armR.rotation.x = Math.PI * 0.92;
    figureSlot.add(stand.group);
    statueRoot.add(holder);
    // The champion's crown (Polyfork's, the one a hole in one and a championship wear), above the head once a
    // championship is won, in the finish of the best one. Hidden until then.
    const crownSlot = new THREE.Group();
    crownSlot.position.y = height + TOWN.statue.height + 0.06;
    crownSlot.visible = false;
    holder.add(crownSlot);
    const entry = { id: spec.id, holder, starGroup, stars, crownSlot, crown: null, gone: false };
    Promise.all([loadAssetModule(spec.id), loadHelperModule("clips.mjs")])
      .then(async ([mod, clips]) => {
        if (entry.gone || disposed || !mod) return;
        const model = spawnAsset(mod, citizenParams(spec.id));
        if (!model) return;
        // Struck from the Idle clip, then the arms raised; it never moves again.
        if (clips && typeof clips.animate === "function") {
          try {
            const anim = await clips.animate(model);
            if (anim && typeof anim.update === "function") anim.update(0.4);
          } catch {
            // Its bind pose will do; the arms are raised all the same.
          }
        }
        if (entry.gone || disposed) {
          disposeTree(model);
          return;
        }
        const fitted = fitModel(model, { height: TOWN.statue.height });
        gild(fitted);
        figureSlot.remove(stand.group);
        disposeTree(stand.group, { withMaterials: false });
        figureSlot.add(fitted);
        figureSlot.updateMatrixWorld(true);
        poseArms(THREE, figureSlot, findArms(model, THREE), "cheer", 0, 1);
      })
      .catch((err) => console.warn("[puttlandia] The statue keeps its understudy.", err));
    return entry;
  }

  // The statue's unveiling (docs/cinema.md, moment 11): a dust sheet drawn from primitives over the figure, standing on
  // the plinth, until unveil() pulls it up and away: it rises, leans, shrinks and fades over about a second, then goes.
  // Under reduced motion it simply goes.
  const statueSheet = (() => {
    let group = null;
    let lift = -1; // seconds into the lift; -1 while it stands or is gone
    const LIFT = 1.1;
    const cloth = new THREE.MeshStandardMaterial({ color: palette.cream, roughness: 0.95, transparent: true, opacity: 1 });
    function build() {
      const { radius, height } = TOWN.statue.plinth;
      const tall = TOWN.statue.height * 1.12;
      const g = new THREE.Group();
      const drape = mesh(new THREE.CylinderGeometry(0.2, radius * 0.92, tall, 20, 1, false), cloth, { receive: true });
      drape.position.y = tall / 2;
      const crown = mesh(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
      crown.position.y = tall;
      // A few folds: thin flattened boxes down the drape, so it reads as cloth rather than a cone.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const fold = mesh(new THREE.BoxGeometry(0.05, tall * 0.8, 0.09), cloth);
        fold.position.set(Math.sin(a) * radius * 0.62, tall * 0.42, Math.cos(a) * radius * 0.62);
        fold.rotation.y = a;
        fold.rotation.z = Math.sin(a) * 0.12;
        g.add(fold);
      }
      g.add(drape, crown);
      g.position.y = height;
      return g;
    }
    function drop() {
      if (!group) return;
      statueRoot.remove(group);
      disposeTree(group, { withMaterials: false });
      group = null;
      lift = -1;
    }
    return {
      set(on) {
        if (!on) return drop();
        if (group) return;
        group = build();
        cloth.opacity = 1;
        statueRoot.add(group);
      },
      unveil(calm = false) {
        if (!group) return false;
        if (calm || reducedMotion) drop();
        else lift = 0;
        return true;
      },
      update(dt) {
        if (!group || lift < 0) return;
        lift += dt;
        const k = Math.min(1, lift / LIFT);
        const ease = k * k * (3 - 2 * k);
        group.position.y = TOWN.statue.plinth.height + ease * 2.6;
        group.rotation.z = ease * 0.5;
        group.scale.setScalar(1 - ease * 0.35);
        cloth.opacity = 1 - Math.max(0, (k - 0.45) / 0.55);
        if (k >= 1) drop();
      },
      dispose() {
        drop();
        cloth.dispose();
      },
    };
  })();

  // Where the camera looks now: a point ten metres ahead of it.
  const lookDir = new THREE.Vector3();
  function cameraLookPoint() {
    camera.getWorldDirection(lookDir);
    return { x: camera.position.x + lookDir.x * 10, y: camera.position.y + lookDir.y * 10, z: camera.position.z + lookDir.z * 10 };
  }

  // The crown's metal in each finish.
  const FINISH_METAL = {
    silver: { color: "#C9CED6", metalness: 0.7, roughness: 0.25 },
    gold: { color: "#FFC533", metalness: 0.6, roughness: 0.28 },
    holo: { color: "#C4B5FD", metalness: 0.45, roughness: 0.2, emissive: "#93C5FD", emissiveIntensity: 0.25 },
  };
  function crownStatue(finish) {
    if (!statue) return;
    if (!finish || !FINISH_METAL[finish]) {
      statue.crownSlot.visible = false;
      return;
    }
    statue.crownSlot.visible = true;
    if (statue.crown === finish) return;
    statue.crown = finish;
    for (const child of [...statue.crownSlot.children]) {
      statue.crownSlot.remove(child);
      disposeTree(child);
    }
    const metal = new THREE.MeshStandardMaterial(FINISH_METAL[finish]);
    const standIn = mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.14, 5), metal);
    standIn.position.y = 0.07;
    statue.crownSlot.add(standIn);
    const entry = statue;
    loadAssetModule(CROWN_MODEL.asset).then((mod) => {
      if (entry.gone || disposed || !mod || entry.crown !== finish) return;
      const model = spawnAsset(mod, CROWN_MODEL.params);
      if (!model) return;
      const fitted = fitModel(model, { height: 0.26 });
      fitted.traverse((node) => {
        if (node.isMesh) node.material = metal;
      });
      entry.crownSlot.remove(standIn);
      standIn.geometry.dispose();
      entry.crownSlot.add(fitted);
    });
  }

  // { citizen: spec, stars, crown } to put the statue up (or change it), null to take it down. `crown` is the
  // best championship finish won ("silver" | "gold" | "holo"), or nothing.
  function setStatue(next) {
    if (!next || !next.citizen) {
      statueRoot.visible = false;
      return;
    }
    const stars = Math.max(0, Math.floor(Number(next.stars) || 0));
    if (!statue || statue.id !== next.citizen.id) {
      if (statue) {
        statue.gone = true;
        statueRoot.remove(statue.holder);
        disposeTree(statue.holder, { withMaterials: false });
      }
      statue = buildStatue(next.citizen, stars);
    } else if (statue.stars !== stars) {
      statue.holder.remove(statue.starGroup);
      disposeTree(statue.starGroup, { withMaterials: false });
      statue.starGroup = statueStars(stars);
      statue.holder.add(statue.starGroup);
      statue.stars = stars;
    }
    crownStatue(next.crown || null);
    statueRoot.visible = true;
  }

  let mode = "walk"; // walk | choose
  let citizen = null;
  let route = [];
  let pendingBuilding = null;
  // The jog: whether this walk is one (a long one to a door picked by name), and how far it has come.
  let hurry = false;
  let walkedSoFar = 0;
  let pendingSpot = null; // { id, sit, at }: a layer's walk to a story place
  let seated = null; // the spot id the citizen is sitting at
  let moving = false;
  let hasWalked = false;
  // Back from somewhere a building led to (`start` is its id, owner 2026-11-16): at its door, facing it.
  const startBuilding = start && start !== "plot" ? buildingById(start) : null;
  const startDoor = startBuilding ? doorPoint(startBuilding) : null;
  const position = start === "plot" ? { ...plotSpot().door } : startDoor ? { x: startDoor.x, z: startDoor.z } : { x: TOWN.spawn.x, z: TOWN.spawn.z };
  // Radians about Y; PI faces north, into the square. Out of the cottage: facing the town. At a door: facing it.
  let facing =
    start === "plot"
      ? Math.atan2(-position.x, -position.z)
      : startBuilding
        ? Math.atan2(buildingPosition(startBuilding).x - position.x, buildingPosition(startBuilding).z - position.z)
        : Math.PI;

  // The applicants, in front of the fountain while the player chooses (src/game/lineup.js, shared with the entry hole).
  const lineup = createLineup({ THREE, parent: scene, makeFigure, at: { x: 0, y: 0, z: APPLICANT_Z }, ringColor: palette.gold, reducedMotion });

  // Where a tap landed: a ring that fades.
  const tapMark = decal(new THREE.RingGeometry(0.32, 0.46, 24), palette.ink, 0.02, { opacity: 0.6, order: 3 });
  tapMark.visible = false;
  scene.add(tapMark);
  let tapFade = 0;

  // The arrow over the one place to go next (cuedPlace in src/lib/activities.js): solid and gold, pointing down at
  // the door, over the door rather than the roof because a clock tower's roof is off the top of the screen.
  const cueArrow = new THREE.Group();
  {
    // Flat and turned to face the camera: from up here a solid arrow pointing straight down is only a blob.
    const shape = new THREE.Shape();
    [[0.2, 0.75], [0.2, 0.05], [0.55, 0.05], [0, -0.7], [-0.55, 0.05], [-0.2, 0.05], [-0.2, 0.75]].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    const body = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    body.translate(0, 0, -0.08);
    cueArrow.add(mesh(body, standard(palette.gold, { roughness: 0.5 })));
    const edge = mesh(body, new THREE.MeshBasicMaterial({ color: palette.ink }));
    edge.scale.set(1.22, 1.16, 0.6);
    edge.position.z = -0.08;
    cueArrow.add(edge);
  }
  cueArrow.scale.setScalar(1.15);
  cueArrow.visible = false;
  scene.add(cueArrow);
  // Polyfork's cursor in its place once it arrives (CUE_MODEL), its tip where the drawn arrow's is: the drawn one
  // stays if it never does (or if what arrives is not the cursor: it must carry its own tip, userData.kit.hotspot).
  loadAssetModule(CUE_MODEL.asset).then((mod) => {
    if (disposed || !mod) return;
    const model = spawnAsset(mod, CUE_MODEL.params);
    const kit = model?.userData?.kit;
    if (!model || !Array.isArray(kit?.hotspot) || !Array.isArray(kit?.size)) {
      if (model) disposeTree(model);
      return;
    }
    const scale = CUE_MODEL.height / 1.15 / Math.max(kit.size[0], kit.size[1]);
    const [hx, hy] = kit.hotspot;
    const c = Math.cos(CUE_MODEL.turn);
    const sn = Math.sin(CUE_MODEL.turn);
    model.scale.setScalar(scale);
    model.rotation.z = CUE_MODEL.turn;
    // The tip, turned and scaled, lands where the drawn arrow's tip was (0, -0.7), facing the camera like it.
    model.position.set(-(hx * c - hy * sn) * scale, -0.7 - (hx * sn + hy * c) * scale, 0);
    // The drawn arrow is hidden, not thrown away: its material may be shared, and the scene's own disposal takes it.
    for (const child of cueArrow.children) child.visible = false;
    cueArrow.add(model);
  });
  let cueHeight = null; // how high the arrow rests, while it is out

  // Point at a building by id, or nowhere (null).
  function setCue(id) {
    // The player's cottage on the plot (Ministry Permits): over its front, as over a business's door.
    if (id === "plot" && ownHome) {
      cueHeight = Math.min(plot.height, 3.3) + 4.2;
      cueArrow.position.set(plot.door.x, cueHeight, plot.door.z);
      return;
    }
    const entry = buildingSlots.get(id);
    if (!entry) {
      cueHeight = null;
      cueArrow.visible = false;
      return;
    }
    const front = buildingFront(entry.building);
    // Above the sign that hangs over the door.
    cueHeight = Math.min(entry.height, 3.3) + 4.2;
    cueArrow.position.set(front.x, cueHeight, front.z);
  }

  function updateCue() {
    cueArrow.visible = cueHeight !== null && mode === "walk";
    if (!cueArrow.visible) return;
    cueArrow.quaternion.copy(camera.quaternion);
    if (!reducedMotion) cueArrow.position.y = cueHeight + Math.sin(elapsed * 3.2) * 0.2;
  }

  // Today's golden ball on the Big Loop (townBallSpot), while it is still to be found: a gold ball on a soft
  // glow, turning slowly. Walk within TOWN_BALL.reach of it and it is picked up ("ball" is emitted with its id).
  const goldBall = new THREE.Group();
  {
    const ball = mesh(new THREE.IcosahedronGeometry(TOWN_BALL.radius, 1), standard(palette.gold, { metalness: 0.55, roughness: 0.3, emissive: palette.gold, emissiveIntensity: 0.35 }));
    ball.position.y = TOWN_BALL.radius + 0.02;
    goldBall.add(ball);
    const glow = decal(new THREE.CircleGeometry(0.62, 24), palette.gold, 0.025, { opacity: 0.32, order: 2 });
    goldBall.add(glow);
    goldBall.userData = { ball, glow };
  }
  goldBall.visible = false;
  scene.add(goldBall);
  let goldSpot = null; // { id, x, z } while it is out
  let goldPop = 0; // seconds left of the little hop it does when found

  // The plot behind the golf ball (TOWN.plot): its "To let" board stands for everyone but its owner, a player
  // Ministry Permits has given the cottage to (`today.ownHome`, then `setOwnHome`). The board is never merged.
  let ownHome = Boolean(today.ownHome);
  function showPlotSign() {
    for (const { prop, slot } of propSlots) if (prop.own) slot.visible = !ownHome;
  }
  showPlotSign();
  function setOwnHome(own) {
    ownHome = Boolean(own);
    showPlotSign();
  }

  function setBall(spot) {
    goldSpot = spot && Number.isFinite(spot.x) && Number.isFinite(spot.z) ? { id: String(spot.id), x: spot.x, z: spot.z } : null;
    goldPop = 0;
    goldBall.scale.setScalar(1);
    goldBall.userData.ball.position.y = TOWN_BALL.radius + 0.02;
    if (goldSpot) goldBall.position.set(goldSpot.x, 0, goldSpot.z);
    goldBall.visible = Boolean(goldSpot);
  }
  function updateBall(dt) {
    if (goldPop > 0) {
      goldPop -= dt;
      const t = 1 - Math.max(0, goldPop) / 0.45;
      goldBall.userData.ball.position.y = TOWN_BALL.radius + 0.02 + Math.sin(t * Math.PI) * 0.9;
      goldBall.scale.setScalar(Math.max(0.01, 1 - t * t));
      if (goldPop <= 0) goldBall.visible = false;
      return;
    }
    if (!goldSpot) return;
    if (!reducedMotion) {
      goldBall.userData.ball.rotation.y += dt * 1.2;
      goldBall.userData.glow.material.opacity = 0.26 + Math.sin(elapsed * 3) * 0.08;
    }
    if (mode === "walk" && citizen && Math.hypot(position.x - goldSpot.x, position.z - goldSpot.z) < TOWN_BALL.reach) {
      const { id } = goldSpot;
      goldSpot = null;
      goldPop = reducedMotion ? 0.01 : 0.45;
      emit("ball", id);
    }
  }

  // Through the citizen's eyes, walking about, their own figure is not drawn (it would fill the view). A conversation,
  // a photo or a seat frames them from outside, so they show again then.
  // Every frame while unseen, since a figure's model and what it wears arrive after it is made.
  let ownUnseen = false;
  let eyesReached = false;
  let hiddenForPhoto = false;
  // Photo mode (docs/cinema.md, moment 7): taps, keys and the stick walk nobody; drag, pinch and wheel still turn and
  // zoom the view.
  let walkHeld = false;
  function showOwnFigure() {
    // Only once the camera has come down to their eyes: zooming in from over the shoulder, they stay in view until it
    // is there, rather than vanishing as the glide starts. Once there, they stay unseen while the view is the eyes,
    // even when a jog leaves the camera a step behind (it follows with a little lag).
    const eyes = Boolean(citizen) && cam.kind() === "eye" && mode === "walk" && !cam.framing();
    if (!eyes) eyesReached = false;
    else if (!eyesReached && cam.distanceTo(position.x, EYE.height, position.z) < EYE_REACHED) eyesReached = true;
    // Photo mode's "Hide me" (docs/cinema.md) leaves the citizen out of the picture too.
    const unseen = (eyes && eyesReached) || hiddenForPhoto;
    if (!unseen && !ownUnseen) return;
    ownUnseen = unseen;
    if (citizen) citizen.root.traverse((part) => part.layers.set(unseen ? UNSEEN_LAYER : 0));
  }

  function setCitizen(spec) {
    if (!spec) return;
    if (citizen && citizen.spec.id === spec.id) return citizen.setWear(spec.wear);
    if (citizen) citizen.dispose();
    citizen = makeFigure(spec);
    citizen.root.position.set(position.x, 0, position.z);
    citizen.root.rotation.y = facing;
    citizen.root.visible = mode === "walk";
    scene.add(citizen.root);
  }

  function clearApplicants() {
    lineup.clear();
  }

  // Three applicants in a row in front of the fountain, facing the camera.
  function showApplicants(specs) {
    clearApplicants();
    endTalkNow();
    mode = "choose";
    stopWalking();
    if (citizen) citizen.root.visible = false;
    for (const entry of people) entry.figure.root.visible = false;
    if (talking) {
      talking.talk = 0;
      talking = null;
      emit("talk", null);
    }
    lineup.show(specs);
    cam.snap();
  }

  function selectApplicant(index) {
    lineup.select(index);
  }

  // Citizenship granted: the chosen one front and centre until the player walks on (endChoosing).
  function featureApplicant(index) {
    lineup.feature(index);
  }

  function endChoosing() {
    clearApplicants();
    mode = "walk";
    if (citizen) citizen.root.visible = true;
    for (const entry of people) entry.figure.root.visible = true;
    cam.snap();
  }

  function stopWalking() {
    route = [];
    pendingBuilding = null;
    pendingSpot = null;
    if (moving) {
      moving = false;
      emit("moving", false);
    }
    if (citizen) citizen.speed = 0;
  }

  function walkTo(point, buildingId = null) {
    if (mode !== "walk" || !citizen) return;
    // In the square, anywhere on the paving; beyond it, along the paths (town-nav.js).
    const target = resolveTap(point, obstacles);
    pendingBuilding = buildingId;
    pendingSpot = null;
    // Walking off ends a conversation (a layer's own walk up to one does not).
    if (!startingTalk) endTalkNow();
    standUp();
    route = planWalk(position, target, obstacles);
    cam.lookAhead();
    hurry = false;
    walkedSoFar = 0;
    if (!hasWalked) {
      hasWalked = true;
      emit("walked");
    }
  }

  function walkToBuilding(id) {
    // The plot behind the golf ball (plotSpot): to the end of its garden path, then "arrive" with "plot".
    if (id === "plot") {
      if (mode === "walk" && citizen) {
        walkTo(plot.door, "plot");
        hurry = routeLeft() >= JOG_FROM;
      }
      return;
    }
    const building = buildingById(id);
    if (!building || mode !== "walk" || !citizen) return;
    const door = doorPoint(building);
    const dx = door.x - position.x;
    const dz = door.z - position.z;
    if (dx * dx + dz * dz < 0.3) {
      stopWalking();
      buzz(BUZZ.arrive);
      emit("arrive", id);
      return;
    }
    walkTo(door, id);
    hurry = routeLeft() >= JOG_FROM;
  }

  // Straight in (owner, 2026-11-16): no walk at all. The citizen is at the door, facing it, and the building answers as
  // if they had walked there. The screen covers the cut (src/routes/town.jsx).
  function arriveAt(id) {
    if (mode !== "walk" || !citizen) return false;
    const building = id === "plot" ? null : buildingById(id);
    if (id !== "plot" && !building) return false;
    stopWalking();
    endTalkNow();
    standUp();
    const door = id === "plot" ? plot.door : doorPoint(building);
    position.x = door.x;
    position.z = door.z;
    if (building) {
      const at = buildingPosition(building);
      facing = Math.atan2(at.x - position.x, at.z - position.z);
    }
    citizen.root.position.set(position.x, 0, position.z);
    citizen.root.rotation.y = facing;
    cam.snap();
    if (!hasWalked) {
      hasWalked = true;
      emit("walked");
    }
    emit("arrive", id);
    return true;
  }

  function routeLeft() {
    let total = 0;
    let at = position;
    for (const p of route) {
      total += Math.hypot(p.x - at.x, p.z - at.z);
      at = p;
    }
    return total;
  }

  // ---------------------------------------------------------------------------------------------
  // A layer's errands (Ministry Permits milestone 5, step 0): the town's story places (src/game/town/spots.js),
  // walking to one ("reached" when there), sitting down at one, and things placed out in the world.
  // ---------------------------------------------------------------------------------------------
  function standUp() {
    if (!seated) return;
    seated = null;
    if (citizen) citizen.act(null);
  }
  function walkToSpot(spotId, { nudge = 0, sit = false } = {}) {
    const at = townSpotPoint(spotId, nudge);
    if (!at || mode !== "walk" || !citizen) return false;
    walkTo(at);
    pendingSpot = { id: spotId, sit: Boolean(sit), at };
    return true;
  }
  function reachSpot() {
    if (!pendingSpot || route.length || !citizen) return;
    const { id, sit, at } = pendingSpot;
    pendingSpot = null;
    facing = at.face;
    citizen.root.rotation.y = facing;
    if (sit) {
      seated = id;
      citizen.act("Sitting");
    }
    buzz(BUZZ.arrive);
    emit("reached", id);
  }

  // A conversation (Ministry Permits milestone 6, step 6.1): the citizen walks to speaking distance, both turn, and
  // the camera takes the two-shot (src/game/framing.js, "talk"). The person stays put until endTalk().
  let talkPartner = null; // { entry, shot }
  let pendingTalk = null; // the key of the person being walked up to, or shot again
  let startingTalk = false;
  function talkEntry(key) {
    return people.find((p) => p.key === key) || households.find((h) => h.key === key) || null;
  }
  function talkPerson(entry) {
    if (entry.figure) return { x: entry.figure.root.position.x, z: entry.figure.root.position.z, h: 0 };
    return { x: entry.home.x, z: entry.home.z, h: 0.4 };
  }
  function talkFrame() {
    const { entry, shot } = talkPartner;
    // Calm mode cuts, with no reverse shot.
    const wanted = reducedMotion ? "two" : shot;
    cam.setFrame({ kind: "talk", person: talkPerson(entry), citizen: { x: position.x, z: position.z }, shot: wanted, far: Boolean(entry.figure && !entry.figure.upgraded) });
  }
  function talkWith(key, { shot = "two" } = {}) {
    const entry = talkEntry(key);
    if (!entry || mode !== "walk" || !citizen) return false;
    if (talkPartner?.entry === entry) {
      talkPartner.shot = shot === "reverse" ? "reverse" : "two";
      pendingTalk = key;
      return true;
    }
    endTalkNow();
    entry.hold = true;
    talkPartner = { entry, shot: shot === "reverse" ? "reverse" : "two" };
    const person = talkPerson(entry);
    const distance = entry.figure ? TALK_LENS.speaking : (entry.home.half || 1) + 1.6;
    startingTalk = true;
    walkTo(speakingPoint(person, position, distance));
    startingTalk = false;
    pendingTalk = key;
    return true;
  }
  function reachTalk() {
    if (!pendingTalk || route.length || !citizen || !talkPartner) return;
    const key = pendingTalk;
    pendingTalk = null;
    const person = talkPerson(talkPartner.entry);
    facing = Math.atan2(person.x - position.x, person.z - position.z);
    citizen.root.rotation.y = facing;
    talkFrame();
    emit("reached", `talk:${key}`);
  }
  function endTalkNow() {
    if (!talkPartner) return false;
    talkPartner.entry.hold = false;
    talkPartner = null;
    pendingTalk = null;
    cam.setFrame(null);
    return true;
  }

  // Walking by a held way (keys; src/game/steer.js). Taking hold drops any walk under way, as a tap would; over the
  // shoulder the camera comes round behind first.
  let steering = false;
  function steerCitizen(dt) {
    const hold = cam.framing() || walkHeld ? null : input.steer();
    if (!hold || (!hold.side && !hold.forward)) {
      steering = false;
      return false;
    }
    const kind = cam.kind() === "overhead" ? "screen" : "turn";
    if (!steering) {
      steering = true;
      route = [];
      pendingBuilding = null;
      pendingSpot = null;
      if (!startingTalk) endTalkNow();
      standUp();
      hurry = false;
      cam.lookAhead();
      if (!hasWalked) {
        hasWalked = true;
        emit("walked");
      }
    }
    // The thumbstick pushed past its ring jogs.
    const pace = hold.jog ? WALK_SPEED * JOG : WALK_SPEED;
    const step = steerFrame({ hold, kind, heading: cam.heading(), facing, from: position, dt, speed: pace, canStand: (p) => canStandInTown(p, obstacles), escape: nearTownWalks, reducedMotion });
    position.x = step.x;
    position.z = step.z;
    facing = step.facing;
    const stepped = step.moved > 1e-4;
    if (stepped !== moving) {
      moving = stepped;
      emit("moving", moving);
    }
    citizen.speed = stepped ? pace : 0;
    citizen.root.position.set(position.x, 0, position.z);
    citizen.root.rotation.y = facing;
    return true;
  }

  function updateCitizen(dt) {
    if (mode !== "walk" || !citizen) return;
    if (steerCitizen(dt)) return;
    const pace = route.length ? walkPace(walkedSoFar, hurry ? routeLeft() : Infinity, hurry) : WALK_SPEED;
    let budget = pace * dt;
    walkedSoFar += budget;
    let stepped = false;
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
        // Turn towards the way we are going, the short way round.
        const want = Math.atan2(dx, dz);
        let diff = want - facing;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        facing += reducedMotion ? diff : diff * Math.min(1, dt * 12);
      }
      stepped = true;
    }
    if (stepped !== moving) {
      moving = stepped;
      emit("moving", moving);
    }
    citizen.speed = stepped ? pace : 0;
    citizen.root.position.set(position.x, 0, position.z);
    citizen.root.rotation.y = facing;
    if (!route.length && pendingBuilding) {
      const id = pendingBuilding;
      pendingBuilding = null;
      // Arrived: turn to the door before the Crown's paperwork appears.
      const building = buildingById(id);
      if (building) {
        const at = buildingPosition(building);
        facing = Math.atan2(at.x - position.x, at.z - position.z);
        citizen.root.rotation.y = facing;
      }
      citizen.speed = 0;
      if (moving) {
        moving = false;
        emit("moving", false);
      }
      buzz(BUZZ.arrive);
      emit("arrive", id);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // The townsfolk: a keeper at each door, and walkers doing their rounds. Tap one and they say something.
  // ---------------------------------------------------------------------------------------------
  const people = []; // { key, figure, walker?, mind?, route, at, node, linger, wait, home, look, talk }
  // The townsfolk's own models wait until the square's have arrived (or CROWD_AFTER_MS, whatever happens), so the
  // square is ready sooner, most of all on a phone, where each body is a few hundred KB to fetch and a build on the
  // main thread (docs/mobile-performance.md). Then they come nearest to the citizen first, CROWD_AT_ONCE at a time;
  // until then each stands in as a simple figure, walking their rounds as usual.
  const crowdQueue = []; // { load, figure }
  let crowdOpen = false;
  let crowdLoading = 0;
  // Every timer the crowd sets, so dispose clears them all.
  const crowdTimers = new Set();
  function crowdLater(fn, ms) {
    const id = setTimeout(() => {
      crowdTimers.delete(id);
      fn();
    }, ms);
    crowdTimers.add(id);
    return id;
  }
  function queueFigure(load, figure) {
    crowdQueue.push({ load, figure });
    pumpCrowd();
  }
  function pumpCrowd() {
    while (crowdOpen && !disposed && crowdLoading < CROWD_AT_ONCE && crowdQueue.length) {
      let best = 0;
      let bestDistance = Infinity;
      crowdQueue.forEach((item, i) => {
        const at = item.figure.root.position;
        const d = Math.hypot(at.x - position.x, at.z - position.z);
        if (d < bestDistance) {
          bestDistance = d;
          best = i;
        }
      });
      const [item] = crowdQueue.splice(best, 1);
      if (item.figure.gone) continue;
      crowdLoading += 1;
      // A load that never settles (a helper that hangs) gives its place up after CROWD_GIVE_UP_MS, so the rest still
      // come; the next starts a little later, so models already fetched (a second visit) do not all build in one frame.
      let release = null;
      const giveUp = new Promise((resolve) => {
        release = crowdLater(resolve, CROWD_GIVE_UP_MS);
      });
      Promise.race([Promise.resolve().then(item.load), giveUp])
        .catch(() => null)
        .finally(() => {
          clearTimeout(release);
          crowdTimers.delete(release);
          crowdLoading -= 1;
          if (!disposed) crowdLater(pumpCrowd, CROWD_GAP_MS);
        });
    }
  }
  function openCrowd() {
    if (crowdOpen || disposed) return;
    crowdOpen = true;
    pumpCrowd();
  }
  const crowdTimer = setTimeout(openCrowd, CROWD_AFTER_MS);
  const navNodes = townNetwork().nodes;
  // The Chronicle's residents out today (src/people/registry.js, townResidents), most wanted first: fewer on
  // a phone, fewer still on a low-end one.
  // A live feud's two are always out on top (registry townResidents marks them `quarrel`): the Docket's "A quarrel on
  // the green" walks to one of them, and this engine can only walk to someone it has out.
  const outCap = lowEnd ? RESIDENTS_OUT_LOW : coarsePointer ? RESIDENTS_OUT_PHONE : RESIDENTS_OUT;
  const residentsOut = (today.residents || []).filter((person, i) => i < outCap || person.quarrel);
  const crowd = [...townPeople(), ...residentsOut];
  for (const person of crowd) {
    const building = person.building ? buildingById(person.building) : null;
    const walkerIndex = person.kind === "walker" ? person.order : -1;
    const walker = walkerIndex >= 0 ? TOWN.walkers[walkerIndex] : person.kind === "resident" ? { roams: person.roams, speed: person.speed } : null;
    // Fewer on a phone (three in four), and half on a low-end one, as the key art does.
    if (walkerIndex >= 0 && lowEnd && walkerIndex % 2 === 1) continue;
    if (walkerIndex >= 0 && coarsePointer && walkerIndex % 4 === 3) continue;
    // In the rain (and the snow, and the fog) some of them stay in. Who stays in is the same for everyone.
    if (walker && !person.quarrel && weatherLook && weatherLook.out < 1 && (hashString(`${person.key}|${today.weather.day}`) % 100) / 100 >= weatherLook.out) continue;
    const figure = makeFigure({ id: person.id, params: person.params, look: person.look, queue: queueFigure });
    const entry = { key: person.key, figure, walker, mind: null, route: [], leg: 0, node: -1, linger: 0, wait: 0, home: 0, look: null, talk: 0 };
    if (building) {
      const spot = keeperSpot(building);
      figure.root.position.set(spot.x, 0, spot.z);
      entry.home = bearingYaw(spot.face);
      figure.root.rotation.y = entry.home;
    } else {
      // Each walker starts somewhere they might have meant to be, and goes on from there.
      // In a heat haze they keep near the fountain; in fog and rain they do not go far.
      entry.mind = createWalkerMind({ seed: person.key, roams: Math.max(0, Math.min(1, walker.roams * (weatherLook?.roams ?? 1))) });
      const first = entry.mind.start();
      const n = navNodes[first.stop.node];
      entry.node = n.id;
      entry.look = first.stop.look;
      entry.linger = first.linger;
      figure.root.position.set(n.x, 0, n.z);
      figure.root.rotation.y = Math.atan2(entry.look.x - n.x, entry.look.z - n.z);
    }
    scene.add(figure.root);
    people.push(entry);
  }
  let talking = null; // the entry whose line is up
  // The homes round the Big Loop talk too, from indoors (tappableHomes): an entry like a person's, with no
  // figure, its bubble over the roof.
  const households = tappableHomes().map((home) => ({
    key: home.key,
    home,
    figure: null,
    talk: 0,
    box: new THREE.Box3(new THREE.Vector3(home.x - home.half, 0, home.z - home.half), new THREE.Vector3(home.x + home.half, home.height, home.z + home.half)),
  }));
  // The plot behind the golf ball talks the same way, when the screen asks it to (talkTo("plot:the-plot")): its
  // board answers, its bubble over the roof. A tap on it walks there first (tapAt).
  const plot = plotSpot();
  plot.box = new THREE.Box3(new THREE.Vector3(plot.x - plot.half, 0, plot.z - plot.half), new THREE.Vector3(plot.x + plot.half, plot.height, plot.z + plot.half));
  households.push({ key: `plot:${plot.id}`, home: plot, figure: null, talk: 0, box: plot.box });
  const boxHit = new THREE.Vector3();
  function householdAt() {
    let best = null;
    let bestDistance = Infinity;
    for (const entry of households) {
      if (!raycaster.ray.intersectBox(entry.box, boxHit)) continue;
      const d = boxHit.distanceTo(raycaster.ray.origin);
      if (d < bestDistance) {
        bestDistance = d;
        best = entry;
      }
    }
    return best;
  }

  function turnTowards(root, want, dt, rate) {
    let diff = want - root.rotation.y;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    root.rotation.y += reducedMotion ? diff : diff * Math.min(1, dt * rate);
  }

  // People a layer has standing somewhere for now (src/lib/placed.js `stands`): their key -> the placed thing's key.
  // A keeper goes back to their door when the post ends; a walker walks back onto the paths from where they stood
  // and on to the stop they were bound for (straight across, they would cut over the Green and through whatever
  // stands on it).
  const posts = new Map();
  function leavePost(entry) {
    const root = entry.figure.root;
    if (!entry.walker) {
      root.position.copy(entry.postFrom);
      return;
    }
    const here = { x: root.position.x, z: root.position.z };
    const route = wayBack(here, entry.node);
    if (!route.length) return;
    entry.route = route;
    entry.leg = 0;
    entry.from = here;
  }
  function holdPost(entry, dt) {
    const root = entry.figure.root;
    const key = posts.get(entry.key);
    const at = key ? placedScene.spotOf(key) : null;
    if (!at) {
      if (entry.postFrom) {
        leavePost(entry);
        entry.postFrom = null;
      }
      return false;
    }
    if (!entry.postFrom) entry.postFrom = root.position.clone();
    root.position.set(at.x, Number.isFinite(at.y) ? at.y : 0, at.z);
    const chatting = entry.talk > 0 || Boolean(entry.hold);
    const p = root.position;
    turnTowards(root, chatting ? Math.atan2(position.x - p.x, position.z - p.z) : at.face, dt, 5);
    entry.figure.speed = 0;
    entry.figure.update(dt);
    return true;
  }

  function updatePeople(dt) {
    for (const entry of people) {
      const { figure, walker } = entry;
      const root = figure.root;
      if (holdPost(entry, dt)) {
        if (entry.talk > 0) {
          entry.talk -= dt;
          if (entry.talk <= 0 && talking === entry) {
            talking = null;
            emit("talk", null);
          }
        }
        continue;
      }
      if (entry.talk > 0) {
        entry.talk -= dt;
        if (entry.talk <= 0 && talking === entry) {
          talking = null;
          emit("talk", null);
        }
      }
      const chatting = entry.talk > 0 || Boolean(entry.hold);
      if (walker) {
        updateWalker(entry, dt, chatting);
      } else {
        const p = root.position;
        turnTowards(root, chatting ? Math.atan2(position.x - p.x, position.z - p.z) : entry.home, dt, 5);
      }
      figure.update(dt);
    }
    if (!reducedMotion) spreadWalkers(dt);
  }

  // Two walkers never stand in the same spot: any closer than a shoulder's width apart are eased apart.
  // Only the walkers move; a keeper holds their place, and nobody is ever pushed off the paths by much.
  const ELBOW = 0.7;
  function spreadWalkers(dt) {
    const k = Math.min(1, dt * 6);
    for (let i = 0; i < people.length; i++) {
      const a = people[i];
      if (!a.walker || posts.has(a.key)) continue;
      const pa = a.figure.root.position;
      for (let j = i + 1; j < people.length; j++) {
        const b = people[j];
        if (!b.walker || posts.has(b.key)) continue;
        const pb = b.figure.root.position;
        let dx = pb.x - pa.x;
        let dz = pb.z - pa.z;
        let d = Math.sqrt(dx * dx + dz * dz);
        if (d >= ELBOW) continue;
        if (d < 1e-4) {
          // Exactly on top of one another: split them along a fixed direction, the same every time.
          dx = Math.cos(i * 2.39996);
          dz = Math.sin(i * 2.39996);
          d = 1;
        }
        const push = ((ELBOW - Math.min(d, ELBOW)) / 2) * k;
        pa.x -= (dx / d) * push;
        pa.z -= (dz / d) * push;
        pb.x += (dx / d) * push;
        pb.z += (dz / d) * push;
      }
    }
  }

  // A gathering (the statue's unveiling, docs/cinema.md; owner 2026-11-27): the nearest walkers leave what they are
  // doing, walk along the paths to a ring round a point (gatherRing in town-nav.js: only where a citizen may stand,
  // never between the camera and the point), stand there facing it for a while, then walk back onto the paths and carry
  // on. Only walkers already in or near the square answer, so nobody crosses the town to get there. Returns how many
  // were sent. Under reduced motion walkers hold still, so nobody gathers.
  function gatherWalkers({ x, z, count = 5, seconds = 8, avoid = null } = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || reducedMotion) return 0;
    const near = people
      .filter((entry) => entry.walker && !posts.has(entry.key) && !entry.gather && Math.hypot(entry.figure.root.position.x, entry.figure.root.position.z) < TOWN.walkRadius + 8)
      .map((entry) => ({ entry, d: Math.hypot(entry.figure.root.position.x - x, entry.figure.root.position.z - z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, Math.max(0, count));
    const spots = gatherRing({ x, z, count: near.length, avoid, canStand: (at) => canStandInTown(at) });
    let routed = 0;
    near.slice(0, spots.length).forEach(({ entry }, i) => {
      const p = entry.figure.root.position;
      const route = planWalk({ x: p.x, z: p.z }, spots[i]);
      if (!route.length) return;
      entry.route = route;
      entry.leg = 0;
      entry.from = { x: p.x, z: p.z };
      entry.look = { x, z };
      entry.linger = seconds;
      entry.gather = true;
      routed += 1;
    });
    return routed;
  }
  // Everyone gathered goes back to their day now (a skipped unveiling): they walk back onto the paths from where they
  // are, as they would at the end of the wait.
  function releaseWalkers() {
    let released = 0;
    for (const entry of people) {
      if (!entry.gather) continue;
      const p = entry.figure.root.position;
      entry.gather = null;
      entry.look = null;
      entry.linger = 0;
      entry.route = wayBack({ x: p.x, z: p.z }, entry.node);
      entry.leg = 0;
      entry.from = { x: p.x, z: p.z };
      released += 1;
    }
    return released;
  }

  // A walker's day: linger at a stop, ask for the next, walk there along the paths. They keep a little to
  // the right of the path so two can pass, and wait (briefly) for the player rather than walk through them.
  const LANE = 0.32;
  const ahead = { x: 0, z: 0 };
  function updateWalker(entry, dt, chatting) {
    const { figure, walker } = entry;
    const root = figure.root;
    const p = root.position;
    if (chatting || reducedMotion) {
      figure.speed = 0;
      if (chatting) turnTowards(root, Math.atan2(position.x - p.x, position.z - p.z), dt, 8);
      return;
    }
    if (entry.leg >= entry.route.length) {
      // Lingering at a stop.
      figure.speed = 0;
      if (entry.look) turnTowards(root, Math.atan2(entry.look.x - p.x, entry.look.z - p.z), dt, 4);
      entry.linger -= dt;
      if (entry.linger > 0) return;
      // Back from a gathering (gatherWalkers): onto the paths again from where they stood, then on with the day.
      if (entry.gather) {
        entry.gather = null;
        entry.look = null;
        entry.route = wayBack({ x: p.x, z: p.z }, entry.node);
        entry.leg = 0;
        entry.from = { x: p.x, z: p.z };
        if (entry.route.length) return;
      }
      const plan = entry.mind.next(entry.node);
      entry.route = plan.points.slice(1);
      entry.leg = 0;
      entry.from = { x: p.x, z: p.z };
      entry.look = plan.stop.look;
      entry.linger = plan.linger;
      entry.node = plan.stop.node;
      if (!entry.route.length) return;
    }
    const target = entry.route[entry.leg];
    // Where to aim: the next point, nudged to the right of the leg they are on (but not at their stop). The
    // nudge is worked out from the leg, not from where they stand: worked out from where they stand, it
    // swings round the point as they get near it, and they chase it round in circles for ever.
    const from = entry.leg > 0 ? entry.route[entry.leg - 1] : entry.from || target;
    let ex = target.x - from.x;
    let ez = target.z - from.z;
    let el = Math.sqrt(ex * ex + ez * ez);
    if (el < 1e-6) {
      ex = target.x - p.x;
      ez = target.z - p.z;
      el = Math.sqrt(ex * ex + ez * ez) || 1;
    }
    const last = entry.leg === entry.route.length - 1;
    const lane = last ? 0 : LANE;
    ahead.x = target.x - (ez / el) * lane;
    ahead.z = target.z + (ex / el) * lane;
    const dx0 = ahead.x - p.x;
    const dz0 = ahead.z - p.z;
    // Someone in the way? The player gets right of way: wait a moment, then carry on round them.
    const px = position.x - p.x;
    const pz = position.z - p.z;
    const toPlayer = Math.sqrt(px * px + pz * pz);
    if (toPlayer < 1.1 && (px * dx0 + pz * dz0) > 0 && entry.wait < 1.6 && citizen && mode === "walk") {
      entry.wait += dt;
      figure.speed = 0;
      turnTowards(root, Math.atan2(px, pz), dt, 6);
      return;
    }
    if (toPlayer >= 1.6) entry.wait = 0;
    const dx = ahead.x - p.x;
    const dz = ahead.z - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const step = walker.speed * dt;
    figure.speed = walker.speed;
    // Past the point already (a corner cut by the lane, or a shove from someone else): on to the next leg.
    const passed = (p.x - ahead.x) * ex + (p.z - ahead.z) * ez > 0;
    if (d <= step || d < 0.05) {
      p.x = ahead.x;
      p.z = ahead.z;
      entry.leg += 1;
    } else if (passed) {
      entry.leg += 1;
    } else {
      p.x += (dx / d) * step;
      p.z += (dz / d) * step;
      turnTowards(root, Math.atan2(dx, dz), dt, 8);
    }
  }

  // The townsperson nearest a tap on screen, if one is close enough.
  function personAt(clientX, clientY, rect) {
    let best = null;
    let bestDistance = TOWN.talk.reach;
    for (const entry of people) {
      const at = entry.figure.root.position;
      projected.set(at.x, 1.0, at.z).project(camera);
      if (projected.z > 1) continue;
      const sx = (projected.x * 0.5 + 0.5) * rect.width + rect.left;
      const sy = (-projected.y * 0.5 + 0.5) * rect.height + rect.top;
      const d = Math.hypot(sx - clientX, (sy - clientY) * 0.5);
      if (d < bestDistance) {
        bestDistance = d;
        best = entry;
      }
    }
    return best;
  }

  // A controller's A (src/game/walk-input.js onAct): whatever is just in front of the citizen. The nearest
  // townsperson or door within reach and roughly ahead, a door counting a little farther than a person; a
  // townsperson standing for a placed thing is that thing, as with a tap. Nothing there, nothing happens.
  const ACT_REACH = { person: 3.2, door: 4.5 };
  function thingAhead() {
    if (mode !== "walk" || !citizen || cam.framing()) return null;
    const things = [];
    for (const entry of people) {
      if (!entry.figure.root.visible) continue;
      things.push({ x: entry.figure.root.position.x, z: entry.figure.root.position.z, reach: ACT_REACH.person, person: entry });
    }
    // A door is preferred to the keeper standing beside it: going in is what a player at a door most often means.
    for (const building of TOWN.buildings) things.push({ ...doorPoint(building), reach: ACT_REACH.door, weight: 0.75, building: building.id });
    things.push({ x: plot.door.x, z: plot.door.z, reach: ACT_REACH.door, weight: 0.75, building: "plot" });
    return nearestAhead(position, facing, things);
  }
  // Which sign the controller's A would act on (its door is just ahead), told as it changes, a few times a second and
  // only while a controller is in use, so the screen can mark it (TownViewport; owner, 2026-11-24).
  let aheadSign = null;
  let aheadClock = 0;
  function noteAhead(dt) {
    aheadClock -= dt;
    if (aheadClock > 0) return;
    aheadClock = 0.2;
    const best = padInUse() && !paused ? thingAhead() : null;
    const sign = best?.building ? `building:${best.building}` : null;
    if (sign === aheadSign) return;
    aheadSign = sign;
    emit("ahead", sign);
  }
  function actAhead() {
    const best = thingAhead();
    if (!best) return;
    if (best.building) {
      walkToBuilding(best.building);
      return;
    }
    const post = posts.get(best.person.key);
    if (post) {
      const [source, ...rest] = post.split(":");
      emit("placed", rest.join(":"), source);
      return;
    }
    startTalk(best.person);
  }

  function startTalk(entry) {
    if (talking && talking !== entry) talking.talk = 0;
    talking = entry;
    entry.talk = TOWN.talk.seconds;
    emit("talk", entry.key);
  }

  // ---------------------------------------------------------------------------------------------
  // Camera: see town/camera.js
  // ---------------------------------------------------------------------------------------------
  const cam = createTownCamera({ THREE, container, renderer, camera, scene, sun, archGroup, reducedMotion, emit, getMode: () => mode, getPosition: () => position, getFacing: () => facing, view: startView, fogScale: tint?.fogScale ?? 1 });
  // Unseen through their own eyes, the citizen still casts their shadow.
  sun.shadow.camera.layers.enable(UNSEEN_LAYER);
  const placedScene = createPlacedScene({ THREE, scene, kit, fitModel, reducedMotion, makeFigure, isDisposed: () => disposed, resolve: (entry) => townPlacedPoint(entry.spot, entry.nudge, { bank: Boolean(entry.params?.bank), hands: Boolean(entry.params?.hands), xz: entry.params?.xz }) });
  const { view, wrapAngle } = cam;
  const turnView = cam.turn;
  const zoomView = cam.zoom;
  const recenterCamera = cam.recenter;
  const updateCamera = cam.update;
  const resize = cam.resize;

  // Where each building's sign and each applicant's name tag go on screen. React positions them.
  const projected = new THREE.Vector3();
  const labels = [];
  const projectedFrom = new THREE.Vector3();
  function project(id, x, y, z) {
    projected.set(x, y, z).project(camera);
    // A sign whose building is off to one side stays up: the wrapper pins it to that edge of the screen, where
    // it points the way. Only what is behind the camera, or well above or below the view, is taken down.
    let visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 2.4 && projected.y > -1.05 && projected.y < 1.05;
    // depth: how far from the camera, so the nearest sign wins when two would overlap.
    const depth = camera.position.distanceTo(projectedFrom.set(x, y, z));
    // At street level only the signs of places near enough to walk to, and in view, stay up: the street is the view.
    // The sign of the place being walked to stays up, since the hint says to tap it.
    if (visible && cam.kind() !== "overhead" && mode === "walk" && !cam.framing() && id.startsWith("building:") && id !== `building:${pendingBuilding}`) visible = depth < SIGN_NEAR && Math.abs(projected.x) < 1.05;
    // The catch (fishing) faces back into town from the water: the picture is the citizen and their fish, no signs.
    if (cam.framing()?.kind === "catch") visible = false;
    const { width: viewW, height: viewH } = cam.size();
    labels.push({ id, x: (projected.x * 0.5 + 0.5) * viewW, y: (-projected.y * 0.5 + 0.5) * viewH, visible, depth });
  }
  // A person (a keeper at work, for a postcard): where they stand, and their box on screen with whether they face the
  // camera (for Picture-Perfect, m5 3.3).
  const personBox = new THREE.Box3();
  const personCorner = new THREE.Vector3();
  function personPoint(key) {
    const entry = people.find((p) => p.key === key);
    if (!entry) return null;
    const at = entry.figure.root.position;
    return { x: at.x, z: at.z, face: entry.figure.root.rotation.y, look: { x: at.x, z: at.z } };
  }
  function personBounds(key, width, height) {
    const entry = people.find((p) => p.key === key);
    if (!entry) return null;
    personBox.setFromObject(entry.figure.root);
    if (personBox.isEmpty()) return null;
    const out = projectBox(personBox, camera, width, height, personCorner);
    const root = entry.figure.root;
    const ry = root.rotation.y;
    out.facing = Math.sin(ry) * (camera.position.x - root.position.x) + Math.cos(ry) * (camera.position.z - root.position.z) > 0;
    return out;
  }

  // A spot's subject's box on screen: a column as wide as its ground and about as tall.
  const subjectBox = new THREE.Box3();
  function subjectBounds(subject, width, height) {
    const r = Math.max(0.6, subject.r);
    subjectBox.min.set(subject.x - r, 0, subject.z - r);
    subjectBox.max.set(subject.x + r, Math.max(2.5, r * 1.6), subject.z + r);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let behind = 0;
    for (let i = 0; i < 8; i++) {
      projected.set(i & 1 ? subjectBox.max.x : subjectBox.min.x, i & 2 ? subjectBox.max.y : subjectBox.min.y, i & 4 ? subjectBox.max.z : subjectBox.min.z).project(camera);
      if (projected.z > 1) behind++;
      const sx = (projected.x * 0.5 + 0.5) * width;
      const sy = (-projected.y * 0.5 + 0.5) * height;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY, inView: behind === 0 && maxX > 0 && minX < width && maxY > 0 && minY < height };
  }

  function updateLabels() {
    labels.length = 0;
    for (const [id, entry] of buildingSlots) {
      // Over the door rather than the roof: a clock tower's roof is off the top of the screen.
      const front = buildingFront(entry.building);
      project(`building:${id}`, front.x, Math.min(entry.height, 3.3) + 0.5, front.z);
      // While the applicants are lined up, the signs stand down.
      if (mode !== "walk") labels[labels.length - 1].visible = false;
    }
    // The player's own cottage on the plot, once Ministry Permits has given it to them: a sign like a business's.
    if (ownHome) {
      project("building:plot", plot.door.x, Math.min(plot.height, 3.3) + 0.5, plot.door.z);
      if (mode !== "walk") labels[labels.length - 1].visible = false;
    }
    lineup.tags(project);
    // The speech bubble over whoever is talking.
    if (talking) {
      if (talking.figure) {
        const at = talking.figure.root.position;
        project("talk", at.x, 2.25, at.z);
      } else project("talk", talking.home.x, talking.home.height + 0.4, talking.home.z);
      if (mode !== "walk") labels[labels.length - 1].visible = false;
    }
    emit("labels", labels);
  }

  // ---------------------------------------------------------------------------------------------
  // Input: a tap is "go there"
  // ---------------------------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHit = new THREE.Vector3();

  function tapAt(clientX, clientY) {
    // Photo mode holds the citizen where they are (holdWalk): a tap frames nothing and walks nowhere.
    if (walkHeld) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);

    if (mode === "choose") {
      // Whichever applicant the tap is nearest, measured across the screen.
      const best = lineup.pick(camera, rect, clientX, clientY);
      if (best >= 0) emit("applicant", best);
      return;
    }

    // A tap on something a layer placed: the layer hears it. While a layer frames the view, a tap does nothing else.
    const thing = placedScene.pick(raycaster);
    if (thing) {
      emit("placed", thing.id, thing.source);
      return;
    }
    if (cam.framing()) return;

    // A tap on a townsperson: they say something (and the citizen stays where they are).
    const person = personAt(clientX, clientY, rect);
    if (person) {
      // Someone standing for a placed thing is tapped as that thing (a judge at the show's table opens the programme,
      // as the stand-in figure does where the town has not got them out).
      const post = posts.get(person.key);
      if (post) {
        const [source, ...rest] = post.split(":");
        emit("placed", rest.join(":"), source);
        return;
      }
      startTalk(person);
      return;
    }

    // A tap on a building is "go to its door".
    const slots = [...buildingSlots.values()].map((entry) => entry.slot);
    const hits = raycaster.intersectObjects(slots, true);
    if (hits.length) {
      let node = hits[0].object;
      while (node && !node.userData.buildingId) node = node.parent;
      if (node) {
        // The screen hears which building, so its sign can show its name on the way (owner, 2026-11-29: on a phone
        // the signs are icons until a building is tapped).
        emit("heading", node.userData.buildingId);
        walkToBuilding(node.userData.buildingId);
        return;
      }
    }
    // A tap on the plot behind the golf ball: walk up its garden path.
    if (raycaster.ray.intersectBox(plot.box, boxHit)) {
      emit("heading", "plot");
      walkToBuilding("plot");
      return;
    }
    // A tap on a home round the Big Loop: whoever lives there answers.
    const household = householdAt();
    if (household) {
      startTalk(household);
      return;
    }
    if (!raycaster.ray.intersectPlane(groundPlane, groundHit)) return;
    const target = resolveTap({ x: groundHit.x, z: groundHit.z }, obstacles);
    tapMark.position.set(target.x, 0.02, target.z);
    tapMark.material.opacity = 0.6;
    tapMark.visible = true;
    tapFade = 0.7;
    walkTo(target);
  }

  // A press that barely moves is a tap; a drag turns, a pinch or the wheel zooms; W A S D or the arrows,
  // held, walk the citizen (steerCitizen); Q and E turn, + and - zoom, 0 or Home recentre (src/game/walk-input.js). The building signs are
  // real buttons.
  const input = createWalkInput({
    canvas,
    cam,
    emit,
    isPaused: () => paused,
    isActive: () => mode === "walk",
    onTap: tapAt,
    onAct: () => (walkHeld ? undefined : actAhead()),
    // The thumbstick, at street level and through the citizen's eyes (overhead, a tap is the way to walk).
    stickHere: () => mode === "walk" && cam.kind() !== "overhead" && !cam.framing() && !walkHeld,
  });

  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(container);
  else window.addEventListener("resize", resize);

  // Merging what never moves: see town/merge.js.
  const merger = createMerger({ scene, tickers, coarsePointer, disposeTree, isDisposed: () => disposed, buildingSlots, propSlots });
  const mergeStatic = merger.mergeStatic;
  function whenSettled() {
    if (disposed) return;
    mergeStatic();
    startOutskirts();
    openCrowd();
  }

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
    noteAhead(dt);
    if (!paused) {
      elapsed += dt;
      updateCitizen(dt);
      reachSpot();
      reachTalk();
      if (citizen) citizen.update(dt);
      showOwnFigure();
      follower.update(dt, { x: position.x, z: position.z, facing, visible: Boolean(citizen && citizen.root.visible) && mode === "walk" && !hiddenForPhoto, beside: Boolean(seated) });
      placedScene.update(dt, elapsed, position);
      updatePeople(dt);
      if (talking && !talking.figure) {
        talking.talk -= dt;
        if (talking.talk <= 0) {
          talking = null;
          emit("talk", null);
        }
      }
      updateBall(dt);
      statueSheet.update(dt);
      updateCue();
      lineup.update(dt);
      for (const tick of tickers) tick(elapsed, dt);
      // Rain and snow fall round where the camera is looking; bubbles rise from the fountain and leaves go
      // round the Big Loop, so those stay over the middle of town.
      if (weatherFx) weatherFx.update(dt, weatherLook.fall ? { x: position.x, z: position.z } : { x: 0, z: 0 });
      if (tapMark.visible) {
        tapFade -= dt;
        tapMark.material.opacity = Math.max(0, tapFade / 0.7) * 0.6;
        if (tapFade <= 0) tapMark.visible = false;
      }
    }
    updateCamera(dt);
    updateLabels();
    // While choosing, the paper wash lies between the square and the applicants (src/game/lineup.js).
    if (!(mode === "choose" && lineup.render(renderer, scene, camera))) renderer.render(scene, camera);
  }

  resize();
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
  emit("assets", { ...assetProgress });

  return {
    canvas,
    three: { scene, camera, renderer },
    setCitizen,
    showApplicants,
    selectApplicant,
    featureApplicant,
    // The paper wash over the square behind the applicants while choosing (0 to 1).
    setChooserScrim: (opacity) => lineup.setWash(opacity),
    endChoosing,
    walkTo,
    walkToBuilding,
    arriveAt,
    // The player's statue: { citizen: spec, stars } to put it up, null to take it down.
    setStatue,
    // Today's golden ball: { id, x, z } (townBallSpot) to put it out, or null when it has been found.
    setBall,
    // Whether the plot behind the golf ball is the player's own cottage (its "To let" board comes down).
    setOwnHome,
    setCue,
    // Walk to the trail beside it.
    walkToBall() {
      if (goldSpot && mode === "walk") walkTo(townBallStep(goldSpot));
    },
    // Walk to where a townsperson is now ("resident:flat-post-2"): the Gazette's "find them on the Big Loop".
    // They keep walking, so this heads for where they were; they are never far.
    walkToPerson(key) {
      const entry = people.find((p) => p.key === key);
      if (entry && mode === "walk") walkTo({ x: entry.figure.root.position.x, z: entry.figure.root.position.z });
    },
    // Swing the view back to the starting one: from the south, at the usual distance.
    recenterCamera,
    // The player's view of the square: "overhead", "street" or "eye" (town/camera.js TOWN_VIEWS).
    setView(next) {
      cam.setView(next);
      showOwnFigure();
    },
    // Turn (radians) or zoom (a factor) the view, as a drag or a pinch would.
    turnCamera: (radians) => turnView(Number(radians) || 0),
    zoomCamera: (factor) => zoomView(Number(factor) || 1),
    // Make a townsperson say their line, by key ("keeper:records", "walker:hiker", "home:home-west").
    talkTo(key) {
      const entry = people.find((p) => p.key === key) || households.find((h) => h.key === key);
      if (entry && mode === "walk") startTalk(entry);
    },
    // How low the citizen sits in the view while walking at street level, as a fraction of its height (src/routes/town.jsx
    // asks for a little on a phone; src/game/town/camera.js, updateLead). Drawing only.
    setLead: (fraction) => cam.setLead(fraction),
    // How much of the view the chooser's title and panel cover, in pixels.
    // On a computer the panel sits at the lower left instead (`left`, its right edge), and they are framed beside it.
    setChooserInsets({ top = 0, bottom = 0, left = 0 } = {}) {
      const nextTop = Math.max(0, Number(top) || 0);
      const nextBottom = Math.max(0, Number(bottom) || 0);
      const nextLeft = Math.max(0, Number(left) || 0);
      if (cam.setChooserInsets(nextTop, nextBottom, nextLeft) && mode === "choose") cam.snap();
    },
    setPaused(value) {
      paused = Boolean(value);
      if (paused) input.reset();
    },
    // A layer's errands (Ministry Permits milestone 5, step 0). Spots are Puttington's story places
    // (PUTTINGTON_SPOTS in src/lib/story-places.js).
    // The things layers have placed in town (src/lib/placed.js, `place: "puttington"`); a tap on one is "placed".
    // A placed thing may clear town pieces away while it stands (`clears`: ids of the village's `aside` pieces).
    // Someone a placed thing `stands` for, out in town in person, is brought to it and its figure hidden (the car
    // show's judges at their table, owner 2026-11-23).
    setPlaced: (list) => {
      const entries = Array.isArray(list) ? list : [];
      // Who is out in person first, so a stand-in for them is never built (placed-scene waits while it is hidden).
      posts.clear();
      for (const entry of entries) if (entry?.stands && people.some((p) => p.key === entry.stands)) posts.set(entry.stands, `${entry.source}:${entry.id}`);
      placedScene.setHidden([...posts.values()]);
      placedScene.set(entries);
      const cleared = new Set(entries.flatMap((entry) => (Array.isArray(entry?.clears) ? entry.clears : [])));
      for (const { prop, slot } of propSlots) if (prop.aside) slot.visible = !cleared.has(prop.id);
    },
    // Where a spot is: { x, z, face, look }, or null.
    whereIs: (spotId, nudge = 0) => townSpotPoint(spotId, nudge) || personPoint(spotId),
    // Walk to a spot; "reached" with its id on arrival. False when there is no such spot.
    walkToSpot: (spotId, options) => walkToSpot(spotId, options),
    // Walk to a spot and sit down there, facing it; the next walk stands the citizen up.
    sitAt: (spotId, options = {}) => walkToSpot(spotId, { ...options, sit: true }),
    // A seated citizen stands up where they are to hold something up (a fish for its photograph), and sits back
    // down after (false). Nothing while not seated.
    holdUp(on) {
      if (!seated || !citizen) return false;
      citizen.act(on ? null : "Sitting");
      return true;
    },
    // Turn the camera for a layer: "bank" (low over the water from the spot, for fishing), "catch" (from over the water
    // at the citizen holding up a catch), "photo" (a free framing round it, turned and zoomed by the player), or null
    // for the usual view.
    frameSpot(spotId, kind, { lift = false, close = false } = {}) {
      const at = kind ? townSpotPoint(spotId) || personPoint(spotId) : null;
      if (!at) {
        cam.setFrame(null);
        return false;
      }
      if (kind === "bank" || kind === "catch") cam.setFrame({ kind, from: { x: at.x, z: at.z }, look: at.look, lift, close });
      else {
        // Back far enough for all of it: a spot's subject by its ground and height, a person at their own size.
        const subject = townSpotSubject(spotId);
        cam.setFrame({ kind, around: at.look, r: subject ? Math.max(subject.r, subject.r * 1.2 + 1) : 0.7 });
      }
      return Boolean(cam.framing());
    },
    // The picture as it is now (a JPEG Blob, or null), for src/lib/postcard.js.
    capture: (aspect, options) => capturePicture({ renderer, scene, camera, canvas }, aspect, options),
    // Where a point is on screen, in the view's pixels: { x, y, visible }.
    screenOf(x, z, y = 1) {
      projected.set(x, y, z).project(camera);
      const { width, height } = cam.size();
      return { x: (projected.x * 0.5 + 0.5) * width, y: (-projected.y * 0.5 + 0.5) * height, visible: projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1 };
    },
    // A placed thing's box on screen ("source:id" or its id), or a spot's subject's: { x, y, width, height, inView }.
    boundsOf(id) {
      const { width, height } = cam.size();
      const own = placedScene.boundsOf(id, camera, width, height);
      if (own) return own;
      const subject = townSpotSubject(id);
      return subject ? subjectBounds(subject, width, height) : personBounds(id, width, height);
    },
    // A conversation (Ministry Permits milestone 6): walk up to a townsperson by key and take the two-shot;
    // "reached" with `talk:<key>` once there. Called again for the same person, it changes the shot ("two" or
    // "reverse"; calm mode keeps "two"). False when there is no such person or the citizen cannot walk.
    talkWith: (key, options) => talkWith(key, options),
    // The conversation is over: the person picks up their day, the camera goes back to the walk view as it was.
    endTalk: () => endTalkNow(),
    getState: () => ({
      mode,
      citizen: citizen ? { id: citizen.spec.id, upgraded: citizen.upgraded, x: position.x, z: position.z } : null,
      moving,
      pendingBuilding,
      routeLegs: route.length,
      applicants: lineup.state().map(({ id, upgraded }) => ({ id, upgraded })),
      selected: lineup.selected,
      people: people.map((entry) => ({ key: entry.key, upgraded: entry.figure.upgraded, x: entry.figure.root.position.x, z: entry.figure.root.position.z })),
      talking: talking ? talking.key : null,
      ball: goldSpot ? { ...goldSpot } : null,
      camera: { yaw: wrapAngle(view.goalYaw), zoom: view.goalZoom, tilt: view.goalTilt, away: view.away },
      assets: { ...assetProgress },
      assetIds: townAssetIds().length,
      renderer: "three.js r" + THREE.REVISION,
      drawCalls: renderer.info.render.calls,
      merged: merger.count(),
      triangles: renderer.info.render.triangles,
      placed: placedScene.state(),
      seated,
      frame: cam.framing()?.kind || null,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(crowdTimer);
      for (const id of crowdTimers) clearTimeout(id);
      crowdTimers.clear();
      crowdQueue.length = 0;
      models.dispose();
      statueSheet.dispose();
      placedScene.dispose();
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", resize);
      input.dispose();
      if (citizen) citizen.gone = true;
      for (const figure of lineup.figures()) figure.gone = true;
      for (const entry of people) entry.figure.gone = true;
      // The lineup's own: its figures, ring and the paper wash's scene, which is not in the town's (review of
      // 2026-11-28, finding 5).
      lineup.dispose();
      disposeTree(scene);
      skyTexture.dispose();
      weatherFx?.dispose();
      display.release();
      follower.dispose();
    },
    // A companion at the citizen's heels (an optional layer's, Ministry Permits step 3.5): drawing only; null for none.
    setFollower: (spec) => follower.set(spec),
    // The cinematic moments (docs/cinema.md). A shot over the camera: { to, via, from, seconds, hold, ease, calm }, poses
    // as src/game/camera-shot.js says; settles true when it ends. stopShot(true) jumps to its end (a skip).
    playShot: (spec) => cam.playShot(spec),
    stopShot: (toEnd = false) => Boolean(cam.stopShot(toEnd)),
    // Where the camera is now: { eye, look }, for a shot that starts or ends from somewhere it chose.
    cameraPose: () => ({ eye: { x: camera.position.x, y: camera.position.y, z: camera.position.z }, look: cameraLookPoint() }),
    // Photo mode holds the citizen where they stand (true): taps, keys and the stick walk nobody, while a drag, a pinch
    // or the wheel still turn and zoom the view. False lets them walk again.
    holdWalk(on) {
      walkHeld = Boolean(on);
      if (walkHeld) {
        route = [];
        pendingBuilding = null;
        pendingSpot = null;
      }
    },
    // Photo mode's "Hide me": the citizen and their companion out of the picture (true), or back (false).
    hideCitizen(on) {
      hiddenForPhoto = Boolean(on);
      showOwnFigure();
    },
    // The statue's unveiling (docs/cinema.md, moment 11): a sheet over it (true) until unveilStatue() pulls it away.
    setStatueSheet: (on) => statueSheet.set(Boolean(on)),
    unveilStatue: (calm = false) => statueSheet.unveil(calm),
    // Walkers gather at a point for a moment (the statue's unveiling): { x, z, count, seconds }. The nearest `count`
    // walkers leave their errand, stand round it facing in, and pick up their day after `seconds`.
    gatherWalkers: (spec) => gatherWalkers(spec),
    // Sends everyone gathered back to their day at once (a skip); returns how many.
    releaseWalkers: () => releaseWalkers(),
  };
}