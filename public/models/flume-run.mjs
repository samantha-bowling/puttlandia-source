import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  inner: { type: 'number', default: 1.6, min: 1.2, max: 1.8 },
  length: { type: 'number', default: 2.0, min: 1.0, max: 6.0 },
  walls: {
    type: 'choice',
    default: 'both',
    options: ['both', 'left', 'right'],
  },
  piece: {
    type: 'choice',
    default: 'straight',
    options: ['straight', 'mouth', 'outflow', 'log'],
  },
  colorway: {
    type: 'choice',
    default: 'timber',
    options: ['timber', 'painted', 'mossy'],
  },
  wallsColor: { type: 'color', default: '#7c6a4e' },
  caps: { type: 'color', default: '#f9f5ec' },
  straps: { type: 'color', default: '#33312f' },
};

const COLORWAYS = {
  timber: {
    walls: '#7c6a4e',
    caps: '#f9f5ec',
    straps: '#33312f',
  },
  painted: {
    walls: '#b63735',
    caps: '#f9f5ec',
    straps: '#33312f',
  },
  mossy: {
    walls: '#7c6a4e',
    caps: '#5f8a4a',
    straps: '#33312f',
  },
};

function paintGeometry(geometry, hexColor) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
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

/**
 * Builds a 6-faced hexahedral prism between z0 and z1, where each end has its own
 * rectangular cross-section [xMin, xMax] x [yMin, yMax]. 12 triangles, clean outward normals.
 */
