import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  head: { axis: 'y', range: [0, 360] },
};

const COLORWAYS = {
  classic: {
    flower: '#b63735',
    leaf: '#5f8a4a',
    stone: '#e8e4de',
    tees: ['#b63735', '#e8a825', '#7fb0cf', '#e98aa6', '#f9f5ec', '#9a8cc4'],
    stripedTulip: false,
  },
  pastel: {
    flower: '#e98aa6',
    leaf: '#6c9956',
    stone: '#f9f5ec',
    tees: ['#e98aa6', '#7fb0cf', '#9a8cc4', '#f9f5ec', '#e8c468'],
    stripedTulip: false,
  },
  canton: {
    flower: '#b63735',
    leaf: '#5f8a4a',
    stone: '#d9d3c7',
    tees: ['#f9f5ec', '#e8e4de'],
    stripedTulip: true,
  },
};

export const params = {
  kind: { type: 'choice', default: 'tulip', options: ['tulip', 'tee-tree', 'radish', 'sundial', 'topiary'] },
  stage: { type: 'choice', default: 'ripe', options: ['sprout', 'young', 'leafy', 'ripe'] },
  shape: { type: 'choice', default: 'ball', options: ['ball', 'cone', 'duck', 'golf-ball'] },
  colorway: { type: 'choice', default: 'classic', options: ['classic', 'pastel', 'canton'] },
  flower: { type: 'color', default: COLORWAYS.classic.flower },
  leaf: { type: 'color', default: COLORWAYS.classic.leaf },
  stone: { type: 'color', default: COLORWAYS.classic.stone },
};

function makeShade(hex, factor) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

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

