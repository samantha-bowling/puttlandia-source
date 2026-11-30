import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  colorway: {
    type: 'choice',
    default: 'pumpkin-stripe',
    options: ['pumpkin-stripe', 'cranberry-stripe', 'moss-stripe', 'bare'],
  },
  crown: { type: 'color', default: '#d9652b' },
  crownAlt: { type: 'color', default: '#c98a4b' },
  stripeA: { type: 'color', default: '#d9652b' },
  stripeB: { type: 'color', default: '#efe2c6' },
  cuffs: { type: 'color', default: '#9e2f45' },
  scarf: { type: 'color', default: '#6d7d3a' },
  bark: { type: 'color', default: '#574836' },
};

const COLORWAYS = {
  'pumpkin-stripe': {
    crown: '#d9652b',
    crownAlt: '#c98a4b',
    stripeA: '#d9652b',
    stripeB: '#efe2c6',
    cuffs: '#9e2f45',
    scarf: '#6d7d3a',
    bark: '#574836',
  },
  'cranberry-stripe': {
    crown: '#9e2f45',
    crownAlt: '#c98a4b',
    stripeA: '#9e2f45',
    stripeB: '#efe2c6',
    cuffs: '#d9652b',
    scarf: '#2a3f8f',
    bark: '#574836',
  },
  'moss-stripe': {
    crown: '#c9a24a',
    crownAlt: '#d9652b',
    stripeA: '#6d7d3a',
    stripeB: '#efe2c6',
    cuffs: '#b63735',
    scarf: '#d9652b',
    bark: '#574836',
  },
  bare: {
    crown: '#9e2f45',
    crownAlt: '#d9b25f',
    stripeA: '#9e2f45',
    stripeB: '#d9b25f',
    cuffs: '#efe2c6',
    scarf: '#6d7d3a',
    bark: '#574836',
  },
};

function paintGeometry(geometry, hexColor) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function addRaw(list, positions, hexColor) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  list.push(paintGeometry(g, hexColor));
  g.dispose();
}

function pushTri(pos, a, b, c) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(pos, a, b, c, d) {
  pushTri(pos, a, b, c);
  pushTri(pos, a, c, d);
}

/**
 * Plush rounded ribbed cuff: 2 vertical sub-bands that bulge outward in the middle
 * with deep, crisp alternating rib valleys + subtle groove shading for unmistakable knit ribs.
 */
function addPillowedRibbedCuff(
  list,
  yBot,
  yTop,
  rBotIn,
  rBotOut,
  rMidIn,
  rMidOut,
  rTopIn,
  rTopOut,
  ridges,
  hexColor,
) {
  const n = ridges * 2;
  const yMid = (yBot + yTop) * 0.5;
  const botRing = [];
  const midRing = [];
  const topRing = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const isOuter = i % 2 === 0;
    const rb = isOuter ? rBotOut : rBotIn;
    const rm = isOuter ? rMidOut : rMidIn;
    const rt = isOuter ? rTopOut : rTopIn;
    botRing.push([sa * rb, yBot, ca * rb]);
    midRing.push([sa * rm, yMid, ca * rm]);
    topRing.push([sa * rt, yTop, ca * rt]);
  }
  const ridgePos = [];
  const valleyPos = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const target = i % 2 === 0 ? ridgePos : valleyPos;
    pushQuad(target, botRing[i], botRing[j], midRing[j], midRing[i]);
    pushQuad(target, midRing[i], midRing[j], topRing[j], topRing[i]);
  }
  const baseCol = new THREE.Color(hexColor);
  const grooveHex = '#' + baseCol.clone().multiplyScalar(0.86).getHexString();
  addRaw(list, ridgePos, hexColor);
  addRaw(list, valleyPos, grooveHex);
}

/**
 * Pillowed knit stripe band: tucks inward at yBot & yTop seams and bulges
 * softly outward at yMid so every stripe reads as plush chunky wool.
 */
