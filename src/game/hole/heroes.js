// Part of the hole engine (src/game/engine.js). three.js is injected, never imported (cdn.js says why).
//
// THE HEROES, drawn (version 4; src/game/hazards.js builds what they do, src/game/hero-holes.js puts them on the
// hole). Each is the owner's own model (models/hazards/, served from /models/ as "own-<name>"), placed 1:1 at the
// hero's place and turned the way it faces. Until a model arrives, and if it never does, the hole plays and reads
// from its stand-ins: the planters, boards and pipe mouths the hazard is built from, and the bob and disc that
// hole/devices.js draws. When the model arrives those stand-ins are hidden.
//
// Every moving part follows the physics' own clock (`world.time`), so what a player sees is what the ball meets:
// the drawbridge is down exactly while the moat is crossable, the frog's jaw is open exactly while its mouth takes a
// ball, and the pendulum's bob is where the physics' bob is. Timed parts show a tell first (the portcullis lifts and
// the bridge starts down; the frog's eyelids lift).
//
// Drawing only: nothing here changes how a hole plays.
import { cyclePart, isOn, pendulumAt } from "../mechanisms";
import { hazardTag } from "../hazards";
import { loadAssetModule, spawnAsset } from "../polyfork";

export const HERO_MODELS = {
  drawbridge: "own-drawbridge-castle",
  frog: "own-big-mouth-frog",
  tunnels: "own-pick-a-tunnel",
  pendulum: "own-pendulum-gate",
  loop: "own-loop-de-loop",
  turntable: "own-turntable",
};

// How long a moving part takes to change, in seconds of the world's clock: it moves in the last stretch before the
// physics changes, so it is fully open (or shut) the moment the ball can (or cannot) pass.
const SWING = 0.4;
const DEG = Math.PI / 180;

// Which way a hero faces: its front (the model's +z) toward the tee.
const FACING = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 };

// 0 while a timed thing is off, 1 while on, easing between in the SWING seconds before it turns on (and before it
// turns off again, the other way).
function easeOn(timed, time) {
  const part = cyclePart(timed, time);
  const lead = Math.min(SWING / timed.period, timed.share / 2, (1 - timed.share) / 2);
  if (part < timed.share) {
    const left = timed.share - part;
    return left < lead ? left / lead : 1;
  }
  const left = 1 - part;
  return left < lead ? 1 - left / lead : 0;
}

export function createHeroes({ THREE, hole, world, course, surfaceAt, hazardMeshes, standIns, reducedMotion, popIn }) {
  const heroes = [];
  const same = (a, b) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.z - b.z) < 0.01;

  for (const spec of hole.hazards || []) {
    const assetId = HERO_MODELS[spec.kind];
    if (!assetId) continue;
    const entry = { spec, node: null, parts: {} };
    heroes.push(entry);
    const params = {};
    if (spec.kind === "tunnels" && spec.span) params.span = spec.span;
    if (spec.kind === "pendulum" && spec.span) params.span = spec.span;
    loadAssetModule(assetId).then((mod) => {
      if (entry.disposed || !mod) return;
      const model = spawnAsset(mod, params);
      if (!model) return;
      const holder = new THREE.Group();
      holder.add(model);
      holder.position.set(spec.x, surfaceAt(spec.x, spec.z), spec.z);
      holder.rotation.y = FACING[spec.dir] ?? 0;
      // A mirrored hole's hero is drawn mirrored (a loop's mouth and exit are not alike left and right).
      if (spec.flip) model.scale.x = -1;
      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      course.add(holder);
      entry.node = holder;
      for (const name of ["bridge", "portcullis", "jaw", "eyelids", "pendulum", "disc", "cuckoo", "cuckoo-door"]) {
        const part = model.getObjectByName(name);
        if (part) entry.parts[name] = { part, rest: part.position.clone() };
      }
      // The stand-ins it replaces: the planters and boards built for it, and a bob or disc of the same place.
      for (const object of hazardMeshes.get(hazardTag(spec)) || []) {
        object.visible = false;
        object.userData.replaced = true;
      }
      for (const [m, meshes] of standIns) {
        if (same(m, spec)) for (const object of meshes) object.visible = false;
      }
      if (popIn) popIn(holder);
    });
  }

  function update() {
    const time = world.time;
    for (const { spec, node, parts } of heroes) {
      if (!node) continue;
      if (spec.kind === "drawbridge") {
        // Down while the gate is not up.
        const up = { period: spec.period, share: 1 - spec.down, phase: spec.phase || 0 };
        const down = 1 - easeOn(up, time);
        if (parts.bridge) parts.bridge.part.rotation.x = down * 90 * DEG;
        if (parts.portcullis) parts.portcullis.part.position.y = parts.portcullis.rest.y + down * 1.3;
      } else if (spec.kind === "frog") {
        const open = { period: spec.period, share: spec.open, phase: ((spec.phase || 0) + spec.open) % 1 };
        const shut = 1 - easeOn(open, time);
        if (parts.jaw) parts.jaw.part.rotation.x = (1 - shut) * -38 * DEG;
        // The eyelids lift a second before the mouth opens, and stay up while it is open.
        const soon = isOn(open, time + 1) || isOn(open, time);
        if (parts.eyelids) parts.eyelids.part.position.y = parts.eyelids.rest.y + (soon ? -0.12 : 0);
      } else if (spec.kind === "pendulum") {
        const m = (hole.mechanisms || []).find((mech) => mech.kind === "pendulum" && same(mech, spec));
        if (m && parts.pendulum) {
          // The bob's offset from the gate's middle, along the model's own x, gives the angle it hangs at.
          const at = pendulumAt(m, time);
          const dx = at.x - m.x;
          const dz = at.z - m.z;
          const turn = node.rotation.y;
          const along = dx * Math.cos(turn) - dz * Math.sin(turn);
          parts.pendulum.part.rotation.z = (spec.flip ? -1 : 1) * Math.asin(Math.max(-1, Math.min(1, along / m.length)));
        }
      } else if (spec.kind === "turntable" && parts.disc && !reducedMotion) {
        const spin = spec.spin === -1 ? -1 : 1;
        // Inside a mirrored model a turn reads the other way round, so it is turned back.
        parts.disc.part.rotation.y = ((spec.flip ? 1 : -1) * (spin * time * 2 * Math.PI)) / spec.period;
      }
    }
  }

  function dispose() {
    for (const entry of heroes) entry.disposed = true;
  }

  return { update, dispose, heroes };
}
