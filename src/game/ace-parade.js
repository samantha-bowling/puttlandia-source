// The hole-in-one parade, in three.js: citizens spring up from behind the walls and cheer, and the player's
// own citizen stands beside the cup. The when and where are src/lib/ace.js; this file only draws them.
//
// Under the same rules as every engine here: three.js is injected, Polyfork models are linked from the CDN.
// The crowd is drawn ONLY from citizens whose models are already on this page (the key art and Puttington
// load plenty), so an ace never waits on the network; with none in hand, garden gnomes stand in. Never a
// grey placeholder: someone either turns up properly or not at all.
//
// Polyfork's free clips are Idle, Walk and Run, so there is no clap or cheer clip: the arms are posed on top
// of Idle by src/game/pose.js.
import { CITIZEN_POOL, citizenParams } from "@/game/citizens";
import { ACE_TIMING, crowdSize, crowdSpots, pickCrowd, playerSpot } from "@/lib/ace";
import { assetModuleReady, helperModuleReady, loadAssetModule, loadHelperModule, spawnAsset } from "./polyfork";
import { findArms, poseArms } from "./pose";
import { upgradeWear, wearPiece } from "./wear";
import { courseOf, hasPads, padAt } from "./course";
import { headFitFor, neckFitFor, readJoints } from "./companion-rig";
import { cleanWorn, createWear } from "./companion-wear";
import { surfaceOf } from "./hole/shaped";

const GNOME = { asset: "frontyard-gnome-997876", height: 1.6, params: { plinth: false } };
const RISE_SECONDS = 0.45;
// How many different citizens the warm-up fetches when the page has too few, and how long it waits for them.
const CROWD_FETCH = 6;
const CROWD_FETCH_MS = 6000;

const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) * (t - 1) * (t - 1) + c1 * (t - 1) * (t - 1);
};

// --- The parade ----------------------------------------------------------------------------------------

