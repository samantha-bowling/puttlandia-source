// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// What covers the open country, and what is drawn at all: the register of trees that stop the car, instanced
// copies of things (`instances`: the cheap way to add scenery, AGENTS.md), each province's scatter of its own
// kit's trees, bushes and rocks (or Puttington's, or primitives), and distance culling (`cullable`).
import { GREEN_RADIUS, ROAD_HALF_WIDTH, SHORE_SAND } from "../overworld-ground";
import { NOT_LOOSE, S, SCATTER_LOW, SCATTER_NOT, SCATTER_SPILL, SCATTER_TREE, TAU } from "./constants";

export function createScatter({ THREE, scene, camera, standard, mesh, built, stream, world, ground }) {
  // Distance culling -------------------------------------------------------------------------------
  // Whatever lies wholly beyond the fog is the fog's colour: it is hidden rather than drawn. Each entry is a
  // scene object and the circle it fits in on the ground. (Frustum culling handles what is off to the side.)
  const cullables = new Set(); // { object, x, z, r }
  // `detail`: past this many metres from the camera a small thing is not worth its draw calls, fog or not.
  function cullable(object, x, z, r, kind = "", detail = Infinity) {
    const entry = { object, x, z, r, kind, detail };
    cullables.add(entry);
    return entry;
  }
  const camAt = new THREE.Vector3();
  function cullByDistance() {
    camera.getWorldPosition(camAt);
    const far = scene.fog.far;
    for (const entry of cullables) {
      if (!entry.object.parent) {
        cullables.delete(entry);
        continue;
      }
      // From the camera, height and all: looking down from high up, everything is far away.
      const d = Math.hypot(entry.x - camAt.x, entry.z - camAt.z, camAt.y);
      entry.object.visible = d - entry.r < far && d < entry.detail;
    }
  }

  // Scatter -------------------------------------------------------------------------------------
  // Trees stop a car; they are kept on a coarse grid so that asking "is there a tree here" is cheap.
  const trees = new Map(); // "cx,cz" -> [{ x, z, r, zone }]
  const CELL = 12;
  // Counts every change to the trees, for what stands clear of them to look again (src/game/overworld/waterside.js).
  let treeVersion = 0;
  function addTree(x, z, r, zone) {
    treeVersion += 1;
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    if (!trees.has(key)) trees.set(key, []);
    trees.get(key).push({ x, z, r, zone });
  }
  function treeAt(x, z, radius) {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const cell = trees.get(`${cx + i},${cz + j}`);
        if (!cell) continue;
        for (const tree of cell) {
          const reach = tree.r + radius;
          if (Math.abs(x - tree.x) < reach && Math.abs(z - tree.z) < reach && (x - tree.x) ** 2 + (z - tree.z) ** 2 < reach * reach) return true;
        }
      }
    }
    return false;
  }

  // Draws copies of things as instanced meshes: one draw call for each mesh of each thing, however many
  // copies. `spots` is a Map from a source ({ object }) to where its copies go ([{ x, y, z, yaw, s }]).
  const instanceMatrix = new THREE.Matrix4();
  const instanceQuat = new THREE.Quaternion();
  const instancePos = new THREE.Vector3();
  const instanceScale = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  function instances(spots) {
    const group = new THREE.Group();
    for (const [source, list] of spots) {
      if (!list.length) continue;
      const root = source.object;
      root.updateMatrixWorld(true);
      const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
      root.traverse((node) => {
        if (!node.isMesh || node.isSkinnedMesh) return;
        const local = new THREE.Matrix4().multiplyMatrices(inverse, node.matrixWorld);
        const instanced = new THREE.InstancedMesh(node.geometry, node.material, list.length);
        list.forEach((spot, i) => {
          instancePos.set(spot.x, spot.y - 0.05, spot.z);
          instanceQuat.setFromAxisAngle(UP, spot.yaw);
          instanceScale.setScalar(spot.s);
          instanceMatrix.compose(instancePos, instanceQuat, instanceScale).multiply(local);
          instanced.setMatrixAt(i, instanceMatrix);
        });
        instanced.instanceMatrix.needsUpdate = true;
        instanced.castShadow = true;
        instanced.receiveShadow = true;
        // Culled by a sphere round all of its copies, so a province behind the camera is not drawn.
        instanced.computeBoundingSphere();
        group.add(instanced);
      });
    }
    scene.add(group);
    return group;
  }

  // Scatters copies of `sources` ([{ object, tree: boolean }]) over a province's open country. Most of it
  // stands in groves (trees with their undergrowth), one of them beside each green; the rest is dotted
  // about, the way country looks.
  function scatter(zone, sources, { trees: wantTrees, low: wantLow, inner }) {
    if (!sources.length) return null;
    const rng = stream(`${zone.id}|scatter`);
    const trunks = sources.filter((source) => source.tree);
    const low = sources.filter((source) => !source.tree);
    const spots = new Map(sources.map((source) => [source, []]));
    // A province's country runs a little way into its open neighbours', so where two meet their trees and
    // rocks mingle rather than stopping at a line.
    const map = world();
    const land = ground();
    const reach = map.block / 2 + SCATTER_SPILL;
    const { signs, rests } = land.roadside;
    const banks = (land.waters?.stops || []).filter((stop) => stop.kind === "bank" || stop.kind === "jetty" || stop.kind === "landing").map((stop) => [stop.park, stop.cast]);
    // Inside its own block (and that much over), clear of its place, off the roads and the greens, clear of
    // the roadside and the country props, on open dry ground.
    const heightIfFree = (x, z, clearance) => {
      if (Math.abs(x - zone.x) > reach || Math.abs(z - zone.z) > reach) return null;
      if (Math.hypot(x - zone.x, z - zone.z) < inner) return null;
      if (land.distRoad(x, z, 16) < ROAD_HALF_WIDTH + clearance) return null;
      if (land.greens.some((green) => Math.hypot(x - green.x, z - green.z) < GREEN_RADIUS + clearance)) return null;
      if (rests.length && land.distRest(x, z) < clearance) return null;
      if (signs.some((sign) => Math.abs(x - sign.x) < clearance + 2 && Math.abs(z - sign.z) < clearance + 2)) return null;
      if (land.countryProps.some((prop) => Math.abs(x - prop.x) < clearance + 1.5 && Math.abs(z - prop.z) < clearance + 1.5)) return null;
      // Nothing on a bank stop or the Mere's jetty: the walk from the car to the seat, the seat and the water before it,
      // where the bank camera and the postcard camera look (src/game/overworld-ground.js).
      if (banks.some((line) => toSegment(x, z, line) < clearance + 6 * S)) return null;
      // Nothing growing on a beach (BEACHES in src/game/overworld-ground.js), its crown kept off the sand too.
      if (typeof land.onBeach === "function" && land.onBeach(x, z, clearance)) return null;
      const other = land.zoneAt(x, z);
      if (other.state !== "open") return null;
      // Not inside another province's place either.
      if (other.id !== zone.id && Math.hypot(x - other.x, z - other.z) < other.reach + 4) return null;
      // On the ground as drawn (the mouths rounded off), and up off the shore's sand (the owner, 2026-11-28: no trees
      // on the shoreline): the sand runs out at SHORE_SAND over the water.
      const y = typeof land.drawnHeightAt === "function" ? land.drawnHeightAt(x, z) : land.heightAt(x, z);
      return y < SHORE_SAND ? null : y;
    };
    const anywhere = () => ({ x: zone.x + (rng() * 2 - 1) * reach, z: zone.z + (rng() * 2 - 1) * reach });
    const groves = land.groves.filter((grove) => grove.zoneId === zone.id).map((grove) => ({ x: grove.x, z: grove.z }));
    for (let tries = 0; tries < 200 && groves.length < 14; tries++) {
      const at = anywhere();
      if (heightIfFree(at.x, at.z, 9 * S) !== null) groves.push(at);
    }
    const nearGrove = (spread) => {
      const grove = groves[Math.floor(rng() * groves.length)];
      const angle = rng() * TAU;
      const d = spread * (0.15 + rng() * rng());
      return { x: grove.x + Math.cos(angle) * d, z: grove.z + Math.sin(angle) * d };
    };
    const plant = (pool, want, tree) => {
      if (!pool.length) return;
      for (let tries = 0, placed = 0; tries < want * 10 && placed < want; tries++) {
        const at = groves.length && rng() < (tree ? 0.75 : 0.55) ? nearGrove((tree ? 17 : 21) * S) : anywhere();
        const y = heightIfFree(at.x, at.z, (tree ? 4.5 : 2.5) * S);
        if (y === null) continue;
        // Trees keep their distance from one another; the car has to get between them.
        if (tree && treeAt(at.x, at.z, 2.6 * S)) continue;
        const source = pool[Math.floor(rng() * pool.length)];
        const scale = (0.85 + rng() * 0.5) * S;
        spots.get(source).push({ x: at.x, y, z: at.z, yaw: rng() * TAU, s: scale });
        if (tree) addTree(at.x, at.z, 0.75 * scale, zone.id);
        placed += 1;
      }
    };
    plant(trunks, low.length ? wantTrees : wantTrees + wantLow * 0.4, true);
    plant(low, trunks.length ? wantLow : wantLow + wantTrees, false);
    return instances(spots);
  }
  const scatterCounts = () => ({ ...built.scatter });

  // Puttington's own trees and bushes, once they have arrived: what is scattered over a province whose kit
  // has nothing of its own that grows.
  let commonSources = [];
  const bare = []; // places that arrived before the common sources did

  // Trees, a bush and a rock made of primitives: what grows where Polyfork cannot be reached at all.
  function primitiveSources() {
    const tree = new THREE.Group();
    const trunk = mesh(new THREE.CylinderGeometry(0.2, 0.28, 2.2, 6), standard("#8B5E3C"));
    trunk.position.y = 1.1;
    const crown = mesh(new THREE.ConeGeometry(1.7, 4.2, 7), standard("#3F9B57"));
    crown.position.y = 4;
    tree.add(trunk, crown);
    const round = new THREE.Group();
    const stem = mesh(new THREE.CylinderGeometry(0.22, 0.3, 2, 6), standard("#8B5E3C"));
    stem.position.y = 1;
    const ball = mesh(new THREE.IcosahedronGeometry(1.9, 0), standard("#57B56A"));
    ball.position.y = 3.3;
    round.add(stem, ball);
    const bush = new THREE.Group();
    const leaves = mesh(new THREE.IcosahedronGeometry(0.75, 0), standard("#7DBB6A"));
    leaves.position.y = 0.5;
    bush.add(leaves);
    const rock = new THREE.Group();
    const stone = mesh(new THREE.DodecahedronGeometry(0.55, 0), standard("#A9A39A"));
    stone.position.y = 0.3;
    rock.add(stone);
    return [
      { object: tree, tree: true },
      { object: round, tree: true },
      { object: bush, tree: false },
      { object: rock, tree: false },
    ];
  }

  // Dresses a province's open country: with its own kit's trees, bushes and rocks if its place has arrived
  // and has any, otherwise with Puttington's (or the primitive ones).
  function scatterFromPlace(entry) {
    const { province, place } = entry;
    if (entry.scatter) return;
    const seen = new Set();
    const sources = [];
    for (const item of place?.placed || []) {
      if (seen.has(item.key) || !item.object) continue;
      const tree = SCATTER_TREE.test(item.key);
      if ((!tree && !SCATTER_LOW.test(item.key)) || SCATTER_NOT.test(item.key) || NOT_LOOSE.test(item.key)) continue;
      seen.add(item.key);
      sources.push({ object: item.object, tree });
    }
    const zone = ground().byId.get(province.id);
    if (!zone) return;
    if (!sources.length && !commonSources.length) {
      bare.push(entry);
      return;
    }
    // In as far as the place's own things reach: the ground between the place and its road is country too.
    const inner = Number.isFinite(entry.extent) ? Math.min(province.reach + 6 * S, entry.extent + 4 * S) : province.reach + 6 * S;
    entry.scatter = scatter(zone, sources.length ? sources.slice(0, 10) : commonSources, { ...scatterCounts(), inner });
    if (entry.scatter) cullable(entry.scatter, zone.x, zone.z, world().block * 0.72 + SCATTER_SPILL);
  }

  // Takes a zone's trees out of the register (a place removed, the roadside or the landmarks rebuilt).
  function forgetTrees(zone) {
    treeVersion += 1;
    for (const cell of trees.values()) {
      for (let i = cell.length - 1; i >= 0; i--) if (cell[i].zone === zone) cell.splice(i, 1);
    }
  }
  // Stops culling everything drawn as part of the land (the land is being rebuilt).
  function forgetLand() {
    for (const entry of cullables) if (entry.kind === "land") cullables.delete(entry);
  }
  // Puttington's trees and bushes have arrived (or never will): they become what a bare province is dressed
  // with. Returns them, and the places that were waiting for them.
  function setCommon(sources) {
    commonSources = sources.length ? sources : primitiveSources();
    return { sources: commonSources, waiting: bare.splice(0) };
  }

  return { cullable, cullByDistance, forgetLand, addTree, treeAt, treesChanged: () => treeVersion, forgetTrees, instances, scatter, scatterCounts, scatterFromPlace, setCommon };
}

// How far (x, z) is from the segment [a, b] ({ x, z } each).
function toSegment(x, z, [a, b]) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}
