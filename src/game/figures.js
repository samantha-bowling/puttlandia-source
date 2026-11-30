// Citizens as they walk about a scene: an understudy at first, a Polyfork humanoid once its model AND
// Polyfork's animation clips have both arrived (a model without clips would slide about in a T-pose). Shared by
// Puttington (src/game/town.js) and the walkable districts (src/game/district.js). three.js is injected, never
// imported (cdn.js says why).
import { citizenParams, standInLook } from "@/game/citizens";
import { loadAssetModule, loadHelperModule, spawnAsset } from "./polyfork";
import { upgradeWear, wearPiece } from "./wear";

const TAU = Math.PI * 2;

// `kit` is the scene's kit ({ standard, mesh, disposeTree }); `palette` needs `ink` and `cream`; `fitModel`
// from src/game/fit-model.js; `emit` the engine's event callback; `isDisposed()` whether the scene has gone.
// `clips`: Polyfork clips beyond Idle, Walk and Run to load for every figure (the garden's "Sitting", "Planting"...),
// played with `figure.act(name)`; none by default, as in the town and the districts.
// Polyfork's clips helper loads only the clips it is asked for: a list replaces its Idle, Walk and Run, it does not add
// to them. Asked for just the extras, a figure has no Idle and plays the first extra instead (2026-11-17: the citizen
// sat in the air in the garden, and in town with Ministry Permits on). So the three always come first.
export const LOCOMOTION = ["Idle", "Walk", "Run"];
export function withLocomotion(extra) {
  if (!Array.isArray(extra) || !extra.length) return null;
  return [...new Set([...LOCOMOTION, ...extra])];
}