function paintBySegment(geometry, segCount, colorForSeg) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const faceCount = Math.floor(count / 3);
  for (let f = 0; f < faceCount; f++) {
    const q = Math.floor(f / 2);
    const seg = q % segCount;
    const c = new THREE.Color(colorForSeg(seg));
    for (let v = 0; v < 3; v++) {
      const i = (f * 3 + v) * 3;
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function paintFacesAlternating(geometry, hexA, hexB) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  const colors = new Float32Array(count * 3);
  const faceCount = Math.floor(count / 3);
  for (let f = 0; f < faceCount; f++) {
    const c = f % 2 === 0 ? cA : cB;
    for (let v = 0; v < 3; v++) {
      const idx = (f * 3 + v) * 3;
      colors[idx] = c.r;
      colors[idx + 1] = c.g;
      colors[idx + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function pushPart(parts, geo, hexColor) {
  parts.push(paintGeometry(geo, hexColor));
  geo.dispose();
}

// Contoured 2-tier organic soil mound at y = 0
function addSoilMound(parts, radius, height, addClods = false) {
  const profile = [
    new THREE.Vector2(0.000, 0.000),
    new THREE.Vector2(radius, 0.000),
    new THREE.Vector2(radius * 0.80, height * 0.62),
    new THREE.Vector2(radius * 0.45, height),
    new THREE.Vector2(0.000, height),
  ];
  const mound = new THREE.LatheGeometry(profile, 7);
  parts.push(
    paintBySegment(mound, 4, (s) => (s <= 1 ? '#4a3d2d' : '#574836')),
  );
  mound.dispose();

  if (addClods) {
    const clodSpecs = [
      { x: radius * 0.62, z: radius * 0.32, r: radius * 0.14 },
      { x: -radius * 0.56, z: radius * 0.40, r: radius * 0.12 },
      { x: radius * 0.10, z: -radius * 0.66, r: radius * 0.13 },
    ];
    for (const c of clodSpecs) {
      const clod = new THREE.OctahedronGeometry(c.r, 0);
      clod.scale(1.15, 0.65, 1.0);
      clod.translate(c.x, c.r * 0.66, c.z);
      pushPart(parts, clod, '#685742');
    }
  }
}

// Sculpted 3-segment gracefully arching, V-cupped leaf blade (28 tris)
// Rooted at (0, 0, 0), arches upward (+y) and outward (+z)
function makeCurvedLeaf(width, length, thickness, arch, cupDepth = 0.22) {
  const positions = [];
  function pushTri(a, b, c) {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }
  function pushQuad(a, b, c, d) {
    pushTri(a, b, c);
    pushTri(a, c, d);
  }

  // 4 cross-sections along the blade: base, lower-mid, upper-mid, pointed tip
  const tVals = [0.0, 0.36, 0.72, 1.0];
  const wScales = [0.38, 1.0, 0.76, 0.0];
  const zCurve = [0.0, 0.18 * arch, 0.56 * arch, 1.0 * arch];
  const yCurve = [0.0, 0.40, 0.76, 0.96 - arch * 0.18];

  const rings = tVals.map((t, idx) => {
    const hw = (width * 0.5) * wScales[idx];
    const y = length * yCurve[idx];
    const z = length * zCurve[idx];
    const cup = hw * cupDepth;
    const th = thickness * (1 - t * 0.6);
    if (idx === 3) {
      return { tip: [0, y, z] };
    }
    return {
      L: [-hw, y, z + cup],
      M: [0, y, z - cup * 0.4],
      R: [hw, y, z + cup],
      B: [0, y, z - cup * 0.4 - th],
    };
  });

  // 2 segments between rings 0->1 and 1->2 (8 tris per segment = 16 tris)
  for (let s = 0; s < 2; s++) {
    const r0 = rings[s];
    const r1 = rings[s + 1];
    // Top cupped surface (facing +z / +y)
    pushQuad(r0.L, r0.M, r1.M, r1.L);
    pushQuad(r0.M, r0.R, r1.R, r1.M);
    // Underside ridge (facing -z / -y)
    pushQuad(r0.R, r0.B, r1.B, r1.R);
    pushQuad(r0.B, r0.L, r1.L, r1.B);
  }

  // Tip cone from ring 2 to tip (4 tris)
  const r2 = rings[2];
  const tip = rings[3].tip;
  pushTri(r2.L, r2.M, tip);
  pushTri(r2.M, r2.R, tip);
  pushTri(r2.R, r2.B, tip);
  pushTri(r2.B, r2.L, tip);

  // Base cap at ring 0 (2 tris)
  const r0 = rings[0];
  pushTri(r0.L, r0.B, r0.M);
  pushTri(r0.M, r0.B, r0.R);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// Sculpted cupped tulip petal (curves outward at belly, then curls inward at tip; 22 tris)
function makeCuppedPetal(width, height, thickness) {
  const positions = [];
  function pushTri(a, b, c) {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }
  function pushQuad(a, b, c, d) {
    pushTri(a, b, c);
    pushTri(a, c, d);
  }

  const secs = [
    { y: 0.0, z: 0.0, hw: width * 0.28, cup: width * 0.08, th: thickness },
    { y: height * 0.42, z: height * 0.16, hw: width * 0.52, cup: width * 0.18, th: thickness * 0.9 },
    { y: height * 0.78, z: height * 0.12, hw: width * 0.42, cup: width * 0.14, th: thickness * 0.65 },
  ];
  const tip = [0, height, height * 0.01];

  const rings = secs.map((s) => ({
    L: [-s.hw, s.y, s.z - s.cup],
    M: [0, s.y, s.z + s.cup * 0.35],
    R: [s.hw, s.y, s.z - s.cup],
    I: [0, s.y, s.z + s.cup * 0.35 - s.th],
  }));

  for (let i = 0; i < 2; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    // Outer convex petal face
    pushQuad(a.L, a.M, b.M, b.L);
    pushQuad(a.M, a.R, b.R, b.M);
    // Inner concave petal face
    pushQuad(a.R, a.I, b.I, b.R);
    pushQuad(a.I, a.L, b.L, b.I);
  }

  const r2 = rings[2];
  pushTri(r2.L, r2.M, tip);
  pushTri(r2.M, r2.R, tip);
  pushTri(r2.R, r2.I, tip);
  pushTri(r2.I, r2.L, tip);

  const r0 = rings[0];
  pushTri(r0.L, r0.I, r0.M);
  pushTri(r0.M, r0.I, r0.R);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// Unmistakable golf tee blossom (5-sided, 3 profile segments = 30 tris)
function makeGolfTeeGeometry(scale = 1) {
  const profile = [
    new THREE.Vector2(0.000, 0.000),
    new THREE.Vector2(0.0085 * scale, 0.062 * scale),
    new THREE.Vector2(0.025 * scale, 0.098 * scale),
    new THREE.Vector2(0.000, 0.087 * scale),
  ];
  return new THREE.LatheGeometry(profile, 5);
}

// ============================================================================
// 1. TULIP (0.35 m ripe; rig: `head` hinge y [0, 360] at top of stem)
// ============================================================================
function buildTulip(root, sharedMat, stage, colors, cw) {
  const staticParts = [];
  const leafDark = makeShade(colors.leaf, 0.78);
  const leafLight = makeShade(colors.leaf, 1.12);
  const flowerShade = makeShade(colors.flower, 0.84);
  const cream = '#f9f5ec';

  if (stage === 'sprout') {
    // ~15% of 0.35 m -> ~0.055 m
    addSoilMound(staticParts, 0.048, 0.014);
    for (const side of [-1, 1]) {
      const leaf = makeCurvedLeaf(0.026, 0.048, 0.005, 0.32);
      leaf.rotateY(side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      leaf.translate(side * 0.004, 0.011, 0);
      pushPart(staticParts, leaf, side > 0 ? colors.leaf : leafDark);
    }
  } else if (stage === 'young') {
    // ~45% of 0.35 m -> ~0.16 m
    addSoilMound(staticParts, 0.062, 0.018);
    const stem = new THREE.CylinderGeometry(0.009, 0.012, 0.096, 6);
    stem.translate(0, 0.062, 0);
    pushPart(staticParts, stem, leafDark);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const leaf = makeCurvedLeaf(0.048, 0.148, 0.008, 0.34);
      leaf.rotateY(side * Math.PI * 0.5 + (i === 0 ? 0.22 : -0.22));
      leaf.translate(side * 0.008, 0.014, 0);
      pushPart(staticParts, leaf, i === 0 ? colors.leaf : leafDark);
    }
  } else if (stage === 'leafy') {
    // ~75% of 0.35 m -> ~0.26 m, with a closed bud in `head`
    addSoilMound(staticParts, 0.072, 0.020);
    const stemTop = 0.205;
    const stem = new THREE.CylinderGeometry(0.010, 0.014, stemTop - 0.014, 6);
    stem.translate(0, 0.014 + (stemTop - 0.014) / 2, 0);
    pushPart(staticParts, stem, leafDark);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const leaf = makeCurvedLeaf(0.058, 0.198, 0.010, 0.38);
      leaf.rotateY(side * Math.PI * 0.5 + (i === 0 ? 0.25 : -0.25));
      leaf.translate(side * 0.010, 0.016, 0);
      pushPart(staticParts, leaf, i === 0 ? colors.leaf : leafDark);
    }

    const headGroup = new THREE.Group();
    headGroup.name = 'head';
    headGroup.position.set(0, stemTop, 0);
    const headParts = [];

    const bud = new THREE.OctahedronGeometry(0.029, 1);
    bud.scale(0.84, 1.48, 0.84);
    bud.translate(0, 0.028, 0);
    bud.rotateX(0.22);
    pushPart(headParts, bud, colors.flower);

    const calyx = new THREE.CylinderGeometry(0.017, 0.010, 0.016, 6);
    calyx.translate(0, 0.006, 0);
    calyx.rotateX(0.22);
    pushPart(headParts, calyx, colors.leaf);

    const headGeo = mergeGeometries(headParts, false);
    headParts.forEach((g) => g.dispose());
    const headMesh = new THREE.Mesh(headGeo, sharedMat);
    headMesh.name = 'head-mesh';
    headGroup.add(headMesh);
    root.add(headGroup);
  } else {
    // `ripe`: 0.35 m tall, graceful arching leaves, sculpted 6-petal cupped flower head
    addSoilMound(staticParts, 0.082, 0.022);
    const stemTop = 0.248;

    // Subtle two-segment slightly bowed stem
    const stemLower = new THREE.CylinderGeometry(0.012, 0.015, 0.125, 6);
    stemLower.rotateZ(0.03);
    stemLower.translate(-0.002, 0.078, 0);
    pushPart(staticParts, stemLower, leafDark);

    const stemUpper = new THREE.CylinderGeometry(0.010, 0.012, 0.118, 6);
    stemUpper.rotateZ(-0.03);
    stemUpper.translate(-0.002, 0.192, 0);
    pushPart(staticParts, stemUpper, colors.leaf);

    // Two broad, gracefully arching cupped tulip leaves
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const leaf = makeCurvedLeaf(0.072, 0.235, 0.011, 0.42, 0.26);
      leaf.rotateY(side * Math.PI * 0.5 + (i === 0 ? 0.28 : -0.22));
      leaf.translate(side * 0.010, 0.018, i === 0 ? 0.006 : -0.006);
      pushPart(staticParts, leaf, i === 0 ? leafLight : leafDark);
    }

    // Moving `head` group pivoted at top of stem
    const headGroup = new THREE.Group();
    headGroup.name = 'head';
    headGroup.position.set(0, stemTop, 0);

    const headParts = [];
    const tilt = 0.24; // fixed forward tilt toward +z

    // Green calyx cup
    const calyx = new THREE.CylinderGeometry(0.026, 0.011, 0.020, 6);
    calyx.translate(0, 0.008, 0);
    calyx.rotateX(tilt);
    pushPart(headParts, calyx, colors.leaf);

    // Golden centre stamen peeking inside the goblet
    const center = new THREE.CylinderGeometry(0.015, 0.009, 0.046, 6);
    center.translate(0, 0.044, 0);
    center.rotateX(tilt);
    pushPart(headParts, center, '#e1af0f');

    // 6 sculpted overlapping cupped petals (3 outer, 3 inner)
    const petalCount = 6;
    for (let p = 0; p < petalCount; p++) {
      const angle = (p / petalCount) * Math.PI * 2;
      const isOuter = p % 2 === 0;
      const petal = makeCuppedPetal(isOuter ? 0.056 : 0.050, isOuter ? 0.096 : 0.090, 0.008);
      petal.rotateX(isOuter ? 0.12 : 0.04);
      petal.translate(0, 0.012, isOuter ? 0.022 : 0.017);
      petal.rotateY(angle);
      petal.rotateX(tilt);

      let petalCol = isOuter ? colors.flower : flowerShade;
      if (cw.stripedTulip) {
        petalCol = isOuter ? colors.flower : cream;
      }
      pushPart(headParts, petal, petalCol);
    }

    const headGeo = mergeGeometries(headParts, false);
    headParts.forEach((g) => g.dispose());
    const headMesh = new THREE.Mesh(headGeo, sharedMat);
    headMesh.name = 'head-mesh';
    headGroup.add(headMesh);
    root.add(headGroup);
  }

  const staticGeo = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const bodyMesh = new THREE.Mesh(staticGeo, sharedMat);
  bodyMesh.name = 'body';
  root.add(bodyMesh);
}

// ============================================================================
// 2. TEE-TREE (~0.90 m ripe; whimsical shrub blooming with colourful golf tees)
// ============================================================================
function buildTeeTree(root, sharedMat, stage, colors, teePalette) {
  const parts = [];
  const leafDark = makeShade(colors.leaf, 0.78);
  const leafLight = makeShade(colors.leaf, 1.14);
  const bark = '#574836';
  const barkLight = '#7c6a4e';

  if (stage === 'sprout') {
    // ~15% of 0.9 m -> ~0.14 m
    addSoilMound(parts, 0.08, 0.024);
    const shoot = new THREE.CylinderGeometry(0.010, 0.015, 0.075, 6);
    shoot.translate(0, 0.056, 0);
    pushPart(parts, shoot, barkLight);

    for (const side of [-1, 1]) {
      const leaf = makeCurvedLeaf(0.042, 0.075, 0.009, 0.40);
      leaf.rotateY(side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      leaf.translate(side * 0.008, 0.080, 0);
      pushPart(parts, leaf, side > 0 ? colors.leaf : leafDark);
    }
  } else if (stage === 'young') {
    // ~45% of 0.9 m -> ~0.40 m
    addSoilMound(parts, 0.13, 0.036);
    const trunk = new THREE.CylinderGeometry(0.022, 0.034, 0.22, 6);
    trunk.translate(0, 0.13, 0);
    pushPart(parts, trunk, bark);

    const puffs = [
      { pos: [0, 0.30, 0], r: 0.115, col: colors.leaf },
      { pos: [0.085, 0.25, 0.05], r: 0.088, col: leafLight },
      { pos: [-0.085, 0.24, -0.04], r: 0.088, col: leafDark },
    ];
    for (const p of puffs) {
      const g = new THREE.IcosahedronGeometry(p.r, 0);
      g.translate(p.pos[0], p.pos[1], p.pos[2]);
      pushPart(parts, g, p.col);
    }
  } else if (stage === 'leafy') {
    // ~75% of 0.9 m -> ~0.68 m, with 5 small tee buds
    addSoilMound(parts, 0.16, 0.045);
    const trunk = new THREE.CylinderGeometry(0.028, 0.044, 0.34, 5);
    trunk.translate(0, 0.19, 0);
    pushPart(parts, trunk, bark);

    const branches = [
      { rotZ: -0.46, rotY: 0.2, x: 0.06, y: 0.38, z: 0.02 },
      { rotZ: 0.48, rotY: -0.4, x: -0.06, y: 0.36, z: -0.03 },
    ];
    for (const b of branches) {
      const br = new THREE.CylinderGeometry(0.014, 0.022, 0.16, 4, 1, true);
      br.rotateZ(b.rotZ);
      br.rotateY(b.rotY);
      br.translate(b.x, b.y, b.z);
      pushPart(parts, br, barkLight);
    }

    const puffs = [
      { pos: [0, 0.54, 0], r: 0.155, col: colors.leaf },
      { pos: [0.13, 0.45, 0.06], r: 0.125, col: leafLight },
      { pos: [-0.13, 0.44, -0.04], r: 0.125, col: leafDark },
      { pos: [0.02, 0.44, -0.11], r: 0.115, col: colors.leaf },
    ];
    for (const p of puffs) {
      const g = new THREE.IcosahedronGeometry(p.r, 0);
      g.translate(p.pos[0], p.pos[1], p.pos[2]);
      pushPart(parts, g, p.col);
    }

    const buds = [
      { pos: [0.18, 0.49, 0.11], rx: 0.5, rz: -0.7 },
      { pos: [-0.18, 0.48, 0.05], rx: 0.4, rz: 0.7 },
      { pos: [0.02, 0.65, 0.05], rx: 0.25, rz: -0.1 },
      { pos: [-0.04, 0.50, -0.16], rx: -0.6, rz: 0.2 },
      { pos: [0.06, 0.48, 0.14], rx: 0.75, rz: -0.2 },
    ];
    buds.forEach((t, idx) => {
      const tee = makeGolfTeeGeometry(0.92);
      tee.rotateX(t.rx);
      tee.rotateZ(t.rz);
      tee.translate(t.pos[0], t.pos[1], t.pos[2]);
      pushPart(parts, tee, teePalette[idx % teePalette.length]);
    });
  } else {
    // `ripe`: ~0.90 m tall whimsical shrub with lush 5-cluster canopy & 9 vivid golf tee blossoms
    addSoilMound(parts, 0.19, 0.052);

    // Charming slightly crooked two-stage trunk (open 5-sided cylinders = 20 tris total)
    const lowerTrunk = new THREE.CylinderGeometry(0.038, 0.058, 0.26, 5, 1, true);
    lowerTrunk.rotateZ(-0.04);
    lowerTrunk.translate(0.004, 0.16, 0);
    pushPart(parts, lowerTrunk, bark);

    const upperTrunk = new THREE.CylinderGeometry(0.028, 0.040, 0.24, 5, 1, true);
    upperTrunk.rotateZ(0.08);
    upperTrunk.translate(-0.008, 0.39, 0);
    pushPart(parts, upperTrunk, barkLight);

    // 3 chunky branches (4-sided open = 24 tris total)
    const branchSpecs = [
      { x: 0.11, y: 0.48, z: 0.04, rz: -0.62, rx: 0.18 },
      { x: -0.11, y: 0.46, z: 0.03, rz: 0.60, rx: 0.12 },
      { x: 0.0, y: 0.50, z: -0.10, rz: 0.05, rx: -0.58 },
    ];
    for (const b of branchSpecs) {
      const br = new THREE.CylinderGeometry(0.016, 0.026, 0.20, 4, 1, true);
      br.rotateZ(b.rz);
      br.rotateX(b.rx);
      br.translate(b.x, b.y, b.z);
      pushPart(parts, br, bark);
    }

    // 5 lush low-poly foliage clusters (20 tris each = 100 tris)
    const puffs = [
      { pos: [0.0, 0.71, 0.0], r: 0.195, col: colors.leaf },
      { pos: [0.19, 0.57, 0.07], r: 0.155, col: leafLight },
      { pos: [-0.18, 0.56, 0.06], r: 0.155, col: leafDark },
      { pos: [0.01, 0.58, -0.16], r: 0.155, col: colors.leaf },
      { pos: [0.04, 0.57, 0.15], r: 0.135, col: leafLight },
    ];
    for (const p of puffs) {
      const g = new THREE.IcosahedronGeometry(p.r, 0);
      g.translate(p.pos[0], p.pos[1], p.pos[2]);
      pushPart(parts, g, p.col);
    }

    // 9 unmistakable, chunky brightly coloured golf tee blossoms (9 * 30 = 270 tris)
    const teeSpecs = [
      { pos: [0.00, 0.80, 0.01], rx: 0.08, rz: -0.05 },
      { pos: [0.11, 0.76, 0.12], rx: 0.52, rz: -0.45 },
      { pos: [-0.11, 0.75, 0.11], rx: 0.48, rz: 0.48 },
      { pos: [0.27, 0.62, 0.10], rx: 0.30, rz: -0.88 },
      { pos: [-0.26, 0.60, 0.09], rx: 0.28, rz: 0.86 },
      { pos: [0.05, 0.74, -0.16], rx: -0.62, rz: -0.15 },
      { pos: [0.02, 0.57, 0.22], rx: 0.88, rz: 0.05 },
      { pos: [0.18, 0.54, -0.12], rx: -0.45, rz: -0.75 },
      { pos: [-0.14, 0.55, -0.15], rx: -0.52, rz: 0.68 },
    ];
    teeSpecs.forEach((t, idx) => {
      const tee = makeGolfTeeGeometry(1.18);
      tee.rotateX(t.rx);
      tee.rotateZ(t.rz);
      tee.translate(t.pos[0], t.pos[1], t.pos[2]);
      pushPart(parts, tee, teePalette[idx % teePalette.length]);
    });
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, sharedMat);
  mesh.name = 'tee-tree-mesh';
  root.add(mesh);
}

// ============================================================================
// 3. RADISH (~0.20 m ripe; plump red-and-white radish + layered leafy rosette)
// ============================================================================
function buildRadish(root, sharedMat, stage, colors) {
  const parts = [];
  const leafDark = makeShade(colors.leaf, 0.78);
  const leafLight = makeShade(colors.leaf, 1.14);
  const radishColor = colors.flower;
  const radishBright = makeShade(colors.flower, 1.12);

  if (stage === 'sprout') {
    // ~15% of 0.20 m -> ~0.035 m
    addSoilMound(parts, 0.048, 0.012);
    for (const side of [-1, 1]) {
      const leaf = makeCurvedLeaf(0.024, 0.030, 0.005, 0.42);
      leaf.rotateY(side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      leaf.translate(side * 0.004, 0.010, 0);
      pushPart(parts, leaf, side > 0 ? colors.leaf : leafDark);
    }
  } else if (stage === 'young') {
    // ~45% of 0.20 m -> ~0.09 m
    addSoilMound(parts, 0.068, 0.018);
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.3;
      const leaf = makeCurvedLeaf(0.038, 0.086, 0.007, 0.46);
      leaf.rotateY(angle);
      leaf.translate(Math.sin(angle) * 0.008, 0.015, Math.cos(angle) * 0.008);
      pushPart(parts, leaf, i % 2 === 0 ? colors.leaf : leafDark);
    }
  } else if (stage === 'leafy') {
    // ~75% of 0.20 m -> ~0.15 m, tiny radish crown peeking out
    addSoilMound(parts, 0.085, 0.022);
    const bulb = new THREE.OctahedronGeometry(0.034, 1);
    bulb.scale(1.0, 0.80, 1.0);
    bulb.translate(0, 0.025, 0);
    pushPart(parts, bulb, radishColor);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const leaf = makeCurvedLeaf(0.044, 0.125, 0.008, 0.46);
      leaf.rotateY(angle);
      leaf.translate(Math.sin(angle) * 0.010, 0.040, Math.cos(angle) * 0.010);
      pushPart(parts, leaf, i % 2 === 0 ? colors.leaf : leafDark);
    }
  } else {
    // `ripe`: ~0.20 m tall, contoured soil mound with clods, plump red-and-white tapered radish, 8-leaf rosette
    addSoilMound(parts, 0.112, 0.026, true);

    // Plump tapered red-and-white radish peeking from soil (10-sided, 6 segs = 120 tris)
    const bulbProfile = [
      new THREE.Vector2(0.000, 0.014),
      new THREE.Vector2(0.038, 0.020),
      new THREE.Vector2(0.058, 0.038),
      new THREE.Vector2(0.066, 0.064),
      new THREE.Vector2(0.052, 0.086),
      new THREE.Vector2(0.024, 0.096),
      new THREE.Vector2(0.000, 0.098),
    ];
    const bulbGeo = new THREE.LatheGeometry(bulbProfile, 10);
    parts.push(
      paintBySegment(bulbGeo, 6, (s) => {
        if (s <= 1) return '#f9f5ec'; // crisp cream-white lower taper peeking from soil
        if (s === 4) return radishBright;
        if (s === 5) return leafDark; // green crown collar
        return radishColor;
      }),
    );
    bulbGeo.dispose();

    // Fuller layered 8-leaf rosette (4 inner upright + 4 outer arching, 8 * 22 = 176 tris)
    for (let i = 0; i < 8; i++) {
      const isInner = i < 4;
      const idx = i % 4;
      const angle = (idx / 4) * Math.PI * 2 + (isInner ? 0.35 : 0.0);
      const leaf = makeCurvedLeaf(
        isInner ? 0.044 : 0.056,
        isInner ? 0.116 : 0.132,
        0.008,
        isInner ? 0.34 : 0.62,
        0.24,
      );
      leaf.rotateY(angle);
      const rOff = isInner ? 0.008 : 0.016;
      leaf.translate(Math.sin(angle) * rOff, isInner ? 0.090 : 0.084, Math.cos(angle) * rOff);
      const col = isInner ? leafLight : idx % 2 === 0 ? colors.leaf : leafDark;
      pushPart(parts, leaf, col);
    }
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, sharedMat);
  mesh.name = 'radish-mesh';
  root.add(mesh);
}

// ============================================================================
// 4. SUNDIAL (0.90 m tall; ROUND stone pedestal, ROUND brass dial + ornate gnomon, `dial-face` 0.3x0.3 +y)
// ============================================================================
function buildSundial(root, sharedMat, colors) {
  const parts = [];
  const stone = colors.stone;
  const stoneDark = makeShade(stone, 0.84);
  const stoneLight = makeShade(stone, 1.06);
  const brass = '#e1af0f';
  const brassTrim = '#c9a24a';

  // 1. Turned ROUND stone plinth, pedestal column, waist ring, capital & round table (12-sided, 12 segs = 288 tris)
  const pedestalProfile = [
    new THREE.Vector2(0.000, 0.000),
    new THREE.Vector2(0.215, 0.000),
    new THREE.Vector2(0.215, 0.055),
    new THREE.Vector2(0.172, 0.064),
    new THREE.Vector2(0.165, 0.112),
    new THREE.Vector2(0.118, 0.158),
    new THREE.Vector2(0.088, 0.415),
    new THREE.Vector2(0.106, 0.442),
    new THREE.Vector2(0.082, 0.642),
    new THREE.Vector2(0.155, 0.695),
    new THREE.Vector2(0.232, 0.712),
    new THREE.Vector2(0.232, 0.758),
    new THREE.Vector2(0.000, 0.758),
  ];
  const pedestalGeo = new THREE.LatheGeometry(pedestalProfile, 12);
  pedestalGeo.rotateY(Math.PI / 12);
  parts.push(
    paintBySegment(pedestalGeo, 12, (s) => {
      if (s === 0 || s === 1 || s === 6 || s === 10) return stoneDark;
      if (s === 4 || s === 8 || s === 11) return stoneLight;
      return stone;
    }),
  );
  pedestalGeo.dispose();

  // 2. ROUND brass dial plate with bevelled raised rim & seamless round cream inner dial face
  //    (diameter ~0.46 m; inner cream disc diameter 0.432 m, r = 0.216 m)
  //    Vertices sit at ±45° so the 0.30 x 0.30 `dial-face` quad (corner radius 0.2121 m) fits cleanly inside!
  //    12-sided LatheGeometry, 4 segments = 96 tris
  const dialCream = '#f9f5ec';
  const dialFloorY = 0.764;
  const dialFaceY = 0.765; // +0.001 m above round cream disc; blends seamlessly via matching #f9f5ec & +y normal
  const dialProfile = [
    new THREE.Vector2(0.230, 0.758),
    new THREE.Vector2(0.224, 0.774),
    new THREE.Vector2(0.216, 0.774),
    new THREE.Vector2(0.216, dialFloorY),
    new THREE.Vector2(0.000, dialFloorY),
  ];
  const dialGeo = new THREE.LatheGeometry(dialProfile, 12);
  dialGeo.rotateY(Math.PI / 12);
  parts.push(
    paintBySegment(dialGeo, 4, (s) => {
      if (s === 3) return dialCream;
      return s === 1 ? brass : brassTrim;
    }),
  );
  dialGeo.dispose();

  // 3. Four cardinal brass studs centered on the bevelled round rim (4 * 8 = 32 tris)
  const studPos = [
    [0, 0.2125],
    [0, -0.2125],
    [0.2125, 0],
    [-0.2125, 0],
  ];
  for (const [sx, sz] of studPos) {
    const stud = new THREE.OctahedronGeometry(0.008, 0);
    stud.scale(1.0, 0.55, 1.0);
    stud.translate(sx, 0.775, sz);
    pushPart(parts, stud, brass);
  }

  // 4. Ornate triangular brass gnomon with scrolled rear edge & base foot (reaching y = 0.90 m)
  const gnomonFoot = new THREE.BoxGeometry(0.026, 0.007, 0.175);
  gnomonFoot.translate(0, dialFaceY + 0.0035, 0);
  pushPart(parts, gnomonFoot, brassTrim);

  const gnomonShape = new THREE.Shape();
  gnomonShape.moveTo(-0.082, 0);
  gnomonShape.lineTo(0.082, 0);
  gnomonShape.lineTo(0.082, 0.022);
  gnomonShape.lineTo(0.056, 0.045);
  gnomonShape.lineTo(0.056, 0.095);
  gnomonShape.lineTo(0.082, 0.132);
  gnomonShape.lineTo(-0.082, 0);
  const gnomonGeo = new THREE.ExtrudeGeometry(gnomonShape, {
    depth: 0.013,
    bevelEnabled: false,
  });
  gnomonGeo.translate(0, 0, -0.0065);
  gnomonGeo.rotateY(Math.PI / 2); // blade runs north-south along z
  gnomonGeo.translate(0, dialFaceY + 0.002, 0);
  pushPart(parts, gnomonGeo, brass);

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const bodyMesh = new THREE.Mesh(merged, sharedMat);
  bodyMesh.name = 'sundial-mesh';
  root.add(bodyMesh);

  // Named face: `dial-face` (standalone 2-tri quad, 0.30 x 0.30, UVs [0..1], facing +y)
  const dialSize = 0.30;
  const dialFaceGeo = new THREE.PlaneGeometry(dialSize, dialSize);
  const dfCount = dialFaceGeo.attributes.position.count;
  const dfColor = new THREE.Color('#f9f5ec');
  const dfColors = new Float32Array(dfCount * 3);
  for (let i = 0; i < dfCount; i++) {
    dfColors[i * 3] = dfColor.r;
    dfColors[i * 3 + 1] = dfColor.g;
    dfColors[i * 3 + 2] = dfColor.b;
  }
  dialFaceGeo.setAttribute('color', new THREE.BufferAttribute(dfColors, 3));
  const dialFaceMesh = new THREE.Mesh(dialFaceGeo, sharedMat);
  dialFaceMesh.name = 'dial-face';
  dialFaceMesh.rotation.x = -Math.PI / 2;
  dialFaceMesh.position.set(0, dialFaceY, 0);
  root.add(dialFaceMesh);
}

// ============================================================================
// 5. TOPIARY (1.0 m tall; panelled square planter + clipped shrub: ball/cone/duck/golf-ball)
// ============================================================================
function buildTopiary(root, sharedMat, shape, colors) {
  const parts = [];
  const leaf = colors.leaf;
  const leafDark = makeShade(leaf, 0.78);
  const leafLight = makeShade(leaf, 1.14);
  const stone = colors.stone;
  const stoneDark = makeShade(stone, 0.84);
  const stoneLight = makeShade(stone, 1.06);
  const bark = '#574836';

  // Panelled/moulded square planter (y = 0 to 0.345 m, ~112 tris)
  const plinth = new THREE.BoxGeometry(0.365, 0.048, 0.365);
  plinth.translate(0, 0.024, 0);
  pushPart(parts, plinth, stoneDark);

  const potBody = new THREE.CylinderGeometry(0.235, 0.200, 0.242, 4);
  potBody.rotateY(Math.PI / 4);
  potBody.translate(0, 0.169, 0);
  pushPart(parts, potBody, stone);

  // 4 architectural panelled side reliefs (classic garden planter detailing)
  const panelSpecs = [
    { w: 0.21, d: 0.014, x: 0, z: 0.154 },
    { w: 0.21, d: 0.014, x: 0, z: -0.154 },
    { w: 0.014, d: 0.21, x: 0.154, z: 0 },
    { w: 0.014, d: 0.21, x: -0.154, z: 0 },
  ];
  for (const p of panelSpecs) {
    const panel = new THREE.BoxGeometry(p.w, 0.165, p.d);
    panel.translate(p.x, 0.172, p.z);
    pushPart(parts, panel, stoneLight);
  }

  // Moulded two-step overhang rim collar
  const rimLower = new THREE.BoxGeometry(0.355, 0.020, 0.355);
  rimLower.translate(0, 0.296, 0);
  pushPart(parts, rimLower, stoneLight);

  const potRim = new THREE.BoxGeometry(0.390, 0.036, 0.390);
  potRim.translate(0, 0.324, 0);
  pushPart(parts, potRim, stoneDark);

  // Dark soil bed inside top of planter
  const soil = new THREE.BoxGeometry(0.32, 0.018, 0.32);
  soil.translate(0, 0.338, 0);
  pushPart(parts, soil, bark);

  // Clipped shrub by `shape`
  if (shape === 'cone') {
    const stem = new THREE.CylinderGeometry(0.028, 0.038, 0.12, 6);
    stem.translate(0, 0.395, 0);
    pushPart(parts, stem, bark);

    const tier1 = new THREE.CylinderGeometry(0.165, 0.235, 0.21, 8);
    tier1.translate(0, 0.53, 0);
    pushPart(parts, tier1, leafDark);

    const tier2 = new THREE.CylinderGeometry(0.105, 0.175, 0.20, 8);
    tier2.translate(0, 0.71, 0);
    pushPart(parts, tier2, leaf);

    const tier3 = new THREE.CylinderGeometry(0.028, 0.115, 0.18, 8);
    tier3.translate(0, 0.87, 0);
    pushPart(parts, tier3, leafLight);

    const finial = new THREE.IcosahedronGeometry(0.048, 0);
    finial.translate(0, 0.96, 0);
    pushPart(parts, finial, leafLight);
  } else if (shape === 'duck') {
    // Charming clipped hedge duck facing +z (total height ~1.0 m)
    const stem = new THREE.CylinderGeometry(0.032, 0.042, 0.14, 6);
    stem.translate(0, 0.40, 0);
    pushPart(parts, stem, bark);

    // Plump oval hedge body
    const body = new THREE.IcosahedronGeometry(0.205, 1);
    body.scale(0.86, 0.80, 1.24);
    body.translate(0, 0.60, -0.02);
    parts.push(paintFacesAlternating(body, leaf, leafDark));
    body.dispose();

    // Upturned fanned tail tuft at -z
    const tail = new THREE.ConeGeometry(0.088, 0.16, 6);
    tail.rotateX(-0.98);
    tail.translate(0, 0.70, -0.25);
    pushPart(parts, tail, leafLight);

    // Sculpted tapered wing reliefs on left & right (not rectangular bricks!)
    for (const side of [-1, 1]) {
      const wing = new THREE.OctahedronGeometry(0.11, 0);
      wing.scale(0.45, 0.80, 1.45);
      wing.rotateZ(side * 0.18);
      wing.rotateX(-0.12);
      wing.translate(side * 0.175, 0.61, -0.03);
      pushPart(parts, wing, leafLight);
    }

    // Graceful curved 2-segment neck
    const neckLower = new THREE.CylinderGeometry(0.072, 0.090, 0.10, 6);
    neckLower.rotateX(0.24);
    neckLower.translate(0, 0.74, 0.12);
    pushPart(parts, neckLower, leaf);

    const neckUpper = new THREE.CylinderGeometry(0.062, 0.072, 0.10, 6);
    neckUpper.rotateX(-0.08);
    neckUpper.translate(0, 0.82, 0.14);
    pushPart(parts, neckUpper, leafLight);

    // Round clipped head
    const head = new THREE.IcosahedronGeometry(0.106, 1);
    head.translate(0, 0.90, 0.14);
    parts.push(paintFacesAlternating(head, leafLight, leaf));
    head.dispose();

    // Sculpted tapered duck bill pointing +z
    const bill = new THREE.ConeGeometry(0.050, 0.13, 4);
    bill.rotateY(Math.PI / 4);
    bill.scale(1.15, 0.52, 1.0);
    bill.rotateX(Math.PI / 2 + 0.08);
    bill.translate(0, 0.885, 0.275);
    pushPart(parts, bill, leafDark);

    // Cute clipped crown tuft
    const tuft = new THREE.OctahedronGeometry(0.032, 0);
    tuft.scale(0.9, 1.1, 1.2);
    tuft.translate(0, 0.995, 0.12);
    pushPart(parts, tuft, leafLight);
  } else if (shape === 'golf-ball') {
    // Dimpled topiary golf ball perched on an oversized crisp golf tee (total height ~1.0 m)
    const teeProfile = [
      new THREE.Vector2(0.028, 0.335),
      new THREE.Vector2(0.026, 0.49),
      new THREE.Vector2(0.088, 0.565),
      new THREE.Vector2(0.072, 0.565),
      new THREE.Vector2(0.000, 0.538),
    ];
    const teeGeo = new THREE.LatheGeometry(teeProfile, 10);
    pushPart(parts, teeGeo, '#f9f5ec');

    // Dimpled spherical topiary golf ball (80 tris, alternating dimple-shaded facets)
    const ball = new THREE.IcosahedronGeometry(0.23, 1);
    ball.translate(0, 0.77, 0);
    parts.push(paintFacesAlternating(ball, leafLight, leafDark));
    ball.dispose();
  } else {
    // `ball` (default): Classic manicured double-tier spherical topiary with crown puff (total height ~1.0 m)
    const stem = new THREE.CylinderGeometry(0.028, 0.040, 0.18, 6);
    stem.translate(0, 0.42, 0);
    pushPart(parts, stem, bark);

    const collar = new THREE.CylinderGeometry(0.075, 0.050, 0.035, 8);
    collar.translate(0, 0.50, 0);
    pushPart(parts, collar, leafDark);

    const mainBall = new THREE.IcosahedronGeometry(0.235, 1);
    mainBall.translate(0, 0.71, 0);
    parts.push(paintFacesAlternating(mainBall, leaf, leafDark));
    mainBall.dispose();

    const crownPuff = new THREE.IcosahedronGeometry(0.088, 0);
    crownPuff.translate(0, 0.945, 0);
    pushPart(parts, crownPuff, leafLight);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, sharedMat);
  mesh.name = 'topiary-mesh';
  root.add(mesh);
}

// ============================================================================
// ENTRY POINT
// ============================================================================
export function createAsset(opts = {}) {
  const kind = params.kind.options.includes(opts.kind) ? opts.kind : params.kind.default;
  const stage = params.stage.options.includes(opts.stage) ? opts.stage : params.stage.default;
  const shape = params.shape.options.includes(opts.shape) ? opts.shape : params.shape.default;
  const cwName = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwName];

  const colors = {
    flower: opts.flower || cw.flower,
    leaf: opts.leaf || cw.leaf,
    stone: opts.stone || cw.stone,
  };

  // If user explicitly overrides `flower`, tint the tee-tree blossoms with it too
  const teePalette = opts.flower ? [opts.flower, makeShade(opts.flower, 1.15), '#f9f5ec'] : cw.tees;

  const root = new THREE.Group();
  root.name = `garden-oddities-${kind}`;

  const sharedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  if (kind === 'tulip') {
    buildTulip(root, sharedMat, stage, colors, cw);
  } else if (kind === 'tee-tree') {
    buildTeeTree(root, sharedMat, stage, colors, teePalette);
  } else if (kind === 'radish') {
    buildRadish(root, sharedMat, stage, colors);
  } else if (kind === 'sundial') {
    buildSundial(root, sharedMat, colors);
  } else if (kind === 'topiary') {
    buildTopiary(root, sharedMat, shape, colors);
  }

  return root;
}

export default createAsset;
