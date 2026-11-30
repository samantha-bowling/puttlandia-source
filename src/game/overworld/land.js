// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// The LAND: the ground in tiles, painted from the ground's colours, the sea and its bed, the country lanes,
// the toll gates, and the cloud over locked provinces. This engine's own geometry, so there is always a world
// to drive round whatever the CDN is doing. Rebuilt only when the shape of the world changes.
import { ROAD_HALF_WIDTH, ROAD_Y, WATER } from "../overworld-ground";
import { LAWN, S, TAU } from "./constants";
import { greenEdge } from "../district/footpath";

export function createLand({ THREE, scene, palette, standard, mesh, stream, built, world, ground }) {
  const tint = new THREE.Color();
  const land = new THREE.Group();
  scene.add(land);
  let groundMesh = null;
  // Facets of the land. The map is drawn twice the size it was, so its facets are larger too: this keeps the
  // ground's triangle count about where it was (see docs/world-map-mobile.md).
  const STEP = built.groundStep;

  // The sea, and the bed far below it, reach the horizon.
  const seaBed = mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ color: palette.deep }), { cast: false });
  seaBed.rotation.x = -Math.PI / 2;
  seaBed.position.y = -4.6;
  const sea = mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: palette.sea, roughness: 0.35, transparent: true, opacity: 0.84 }), { cast: false, receive: true });
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WATER;
  sea.renderOrder = 1;
  scene.add(seaBed, sea);

  // The land in square tiles, each its own mesh, so the renderer skips the tiles the camera cannot see.
  // A tile is a province across: small enough to cull well close in, few enough (a draw call each) for the
  // whole map at once. Returns a group; `groundMesh` is that group.
  const TILE = Math.max(16, Math.round(world().block / STEP));
  // The ground as drawn: the waters' mouths rounded (overworld-ground's drawnHeightAt), else its own heights.
  const drawn = (x, z) => (typeof ground().drawnHeightAt === "function" ? ground().drawnHeightAt(x, z) : ground().heightAt(x, z));
  function buildGround() {
    const { bounds } = ground();
    const pad = 75 * S;
    const x0 = bounds.minX - pad;
    const z0 = bounds.minZ - pad;
    const nx = Math.ceil((bounds.maxX + pad - x0) / STEP);
    const nz = Math.ceil((bounds.maxZ + pad - z0) / STEP);
    const heights = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) heights[j * (nx + 1) + i] = drawn(x0 + i * STEP, z0 + j * STEP);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true });
    const group = new THREE.Group();
    for (let tj = 0; tj < nz; tj += TILE) {
      for (let ti = 0; ti < nx; ti += TILE) {
        const positions = new Float32Array(TILE * TILE * 18);
        let o = 0;
        const put = (x, y, z) => {
          positions[o++] = x;
          positions[o++] = y;
          positions[o++] = z;
        };
        for (let j = tj; j < Math.min(nz, tj + TILE); j++) {
          for (let i = ti; i < Math.min(nx, ti + TILE); i++) {
            const h00 = heights[j * (nx + 1) + i];
            const h10 = heights[j * (nx + 1) + i + 1];
            const h01 = heights[(j + 1) * (nx + 1) + i];
            const h11 = heights[(j + 1) * (nx + 1) + i + 1];
            // Sea bed all round: nothing to draw.
            if (h00 < -3.9 && h10 < -3.9 && h01 < -3.9 && h11 < -3.9) continue;
            const xa = x0 + i * STEP;
            const za = z0 + j * STEP;
            const xb = xa + STEP;
            const zb = za + STEP;
            // Alternate the diagonal, so the facets do not all lean one way.
            if ((i + j) & 1) {
              put(xa, h00, za), put(xa, h01, zb), put(xb, h10, za);
              put(xb, h10, za), put(xa, h01, zb), put(xb, h11, zb);
            } else {
              put(xa, h00, za), put(xa, h01, zb), put(xb, h11, zb);
              put(xa, h00, za), put(xb, h11, zb), put(xb, h10, za);
            }
          }
        }
        if (!o) continue;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(0, o), 3));
        geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(o), 3));
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        const tile = mesh(geometry, material, { cast: false, receive: true });
        group.add(tile);
      }
    }
    paintGround(group);
    return group;
  }

  // One colour per facet, asked of the ground at the facet's middle. `rect` limits it to part of the map.
  function paintGround(target = groundMesh, rect = null) {
    if (!target) return;
    for (const tile of target.children) paintTile(tile, rect);
  }
  function paintTile(tile, rect) {
    const box3 = tile.geometry.boundingBox || (tile.geometry.computeBoundingBox(), tile.geometry.boundingBox);
    if (rect && (box3.max.x < rect.minX || box3.min.x > rect.maxX || box3.max.z < rect.minZ || box3.min.z > rect.maxZ)) return;
    const position = tile.geometry.attributes.position.array;
    const color = tile.geometry.attributes.color.array;
    const rgb = [0, 0, 0];
    for (let o = 0; o < position.length; o += 9) {
      const x = (position[o] + position[o + 3] + position[o + 6]) / 3;
      const z = (position[o + 2] + position[o + 5] + position[o + 8]) / 3;
      if (rect && (x < rect.minX || x > rect.maxX || z < rect.minZ || z > rect.maxZ)) continue;
      const y = (position[o + 1] + position[o + 4] + position[o + 7]) / 3;
      ground().colorAt(x, z, y, rgb);
      tint.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
      for (let k = 0; k < 9; k += 3) {
        color[o + k] = tint.r;
        color[o + k + 1] = tint.g;
        color[o + k + 2] = tint.b;
      }
    }
    tile.geometry.attributes.color.needsUpdate = true;
  }

  // The ground under part of the map has changed (a place has handed over its own): lift and repaint just that.
  function refreshGround(rect) {
    if (!groundMesh || !rect) return;
    const wide = { minX: rect.minX - STEP, maxX: rect.maxX + STEP, minZ: rect.minZ - STEP, maxZ: rect.maxZ + STEP };
    for (const tile of groundMesh.children) {
      const box3 = tile.geometry.boundingBox || (tile.geometry.computeBoundingBox(), tile.geometry.boundingBox);
      if (box3.max.x < rect.minX || box3.min.x > rect.maxX || box3.max.z < rect.minZ || box3.min.z > rect.maxZ) continue;
      const attribute = tile.geometry.attributes.position;
      const position = attribute.array;
      for (let o = 0; o < position.length; o += 3) {
        const x = position[o];
        const z = position[o + 2];
        if (x < rect.minX || x > rect.maxX || z < rect.minZ || z > rect.maxZ) continue;
        position[o + 1] = drawn(x, z);
      }
      attribute.needsUpdate = true;
      tile.geometry.computeVertexNormals();
      tile.geometry.computeBoundingBox();
      tile.geometry.computeBoundingSphere();
      paintTile(tile, wide);
    }
  }

  // A ribbon along a list of [x, z] points, `halfWidth` either side, at height y.
  function ribbon(points, halfWidth, y, out) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = Math.hypot(dx, dz) || 1;
      const nx = (-dz / length) * halfWidth;
      const nz = (dx / length) * halfWidth;
      // The side to side normal at each end is the one for this piece; pieces are short, so the joins are fine.
      // A point can carry a little extra width of its own ([4]): the verge's soft, wandering edge.
      const aw = halfWidth + (a[4] || 0);
      const bw = halfWidth + (b[4] || 0);
      const an = a[2] ? [a[2] * aw, a[3] * aw] : [nx * (aw / halfWidth), nz * (aw / halfWidth)];
      const bn = b[2] ? [b[2] * bw, b[3] * bw] : [nx * (bw / halfWidth), nz * (bw / halfWidth)];
      out.push(a[0] + an[0], y, a[1] + an[1], a[0] - an[0], y, a[1] - an[1], b[0] + bn[0], y, b[1] + bn[1]);
      out.push(b[0] + bn[0], y, b[1] + bn[1], a[0] - an[0], y, a[1] - an[1], b[0] - bn[0], y, b[1] - bn[1]);
    }
  }

  function buildRoads() {
    const group = new THREE.Group();
    const top = [];
    const shoulder = [];
    // The verge wanders a little in and out along the road in slow waves (lanes are drawn through points 3 m apart,
    // so nothing quicker would show), so its edge reads as worn earth rather than a ruled line; the road's own top
    // keeps its width. Each lane's waves start from where the lane starts, so a lane added elsewhere moves none of
    // them, and die away over the last few metres at each end, so the verge meets the round patches where lanes
    // join exactly.
    const verge = (points) => {
      if (points.length < 2) return points;
      const lengths = [0];
      for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
      const total = lengths[lengths.length - 1];
      const phase = (points[0][0] * 0.37 + points[0][1] * 0.61) % TAU;
      return points.map((p, i) => {
        const s = lengths[i];
        const fade = Math.min(1, s / 6, (total - s) / 6);
        const w = (0.24 * Math.sin(s * 0.19 + phase) + 0.12 * Math.sin(s * 0.41 + phase * 2.3)) * fade;
        return [p[0], p[1], p[2], p[3], w];
      });
    };
    const lay = (points, halfWidth = ROAD_HALF_WIDTH) => {
      ribbon(points, halfWidth, ROAD_Y + 0.07, top);
      ribbon(verge(points), halfWidth + 0.55, ROAD_Y + 0.035, shoulder);
    };
    // Each lane, with the side-to-side direction at every point taken from its neighbours, so the edges of
    // the ribbon curve as smoothly as the lane does.
    for (const road of ground().roads) {
      const list = road.points;
      if (list.length < 2) continue;
      const points = list.map((p, i) => {
        const prev = list[Math.max(0, i - 1)];
        const next = list[Math.min(list.length - 1, i + 1)];
        const tx = next.x - prev.x;
        const tz = next.z - prev.z;
        const l = Math.hypot(tx, tz) || 1;
        return [p.x, p.z, -tz / l, tx / l];
      });
      lay(points);
    }
    // Where lanes meet, a round patch of road so the join is clean.
    const patch = (list, x, z, r, y) => {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU;
        const a1 = ((i + 1) / n) * TAU;
        list.push(x, y, z, x + Math.cos(a1) * r, y, z + Math.sin(a1) * r, x + Math.cos(a0) * r, y, z + Math.sin(a0) * r);
      }
    };
    // And a round cap on every lane end that meets nothing, so a dead end reads as a turning circle, not a cut.
    const ends = [...ground().junctions];
    for (const road of ground().roads) {
      if (road.points.length < 2) continue;
      for (const end of [road.points[0], road.points[road.points.length - 1]]) {
        if (ends.every((e) => Math.hypot(e.x - end.x, e.z - end.z) > 0.5)) ends.push({ x: end.x, z: end.z });
      }
    }
    for (const end of ends) {
      patch(top, end.x, end.z, ROAD_HALF_WIDTH, ROAD_Y + 0.07);
      patch(shoulder, end.x, end.z, ROAD_HALF_WIDTH + 0.55, ROAD_Y + 0.035);
    }
    // The short drive from the lane to each green: two thirds of a lane wide, with the same edge as the road. It runs
    // to just inside the dark edging of the green's own lawn shape (greens.js), so a bulge or a dent always meets it.
    for (const green of ground().greens) {
      const dx = green.x - green.stop.x;
      const dz = green.z - green.stop.z;
      const l = Math.hypot(dx, dz) || 1;
      const reach = greenEdge(LAWN.r, green.id, LAWN.lump)(Math.atan2(-dz, -dx)) + 0.1;
      lay(
        [
          [green.stop.x, green.stop.z],
          [green.x - (dx / l) * reach, green.z - (dz / l) * reach],
        ],
        ROAD_HALF_WIDTH * (2 / 3)
      );
    }
    const make = (list, color, order) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
      geometry.computeVertexNormals();
      const material = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order });
      const m = mesh(geometry, material, { cast: false, receive: true });
      m.renderOrder = order;
      return m;
    };
    group.add(make(shoulder, palette.shoulder, 1), make(top, palette.road, 2));
    return group;
  }

  // A toll gate across the road into each province that is still locked.
  function buildGates() {
    const group = new THREE.Group();
    for (const gate of ground().gates) {
      const g = new THREE.Group();
      g.position.set(gate.x, ROAD_Y, gate.z);
      g.rotation.y = Math.atan2(gate.ux, gate.uz);
      for (const side of [-1, 1]) {
        const post = mesh(new THREE.BoxGeometry(0.7, 3.2, 0.7), standard(palette.cream));
        post.position.set(side * (ROAD_HALF_WIDTH + 0.9), 1.6, 0);
        const cap = mesh(new THREE.ConeGeometry(0.62, 0.7, 4), standard("#F0527A"));
        cap.rotation.y = Math.PI / 4;
        cap.position.set(side * (ROAD_HALF_WIDTH + 0.9), 3.55, 0);
        g.add(post, cap);
      }
      // The bar, in the Crown's red and white.
      for (let i = 0; i < 6; i++) {
        const piece = mesh(new THREE.BoxGeometry((ROAD_HALF_WIDTH * 2 + 1.4) / 6, 0.34, 0.26), standard(i % 2 ? palette.cream : "#F0527A"));
        piece.position.set(-ROAD_HALF_WIDTH - 0.7 + ((ROAD_HALF_WIDTH * 2 + 1.4) / 6) * (i + 0.5), 1.5, 0);
        g.add(piece);
      }
      group.add(g);
    }
    return group;
  }

  // Cloud over the unsurveyed: a locked province is there, and is nobody's business yet.
  const clouds = [];
  // All the puffs are one instanced mesh: a draw call, however many locked provinces there are.
  function buildClouds() {
    const group = new THREE.Group();
    clouds.length = 0;
    const spots = [];
    for (const zone of ground().zones) {
      if (zone.state !== "locked") continue;
      const rng = stream(`${zone.id}|cloud`);
      for (let i = 0; i < 34; i++) {
        const angle = rng() * TAU;
        const reach = Math.sqrt(rng()) * world().block * 0.4;
        const size = (8 + rng() * 9) * S;
        spots.push({ x: zone.x + Math.cos(angle) * reach, y: (4 + rng() * 6) * S, z: zone.z + Math.sin(angle) * reach, size, yaw: rng() * TAU, phase: rng() * TAU });
      }
    }
    if (!spots.length) return group;
    const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), standard(palette.cloud, { roughness: 1, transparent: true, opacity: 0.96 }), spots.length);
    spots.forEach((spot, i) => {
      clouds.push({ mesh: puffs, index: i, ...spot });
      placeCloud(clouds[i], spot.y);
    });
    puffs.computeBoundingSphere();
    // The puffs bob, so the sphere is grown to hold them wherever they are.
    puffs.boundingSphere.radius += 2;
    group.add(puffs);
    return group;
  }
  const cloudQuat = new THREE.Quaternion();
  const cloudPos = new THREE.Vector3();
  const cloudScale = new THREE.Vector3();
  const cloudMatrix = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  function placeCloud(cloud, y) {
    cloudPos.set(cloud.x, y, cloud.z);
    cloudQuat.setFromAxisAngle(UP, cloud.yaw);
    cloudScale.set(cloud.size, cloud.size * 0.5, cloud.size);
    cloudMatrix.compose(cloudPos, cloudQuat, cloudScale);
    cloud.mesh.setMatrixAt(cloud.index, cloudMatrix);
    cloud.mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    land,
    // The sea's surface (its material is the water's look: overworld/waterfx.js).
    sea,
    groundMesh: () => groundMesh,
    // A fresh ground, kept as the one painted from now on.
    rebuildGround() {
      groundMesh = buildGround();
      return groundMesh;
    },
    paintGround,
    refreshGround,
    buildRoads,
    buildGates,
    buildClouds,
    // The clouds over locked provinces bob.
    bobClouds(elapsed) {
      for (const cloud of clouds) placeCloud(cloud, cloud.y + Math.sin(elapsed * 0.5 + cloud.phase) * 0.8);
    },
  };
}
