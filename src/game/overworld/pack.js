// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// The marshal's drive (Ministry Permits, docs/design/m8-volume-two.md 4): the pack of rubber ducks floating down one of
// the nation's rivers, a checkered flag on the bank at the finish (the last checkpoint) and the marshal's navy pennant
// at each of the others (the owner, 2026-11-25: a checkered flag at every checkpoint read as two finishes). Drawing only: where the pack is, and where
// the checkpoints are, are the layer's (src/rpg/pastimes/story-drives.js), handed in with `set`:
//   { water: "<river id>", at: metres the pack has floated from the river's start, flags: [metres, ...],
//     waiting: true while the pack waits in an eddy }   or null for nothing drawn.
// The ducks are one Polyfork model (rubber-duck-e41831), instanced: one draw call for each of its meshes however many
// ducks; a yellow stand-in until it arrives, kept if it never does. With reduced motion they float without bobbing.
import { loadAssetModule, spawnAsset } from "../polyfork";
import { BRIDGE_MODEL, WATER, bridgeScale } from "../overworld-ground";
import { S } from "./constants";

export const PACK_DUCKS = 24;
const DUCK_ASSET = "rubber-duck-e41831";
const FLAG_ASSET = "checkered-flag-81784a";
// The size of a duck on the map (metres along its length), and how the crowd spreads along and across the water.
const DUCK_LENGTH = 1.4 * S;
const SPREAD_ALONG = 11 * S;
const FLAG_HEIGHT = 3.2 * S;
const NEAR_FINISH = 40 * S;

// A point `s` metres along a line, and the way the line runs there.
function along(points, s) {
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (walked + len >= s || i === points.length - 1) {
      const t = len ? Math.max(0, Math.min(1, (s - walked) / len)) : 0;
      return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, ux: len ? (q.x - p.x) / len : 1, uz: len ? (q.z - p.z) / len : 0, w: (p.w ?? 1) + ((q.w ?? 1) - (p.w ?? 1)) * t };
    }
    walked += len;
  }
  return { x: points[0].x, z: points[0].z, ux: 1, uz: 0, w: 1 };
}