function addPillowedBand(list, yBot, yTop, rBot, rMid, rTop, segs, hexColor, rotY = 0) {
  const yMid = (yBot + yTop) * 0.5;
  const bot = [];
  const mid = [];
  const top = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + rotY;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    bot.push([sa * rBot, yBot, ca * rBot]);
    mid.push([sa * rMid, yMid, ca * rMid]);
    top.push([sa * rTop, yTop, ca * rTop]);
  }
  const pos = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    pushQuad(pos, bot[i], bot[j], mid[j], mid[i]);
    pushQuad(pos, mid[i], mid[j], top[j], top[i]);
  }
  addRaw(list, pos, hexColor);
}

/**
 * Grounded organic rounder 7-sided root flare strictly at y = 0 (19 tris).
 */
function addRootFlare(list, hexColor) {
  const segs = 7;
  const flareRadii = [0.54, 0.47, 0.55, 0.46, 0.53, 0.48, 0.51];
  const r0 = [];
  const r1 = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + 0.18;
    const flare = flareRadii[i];
    const topR = 0.362;
    r0.push([Math.sin(a) * flare, 0.0, Math.cos(a) * flare]);
    r1.push([Math.sin(a) * topR, 0.25, Math.cos(a) * topR]);
  }
  const pos = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    pushQuad(pos, r0[i], r0[j], r1[j], r1[i]);
  }
  // Watertight bottom fan at y = 0 (5 tris)
  for (let i = 1; i < segs - 1; i++) {
    pushTri(pos, r0[0], r0[i + 1], r0[i]);
  }
  addRaw(list, pos, hexColor);
}

/**
 * Tapered multi-sided branch between two 3D points.
 */
function addBranch(list, p0, p1, r0, r1, segs, hexColor, capEnd = true) {
  const v0 = new THREE.Vector3(...p0);
  const v1 = new THREE.Vector3(...p1);
  const dir = new THREE.Vector3().subVectors(v1, v0);
  const len = dir.length();
  if (len < 1e-4) return;
  dir.normalize();
  const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const sideA = new THREE.Vector3().crossVectors(dir, up).normalize();
  const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize();

  const ring0 = [];
  const ring1 = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = sideA.x * ca + sideB.x * sa;
    const ny = sideA.y * ca + sideB.y * sa;
    const nz = sideA.z * ca + sideB.z * sa;
    ring0.push([v0.x + nx * r0, v0.y + ny * r0, v0.z + nz * r0]);
    ring1.push([v1.x + nx * r1, v1.y + ny * r1, v1.z + nz * r1]);
  }
  const pos = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    pushQuad(pos, ring0[i], ring0[j], ring1[j], ring1[i]);
  }
  if (capEnd) {
    for (let i = 1; i < segs - 1; i++) {
      pushTri(pos, ring1[0], ring1[i], ring1[i + 1]);
    }
  }
  addRaw(list, pos, hexColor);
}

/**
 * Pillowed looped wool wrap hugging a branch (2 sub-bands bulging at center, 20 tris for 5 segs).
 */
function addBranchWrap(list, p0, p1, rEnd, rMid, segs, hexColor) {
  const v0 = new THREE.Vector3(...p0);
  const v1 = new THREE.Vector3(...p1);
  const vm = new THREE.Vector3().addVectors(v0, v1).multiplyScalar(0.5);
  const dir = new THREE.Vector3().subVectors(v1, v0).normalize();
  const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const sideA = new THREE.Vector3().crossVectors(dir, up).normalize();
  const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize();

  const ring0 = [];
  const ringM = [];
  const ring1 = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = sideA.x * ca + sideB.x * sa;
    const ny = sideA.y * ca + sideB.y * sa;
    const nz = sideA.z * ca + sideB.z * sa;
    ring0.push([v0.x + nx * rEnd, v0.y + ny * rEnd, v0.z + nz * rEnd]);
    ringM.push([vm.x + nx * rMid, vm.y + ny * rMid, vm.z + nz * rMid]);
    ring1.push([v1.x + nx * rEnd, v1.y + ny * rEnd, v1.z + nz * rEnd]);
  }
  const pos = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    pushQuad(pos, ring0[i], ring0[j], ringM[j], ringM[i]);
    pushQuad(pos, ringM[i], ringM[j], ring1[j], ring1[i]);
  }
  addRaw(list, pos, hexColor);
}

