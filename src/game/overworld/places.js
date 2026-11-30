// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// Each open province's PLACE: the Polyfork kit's own composition, asked for from Polyfork's kit builder and
// stood in the middle of its province on the map's own ground (its terrain taken in, its sheet of sea taken
// out, anything afloat on that sea hidden), an understudy of primitives until it arrives. Places are fetched
// nearest first, one at a time, and arrive in stages through `later` (one job a frame).
//
// A province whose walkable district says `onMap` has the district itself as its place instead of the kit's
// (src/game/overworld/district-place.js), built from the same data and models as on foot, and handed over in
// the shape a kit's place comes in, so everything from installPlace on is the same.
import { POLYFORK_CDN_BASE } from "../cdn";
import { WATER } from "../overworld-ground";
import { loadHelperModule } from "../polyfork";
import { ownDistrict } from "../district-layout";
import { buildDistrictPlace } from "./district-place";
import { AFLOAT_KEY, S, TAU, WATER_KEY } from "./constants";

// "#rrggbb" as [r, g, b] from 0 to 1.
export const hexRgb = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];

export function createPlaces({ THREE, scene, palette, standard, mesh, disposeTree, shade, stream, built, reducedMotion, later, pause, settle, assetProgress, shadows, cullable, forgetTrees, scatterFromPlace, greens, paintGround, refreshGround, groundMesh, world, ground, look, car, disposed, season = null, groundColour = null }) {
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const centre = new THREE.Vector3();
  // Places --------------------------------------------------------------------------------------
  const places = new Map(); // province id -> { province, key, holder, standIn, place, state, scale, scatter }
  const placeQueue = [];
  let building = false;

  function placeStandIn(province) {
    const g = new THREE.Group();
    const colors = province.colors || {};
    const rng = stream(`${province.id}|standin`);
    if (province.setting === "lagoon") {
      // A knot of low hills on the province's own ground, in its colours: no shore, no lake.
      for (let i = 0; i < 7; i++) {
        const hill = mesh(new THREE.ConeGeometry(1, 1, 6), standard(shade(province.color || "#8FCB6B", "#0b3d1f", 0.12 + rng() * 0.2)), { receive: true });
        const radius = (5 + rng() * 9) * S;
        hill.scale.set(radius, (2 + rng() * 6) * S, radius);
        const a = rng() * TAU;
        const d = rng() * province.reach * 0.5;
        hill.position.set(Math.cos(a) * d, hill.scale.y / 2 - 0.2, Math.sin(a) * d);
        g.add(hill);
      }
      return g;
    }
    // A hamlet: a handful of houses in the province's colours.
    const roofs = [colors.wall || "#F0527A", colors.accent || "#FFC533", colors.wall || "#12B886"];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + rng() * 0.5;
      const d = province.reach * (0.3 + rng() * 0.38);
      const w = (4.5 + rng() * 2.5) * S;
      const h = (3 + rng() * 1.6) * S;
      const house = new THREE.Group();
      const body = mesh(new THREE.BoxGeometry(w, h, w * 0.9), standard(palette.cream), { receive: true });
      body.position.y = h / 2;
      const roof = mesh(new THREE.ConeGeometry(w * 0.78, h * 0.7, 4), standard(roofs[i % roofs.length]));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = h + h * 0.35;
      house.add(body, roof);
      house.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      house.rotation.y = rng() * TAU;
      g.add(house);
    }
    return g;
  }

  // The colour of a place's own turf, as "#rrggbb", or null. Kits with ground say so; otherwise the kit's
  // terrain, or the slab of grass it stands on, is asked: the greener half of its colours, so a beach or a
  // cliff does not tint the grass round it.
  function turfOf(place, terrain = null, waterLevel = null) {
    if (place.groundColor !== undefined && place.groundColor !== null) {
      try {
        return `#${new THREE.Color(place.groundColor).getHexString()}`;
      } catch {
        // Fall through to the ground itself.
      }
    }
    const slab = terrain || (place.placed || []).find((entry) => /grass/.test(entry.key) && /(blob|terrain|ground)/.test(entry.key))?.object;
    let found = null;
    slab?.traverse?.((node) => {
      const attribute = node.isMesh && node.geometry?.attributes?.color;
      if (found || !attribute) return;
      const samples = [];
      const positions = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(attribute.count / 600));
      for (let i = 0; i < attribute.count; i += step) {
        // Only ground above the kit's water: not its sea floor.
        if (waterLevel !== null && positions && positions.getY(i) < waterLevel + 0.3) continue;
        samples.push([attribute.getX(i), attribute.getY(i), attribute.getZ(i)]);
      }
      if (!samples.length) return;
      // Greenest first, and the greenest third of them.
      samples.sort((p, q) => q[1] - (q[0] + q[2]) / 2 - (p[1] - (p[0] + p[2]) / 2));
      const keep = samples.slice(0, Math.max(1, Math.ceil(samples.length / 3)));
      const sum = keep.reduce((acc, c) => [acc[0] + c[0], acc[1] + c[1], acc[2] + c[2]], [0, 0, 0]);
      found = `#${new THREE.Color(sum[0] / keep.length, sum[1] / keep.length, sum[2] / keep.length).getHexString()}`;
    });
    return found;
  }

  // A kit's own water: the parts named for it, and any large, flat, see-through blue sheet. Returns the
  // meshes and the level of their surface, in the place's own frame (the group is not in the scene yet).
  function kitWater(place, group, terrain) {
    // A district's place says which sheet is its water (overworld/district-place.js): its models' own parts
    // named for water (a rock pool, a bucket of seawater) are not the lagoon.
    if (place.water) {
      box.setFromObject(place.water);
      return { meshes: [place.water], level: box.isEmpty() ? null : box.max.y };
    }
    const found = new Set();
    const within = (node, root) => {
      for (let at = node; at; at = at.parent) if (at === root) return true;
      return false;
    };
    for (const item of place.placed || []) {
      if (item.object && WATER_KEY.test(item.key || "") && within(item.object, group) && !(terrain && within(item.object, terrain))) found.add(item.object);
    }
    group.traverse((node) => {
      if (!node.isMesh || (terrain && within(node, terrain))) return;
      if (WATER_KEY.test(node.name || "") || WATER_KEY.test(node.parent?.name || "")) {
        found.add(node);
        return;
      }
      const material = Array.isArray(node.material) ? node.material[0] : node.material;
      if (!material?.transparent || material.opacity > 0.95 || !material.color) return;
      if (material.color.b < material.color.r * 1.15) return;
      box.setFromObject(node);
      box.getSize(size);
      if (size.y < 1.2 && Math.max(size.x, size.z) > 6) found.add(node);
    });
    let level = null;
    for (const object of found) {
      box.setFromObject(object);
      if (!box.isEmpty()) level = level === null ? box.max.y : Math.max(level, box.max.y);
    }
    return { meshes: [...found], level };
  }

  // The ground a kit's place was built on, handed to the map so the place stands on the map's own ground:
  // its terrain's heights and colours, sampled on a grid in world metres round the province, with the kit's
  // sea turned to dry land and a pond kept only where the kit's ground holds water inside it.
  //   map(x, z, y) takes a point of the place's own frame to the world: { x, z, y }.
  function placeGrid(place, terrain, waterLevel, province, map) {
    const step = 2 * S;
    const n = Math.round((province.reach * 2) / step) + 1;
    const x0 = province.x - province.reach;
    const z0 = province.z - province.reach;
    const sumY = new Float64Array(n * n);
    const sumC = new Float64Array(n * n * 3);
    const count = new Uint32Array(n * n);
    const vertex = new THREE.Vector3();
    const linear = new THREE.Color();
    const srgb = { r: 0, g: 0, b: 0 };
    terrain.updateMatrixWorld(true);
    terrain.traverse((node) => {
      if (!node.isMesh || !node.geometry?.attributes?.position) return;
      const positions = node.geometry.attributes.position;
      const colors = node.geometry.attributes.color;
      const material = Array.isArray(node.material) ? node.material[0] : node.material;
      const base = material?.color || new THREE.Color(1, 1, 1);
      for (let v = 0; v < positions.count; v++) {
        vertex.fromBufferAttribute(positions, v).applyMatrix4(node.matrixWorld);
        const at = map(vertex.x, vertex.z, vertex.y);
        const i = Math.round((at.x - x0) / step);
        const j = Math.round((at.z - z0) / step);
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const k = j * n + i;
        sumY[k] += at.y;
        count[k] += 1;
        if (colors) linear.setRGB(colors.getX(v) * base.r, colors.getY(v) * base.g, colors.getZ(v) * base.b);
        else linear.copy(base);
        linear.getRGB(srgb, THREE.SRGBColorSpace);
        sumC[k * 3] += srgb.r;
        sumC[k * 3 + 1] += srgb.g;
        sumC[k * 3 + 2] += srgb.b;
      }
    });
    const heights = new Float32Array(n * n).fill(Number.NaN);
    const rgb = new Float32Array(n * n * 3).fill(Number.NaN);
    for (let k = 0; k < n * n; k++) {
      if (!count[k]) continue;
      heights[k] = sumY[k] / count[k];
      rgb[k * 3] = sumC[k * 3] / count[k];
      rgb[k * 3 + 1] = sumC[k * 3 + 1] / count[k];
      rgb[k * 3 + 2] = sumC[k * 3 + 2] / count[k];
    }
    // Fill the odd empty cell between vertices from its neighbours, twice over.
    for (let pass = 0; pass < 2; pass++) {
      const before = heights.slice();
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const k = j * n + i;
          if (!Number.isNaN(before[k])) continue;
          let total = 0;
          let c = 0;
          const colour = [0, 0, 0];
          for (const [di, dj] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const ii = i + di;
            const jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
            const kk = jj * n + ii;
            if (Number.isNaN(before[kk])) continue;
            total += before[kk];
            for (let q = 0; q < 3; q++) colour[q] += rgb[kk * 3 + q];
            c += 1;
          }
          if (c < 2) continue;
          heights[k] = total / c;
          for (let q = 0; q < 3; q++) rgb[k * 3 + q] = colour[q] / c;
        }
      }
    }
    // Where the kit's ground is under its water: a pond if the water is held inside the place, dry land
    // (the map's own country) if it is the kit's sea, open to the edge.
    if (waterLevel !== null) {
      // The level of the kit's water on the map, and its beach: a little above it. The kit's sea and the
      // beach round it both give way to the country; water held inside the place is kept.
      const level = map(0, 0, waterLevel).y;
      const wet = new Uint8Array(n * n);
      const low = new Uint8Array(n * n);
      for (let k = 0; k < n * n; k++) {
        wet[k] = Number.isNaN(heights[k]) || heights[k] < level - 0.08 ? 1 : 0;
        low[k] = wet[k] || heights[k] < level + 0.6 ? 1 : 0;
      }
      const sea = new Uint8Array(n * n);
      const queue = [];
      for (let i = 0; i < n; i++) {
        for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) {
          if (low[k] && !sea[k]) {
            sea[k] = 1;
            queue.push(k);
          }
        }
      }
      while (queue.length) {
        const k = queue.pop();
        const i = k % n;
        const j = (k - i) / n;
        for (const [ii, jj] of [
          [i + 1, j],
          [i - 1, j],
          [i, j + 1],
          [i, j - 1],
        ]) {
          if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
          const kk = jj * n + ii;
          if (low[kk] && !sea[kk]) {
            sea[kk] = 1;
            queue.push(kk);
          }
        }
      }
      for (let k = 0; k < n * n; k++) {
        if (sea[k]) {
          heights[k] = Number.NaN;
          rgb[k * 3] = rgb[k * 3 + 1] = rgb[k * 3 + 2] = Number.NaN;
        } else if (wet[k]) heights[k] = Math.min(heights[k], WATER - 1.1);
      }
      return { x0, z0, step, n, heights, rgb, sea, shore: true };
    }
    return { x0, z0, step, n, heights, rgb, sea: null, shore: false };
  }

  function installPlace(entry, place) {
    const { province } = entry;
    const group = place.group;
    group.updateMatrixWorld(true);
    // Some kits' ground arrives a long way from the things that stand on it. Ground that is not under the
    // place is no use to it: leave it out.
    let terrain = place.terrain && place.terrain.parent ? place.terrain : null;
    if (terrain) {
      const others = new THREE.Box3();
      for (const child of group.children) if (child !== terrain && !child.userData.flat) others.expandByObject(child);
      const own = new THREE.Box3().setFromObject(terrain);
      if (!others.isEmpty() && own.getCenter(new THREE.Vector3()).distanceTo(others.getCenter(centre)) > 40) {
        terrain.parent.remove(terrain);
        disposeTree(terrain);
        terrain = null;
      }
    }
    // The kit's own water comes out (the map has its own), and the turf colour is asked of the ground above
    // it before the kit's ground is taken away.
    const water = kitWater(place, group, terrain);
    const turf = turfOf(place, terrain, water.level);
    for (const object of water.meshes) object.parent?.remove(object);
    for (const object of water.meshes) disposeTree(object);
    // How big the place is: the things that stand in it, not the ground or the water they came with. The
    // ground keeps where it was, in the place's frame, for sampling.
    if (terrain) {
      const was = terrain.matrixWorld.clone();
      terrain.parent?.remove(terrain);
      was.decompose(terrain.position, terrain.quaternion, terrain.scale);
      terrain.updateMatrixWorld(true);
    }
    // Things that only lie on the ground (a district's footpaths, which run out to its gates) are not what stands
    // in the place: they are set aside while it is measured, so they do not move or shrink it.
    const flat = group.children.filter((child) => child.userData.flat);
    for (const child of flat) group.remove(child);
    group.updateMatrixWorld(true);
    box.setFromObject(group);
    for (const child of flat) group.add(child);
    if (box.isEmpty()) {
      if (terrain) disposeTree(terrain);
      return false;
    }
    box.getSize(size);
    box.getCenter(centre);
    const cx = centre.x;
    const cz = centre.z;
    const extent = (Math.max(size.x, size.z) / 2) * 1.04;
    // At the map's scale, or smaller if that would not fit its room.
    const scale = Math.min(S, province.reach / Math.max(extent, 1));
    // Where the place stands, and how high. With the kit's ground in hand, its waterline (or, with no
    // water, the middle of its ground) goes to the level of the map's own.
    let lift = 0;
    let grid = null;
    if (terrain) {
      const map = (x, z, y) => ({ x: province.x + (x - cx) * scale, z: province.z + (z - cz) * scale, y: lift + y * scale });
      if (water.level !== null) lift = 0.02 - water.level * scale;
      else {
        const probe = placeGrid(place, terrain, null, province, map);
        const middle = [];
        for (let j = 0; j < probe.n; j++) {
          for (let i = 0; i < probe.n; i++) {
            const h = probe.heights[j * probe.n + i];
            if (Number.isNaN(h)) continue;
            if (Math.hypot(probe.x0 + i * probe.step - province.x, probe.z0 + j * probe.step - province.z) < extent * scale * 0.7) middle.push(h);
          }
        }
        middle.sort((p, q) => p - q);
        if (middle.length) lift = -middle[Math.floor(middle.length * 0.3)];
      }
      grid = placeGrid(place, terrain, water.level, province, map);
      // Anything that floated on the kit's sea would now stand on dry land: it goes.
      if (grid.sea) {
        for (const item of place.placed || []) {
          if (!item.object || !AFLOAT_KEY.test(item.key || "")) continue;
          item.object.updateWorldMatrix(true, false);
          const at = new THREE.Vector3().setFromMatrixPosition(item.object.matrixWorld);
          const spot = map(at.x, at.z, at.y);
          const i = Math.round((spot.x - grid.x0) / grid.step);
          const j = Math.round((spot.z - grid.z0) / grid.step);
          if (i >= 0 && j >= 0 && i < grid.n && j < grid.n && grid.sea[j * grid.n + i]) item.object.visible = false;
        }
      }
      disposeTree(terrain);
    }
    const holder = new THREE.Group();
    group.position.set(-cx, 0, -cz);
    holder.add(group);
    holder.scale.setScalar(scale);
    holder.position.set(province.x, lift, province.z);
    shadows(holder);
    scene.add(holder);
    cullable(holder, province.x, province.z, province.reach * 1.25);
    entry.holder = holder;
    entry.place = place;
    entry.scale = scale;
    entry.hasTerrain = Boolean(terrain);
    // How far from the middle the place's own things reach, on the map: scatter may come in as far as this.
    entry.extent = extent * scale;
    if (entry.standIn) {
      scene.remove(entry.standIn);
      disposeTree(entry.standIn);
      entry.standIn = null;
    }
    // The place's ground becomes the map's, and the grass round it takes the place's colour, so the two meet
    // without a line.
    entry.grid = grid;
    if (turf) {
      ground().setNearColor(province.id, hexRgb(turf));
      entry.turf = turf;
    }
    // A place with no ground of its own still says how far it reaches: past that the ground rolls again.
    if (!grid) grid = { x0: province.x, z0: province.z, step: 1, n: 2, heights: null, rgb: null };
    grid.core = entry.extent;
    // The rest in stages, a frame apart, so a place arriving does not stall the drive: the ground takes
    // the place's shape and colours, then the country is scattered, then the greens are dressed.
    later.push(() => {
      if (places.get(province.id) !== entry) return;
      const changed = ground().setPlaceGround(province.id, grid);
      if (changed) refreshGround(changed);
      // The place's turf colour also tints its province's country (setNearColor, overworld-ground.js): repaint
      // all of it and the borders it shares, not just the square whose heights changed, or the province's
      // country keeps its old colour and the place stands on a pale square. In pieces, about 6 ms of them a frame:
      // all at once it is a hitch on a phone (about 38,000 facets); a frame a piece would hold up the places behind.
      if (turf) {
        const block = world().block;
        const size = (2 * block) / 4;
        const pieces = [];
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) pieces.push({ minX: province.x - block + i * size, minZ: province.z - block + j * size });
        const paintSome = () => {
          if (places.get(province.id) !== entry) return;
          const until = performance.now() + 6;
          do {
            const { minX, minZ } = pieces.shift();
            paintGround(groundMesh(), { minX, maxX: minX + size, minZ, maxZ: minZ + size });
          } while (pieces.length && performance.now() < until);
          if (pieces.length) later.unshift(paintSome);
        };
        paintSome();
      }
    });
    later.push(() => {
      if (places.get(province.id) === entry) scatterFromPlace(entry);
    });
    later.push(() => {
      if (places.get(province.id) === entry) greens.dressGreens(entry);
    });
    return true;
  }

  // Places are fetched nearest first, and only within LOAD_REACH of the car or of where the camera is
  // looking; the rest keep their understudies until the car (or the camera) comes near. The frame loop asks
  // again now and then.
  const LOAD_REACH = 1.6 * world().block;
  function nextPlace() {
    if (building || disposed() || !placeQueue.length) return;
    const near = (entry) => Math.min(Math.hypot(entry.province.x - car().x, entry.province.z - car().z), Math.hypot(entry.province.x - look().x, entry.province.z - look().z));
    placeQueue.sort((a, b) => near(a) - near(b));
    if (places.get(placeQueue[0].province.id) === placeQueue[0] && near(placeQueue[0]) > LOAD_REACH) return;
    const entry = placeQueue.shift();
    if (places.get(entry.province.id) !== entry) return nextPlace();
    building = true;
    entry.state = "loading";
    // Counted for the loading curtain only once it is asked for: one far away does not hold up the curtain.
    assetProgress.total += 1;
    const { province } = entry;
    const making = entry.district
      ? buildDistrictPlace({ THREE, district: entry.district, season, groundColour, standard, mesh, palette, pause, isDisposed: () => disposed() || places.get(province.id) !== entry })
      : kitPlace(province);
    making
      .then((place) => {
        if (disposed() || places.get(province.id) !== entry) {
          if (place?.group) disposeTree(place.group, { withMaterials: true });
          return false;
        }
        return Boolean(place?.group) && installPlace(entry, place);
      })
      .catch((err) => {
        console.warn(`[puttlandia] The place for "${province.id}" (${entry.district ? "district" : province.kit}) could not be built, keeping the stand-in.`, err);
        return false;
      })
      .then((ok) => {
        entry.state = ok ? "ready" : "failed";
        if (!ok && places.get(province.id) === entry) greens.dress(entry);
        settle(ok);
        building = false;
        nextPlace();
      });
  }

  // A kit's place, from Polyfork's kit builder.
  function kitPlace(province) {
    return loadHelperModule("kit.mjs")
      .then((kit) => {
        if (!kit?.buildKit) return null;
        return kit.buildKit({
          base: POLYFORK_CDN_BASE,
          kit: province.kit,
          params: province.kitParams || {},
          skip: province.kitSkip || [],
          // The kit's people stand about; on a small phone they are left out.
          people: built.people === "none" ? "none" : reducedMotion ? "still" : "idle",
        });
      });
  }

  function removePlace(id) {
    const entry = places.get(id);
    if (!entry) return;
    places.delete(id);
    if (entry.grid) refreshGround(ground().setPlaceGround(id, null));
    if (entry.standIn) {
      scene.remove(entry.standIn);
      disposeTree(entry.standIn);
    }
    if (entry.holder) {
      scene.remove(entry.holder);
      disposeTree(entry.holder, { withMaterials: true });
    }
    for (const group of [entry.scatter, entry.dressing]) {
      if (!group) continue;
      scene.remove(group);
      for (const child of group.children) child.dispose?.();
    }
    forgetTrees(id);
  }

  const placeKey = (province) => `${province.kit}|${JSON.stringify(province.kitParams || {})}|${province.x},${province.z}|${province.reach}|${province.setting}`;
  function syncPlaces() {
    const wanted = new Map(world().provinces.filter((province) => province.state === "open").map((province) => [province.id, province]));
    for (const id of [...places.keys()]) if (!wanted.has(id) || places.get(id).key !== placeKey(wanted.get(id))) removePlace(id);
    for (const [id, province] of wanted) {
      if (places.has(id)) {
        places.get(id).province = province;
        continue;
      }
      const standIn = placeStandIn(province);
      standIn.position.set(province.x, 0, province.z);
      shadows(standIn);
      scene.add(standIn);
      cullable(standIn, province.x, province.z, province.reach * 1.25);
      // Only a hand-made district can stand in for its kit (a generated one is never asked for here): a province's
      // own, or its season's fair.
      const district = ownDistrict(id);
      const entry = { province, key: placeKey(province), standIn, holder: null, place: null, state: "standin", scale: 1, scatter: null, dressing: null, district: district?.onMap ? district : null };
      places.set(id, entry);
      if (province.kit || entry.district) {
        placeQueue.push(entry);
      } else greens.dress(entry);
    }
    nextPlace();
  }

  // The places' own windmills, flags and people, for the ones near enough to see.
  function tick(elapsed, zoom) {
    const at = look();
    for (const entry of places.values()) {
      if (!entry.place?.tick) continue;
      if (Math.hypot(entry.province.x - at.x, entry.province.z - at.z) > 240 * S * Math.max(1, zoom * 0.6)) continue;
      try {
        entry.place.tick(elapsed);
      } catch {
        entry.place.tick = null;
      }
    }
  }

  return {
    sync: syncPlaces,
    next: nextPlace,
    tick,
    // Whether a place is waiting to be fetched and none is being built.
    waiting: () => placeQueue.length > 0 && !building,
    // The places that have arrived with their own colour or ground, which a new map keeps.
    arrived: () => [...places.values()].filter((entry) => entry.turf || entry.grid),
    state: () =>
      [...places.values()].map((entry) => ({
        id: entry.province.id,
        state: entry.state,
        scale: Number(entry.scale.toFixed(2)),
        terrain: Boolean(entry.hasTerrain),
        scatter: entry.scatter ? entry.scatter.children.length : 0,
        dressing: entry.dressing ? entry.dressing.children.length : 0,
        props: entry.props || null,
      })),
    // Whether `entry` is still the province's place (not removed or replaced since).
    current: (entry) => places.get(entry.province.id) === entry,
  };
}