export function createPack({ THREE, scene, standard, mesh, slotFor, reducedMotion, ground, stream, queue, isDisposed }) {
  const group = new THREE.Group();
  group.name = "marshal-pack";
  let added = false;
  let spec = null;
  let shape = null;
  let ducks = []; // InstancedMesh, each with its `local` matrix from the model's root
  let flags = new THREE.Group();
  let flagKey = "";
  let modelAsked = false;
  // Each duck's place in the crowd: how far behind the front, how far across, its own bob and heading.
  const rng = stream("marshal|pack");
  // In loose rows of four, a little jostled, so no two sit on each other: dealt freely, they piled into one heap where the
  // river narrows at the lagoon (the Volume Two read-through, 2026-11-24).
  const LANES = 4;
  const ROWS = Math.ceil(PACK_DUCKS / LANES);
  const crowd = Array.from({ length: PACK_DUCKS }, (_, i) => {
    const lane = i % LANES;
    const row = Math.floor(i / LANES);
    return {
      back: ((row + 0.5) / ROWS) * SPREAD_ALONG + (rng() - 0.5) * 0.5 * S,
      across: ((lane + 0.5) / LANES) * 2 - 1 + (rng() - 0.5) * 0.2 + (row % 2 ? 0.12 : -0.12),
      phase: rng() * 6.283,
      turn: (rng() - 0.5) * 0.9,
    };
  });

  const matrix = new THREE.Matrix4();
  const placed = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  // The stand-in: one small yellow body, instanced.
  function standIn() {
    const geometry = new THREE.SphereGeometry(DUCK_LENGTH * 0.4, 10, 8);
    const body = new THREE.InstancedMesh(geometry, standard("#FFC533"), PACK_DUCKS);
    body.userData.local = new THREE.Matrix4();
    body.castShadow = true;
    body.frustumCulled = false;
    return [body];
  }
  function replaceDucks(next) {
    for (const old of ducks) {
      group.remove(old);
      old.geometry.dispose();
      old.dispose?.();
    }
    ducks = next;
    for (const m of ducks) group.add(m);
  }
  // The model, once: every mesh in it becomes one InstancedMesh of PACK_DUCKS, sized to DUCK_LENGTH.
  function askModel() {
    if (modelAsked) return;
    modelAsked = true;
    loadAssetModule(DUCK_ASSET).then((mod) =>
      queue(() => {
        if (isDisposed() || !mod) return;
        const model = spawnAsset(mod, {});
        if (!model) return;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const k = DUCK_LENGTH / Math.max(size.x, size.z, 1e-4);
        const root = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(0, -box.min.y, 0));
        model.updateMatrixWorld(true);
        const next = [];
        model.traverse((node) => {
          if (!node.isMesh || node.isSkinnedMesh) return;
          const instanced = new THREE.InstancedMesh(node.geometry.clone(), node.material, PACK_DUCKS);
          instanced.userData.local = root.clone().multiply(node.matrixWorld);
          instanced.castShadow = true;
          instanced.frustumCulled = false;
          next.push(instanced);
        });
        if (next.length) replaceDucks(next);
      })
    );
  }

  function buildFlags(list) {
    for (const child of [...flags.children]) {
      flags.remove(child);
      if (child.userData.pennant) child.traverse((node) => node.geometry?.dispose?.());
    }
    if (!shape) return;
    const half = shape.half || 3.5 * S;
    const last = Math.max(...list);
    for (const s of list) {
      const at = along(shape.points, s);
      // On the bank, a step out from the water's edge (the left bank going downstream): from the first dry ground,
      // since the drawn water runs out past the line's half (and wide into the lagoon at the finish).
      let edge = half * at.w;
      const lie = ground();
      if (typeof lie.heightAt === "function") {
        for (let d = edge; d <= edge * 4 + 20 * S; d += 0.25 * S) {
          if (lie.heightAt(at.x - at.uz * d, at.z + at.ux * d) > WATER + 0.3) {
            edge = d;
            break;
          }
        }
      }
      const out = edge + 2.5 * S;
      const x = at.x - at.uz * out;
      const z = at.z + at.ux * out;
      // A checkpoint just short of the finish (the last bridge by the lagoon) has no pennant of its own: beside the
      // finish's flag it read as a second flag there (the owner, 2026-11-25).
      if (s !== last && last - s < NEAR_FINISH) continue;
      if (s !== last) {
        // The marshal's pennant: a navy pole and a cream pennant, never the finish's chequers.
        const pennant = new THREE.Group();
        pennant.userData.pennant = true;
        const pole = mesh(new THREE.CylinderGeometry(0.06 * S, 0.06 * S, FLAG_HEIGHT * 0.8, 6), standard("#1F1B4D"));
        pole.position.y = FLAG_HEIGHT * 0.4;
        pennant.add(pole);
        const shapeOf = new THREE.Shape();
        shapeOf.moveTo(0, 0);
        shapeOf.lineTo(1.1 * S, -0.3 * S);
        shapeOf.lineTo(0, -0.6 * S);
        shapeOf.lineTo(0, 0);
        const cloth = mesh(new THREE.ExtrudeGeometry(shapeOf, { depth: 0.04 * S, bevelEnabled: false }), standard("#FFFDF6"));
        cloth.position.set(0, FLAG_HEIGHT * 0.8, 0);
        cloth.rotation.y = -Math.PI / 2;
        pennant.add(cloth);
        pennant.position.set(x, Math.max(WATER, ground().heightAt?.(x, z) ?? 0), z);
        pennant.rotation.y = Math.atan2(at.ux, at.uz);
        flags.add(pennant);
        continue;
      }
      const pole = new THREE.Group();
      pole.add(mesh(new THREE.CylinderGeometry(0.08 * S, 0.08 * S, FLAG_HEIGHT, 6), standard("#1F1B4D")));
      pole.children[0].position.y = FLAG_HEIGHT / 2;
      const cloth = mesh(new THREE.BoxGeometry(0.05 * S, 0.8 * S, 1.2 * S), standard("#FFFDF6"));
      cloth.position.set(0, FLAG_HEIGHT - 0.45 * S, 0.6 * S);
      pole.add(cloth);
      const slot = slotFor(pole, FLAG_ASSET, { height: FLAG_HEIGHT }, null, { count: false });
      const y = Math.max(WATER, ground().heightAt?.(x, z) ?? 0);
      slot.position.set(x, y, z);
      slot.rotation.y = Math.atan2(at.ux, at.uz);
      flags.add(slot);
    }
  }

  function set(next) {
    if (!next) {
      spec = null;
      group.visible = false;
      return;
    }
    const water = (ground().waters?.shapes || []).find((w) => w.id === next.water && w.kind === "river");
    if (!water) {
      spec = null;
      group.visible = false;
      return;
    }
    if (!added) {
      scene.add(group);
      group.add(flags);
      replaceDucks(standIn());
      added = true;
    }
    shape = water;
    spec = { water: next.water, at: Math.max(0, Number(next.at) || 0), waiting: Boolean(next.waiting) };
    const key = `${next.water}|${(next.flags || []).map((s) => Math.round(s)).join(",")}`;
    if (key !== flagKey) {
      flagKey = key;
      buildFlags((next.flags || []).filter(Number.isFinite));
    }
    group.visible = true;
    askModel();
  }

  // Under a bridge: its deck stands barely a duck's height over the water, so a duck going under it would show
  // through the road (the owner, 2026-11-25: "the ducks in the race look to clip the bridge"). It ducks down as it
  // reaches the deck's edge and comes up again past the far side. 1 clear of every bridge, 0 under the deck.
  const EASE = 1.2 * S;
  function clearOfBridges(x, z) {
    let least = 1;
    for (const bridge of ground().waters?.bridges || []) {
      if (bridge.water !== spec.water) continue;
      const scale = bridgeScale(bridge.span);
      const ux = Math.sin(bridge.yaw);
      const uz = Math.cos(bridge.yaw);
      const dx = x - bridge.x;
      const dz = z - bridge.z;
      const along = Math.abs(dx * ux + dz * uz);
      if (along > (BRIDGE_MODEL.length * scale) / 2 + EASE) continue;
      const off = Math.abs(dx * uz - dz * ux) - (BRIDGE_MODEL.width * scale) / 2 - 0.6 * S;
      least = Math.min(least, Math.max(0, Math.min(1, off / EASE)));
    }
    return least;
  }

  function update(dt, elapsed) {
    if (!spec || !shape || !ducks.length) return;
    const half = shape.half || 3.5 * S;
    crowd.forEach((duck, i) => {
      const s = Math.max(0, spec.at - duck.back);
      const at = along(shape.points, s);
      // Never narrower than a pack of four abreast, even where the river tapers to its mouth.
      const across = duck.across * Math.max(half * at.w * 0.7, 2.4 * S);
      // In an eddy they turn about a little where they are; otherwise they bob along, facing downstream.
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 2.2 + duck.phase) * 0.08 * S;
      const yaw = Math.atan2(at.ux, at.uz) + duck.turn + (spec.waiting && !reducedMotion ? Math.sin(elapsed * 0.7 + duck.phase) * 0.8 : 0);
      const x = at.x - at.uz * across;
      const z = at.z + at.ux * across;
      const up = clearOfBridges(x, z);
      pos.set(x, WATER + bob - (1 - up) * 1.5 * S, z);
      quat.setFromAxisAngle(UP, yaw);
      scale.setScalar(up > 0 ? Math.max(0.35, up) : 1e-4);
      matrix.compose(pos, quat, scale);
      for (const m of ducks) m.setMatrixAt(i, placed.multiplyMatrices(matrix, m.userData.local));
    });
    for (const m of ducks) m.instanceMatrix.needsUpdate = true;
  }

  return {
    set,
    update,
    active: () => Boolean(spec),
    // The river's line from its start ([{ x, z }]), for the layer's course; null for a water with none.
    line(id) {
      const water = (ground().waters?.shapes || []).find((w) => w.id === id && w.kind === "river");
      return water ? water.points.map((p) => ({ x: p.x, z: p.z })) : null;
    },
    dispose() {
      replaceDucks([]);
    },
  };
}