/**
 * Plump crowned braided cable-knit rope link (8 tris: 2 crowned yarn slopes x 2 longitudinal
 * segments, tucked cleanly into the trunk at both ends and back, crisp yarn highlight/shadow split).
 */
function addPlumpCableLink(list, w, h, d, cx, cy, zBase, rz, hexColor) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const c = Math.cos(rz);
  const s = Math.sin(rz);

  function ringAt(yLocal, widthScale, depthScale) {
    const rw = hw * widthScale;
    const rd = d * depthScale;
    const pts = [
      [-rw, yLocal, -0.015],
      [0, yLocal, rd],
      [rw, yLocal, -0.015],
    ];
    return pts.map(([x, y, z]) => [
      cx + x * c - y * s,
      cy + x * s + y * c,
      zBase + z,
    ]);
  }

  const bot = ringAt(-hh, 0.58, 0.28);
  const mid = ringAt(0, 1.0, 1.0);
  const top = ringAt(hh, 0.58, 0.28);

  const pos = [];
  for (let i = 0; i < 2; i++) {
    pushQuad(pos, bot[i], bot[i + 1], mid[i + 1], mid[i]);
    pushQuad(pos, mid[i], mid[i + 1], top[i + 1], top[i]);
  }
  addRaw(list, pos, hexColor);
}

/**
 * Lofted curved ribbon for softly draped knitted scarf ends (8 tris per segment + 2 end cap).
 */
function addCurvedRibbon(list, stations, segColors, capStart = false, capEnd = true) {
  const rings = stations.map(({ pos, right, forward, w, d }) => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const p = new THREE.Vector3(...pos);
    const r = new THREE.Vector3(...right).normalize();
    const f = new THREE.Vector3(...forward).normalize();
    return [
      p.clone().addScaledVector(r, -hw).addScaledVector(f, hd).toArray(), // front-left
      p.clone().addScaledVector(r, hw).addScaledVector(f, hd).toArray(), // front-right
      p.clone().addScaledVector(r, hw).addScaledVector(f, -hd).toArray(), // back-right
      p.clone().addScaledVector(r, -hw).addScaledVector(f, -hd).toArray(), // back-left
    ];
  });

  for (let s = 0; s < stations.length - 1; s++) {
    const a = rings[s];
    const b = rings[s + 1];
    const pos = [];
    // Stations run top -> bottom, so outward winding is b[i] -> b[j] -> a[j] -> a[i]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      pushQuad(pos, b[i], b[j], a[j], a[i]);
    }
    if (s === 0 && capStart) {
      pushQuad(pos, a[0], a[1], a[2], a[3]);
    }
    if (s === stations.length - 2 && capEnd) {
      pushQuad(pos, b[0], b[3], b[2], b[1]);
    }
    addRaw(list, pos, segColors[s]);
  }
}

/**
 * Chunky blunt-tipped 3-sided wool fringe tuft (7 tris, soft plush yarn end, never spiky).
 */
function addSoftTassel(list, x, y, z, w, h, d, hexColor, rx = 0, ry = 0, rz = 0) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const verts = [
    [-hw, 0, hd],
    [hw, 0, hd],
    [0, 0, -hd],
    [-hw * 0.68, -h, hd * 0.68],
    [hw * 0.68, -h, hd * 0.68],
    [0, -h, -hd * 0.68],
  ];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  const v = new THREE.Vector3();
  const pts = verts.map(([vx, vy, vz]) => {
    v.set(vx, vy, vz).applyQuaternion(q);
    return [v.x + x, v.y + y, v.z + z];
  });
  const [t0, t1, t2, b0, b1, b2] = pts;
  const pos = [];
  pushQuad(pos, b0, b1, t1, t0);
  pushQuad(pos, b1, b2, t2, t1);
  pushQuad(pos, b2, b0, t0, t2);
  pushTri(pos, b0, b2, b1);
  addRaw(list, pos, hexColor);
}