function makeLoftBox(x0Min, x0Max, y0Min, y0Max, z0, x1Min, x1Max, y1Min, y1Max, z1) {
  if (z0 > z1) {
    return makeLoftBox(x1Min, x1Max, y1Min, y1Max, z1, x0Min, x0Max, y0Min, y0Max, z0);
  }
  const v = [
    [x0Min, y0Min, z0],
    [x0Max, y0Min, z0],
    [x0Max, y0Max, z0],
    [x0Min, y0Max, z0],
    [x1Min, y1Min, z1],
    [x1Max, y1Min, z1],
    [x1Max, y1Max, z1],
    [x1Min, y1Max, z1],
  ];
  const quads = [
    [4, 5, 6, 7],
    [1, 0, 3, 2],
    [3, 7, 6, 2],
    [0, 1, 5, 4],
    [5, 1, 2, 6],
    [0, 4, 7, 3],
  ];
  const pos = [];
  for (const [a, b, c, d] of quads) {
    pos.push(...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[d]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/**
 * Builds a bevelled edge wedge prism along z0..z1 tapering from (xInner, yTop) down to (xOuter, 0).
 */
function makeBevelWedge(xIn0, xOut0, yTop0, z0, xIn1, xOut1, yTop1, z1) {
  if (z0 > z1) {
    return makeBevelWedge(xIn1, xOut1, yTop1, z1, xIn0, xOut0, yTop0, z0);
  }
  const leftSide = xOut0 < xIn0;
  const v = [
    [xIn0, 0, z0],
    [xOut0, 0, z0],
    [xIn0, yTop0, z0],
    [xIn1, 0, z1],
    [xOut1, 0, z1],
    [xIn1, yTop1, z1],
  ];
  // Winding depends on whether outer edge is on -x or +x
  const tris = leftSide
    ? [
        [3, 5, 4], // +z cap
        [0, 1, 2], // -z cap
        [2, 1, 4],
        [2, 4, 5], // sloped top
        [0, 3, 4],
        [0, 4, 1], // bottom
        [0, 2, 5],
        [0, 5, 3], // inner vertical
      ]
    : [
        [3, 4, 5], // +z cap
        [0, 2, 1], // -z cap
        [2, 5, 4],
        [2, 4, 1], // sloped top
        [0, 1, 4],
        [0, 4, 3], // bottom
        [0, 3, 5],
        [0, 5, 2], // inner vertical
      ];
  const pos = [];
  for (const [a, b, c] of tris) {
    pos.push(...v[a], ...v[b], ...v[c]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function createAsset(opts = {}) {
  const inner = clamp(opts.inner, params.inner.min, params.inner.max, params.inner.default);
  const length = clamp(opts.length, params.length.min, params.length.max, params.length.default);
  const wallsMode = params.walls.options.includes(opts.walls) ? opts.walls : params.walls.default;
  const piece = params.piece.options.includes(opts.piece) ? opts.piece : params.piece.default;

  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  // Support both opts.wallsColor (color slot) and legacy string-hex opts.walls if ever passed as hex
  const wallsHex =
    opts.wallsColor ??
    (typeof opts.walls === 'string' && opts.walls.startsWith('#') ? opts.walls : preset.walls);
  const capsHex = opts.caps ?? preset.caps;
  const strapsHex = opts.straps ?? preset.straps;

  const woodDark = '#574836';
  const woodLight = '#7c6a4e';
  const creamCut = '#f9f5ec';
  const heartwood = '#c9a24a';
  const lowerWallColor = wallsHex.toLowerCase() === '#7c6a4e' ? woodDark : wallsHex;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'flume-run';

  const parts = [];
  const add = (geo, colorHex) => {
    parts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // --- Special piece: cute floating log (0.9 long x 0.35 thick, bark ring + pale cut ends) ---
  if (piece === 'log') {
    const logLen = 0.9;
    const logR = 0.163;
    const bandR = 0.175; // 0.35 thick outer bark ring, lowest vertex sits exactly at y = 0
    const logY = bandR;

    // Main outer bark cylinder (8-sided, open-ended so cut faces show cleanly)
    const bark = new THREE.CylinderGeometry(logR, logR, logLen, 8, 1, true);
    bark.rotateX(Math.PI / 2);
    bark.translate(0, logY, 0);
    add(bark, woodDark);

    // Subtle bark ridge bands (outer radius 0.175 -> lowest vertex at y = 0)
    for (const zOff of [-0.22, 0.18]) {
      const band = new THREE.CylinderGeometry(bandR, bandR, 0.14, 8);
      band.rotateX(Math.PI / 2);
      band.translate(0, logY, zOff);
      add(band, wallsHex);
    }

    // Pale cut faces + inner heartwood ring at both ends
    for (const side of [-1, 1]) {
      const cutEnd = new THREE.CylinderGeometry(logR - 0.004, logR - 0.004, 0.018, 8);
      cutEnd.rotateX(Math.PI / 2);
      cutEnd.translate(0, logY, side * (logLen / 2 - 0.004));
      add(cutEnd, creamCut);

      const heart = new THREE.CylinderGeometry(logR * 0.52, logR * 0.52, 0.022, 8);
      heart.rotateX(Math.PI / 2);
      heart.translate(0, logY, side * (logLen / 2 - 0.002));
      add(heart, heartwood);
    }

    // Cute tiny cut branch stub on top-right
    const stub = new THREE.CylinderGeometry(0.036, 0.052, 0.09, 6);
    stub.rotateZ(-0.65);
    stub.translate(0.14, logY + 0.12, 0.12);
    add(stub, woodLight);

    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = 'flume-log';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);

    const anchorIn = new THREE.Object3D();
    anchorIn.name = 'anchor-in';
    anchorIn.position.set(0, logY, logLen / 2);
    root.add(anchorIn);

    const anchorOut = new THREE.Object3D();
    anchorOut.name = 'anchor-out';
    anchorOut.position.set(0, logY, -logLen / 2);
    root.add(anchorOut);

    return root;
  }

  // --- Channel trough geometry ---
  // Walls stay 0.36 thick; floor is flat at y = 0.02 and exact `inner` wide.
  const wallT = 0.36;
  const plankT = 0.33;
  const wallH = 0.4;
  const capH = 0.06;
  const halfIn = inner / 2;
  const halfL = length / 2;
  const hasLeft = wallsMode === 'both' || wallsMode === 'left';
  const hasRight = wallsMode === 'both' || wallsMode === 'right';
  const bevelW = 0.08;

  // Flare amount per walled side on `mouth` piece (+0.40 per side -> +0.80 total when both walls present)
  const flareDelta = 0.4;
  const flareLen = Math.min(length * 0.55, 1.1);
  const flareStartZ = halfL - flareLen;
  const lipLen = Math.min(length * 0.35, 0.38);
  const lipEndZ = -halfL + lipLen;

  const profileAtZ = (z) => {
    let xL = -halfIn;
    let xR = halfIn;
    let h = wallH;
    let floorY = 0.02;

    if (piece === 'mouth' && z > flareStartZ) {
      const t = Math.min(1, (z - flareStartZ) / Math.max(0.001, flareLen));
      if (hasLeft) xL = -halfIn - flareDelta * t;
      if (hasRight) xR = halfIn + flareDelta * t;
    } else if (piece === 'outflow' && z < lipEndZ) {
      const t = Math.min(1, (lipEndZ - z) / Math.max(0.001, lipLen));
      h = wallH - 0.24 * t;
      floorY = 0.02 - 0.018 * t;
    }
    return { xL, xR, h, floorY };
  };

  const addSection = (z0, z1) => {
    const p0 = profileAtZ(z0);
    const p1 = profileAtZ(z1);

    // Flat channel floor (exact inner width xL..xR at y = 0.02)
    add(
      makeLoftBox(p0.xL, p0.xR, 0.0, p0.floorY, z0, p1.xL, p1.xR, 0.0, p1.floorY, z1),
      woodLight
    );

    // Bevel open side(s) smoothly down to turf (y = 0)
    if (!hasLeft) {
      add(
        makeBevelWedge(p0.xL, p0.xL - bevelW, p0.floorY, z0, p1.xL, p1.xL - bevelW, p1.floorY, z1),
        woodDark
      );
    }
    if (!hasRight) {
      add(
        makeBevelWedge(p0.xR, p0.xR + bevelW, p0.floorY, z0, p1.xR, p1.xR + bevelW, p1.floorY, z1),
        woodDark
      );
    }

    // Walled side(s): 2-course plank wall + cap rail (total thickness = 0.36)
    const wallSpecs = [];
    if (hasLeft) wallSpecs.push({ side: -1, in0: p0.xL, in1: p1.xL });
    if (hasRight) wallSpecs.push({ side: 1, in0: p0.xR, in1: p1.xR });

    for (const { side, in0, in1 } of wallSpecs) {
      const out0 = in0 + side * plankT;
      const out1 = in1 + side * plankT;
      const capOut0 = in0 + side * wallT;
      const capOut1 = in1 + side * wallT;

      const w0Min = Math.min(in0, out0);
      const w0Max = Math.max(in0, out0);
      const w1Min = Math.min(in1, out1);
      const w1Max = Math.max(in1, out1);

      const c0Min = Math.min(in0, capOut0);
      const c0Max = Math.max(in0, capOut0);
      const c1Min = Math.min(in1, capOut1);
      const c1Max = Math.max(in1, capOut1);

      const mid0 = p0.h * 0.45;
      const mid1 = p1.h * 0.45;
      const topW0 = p0.h - capH;
      const topW1 = p1.h - capH;

      // Lower plank course
      add(makeLoftBox(w0Min, w0Max, 0.0, mid0, z0, w1Min, w1Max, 0.0, mid1, z1), lowerWallColor);
      // Upper plank course
      add(makeLoftBox(w0Min, w0Max, mid0, topW0, z0, w1Min, w1Max, mid1, topW1, z1), wallsHex);
      // Cap rail
      add(makeLoftBox(c0Min, c0Max, topW0, p0.h, z0, c1Min, c1Max, topW1, p1.h, z1), capsHex);
    }
  };

  if (piece === 'straight') {
    addSection(-halfL, halfL);
  } else if (piece === 'mouth') {
    if (flareStartZ > -halfL + 0.01) {
      addSection(-halfL, flareStartZ);
    }
    addSection(flareStartZ, halfL);
  } else {
    // outflow
    addSection(-halfL, lipEndZ);
    if (lipEndZ < halfL - 0.01) {
      addSection(lipEndZ, halfL);
    }
  }

  // --- Repeating Iron Strap Bands (fixed width 0.085, repeat every ~1.5 along length) ---
  const strapW = 0.085;
  const strapStartZ = piece === 'outflow' ? Math.min(lipEndZ + 0.08, halfL - 0.1) : -halfL + 0.1;
  const strapEndZ = halfL - 0.1;
  const strapSpan = Math.max(0, strapEndZ - strapStartZ);
  const strapCount = strapSpan < 0.35 ? 1 : Math.max(2, Math.round(strapSpan / 1.5) + 1);

  const activeSides = [];
  if (hasLeft) activeSides.push(-1);
  if (hasRight) activeSides.push(1);

  for (let i = 0; i < strapCount; i++) {
    const t = strapCount === 1 ? 0.5 : i / (strapCount - 1);
    const sz = strapStartZ + strapSpan * t;
    const z0 = sz - strapW / 2;
    const z1 = sz + strapW / 2;
    const p0 = profileAtZ(z0);
    const p1 = profileAtZ(z1);

    for (const side of activeSides) {
      const in0 = side < 0 ? p0.xL : p0.xR;
      const in1 = side < 0 ? p1.xL : p1.xR;
      const out0 = in0 + side * (plankT + 0.02);
      const out1 = in1 + side * (plankT + 0.02);
      const outerMin0 = Math.min(out0 - side * 0.03, out0);
      const outerMax0 = Math.max(out0 - side * 0.03, out0);
      const outerMin1 = Math.min(out1 - side * 0.03, out1);
      const outerMax1 = Math.max(out1 - side * 0.03, out1);

      // Outer vertical iron strap following wall slope seamlessly
      add(
        makeLoftBox(
          outerMin0,
          outerMax0,
          0.02,
          p0.h - 0.02,
          z0,
          outerMin1,
          outerMax1,
          0.02,
          p1.h - 0.02,
          z1
        ),
        strapsHex
      );

      // Top cap iron wrap (flush with inner wall face)
      const capOut0 = in0 + side * (wallT + 0.008);
      const capOut1 = in1 + side * (wallT + 0.008);
      add(
        makeLoftBox(
          Math.min(in0, capOut0),
          Math.max(in0, capOut0),
          p0.h,
          p0.h + 0.014,
          z0,
          Math.min(in1, capOut1),
          Math.max(in1, capOut1),
          p1.h,
          p1.h + 0.014,
          z1
        ),
        strapsHex
      );
    }
  }

  // --- Repeating Outer Cross-Braces (fixed size, repeat every ~1.5 between straps) ---
  const braceCount = Math.max(1, Math.round(length / 1.5));
  for (let i = 0; i < braceCount; i++) {
    const bz = -halfL + ((i + 0.5) * length) / braceCount;
    if (piece === 'outflow' && bz < lipEndZ) continue;
    const p = profileAtZ(bz);
    for (const side of activeSides) {
      const inX = side < 0 ? p.xL : p.xR;
      const brace = new THREE.BoxGeometry(0.11, 0.24, 0.11);
      brace.rotateZ(side * 0.28);
      brace.translate(inX + side * (plankT + 0.03), 0.145, bz);
      add(brace, woodDark);
    }
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'flume';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  // --- Anchors: anchor-in (+z end) and anchor-out (-z end), moving with length ---
  const anchorIn = new THREE.Object3D();
  anchorIn.name = 'anchor-in';
  anchorIn.position.set(0, 0.3, halfL);
  root.add(anchorIn);

  const anchorOut = new THREE.Object3D();
  anchorOut.name = 'anchor-out';
  anchorOut.position.set(0, 0.3, -halfL);
  root.add(anchorOut);

  return root;
}

export default createAsset;
