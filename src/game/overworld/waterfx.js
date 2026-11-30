// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// The water's look (the owner, 2026-11-23: "water effects", prototyped together):
//   - The sea's own material (land.js) learns where the shore is and how deep the water is from a small depth map
//     of the nation's waters: paler, clearer water in the shallows, foam at the water's edge that laps and breaks into lace,
//     and a slow shimmer of light across the surface. One material, no more draw calls.
//   - Flecks drifting down the rivers, so the way each runs shows.
//   - Rings on the water: from the oars and behind the boat while it is rowed, and where a float lands or goes under.
// With reduced motion the shallows and the foam stay, and nothing moves: no lapping, no shimmer, no flecks, no
// rings. With high contrast the shallows tint and the shimmer go (the foam stays: it marks the water's edge).
import { WATER } from "../overworld-ground";
import { S } from "./constants";

// The depth map: one texel every DEPTH_CELL metres over the inland waters, filled a few rows a frame.
const DEPTH_CELL = 2;
// How much of it a frame, in asks of the ground's height (the slow part; a texel away from the shore costs a fifth of
// one): about 2 ms a frame on a desktop, over a second or so. Counted, not timed, so every device fills alike.
const DEPTH_WORK_PER_FRAME = 250;
// How deep "deep" is (metres under the surface): the water's bed sits 1.8 under it, at the map's own scale.
const DEEP = 1.8;
// How far past the waters' hard edges the depth map is measured on land (metres): beyond the drawn ground's softening
// (overworld-ground's MOUTH_ROUND / 4 = 3 * S), with room to spare.
const SOFT_REACH = 7 * S;
const RINGS = 24;
const FLECK_EVERY = 14 * S; // one fleck for so much river

// `light`: the light graphics tier (phones by default), where the shimmer is one layer of noise, not two plus a swell.
export function createWaterFx({ THREE, scene, sea, palette, reducedMotion, highContrast, ground, light = false }) {
  const moving = !reducedMotion;
  // --- The depth map and the sea's material ---------------------------------------------------------------
  // 0 at the water's edge and above it, 1 at full depth; outside the map (the open sea round the country) it reads 1.
  let depth = null; // { tex, data, w, h, x0, z0, row }
  const uniforms = {
    uDepth: { value: null },
    uDepthOrigin: { value: new THREE.Vector2() },
    uDepthSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color(highContrast ? palette.sea : "#9FE6DF") },
    uFoam: { value: new THREE.Color("#F4FBF8") },
    uShimmer: { value: highContrast ? 0 : 1 },
    uTint: { value: highContrast ? 0 : 1 },
  };
  const material = sea.material;
  // The shimmer is compiled in only where it shows (never with high contrast), in full only on the full tier.
  const shimmer = highContrast ? "none" : light || reducedMotion ? "lite" : "full";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (shimmer !== "none") shader.fragmentShader = `#define WATER_SHIMMER\n${shimmer === "full" ? "#define WATER_SHIMMER_FULL\n" : ""}${shader.fragmentShader}`;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWaterXZ;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWaterXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vWaterXZ;