/**
 * Autumn broadleaf canopy blob with warm two-tone facet shading (upper sunlit facets
 * slightly warmer/brighter, underside facets gently deepened, 20 tris).
 */
function addShadedCrownBlob(list, cx, cy, cz, sx, sy, sz, rotY, rotZ, primaryHex, secondaryHex) {
  const raw = new THREE.IcosahedronGeometry(1, 0);
  raw.scale(sx, sy, sz);
  if (rotZ) raw.rotateZ(rotZ);
  if (rotY) raw.rotateY(rotY);
  raw.translate(cx, cy, cz);

  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();

  const posAttr = g.attributes.position;
  const normAttr = g.attributes.normal;
  const count = posAttr.count;
  const baseCol = new THREE.Color(primaryHex);
  const warmCol = new THREE.Color(secondaryHex);
  const deepCol = baseCol.clone().multiplyScalar(0.84);
  const litCol = baseCol.clone().lerp(warmCol, 0.28);
  const tmp = new THREE.Color();
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 3) {
    const ny = (normAttr.getY(i) + normAttr.getY(i + 1) + normAttr.getY(i + 2)) / 3;
    if (ny > 0.25) {
      tmp.copy(baseCol).lerp(litCol, Math.min(1, (ny - 0.25) * 1.1));
    } else if (ny < -0.15) {
      tmp.copy(baseCol).lerp(deepCol, Math.min(1, (-ny - 0.15) * 1.1));
    } else {
      tmp.copy(baseCol);
    }
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = tmp.r;
      colors[(i + k) * 3 + 1] = tmp.g;
      colors[(i + k) * 3 + 2] = tmp.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  list.push(g);
}