export function createFigures({ THREE, kit, palette, reducedMotion, fitModel, emit, isDisposed, clips: extraClips = null }) {
  const { standard, mesh, disposeTree } = kit;

  function figureStandIn(look) {
    const H = look.height;
    const g = new THREE.Group();
    const trousers = standard(look.trousers);
    const shirt = standard(look.shirt);
    const skin = standard(look.skin, { flatShading: false });
    const limb = (material, w, length, d) => {
      const pivot = new THREE.Group();
      const part = mesh(new THREE.BoxGeometry(w, length, d), material);
      part.position.y = -length / 2;
      pivot.add(part);
      return pivot;
    };
    const legL = limb(trousers, 0.17, H * 0.46, 0.2);
    const legR = limb(trousers, 0.17, H * 0.46, 0.2);
    legL.position.set(-0.11, H * 0.46, 0);
    legR.position.set(0.11, H * 0.46, 0);
    const torso = mesh(new THREE.BoxGeometry(0.46, H * 0.34, 0.27), shirt);
    torso.position.y = H * 0.63;
    const armL = limb(shirt, 0.12, H * 0.3, 0.14);
    const armR = limb(shirt, 0.12, H * 0.3, 0.14);
    armL.position.set(-0.3, H * 0.78, 0);
    armR.position.set(0.3, H * 0.78, 0);
    const head = mesh(new THREE.SphereGeometry(0.17, 14, 10), skin);
    head.position.y = H * 0.9;
    g.add(legL, legR, torso, armL, armR, head);

    const hat = standard(look.hat);
    const dome = (radius, material) => mesh(new THREE.SphereGeometry(radius, 12, 8, 0, TAU, 0, Math.PI / 2), material);
    if (look.headwear === "cap") {
      const crown = dome(0.185, hat);
      crown.position.y = H * 0.91;
      const peak = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.16), hat);
      peak.position.set(0, H * 0.925, 0.2);
      g.add(crown, peak);
    } else if (look.headwear === "bob") {
      const hair = dome(0.195, standard(palette.ink));
      hair.position.set(0, H * 0.905, -0.015);
      g.add(hair);
    } else if (look.headwear === "beanie") {
      const crown = dome(0.19, hat);
      crown.position.y = H * 0.915;
      const bobble = mesh(new THREE.SphereGeometry(0.055, 8, 6), standard(palette.cream));
      bobble.position.y = H * 0.915 + 0.2;
      g.add(crown, bobble);
    } else if (look.headwear === "brim") {
      const brim = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 16), hat);
      brim.position.y = H * 0.94;
      const crown = dome(0.16, hat);
      crown.position.y = H * 0.94;
      g.add(brim, crown);
    }
    return { group: g, legL, legR, armL, armR };
  }

  // `spec`: { id (the Polyfork body), params (knobs on top of the body's own), look (their understudy, instead
  // of the one dealt from the id), delay (ms before the model is asked for), clips (extra clips for this figure
  // alone, instead of the scene's: the citizen's "Sitting" when a layer may sit them down), wear (names from
  // src/game/wear.js, drawn over the body: the satchel) }.
  function makeFigure(spec) {
    const root = new THREE.Group();
    const stand = figureStandIn(spec.look || standInLook(spec.id));
    root.add(stand.group);
    const figure = { spec, root, stand, speed: 0, phase: 0, anim: null, upgraded: false, gone: false, acting: null };
    // What they wear over the body (src/game/wear.js): on the root, so it stays through the model's arrival.
    const worn = new Map();
    const height = (spec.look || standInLook(spec.id)).height;
    figure.setWear = (list) => {
      const want = new Set(Array.isArray(list) ? list : []);
      for (const [name, group] of worn) {
        if (want.has(name)) continue;
        root.remove(group);
        disposeTree(group, { withMaterials: false });
        worn.delete(name);
      }
      for (const name of want) {
        if (worn.has(name)) continue;
        const group = wearPiece(THREE, kit, name, height);
        if (!group) continue;
        root.add(group);
        worn.set(name, group);
        upgradeWear(THREE, group, name, height, { load: loadAssetModule, spawn: spawnAsset, fit: fitModel, gone: () => figure.gone || isDisposed() || worn.get(name) !== group });
      }
    };
    figure.setWear(spec.wear);
    // Play one of the extra clips (or null to go back to walking and standing).
    figure.act = (name) => {
      figure.acting = name || null;
      if (figure.anim && figure.acting && typeof figure.anim.play === "function") {
        try {
          figure.anim.play(figure.acting);
        } catch {
          figure.acting = null;
        }
      }
    };

    figure.update = (dt) => {
      if (figure.anim) {
        try {
          if (!figure.acting && typeof figure.anim.locomotion === "function") figure.anim.locomotion(figure.speed);
          figure.anim.update(dt);
        } catch (err) {
          console.warn("[puttlandia] Citizen animation stopped.", err);
          figure.anim = null;
        }
        return;
      }
      if (figure.upgraded) return;
      // Sitting (a bench, a bank) without the clip: the understudy's legs out in front, lower down.
      if (figure.acting === "Sitting") {
        stand.legL.rotation.x = -1.45;
        stand.legR.rotation.x = -1.45;
        stand.armL.rotation.x = -0.35;
        stand.armR.rotation.x = -0.35;
        stand.group.position.y = -0.36;
        return;
      }
      // The understudy's walk: legs and arms swing, with a small bounce.
      const moving = figure.speed > 0.05;
      if (moving) figure.phase += dt * 9;
      const swing = moving && !reducedMotion ? Math.sin(figure.phase) * 0.62 : 0;
      stand.legL.rotation.x = swing;
      stand.legR.rotation.x = -swing;
      stand.armL.rotation.x = -swing * 0.8;
      stand.armR.rotation.x = swing * 0.8;
      stand.group.position.y = moving && !reducedMotion ? Math.abs(Math.sin(figure.phase)) * 0.045 : 0;
    };

    figure.dispose = () => {
      figure.gone = true;
      figure.anim = null;
      if (root.parent) root.parent.remove(root);
      disposeTree(root, { withMaterials: figure.upgraded });
    };

    const fetchModel = () => Promise.all([loadAssetModule(spec.id), loadHelperModule("clips.mjs")]);
    // Fetches and builds the real figure; settles once it is in (or has failed), so a scene's queue can start the next.
    const load = () =>
      fetchModel()
        .then(async ([mod, clips]) => {
          if (figure.gone || isDisposed() || !mod || !clips || typeof clips.animate !== "function") return;
          const model = spawnAsset(mod, { ...citizenParams(spec.id), ...spec.params });
          if (!model) return;
          const wanted = withLocomotion(spec.clips || extraClips);
          const anim = await (wanted ? clips.animate(model, { clips: wanted }) : clips.animate(model));
          if (figure.gone || isDisposed() || !anim || typeof anim.update !== "function") {
            disposeTree(model);
            return;
          }
          const holder = fitModel(model, { person: true });
          root.remove(stand.group);
          disposeTree(stand.group, { withMaterials: false });
          root.add(holder);
          figure.anim = anim;
          figure.upgraded = true;
          if (figure.acting) figure.act(figure.acting);
          emit("citizen", { id: spec.id, upgraded: true });
        })
        .catch((err) => console.warn(`[puttlandia] Citizen "${spec.id}" keeps its stand-in.`, err));
    // `queue(load, figure)`: the scene decides when (Puttington's townsfolk wait for the square, then come nearest
    // first; town.js crowd). `delay`: after that many milliseconds. Otherwise at once.
    if (typeof spec.queue === "function") spec.queue(load, figure);
    else if (spec.delay) setTimeout(() => (figure.gone || isDisposed() ? null : load()), spec.delay);
    else load();

    return figure;
  }

  return { figureStandIn, makeFigure };
}