uniform sampler2D uDepth;
uniform vec2 uDepthOrigin;
uniform vec2 uDepthSize;
uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform float uShimmer;
uniform float uTint;
float waterHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float waterNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(waterHash(i), waterHash(i + vec2(1.0, 0.0)), u.x), mix(waterHash(i + vec2(0.0, 1.0)), waterHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec2 uv = (vWaterXZ - uDepthOrigin) / uDepthSize;
  float inside = step(0.0, uv.x) * step(0.0, uv.y) * step(uv.x, 1.0) * step(uv.y, 1.0);
  float d = mix(1.0, texture2D(uDepth, clamp(uv, 0.0, 1.0)).r, inside);
  // The shallows: paler and clearer towards the edge.
  diffuseColor.rgb = mix(diffuseColor.rgb, uShallow, (1.0 - smoothstep(0.0, 0.7, d)) * 0.55 * uTint);
  // The foam at the edge, like the rings (the owner, 2026-11-24: organic): its width wanders along the shore and
  // breathes in and out, solid where it meets the bank and breaking into lace towards the open water, and a fainter
  // broken line of it washes in and out a little further off.
  float wander = waterNoise(vWaterXZ * 0.3 + vec2(uTime * 0.12, -uTime * 0.09));
  float lap = 0.12 + 0.05 * sin(uTime * 1.1 + vWaterXZ.x * 0.21 + vWaterXZ.y * 0.17) + 0.1 * (wander - 0.5);
  float lace = smoothstep(0.32, 0.62, waterNoise(vWaterXZ * 0.85 - vec2(uTime * 0.06, uTime * 0.04)));
  float edge = 1.0 - smoothstep(lap * 0.45, lap, d);
  float foam = edge * mix(1.0, lace, smoothstep(lap * 0.2, lap, d));
  float wash = lap * 1.9 + 0.05 * sin(uTime * 0.7 + vWaterXZ.y * 0.13 - vWaterXZ.x * 0.11);
  foam = max(foam, (1.0 - smoothstep(0.0, 0.035, abs(d - wash))) * lace * 0.55);
  foam *= step(0.004, d);
  diffuseColor.rgb = mix(diffuseColor.rgb, uFoam, foam * 0.85);
  diffuseColor.a = mix(diffuseColor.a, 0.95, foam);
#ifdef WATER_SHIMMER
  // The shimmer: slow streaks of light drifting across (stretched across the light), stronger out in deeper water.
  vec2 p = vWaterXZ * vec2(0.32, 0.12);
#ifdef WATER_SHIMMER_FULL
  float n = waterNoise(p + vec2(uTime * 0.09, uTime * 0.05)) * 0.55 + waterNoise(p * 2.1 - vec2(uTime * 0.07, -uTime * 0.11)) * 0.45;
  float swell = waterNoise(vWaterXZ * 0.02 + vec2(uTime * 0.02, 0.0));
  diffuseColor.rgb += vec3(0.03) * (swell - 0.5) * uShimmer;
#else
  float n = waterNoise(p + vec2(uTime * 0.09, uTime * 0.05)) * 0.9 + 0.05;
#endif
  float glint = smoothstep(0.72, 0.8, n) * (0.35 + 0.65 * smoothstep(0.1, 0.6, d));
  diffuseColor.rgb += vec3(0.11, 0.13, 0.12) * glint * uShimmer;
#endif
}`
      );
  };
  material.customProgramCacheKey = () => `waterfx-${shimmer}`;
  material.needsUpdate = true;

  function buildDepth() {
    const lie = ground();
    const shapes = lie.waters?.shapes || [];
    if (depth) depth.tex.dispose();
    depth = null;
    // (No waters: no map, and the old one's shallows not left on the sea: the shader reads all of it as deep.)
    uniforms.uDepth.value = null;
    uniforms.uDepthOrigin.value.set(1e7, 1e7);
    if (!shapes.length) return;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const shape of shapes) {
      for (const p of shape.kind === "lake" ? shape.lobes : shape.points) {
        const r = (p.r || shape.half || 0) + 12 * S;
        x0 = Math.min(x0, p.x - r);
        x1 = Math.max(x1, p.x + r);
        z0 = Math.min(z0, p.z - r);
        z1 = Math.max(z1, p.z + r);
      }
    }
    const w = Math.ceil((x1 - x0) / DEPTH_CELL) + 1;
    const h = Math.ceil((z1 - z0) / DEPTH_CELL) + 1;
    // Until a row is measured it reads deep (no foam where nothing is known yet).
    const data = new Uint8Array(w * h).fill(255);
    const tex = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    depth = { tex, data, w, h, x0, z0, row: 0, lie };
    uniforms.uDepth.value = tex;
    uniforms.uDepthOrigin.value.set(x0, z0);
    uniforms.uDepthSize.value.set((w - 1) * DEPTH_CELL, (h - 1) * DEPTH_CELL);
  }

  // A few rows of the depth map a frame: only near the waters is the ground's height asked (it is the slow part).
  function fillDepth() {
    if (!depth || depth.row >= depth.h) return false;
    const { data, w, x0, z0, lie } = depth;
    // Measured on the ground as drawn (rounded mouths, joins and lobes: overworld-ground's drawnHeightAt), not the
    // waters' own hard edges, or the foam traces the old corners through the softened shore (the owner, 2026-11-30).
    const heightOf = typeof lie.drawnHeightAt === "function" ? lie.drawnHeightAt : lie.heightAt;
    // Row by row until this frame's share of work is done (always at least a row).
    let work = 0;
    let j = depth.row;
    for (; j < depth.h && (j === depth.row || work < DEPTH_WORK_PER_FRAME); j++) {
      const z = z0 + j * DEPTH_CELL;
      for (let i = 0; i < w; i++) {
        const x = x0 + i * DEPTH_CELL;
        const out = lie.outsideWaters(x, z);
        let v;
        work += 0.2;
        // The band is reckoned on the hard edges (quick); its land side is wider than the softening ever reaches
        // (the drawn water runs at most 3 * S past the hard edge), so the drawn edge is always measured.
        if (out < -4 * S) v = 1;
        else if (out > SOFT_REACH) v = 0;
        else {
          // The drawn ground's height costs about half as much again as the hard one's, so it counts for more and a
          // frame's cost stays where it was (the map just takes a little longer to fill).
          work += heightOf === lie.heightAt ? 1 : 1.5;
          v = Math.max(0, Math.min(1, (WATER - heightOf(x, z)) / DEEP));
        }
        data[j * w + i] = Math.round(v * 255);
      }
    }
    depth.row = j;
    depth.tex.needsUpdate = true;
    return depth.row < depth.h;
  }

  // --- Flecks down the rivers ------------------------------------------------------------------------------
  let flecks = null; // { mesh, list: [{ river, s, across, speed }] }
  const fleckGeometry = new THREE.PlaneGeometry(0.28 * S, 1.6 * S);
  fleckGeometry.rotateX(-Math.PI / 2);
  const fleckMaterial = new THREE.MeshBasicMaterial({ color: "#EAFBF7", transparent: true, opacity: 0.55, depthWrite: false });
  const dummy = new THREE.Object3D();
  function buildFlecks() {
    if (flecks) {
      scene.remove(flecks.mesh);
      flecks.mesh.dispose();
      flecks = null;
    }
    if (!moving) return;
    const rivers = (ground().waters?.shapes || [])
      .filter((s) => s.kind === "river" && s.points.length > 2)
      .map((shape) => {
        const at = [0];
        for (let i = 1; i < shape.points.length; i++) at.push(at[i - 1] + Math.hypot(shape.points[i].x - shape.points[i - 1].x, shape.points[i].z - shape.points[i - 1].z));
        return { shape, at, length: at[at.length - 1] };
      });
    const list = [];
    let seed = 1;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (const river of rivers) {
      const n = Math.max(2, Math.round(river.length / FLECK_EVERY));
      for (let k = 0; k < n; k++) list.push({ river, s: (k + rnd()) * (river.length / n), across: (rnd() * 2 - 1) * 0.6, speed: (1.6 + rnd() * 1.2) * S, life: rnd() });
    }
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(fleckGeometry, fleckMaterial, list.length);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    flecks = { mesh, list };
  }
  const along = { x: 0, z: 0, ux: 0, uz: 0, half: 0 }; // riverAt's answer, reused (it is asked for every fleck, every frame)
  function riverAt(river, s) {
    const { shape, at } = river;
    let i = 1;
    while (i < at.length - 1 && at[i] < s) i += 1;
    const p = shape.points[i - 1];
    const q = shape.points[i];
    const len = at[i] - at[i - 1] || 1;
    const t = Math.max(0, Math.min(1, (s - at[i - 1]) / len));
    const w = (p.w ?? 1) + ((q.w ?? 1) - (p.w ?? 1)) * t;
    along.x = p.x + (q.x - p.x) * t;
    along.z = p.z + (q.z - p.z) * t;
    along.ux = (q.x - p.x) / len;
    along.uz = (q.z - p.z) / len;
    along.half = shape.half * w;
    return along;
  }
  function updateFlecks(dt) {
    if (!flecks) return;
    const { mesh, list } = flecks;
    for (let k = 0; k < list.length; k++) {
      const f = list[k];
      f.s += f.speed * dt;
      f.life += dt / 9;
      if (f.s > f.river.length - 2 || f.life > 1) {
        f.s = Math.random() * f.river.length * 0.9;
        f.across = (Math.random() * 2 - 1) * 0.6;
        f.life = 0;
      }
      const p = riverAt(f.river, f.s);
      // Fades in and out over its life (by its size: the instances share one material).
      const grow = Math.sin(Math.PI * Math.min(1, f.life));
      dummy.position.set(p.x - p.uz * p.half * f.across, WATER + 0.03, p.z + p.ux * p.half * f.across);
      dummy.rotation.set(0, Math.atan2(p.ux, p.uz), 0);
      dummy.scale.setScalar(0.2 + 0.8 * grow);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // --- Rings on the water -----------------------------------------------------------------------------------
  // Each ring is a flat square drawn by a small shader: a wobbly band that thins and breaks up as it spreads, so no two
  // look alike (`seed`), and, for the boat's wake, only its back half (`arc`), stretched sideways into a crescent.
  const ringGeometry = new THREE.PlaneGeometry(2, 2);
  ringGeometry.rotateX(-Math.PI / 2);
  const ringVertex = `