export function createAsset(opts = {}) {
  const colorwayKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];
  const col = {
    crown: opts.crown ?? preset.crown,
    crownAlt: opts.crownAlt ?? preset.crownAlt,
    stripeA: opts.stripeA ?? preset.stripeA,
    stripeB: opts.stripeB ?? preset.stripeB,
    cuffs: opts.cuffs ?? preset.cuffs,
    scarf: opts.scarf ?? preset.scarf,
    bark: opts.bark ?? preset.bark,
  };
  const isBare = colorwayKey === 'bare';

  const parts = [];

  // 1. Grounded organic root flare at y = 0 (22 tris)
  addRootFlare(parts, col.bark);

  // 2. Plush pillowed knitted trunk sleeve (y = 0.20..2.24m, strictly within r <= 0.45m)
  // Bottom plush rolled ribbed cuff with deep crisp knit ribs (6 chunky ridges, 48 tris)
  addPillowedRibbedCuff(parts, 0.20, 0.44, 0.335, 0.388, 0.365, 0.442, 0.346, 0.398, 6, col.cuffs);

  // 6 alternating pillowed knit stripe bands tucking at every seam (7-sided x 2 sub-bands = 168 tris)
  const stripeCount = 6;
  const yStart = 0.43;
  const yEnd = 2.01;
  const bandH = (yEnd - yStart) / stripeCount;
  const seamRadii = [0.376, 0.384, 0.386, 0.384, 0.378, 0.372, 0.365];
  const bulgeExtra = [0.032, 0.034, 0.035, 0.034, 0.032, 0.030];
  const rotY = Math.PI / 7; // aligns a flat front face squarely at +z for the cable panel
  for (let i = 0; i < stripeCount; i++) {
    const yb = yStart + i * bandH;
    const yt = yb + bandH;
    const rBot = seamRadii[i];
    const rTop = seamRadii[i + 1];
    const rMid = Math.max(rBot, rTop) + bulgeExtra[i];
    const hex = i % 2 === 0 ? col.stripeA : col.stripeB;
    addPillowedBand(parts, yb, yt, rBot, rMid, rTop, 7, hex, rotY);
  }

  // Top plush rolled ribbed cuff hugging the emerging bark (6 chunky ridges, 48 tris)
  addPillowedRibbedCuff(parts, 2.00, 2.24, 0.340, 0.392, 0.356, 0.432, 0.288, 0.338, 6, col.cuffs);

  // Plumper raised twisted cable panel up the front (+z), within r = 0.442m (4 links x 8 = 32 tris)
  for (let i = 0; i < 4; i++) {
    const cy = 0.62 + i * 0.39;
    const tilt = i % 2 === 0 ? 0.34 : -0.34;
    const offsetX = i % 2 === 0 ? -0.026 : 0.026;
    addPlumpCableLink(parts, 0.168, 0.44, 0.068, offsetX, cy, 0.372, tilt, col.cuffs);
  }

  // 3. Bare upper trunk emerging thinner than the knitted sleeve (y = 2.16..3.35m, 12 tris)
  addBranch(parts, [0, 2.16, 0], [0.04, 3.35, -0.04], 0.31, 0.22, 6, col.bark, false);

  // Low branch to front-right (+x, +z) wearing the soft draped knitted scarf (13 tris)
  const bStart = [0.15, 2.52, 0.05];
  const bMid = [0.98, 2.86, 0.34];
  addBranch(parts, bStart, bMid, 0.15, 0.095, 5, col.bark, true);

  // 4. Soft draped branch scarf: fuller pillowed loop wrap + 2 curved striped ends + soft fringe
  // Pillowed wool wrap around the low branch (20 tris)
  addBranchWrap(parts, [0.50, 2.66, 0.17], [0.78, 2.79, 0.27], 0.145, 0.205, 5, col.scarf);

  // Curved hanging end 1 (front-left of knot, gently curving forward/down, 18 tris)
  addCurvedRibbon(
    parts,
    [
      { pos: [0.58, 2.64, 0.27], right: [0.95, 0, -0.30], forward: [0.30, 0, 0.95], w: 0.145, d: 0.058 },
      { pos: [0.60, 2.34, 0.35], right: [0.96, 0.06, -0.26], forward: [0.26, -0.08, 0.96], w: 0.142, d: 0.056 },
      { pos: [0.64, 2.18, 0.37], right: [0.95, 0.10, -0.28], forward: [0.28, -0.14, 0.95], w: 0.136, d: 0.052 },
    ],
    [col.scarf, col.stripeB],
    false,
    true,
  );

  // Curved hanging end 2 (outer right of knot, slightly longer with soft sway, 18 tris)
  addCurvedRibbon(
    parts,
    [
      { pos: [0.73, 2.64, 0.25], right: [0.94, 0, 0.34], forward: [-0.34, 0, 0.94], w: 0.138, d: 0.055 },
      { pos: [0.78, 2.28, 0.22], right: [0.92, -0.06, 0.38], forward: [-0.38, 0.06, 0.92], w: 0.136, d: 0.052 },
      { pos: [0.83, 2.09, 0.20], right: [0.90, -0.12, 0.40], forward: [-0.40, 0.10, 0.90], w: 0.130, d: 0.048 },
    ],
    [col.scarf, col.stripeB],
    false,
    true,
  );

  // Soft tapered fringe tassels at bottom of both draped ends (4 x 3 = 12 tris)
  addSoftTassel(parts, 0.60, 2.19, 0.38, 0.056, 0.115, 0.048, col.scarf, 0.12, 0.22, 0.10);
  addSoftTassel(parts, 0.68, 2.19, 0.36, 0.056, 0.115, 0.048, col.scarf, 0.10, 0.22, 0.04);
  addSoftTassel(parts, 0.79, 2.10, 0.21, 0.054, 0.115, 0.046, col.scarf, -0.08, -0.28, -0.14);
  addSoftTassel(parts, 0.87, 2.10, 0.19, 0.054, 0.115, 0.046, col.scarf, -0.10, -0.28, -0.20);

  if (isBare) {
    // 5 gnarled sculptural autumn limbs with organic elbows & forks (NO leaves!)
    // Limb 1 (gnarled extension of low scarf branch + fork)
    addBranch(parts, bMid, [1.46, 3.24, 0.56], 0.095, 0.072, 4, col.bark, false);
    addBranch(parts, [1.46, 3.24, 0.56], [1.82, 3.64, 0.74], 0.072, 0.036, 4, col.bark, true);
    addBranch(parts, [1.40, 3.20, 0.54], [1.86, 3.02, 0.98], 0.062, 0.032, 3, col.bark, true);

    // Limb 2 (left-front gnarled primary + upper fork)
    addBranch(parts, [-0.10, 2.86, 0.05], [-0.92, 3.68, 0.44], 0.155, 0.105, 4, col.bark, false);
    addBranch(parts, [-0.92, 3.68, 0.44], [-1.62, 4.22, 0.74], 0.105, 0.048, 4, col.bark, true);
    addBranch(parts, [-0.88, 3.64, 0.42], [-1.66, 4.62, 0.10], 0.085, 0.038, 3, col.bark, true);

    // Limb 3 (center-top sculptural leader + fork)
    addBranch(parts, [0.04, 3.30, -0.04], [0.16, 4.28, -0.10], 0.18, 0.115, 4, col.bark, false);
    addBranch(parts, [0.16, 4.28, -0.10], [0.24, 5.05, -0.18], 0.115, 0.052, 4, col.bark, true);
    addBranch(parts, [0.14, 4.24, -0.09], [0.92, 5.36, -0.34], 0.092, 0.038, 3, col.bark, true);

    // Limb 4 (back-right gnarled primary + fork)
    addBranch(parts, [0.08, 3.04, -0.10], [0.84, 3.74, -0.62], 0.145, 0.095, 4, col.bark, false);
    addBranch(parts, [0.84, 3.74, -0.62], [1.48, 4.38, -1.04], 0.095, 0.044, 4, col.bark, true);
    addBranch(parts, [0.80, 3.70, -0.60], [1.60, 4.86, -0.52], 0.075, 0.034, 3, col.bark, true);

    // Limb 5 (back-left gnarled primary + fork)
    addBranch(parts, [-0.08, 3.10, -0.10], [-0.66, 3.78, -0.68], 0.135, 0.088, 4, col.bark, false);
    addBranch(parts, [-0.66, 3.78, -0.68], [-1.18, 4.42, -1.16], 0.088, 0.042, 4, col.bark, true);
  } else {
    // Supporting upper limbs tucked cleanly into the crown blobs (16 tris)
    addBranch(parts, [-0.08, 2.88, 0.0], [-0.86, 3.66, 0.24], 0.145, 0.088, 4, col.bark, false);
    addBranch(parts, [0.06, 2.98, -0.06], [0.72, 3.76, -0.44], 0.138, 0.085, 4, col.bark, false);

    // 5 nested autumn broadleaf canopy blobs with warm two-tone facet shading (100 tris)
    // Main hero central upper crown
    addShadedCrownBlob(parts, 0.02, 4.36, -0.04, 1.56, 1.18, 1.44, 0.35, 0.06, col.crown, col.crownAlt);
    // Front-left lower-mid lobe
    addShadedCrownBlob(parts, -1.06, 3.76, 0.50, 1.18, 0.90, 1.10, 1.1, -0.14, col.crownAlt, col.crown);
    // Front-right lobe nestled above the scarf branch
    addShadedCrownBlob(parts, 1.08, 3.84, 0.38, 1.16, 0.88, 1.06, -0.8, 0.12, col.crownAlt, col.crown);
    // Back-left lobe
    addShadedCrownBlob(parts, -0.78, 3.96, -0.84, 1.14, 0.90, 1.06, 2.2, 0.10, col.crown, col.crownAlt);
    // Back-right lobe
    addShadedCrownBlob(parts, 0.84, 3.90, -0.80, 1.10, 0.86, 1.02, -1.9, -0.12, col.crown, col.crownAlt);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const group = new THREE.Group();
  group.name = 'knitted-tree';
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return group;
}

export default createAsset;