export function createAceParade({ THREE, scene, fitModel, disposeTree, hole, reducedMotion, lowEnd, wide, isFree, groundAt, citizen, citizenHeight = 2.35, companion = () => null, wear = () => [] }) {
  // Materials for what the citizen wears: their own, freed with the parade (no scene kit here).
  const wearKit = {
    standard: (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true }),
    mesh: (geometry, material) => {
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = true;
      return m;
    },
  };
  // The turf's height under a point (a shaped hole's raised greens; 0 on a plain lane), and whether a point is on the
  // turf at all (2026-11-30: the citizen and their companion stood at 0, sunk into raised greens).
  const turfAt = surfaceOf(hole);
  const shaped = hasPads(hole) ? courseOf(hole) : null;
  const onCourse = (x, z) => !shaped || Boolean(padAt(shaped, x, z));
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  let figures = [];
  let prepared = false;
  let disposed = false;
  let kind = null; // "full" | "short" while the parade is on
  let clock = -1;
  let still = false;

  function makeFigure({ id, spot, onTurf, isPlayer, index }) {
    const holder = new THREE.Group();
    const y = onTurf ? turfAt(spot.x, spot.z) : groundAt(spot.x, spot.z);
    holder.position.set(spot.x, y, spot.z);
    holder.rotation.y = spot.ry;
    holder.visible = false;
    root.add(holder);
    const figure = {
      id,
      spot,
      holder,
      base: y,
      isPlayer,
      index,
      delay: spot.delay || 0,
      style: isPlayer ? "cheer" : index % 3 === 1 ? "clap" : "cheer",
      phase: index * 0.9,
      model: null,
      anim: null,
      arms: [],
      height: citizenHeight,
      gone: false,
      upAt: -1,
      t: 0,
    };
    figures.push(figure);
    return figure;
  }

  function loadCitizen(figure) {
    return Promise.all([loadAssetModule(figure.id), loadHelperModule("clips.mjs")])
      .then(async ([mod, clips]) => {
        if (figure.gone || disposed || !mod) return;
        const model = spawnAsset(mod, citizenParams(figure.id));
        if (!model) return;
        let anim = null;
        if (clips && typeof clips.animate === "function") {
          try {
            anim = await clips.animate(model);
          } catch {
            anim = null;
          }
        }
        if (figure.gone || disposed) {
          disposeTree(model);
          return;
        }
        // Without its clips a humanoid stands in its bind pose; the arm pose below still turns that into a cheer.
        const fitted = fitModel(model, { height: figure.height });
        figure.holder.add(fitted);
        // The player's own citizen in what they wear (the satchel): drawn at a person's height, scaled to theirs.
        if (figure.isPlayer) {
          let names = [];
          try {
            names = wear() || [];
          } catch {
            names = [];
          }
          for (const name of names) {
            const piece = wearPiece(THREE, wearKit, name, 1.72);
            if (!piece) continue;
            piece.scale.setScalar(figure.height / 1.72);
            figure.holder.add(piece);
            upgradeWear(THREE, piece, name, 1.72, { load: loadAssetModule, spawn: spawnAsset, fit: fitModel, gone: () => figure.gone || disposed });
          }
        }
        figure.model = model;
        figure.anim = anim && typeof anim.update === "function" ? anim : null;
        if (figure.anim && typeof figure.anim.locomotion === "function") figure.anim.locomotion(0);
        figure.arms = findArms(model, THREE);
        if (figure.anim) figure.anim.update(figure.phase);
      })
      .catch((err) => console.warn(`[puttlandia] Citizen "${figure.id}" sat the ace out.`, err));
  }

  function loadGnome(figure) {
    return loadAssetModule(GNOME.asset)
      .then((mod) => {
        if (figure.gone || disposed || !mod) return;
        const model = spawnAsset(mod, GNOME.params);
        if (!model) return;
        figure.holder.add(fitModel(model, { height: GNOME.height }));
        figure.model = model;
        figure.height = GNOME.height;
      })
      .catch(() => {});
  }

  // Lines everyone up, hidden, below ground. Cheap to call more than once.
  // Lines the crowd up, hidden. `stagger`: build one figure per idle moment, so nothing stalls a frame. The engine warms
  // every hole's parade this way soon after it starts, whatever the putt will be (owner, 2026-11-16: building it at
  // the putt that was going in froze the screen for a moment, and the freeze gave the ace away). Resolves when every
  // figure is in.
  let warmed = null;
  let hurry = null; // ends the warm-up's wait for the crowd at once
  let crowdTimer = 0;
  function prepare({ stagger = false } = {}) {
    if (disposed) return warmed || Promise.resolve();
    if (prepared) {
      // An ace foreseen while the warm-up still waits on the CDN: line up now with whoever has arrived.
      if (!stagger && hurry) hurry();
      return warmed || Promise.resolve();
    }
    prepared = true;
    // Warming (stagger) comes a moment after the hole is up, long before a putt can drop, so it may fetch the crowd:
    // a hole reached straight from the map (or a fresh page) has no citizens on the page yet, and the crowd was all
    // gnomes (owner, 2026-11-22, Tumbleweed and Lunar Dairy). Seeded, a few bodies, capped in time: if the CDN is
    // slow, whoever has arrived turns out and the gnomes cover the rest, as before. A putt that is foreseen going in
    // before the warm-up (stagger false) never waits on the network.
    // The figures are lined up now (hidden), so a parade that starts early still has its places; who stands in each
    // crowd place is settled once the fetch is done.
    const { crowdFigures, ownJobs } = line();
    warmed = (stagger ? fetchCrowd() : Promise.resolve()).then(() => {
      if (disposed) return undefined;
      const jobs = [...cast(crowdFigures), ...ownJobs];
      return stagger ? runIdle(jobs) : Promise.all(jobs.map((job) => job()));
    });
    return warmed;
  }

  function readyCitizens() {
    if (!helperModuleReady("clips.mjs")) return [];
    return CITIZEN_POOL.map((entry) => entry.id).filter((id) => assetModuleReady(id));
  }

  function fetchCrowd() {
    if (readyCitizens().length >= CROWD_FETCH) return Promise.resolve();
    const want = pickCrowd(
      CITIZEN_POOL.map((entry) => entry.id),
      { exclude: citizen, count: CROWD_FETCH, seed: `${hole.seed}|fetch` }
    );
    const all = Promise.all([loadHelperModule("clips.mjs"), ...want.map((id) => loadAssetModule(id))]).catch(() => null);
    return Promise.race([
      all,
      new Promise((done) => {
        crowdTimer = setTimeout(done, CROWD_FETCH_MS);
        hurry = done;
      }),
    ]).then(() => {
      clearTimeout(crowdTimer);
      hurry = null;
    });
  }

  function line() {
    const count = crowdSize({ lowEnd, wide: typeof wide === "function" ? wide() : Boolean(wide) });
    const spots = crowdSpots({ width: hole.width, length: hole.length, cup: hole.cup, count, isFree });
    const crowdFigures = spots.map((spot, index) => makeFigure({ id: GNOME.asset, spot, onTurf: false, isPlayer: false, index }));
    const ownJobs = [];
    // The player's own citizen is loaded whether or not it is already here: it is the one that matters.
    if (citizen) {
      const spot = playerSpot({ width: hole.width, cup: hole.cup });
      const figure = makeFigure({ id: citizen, spot: { ...spot, delay: 0.25 }, onTurf: true, isPlayer: true, index: spots.length });
      ownJobs.push(() => loadCitizen(figure));
      // Their companion beside them (milestone 6, decision 16), always, whether or not it sat by the tee.
      const pet = cleanCompanion(companion?.());
      if (pet) {
        // On the citizen's far side from the cup, on the turf.
        const away = spot.x >= hole.cup.x ? 1 : -1;
        const halfW = hole.width / 2;
        // Clear of the wall by its own half-width, and of the citizen.
        const room = 0.4 + (pet.size * 1.35) / 2;
        // Beside them away from the cup; else behind them, else on the cup's side, wherever there is turf.
        const clampX = (x) => Math.max(-halfW + room, Math.min(halfW - room, x));
        const tries = [
          { x: clampX(spot.x + away * 1.25), z: spot.z + 0.35 },
          { x: clampX(spot.x), z: spot.z + 1.25 },
          { x: clampX(spot.x - away * 1.25), z: spot.z + 0.6 },
        ];
        const at = tries.find((p) => onCourse(p.x, p.z)) || tries[0];
        const side = { x: at.x, z: at.z, ry: spot.ry, delay: 0.35 };
        const animal = makeFigure({ id: pet.asset, spot: side, onTurf: true, isPlayer: false, index: spots.length + 1 });
        animal.animal = pet;
        animal.height = pet.size * 1.35;
        ownJobs.push(() => loadAnimal(animal));
      }
    }
    return { crowdFigures, ownJobs };
  }

  // Who stands in each crowd place: citizens already on the page, or with fewer than three of them the gnomes take the
  // back row and the citizens stay away.
  function cast(crowdFigures) {
    const crowd = pickCrowd(readyCitizens(), { exclude: citizen, count: crowdFigures.length, seed: hole.seed });
    const jobs = [];
    crowdFigures.forEach((figure, index) => {
      const id = crowd[index] || null;
      if (id && crowd.length >= 3) {
        figure.id = id;
        jobs.push(() => loadCitizen(figure));
      } else if (index < 5) jobs.push(() => loadGnome(figure));
      else figure.gone = true;
    });
    return jobs;
  }

  // One job per idle moment (or per tick, where the browser has no idle callback), each waiting for the last.
  function runIdle(jobs) {
    const idle = (fn) => (typeof window !== "undefined" && window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 500 }) : setTimeout(fn, 16));
    return jobs.reduce((before, job) => before.then(() => new Promise((done) => idle(() => (disposed ? done() : Promise.resolve(job()).then(done, done))))), Promise.resolve());
  }

  // Draws nothing, but has the GPU ready the crowd's materials now rather than on the frame the parade first shows.
  function compileWith(renderer, camera) {
    if (disposed || !renderer) return Promise.resolve();
    const shown = [root.visible, ...figures.map((figure) => figure.holder.visible)];
    root.visible = true;
    for (const figure of figures) figure.holder.visible = true;
    const restore = () => {
      root.visible = shown[0];
      figures.forEach((figure, i) => (figure.holder.visible = shown[i + 1]));
    };
    try {
      if (typeof renderer.compileAsync === "function") {
        const pending = renderer.compileAsync(root, camera, scene);
        restore();
        return Promise.resolve(pending).catch(() => {});
      }
      renderer.compile(root, camera, scene);
    } catch {
      // A renderer that cannot compile ahead compiles on first draw, as before.
    }
    restore();
    return Promise.resolve();
  }

  // A companion: its own model (warmed when the layer asked for it); without one it simply sits the parade out.
  function cleanCompanion(spec) {
    if (!spec || !/^[a-z0-9-]{3,80}$/.test(String(spec.asset)) || !(spec.size > 0 && spec.size <= 1.5)) return null;
    return { asset: spec.asset, params: spec.params || {}, size: spec.size, pose: spec.pose === "twirl" || spec.pose === "bow" ? spec.pose : null, worn: cleanWorn(spec.worn) };
  }
  function loadAnimal(figure) {
    return loadAssetModule(figure.animal.asset)
      .then((mod) => {
        if (figure.gone || disposed || !mod) return;
        const model = spawnAsset(mod, figure.animal.params);
        if (!model) return;
        figure.holder.add(fitModel(model, { width: figure.height }));
        // What it wears, as in the garden (2026-11-30), sized to it here.
        const asset = figure.animal.asset;
        createWear({ THREE, kit: wearKit, isDisposed: () => disposed || figure.gone }).dress({ model, joints: readJoints(THREE, model, mod), neckFit: neckFitFor(THREE, model, asset), headFit: headFitFor(THREE, model, asset), asset, size: figure.height, worn: figure.animal.worn });
        figure.model = model;
      })
      .catch(() => {});
  }

  function start(nextKind) {
    prepare();
    kind = ACE_TIMING[nextKind] ? nextKind : "short";
    clock = 0;
    still = Boolean(reducedMotion);
    root.visible = true;
    if (still) {
      for (const figure of figures) figure.upAt = 0;
    }
  }

  // Everyone up at once (a tap skips to the stamp).
  function skip() {
    for (const figure of figures) if (figure.upAt < 0) figure.upAt = clock;
  }

  function reset() {
    kind = null;
    clock = -1;
    root.visible = false;
    for (const figure of figures) {
      figure.upAt = -1;
      figure.holder.visible = false;
    }
  }

  function update(dt) {
    if (clock < 0 || !kind) return;
    clock += dt;
    const timing = ACE_TIMING[kind];
    for (const figure of figures) {
      if (figure.gone || !figure.model) continue;
      // Each springs up at the pop, a little after the one before; one that arrives late comes up when it
      // arrives, as long as the cheer is still on.
      if (figure.upAt < 0) {
        const due = timing.pop + figure.delay;
        if (clock >= due && clock < timing.done) figure.upAt = Math.max(due, clock);
        else continue;
      }
      figure.holder.visible = true;
      const since = clock - figure.upAt;
      figure.t += dt;
      if (figure.anim) {
        try {
          figure.anim.update(dt);
        } catch {
          figure.anim = null;
        }
      }
      let y = figure.base;
      if (!still) {
        const rise = Math.min(1, since / RISE_SECONDS);
        y -= (1 - easeOutBack(rise)) * figure.height * 1.15;
        if (rise >= 1) y += Math.abs(Math.sin(figure.t * 7 + figure.phase)) * (figure.isPlayer ? 0.18 : 0.26);
      }
      figure.holder.position.y = y;
      // A companion has no arms to wave: it hops (above), and at Bond 5 does its own flourish.
      if (figure.animal) {
        if (!still && figure.animal.pose === "twirl") figure.holder.rotation.y = figure.spot.ry + Math.max(0, since - 0.6) * 5;
        if (!still && figure.animal.pose === "bow") figure.holder.rotation.x = Math.max(0, Math.sin(Math.max(0, since - 0.6) * 2.4)) * 0.45;
        if (figure.model) figure.model.updateMatrixWorld(true);
        continue;
      }
      if (figure.model) figure.model.updateMatrixWorld(true);
      poseArms(THREE, figure.holder, figure.arms, figure.style, (still ? 0 : figure.t) + figure.phase, still ? 1 : Math.min(1, since / 0.3));
    }
  }

  // Spots the camera should keep in view: everyone in the parade, head and feet.
  function framePoints() {
    return figures.filter((figure) => !figure.gone).map((figure) => ({ x: figure.spot.x, y: figure.base, z: figure.spot.z, h: figure.height }));
  }

  function dispose() {
    disposed = true;
    // The warm-up's wait for the crowd ends with the hole (its timer would outlive it).
    if (hurry) hurry();
    clearTimeout(crowdTimer);
    for (const figure of figures) figure.gone = true;
    figures = [];
    scene.remove(root);
    disposeTree(root);
  }

  return {
    prepare,
    compileWith,
    start,
    skip,
    reset,
    update,
    framePoints,
    dispose,
    get active() {
      return clock >= 0 && Boolean(kind);
    },
    get kind() {
      return kind;
    },
    get clock() {
      return clock;
    },
  };
}