varying vec2 vRing;
void main() {
  vRing = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
  const ringFragment = `
varying vec2 vRing;
uniform float uT;
uniform float uSeed;
uniform float uArc;
uniform float uStrength;
uniform vec3 uColor;
void main() {
  float r = length(vRing);
  float a = atan(vRing.y, vRing.x);
  // A wobbly edge, different for every ring.
  float wob = 1.0 + 0.09 * sin(a * 3.0 + uSeed * 6.3) + 0.05 * sin(a * 5.0 - uSeed * 11.7) + 0.03 * sin(a * 9.0 + uSeed * 2.1);
  float rr = r / wob;
  float w = mix(0.16, 0.06, uT);
  float band = smoothstep(0.86 - w, 0.86 - w * 0.35, rr) * (1.0 - smoothstep(0.86, 0.86 + w * 0.3, rr));
  // Breaking into arcs as it spreads.
  float br = 0.55 + 0.3 * sin(a * 4.0 + uSeed * 9.1) + 0.25 * sin(a * 7.0 - uSeed * 3.7);
  float breaks = mix(1.0, smoothstep(0.25, 0.65, br), clamp(uT * 1.4, 0.0, 1.0));
  // The wake's crescents: the half behind the boat (turned to its heading, local +z is ahead).
  float behind = smoothstep(-0.15, 0.55, -vRing.y / max(r, 0.001));
  float mask = mix(1.0, behind, uArc);
  float fade = pow(1.0 - uT, 1.4);
  float alpha = band * breaks * mask * fade * uStrength;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uColor, alpha);
}`;
  const rings = [];
  for (let k = 0; k < RINGS; k++) {
    const m = new THREE.Mesh(
      ringGeometry,
      new THREE.ShaderMaterial({
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        uniforms: { uT: { value: 0 }, uSeed: { value: 0 }, uArc: { value: 0 }, uStrength: { value: 0 }, uColor: { value: new THREE.Color("#F4FBF8") } },
        transparent: true,
        depthWrite: false,
      })
    );
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    rings.push({ mesh: m, age: 1, life: 1, from: 1, to: 2, stretch: 1, drift: null });
  }
  let nextRing = 0;
  // A ring at (x, z): spreading from `from` to `to` metres across over `life` seconds. `heading` and `arc` (0 to 1)
  // for a wake's crescent, open to the front, `stretch` its width over its length; `drift` { x, z } metres a second.
  function ring(x, z, { from = 0.4 * S, to = 2.4 * S, life = 1.6, strength = 0.7, arc = 0, heading = Math.random() * Math.PI * 2, stretch = 1, drift = null } = {}) {
    if (!moving) return;
    const r = rings[nextRing];
    nextRing = (nextRing + 1) % RINGS;
    r.mesh.position.set(x, WATER + 0.04, z);
    r.mesh.rotation.set(0, heading, 0);
    const u = r.mesh.material.uniforms;
    u.uSeed.value = Math.random() * 10;
    u.uArc.value = arc;
    u.uStrength.value = strength;
    u.uT.value = 0;
    Object.assign(r, { age: 0, life, from, to, stretch, drift });
    r.mesh.visible = true;
  }
  function updateRings(dt) {
    for (const r of rings) {
      if (!r.mesh.visible) continue;
      r.age += dt;
      const t = r.age / r.life;
      if (t >= 1) {
        r.mesh.visible = false;
        continue;
      }
      const ease = 1 - (1 - t) * (1 - t);
      const size = r.from + (r.to - r.from) * ease;
      r.mesh.scale.set(size * r.stretch, 1, size);
      if (r.drift) {
        r.mesh.position.x += r.drift.x * dt;
        r.mesh.position.z += r.drift.z * dt;
      }
      r.mesh.material.uniforms.uT.value = t;
    }
  }
  const ringsBusy = () => rings.some((r) => r.mesh.visible);

  // The boat's wake: a swirl where each blade goes in (`catches`, from the stroke), and crescents shed behind it
  // that spread and fall back, so together they trail out in a V.
  let lastCatches = null;
  let wakeIn = 0;
  function wake(dt, boat, catches) {
    if (!moving || !boat) {
      lastCatches = null;
      return;
    }
    const fx = Math.sin(boat.heading);
    const fz = Math.cos(boat.heading);
    if (lastCatches !== null && catches !== lastCatches) {
      for (const side of [-1, 1]) {
        // Where the blade goes in: out beyond the rowlock and forward, towards the bow (car.js, the catch).
        const x = boat.x + fz * side * 2.9 * S + fx * 1.2 * S;
        const z = boat.z - fx * side * 2.9 * S + fz * 1.2 * S;
        ring(x, z, { from: 0.25 * S, to: 1.3 * S, life: 1.5, strength: 0.65, stretch: 0.8 });
      }
    }
    lastCatches = catches;
    if (boat.speed < 1.2) return;
    wakeIn -= dt;
    if (wakeIn <= 0) {
      wakeIn = 0.32;
      const speed = boat.speed;
      ring(boat.x - fx * 2.4 * S, boat.z - fz * 2.4 * S, {
        from: 0.9 * S,
        to: 2.4 * S + speed * 0.22 * S,
        life: 2.2,
        strength: 0.5,
        arc: 1,
        heading: boat.heading,
        stretch: 1.5,
        drift: { x: -fx * speed * 0.15, z: -fz * speed * 0.15 },
      });
    }
  }

  return {
    // A fresh map: measure its waters again, and set the rivers' flecks going.
    rebuild() {
      buildDepth();
      buildFlecks();
    },
    // Returns true while there is something still to work out (the depth map), so the map keeps drawing.
    update(dt, elapsed, boat, catches = 0) {
      const filling = fillDepth();
      if (moving) uniforms.uTime.value = elapsed;
      wake(dt, boat, catches);
      updateFlecks(dt);
      updateRings(dt);
      return filling || ringsBusy();
    },
    ring,
    // The depth map as it stands (for tests): { data, w, h, x0, z0, cell }, or null.
    depthMap: () => (depth ? { data: depth.data, w: depth.w, h: depth.h, x0: depth.x0, z0: depth.z0, cell: DEPTH_CELL } : null),
    dispose() {
      if (depth) depth.tex.dispose();
      depth = null;
      uniforms.uDepth.value = null;
      if (flecks) {
        scene.remove(flecks.mesh);
        flecks.mesh.dispose();
      }
      fleckGeometry.dispose();
      fleckMaterial.dispose();
      for (const r of rings) {
        scene.remove(r.mesh);
        r.mesh.material.dispose();
      }
      ringGeometry.dispose();
      material.onBeforeCompile = () => {};
    },
  };
}
