import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  style: {
    type: 'choice',
    default: 'knitted',
    options: ['knitted', 'leather'],
  },
  hand: {
    type: 'choice',
    default: 'left',
    options: ['left', 'right'],
  },
  colorway: {
    type: 'choice',
    default: 'cranberry',
    options: ['cranberry', 'navy-leather', 'tan-leather', 'moss'],
  },
  body: { type: 'color', default: '#9e2f45' },
  cuff: { type: 'color', default: '#efe2c6' },
  stripe: { type: 'color', default: '#efe2c6' },
  button: { type: 'color', default: '#c9a24a' },
};

const COLORWAYS = {
  cranberry: {
    body: '#9e2f45',
    cuff: '#efe2c6',
    stripe: '#efe2c6',
    button: '#c9a24a',
  },
  'navy-leather': {
    body: '#2a3f8f',
    cuff: '#2a3f8f',
    stripe: '#2a3f8f',
    button: '#c9a24a',
  },
  'tan-leather': {
    body: '#8a6a45',
    cuff: '#7c6a4e',
    stripe: '#8a6a45',
    button: '#c9a24a',
  },
  moss: {
    body: '#6d7d3a',
    cuff: '#efe2c6',
    stripe: '#d9652b',
    button: '#c9a24a',
  },
};

const INNER_DARK = '#211f1d';

function makeTriGeo(positions, hexColor) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const count = geo.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

/**
 * Build a lofted mesh from an array of rings ordered CCW when viewed from +z.
 * Rings go from back (-z) to front (+z).
 */
function buildLoft(rings, hexColor, capStart = true, capEnd = true) {
  const pos = [];
  const n = rings[0].length;
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushQuad(pos, r0[i], r0[j], r1[j], r1[i]);
    }
  }
  if (capStart) {
    const r0 = rings[0];
    for (let i = 1; i < n - 1; i++) {
      pushTri(pos, r0[0], r0[i + 1], r0[i]);
    }
  }
  if (capEnd) {
    const rLast = rings[rings.length - 1];
    for (let i = 1; i < n - 1; i++) {
      pushTri(pos, rLast[0], rLast[i], rLast[i + 1]);
    }
  }
  return makeTriGeo(pos, hexColor);
}

/**
 * Generates an 8-point soft cushioned palm cross-section at (cx, yBase, z)
 * with gently rounded bottom and plump softly domed back of hand.
 * Optional zArch pushes center vertices forward (+z) for a natural knuckle arch.
 * Ordered CCW when viewed from +z.
 */
function palmRing(cx, yBase, z, halfW, height, expand = 0, zArch = 0) {
  const hw = halfW + expand;
  const h = height + expand;
  const yb = Math.max(0, yBase - expand * 0.25);
  const pts = [
    [0.64, 0.04, -0.35],
    [1.00, 0.36, -0.85],
    [0.78, 0.84, -0.35],
    [0.28, 1.00, 0.85],
    [-0.28, 1.00, 1.00],
    [-0.78, 0.84, 0.15],
    [-1.00, 0.36, -0.45],
    [-0.64, 0.04, -0.15],
  ];
  return pts.map(([px, py, pz]) => [
    cx + hw * px,
    yb + h * py,
    z + zArch * pz,
  ]);
}

/**
 * Builds a soft 6-sided curled finger or thumb with plump rounded dome tip.
 * Spine points: array of { p: [x,y,z], rx, ry }.
 */
function buildDigit(spine, hexColor, tipDomeFactor = 0.38) {
  const sides = 6;
  const rings = [];

  for (let s = 0; s < spine.length; s++) {
    const cur = spine[s];
    const prev = spine[Math.max(0, s - 1)].p;
    const next = spine[Math.min(spine.length - 1, s + 1)].p;
    const tangent = new THREE.Vector3(
      next[0] - prev[0],
      next[1] - prev[1],
      next[2] - prev[2]
    ).normalize();

    const upRef = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(upRef, tangent).normalize();
    const up = new THREE.Vector3().crossVectors(tangent, right).normalize();

    const ring = [];
    for (let i = 0; i < sides; i++) {
      // CCW when viewed from +tangent; flat-ish top/bottom for soft knitted cushion feel
      const a = (i / sides) * Math.PI * 2 + Math.PI / 6;
      const ca = Math.cos(a) * cur.rx;
      const sa = Math.sin(a) * cur.ry;
      ring.push([
        cur.p[0] + right.x * ca + up.x * sa,
        cur.p[1] + right.y * ca + up.y * sa,
        cur.p[2] + right.z * ca + up.z * sa,
      ]);
    }
    rings.push(ring);
  }

  const pos = [];
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      pushQuad(pos, r0[i], r0[j], r1[j], r1[i]);
    }
  }

  // Soft, plump rounded dome tip cap
  const last = spine[spine.length - 1];
  const before = spine[spine.length - 2];
  const tipDir = new THREE.Vector3(
    last.p[0] - before.p[0],
    last.p[1] - before.p[1],
    last.p[2] - before.p[2]
  ).normalize();
  const apex = [
    last.p[0] + tipDir.x * last.rx * tipDomeFactor,
    last.p[1] + tipDir.y * last.rx * tipDomeFactor,
    last.p[2] + tipDir.z * last.rx * tipDomeFactor,
  ];
  const lastRing = rings[rings.length - 1];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    pushTri(pos, lastRing[i], lastRing[j], apex);
  }

  return makeTriGeo(pos, hexColor);
}

/**
 * Builds a plush, visibly fluted chunky-knit ribbed cuff (6 deep ribs, 12 verts)
 * that is 100% watertight and tucks solidly into the palm wrist.
 */
function buildRibbedCuff(zBack, zFront, cuffColor) {
  const ridges = 6;
  const n = ridges * 2;
  const rxOut = 0.0425;
  const rxIn = 0.0345;
  const ryOut = 0.0185;
  const ryIn = 0.0135;
  const cy = 0.0175;

  const makeRing = (z, scaleX = 1, scaleY = 1, ribDepth = 1) => {
    const ring = [];
    for (let i = 0; i < n; i++) {
      // Offset by PI/6 so ridges sit symmetrically at top (90 deg) and upper sides
      const a = (i / n) * Math.PI * 2 + Math.PI / 6;
      const isPeak = i % 2 === 0;
      const rxBase = isPeak ? rxOut : rxOut - (rxOut - rxIn) * ribDepth;
      const ryBase = isPeak ? ryOut : ryOut - (ryOut - ryIn) * ribDepth;
      ring.push([
        Math.cos(a) * rxBase * scaleX,
        Math.max(0.0005, cy + Math.sin(a) * ryBase * scaleY),
        z,
      ]);
    }
    return ring;
  };

  const zInner = zBack + 0.006;
  const rInner = makeRing(zInner, 0.66, 0.60, 0.25);
  const rBackRoll = makeRing(zBack, 0.96, 0.94, 0.90);
  const rMidPlush = makeRing(zBack + (zFront - zBack) * 0.50, 1.04, 1.04, 1.0);
  // Front ring tucks strictly inside the palm cross-section and is capped watertight
  const rFrontTuck = makeRing(zFront, 0.72, 0.72, 0.0);

  const parts = [];
  parts.push(buildLoft([rInner, rBackRoll, rMidPlush, rFrontTuck], cuffColor, false, true));

  // Dark recessed inner wrist cap (center fan for guaranteed non-overlapping -z normals)
  const center = [0, cy, zInner];
  const darkPos = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    pushTri(darkPos, center, rInner[j], rInner[i]);
  }
  parts.push(makeTriGeo(darkPos, INNER_DARK));
  return parts;
}

/**
 * Builds a sleek turned-back folded leather cuff + crisp bevelled brass wrist button,
 * 100% watertight and embedded solidly into the palm wrist.
 */
function buildLeatherCuff(zBack, zFront, cuffColor, buttonColor) {
  const parts = [];
  const rInner = palmRing(0, 0.005, zBack + 0.005, 0.025, 0.018);
  const rRim = palmRing(0, 0.001, zBack, 0.0385, 0.0285);
  const rFold = palmRing(0, 0.000, zBack + 0.034, 0.0405, 0.0305);
  // Front ring tucks strictly inside the leather palm cross-section and is capped watertight
  const rJoin = palmRing(0, 0.003, zFront, 0.029, 0.023);

  parts.push(buildLoft([rInner, rRim, rFold, rJoin], cuffColor, false, true));

  // Dark inner opening
  const darkPos = [];
  for (let i = 1; i < rInner.length - 1; i++) {
    pushTri(darkPos, rInner[0], rInner[i + 1], rInner[i]);
  }
  parts.push(makeTriGeo(darkPos, INNER_DARK));

  // Crisp 8-sided bevelled brass wrist button seated cleanly on top of turned-back cuff
  const bx = 0.014;
  const bz = zBack + 0.030;
  const by = 0.0292;
  const bSegs = 8;
  const btnRing = (r, y) => {
    const ring = [];
    for (let i = 0; i < bSegs; i++) {
      // CCW from +y
      const a = (i / bSegs) * Math.PI * 2;
      ring.push([bx + Math.cos(a) * r, y, bz - Math.sin(a) * r]);
    }
    return ring;
  };
  const b0 = btnRing(0.0078, by);
  const b1 = btnRing(0.0080, by + 0.0028);
  const b2 = btnRing(0.0062, by + 0.0044);
  const btnPos = [];
  for (const [rA, rB] of [[b0, b1], [b1, b2]]) {
    for (let i = 0; i < bSegs; i++) {
      const j = (i + 1) % bSegs;
      pushQuad(btnPos, rA[i], rA[j], rB[j], rB[i]);
    }
  }
  for (let i = 1; i < bSegs - 1; i++) {
    pushTri(btnPos, b2[0], b2[i], b2[i + 1]);
  }
  parts.push(makeTriGeo(btnPos, buttonColor));

  return parts;
}

/**
 * Builds a sleek tapered dorsal seam rib (8 tris) curving along the leather glove back.
 */
function buildDorsalRib(xBack, xFront, yMid, zBack, zFront, hexColor) {
  const hw = 0.0020;
  const h = 0.0028;
  const xm = (xBack + xFront) * 0.5;
  const zm = (zBack + zFront) * 0.5;
  const yEnd = yMid - 0.0022;

  const pBack = [xBack, yEnd, zBack];
  const pFront = [xFront, yEnd, zFront];
  const pMidL = [xm - hw, yMid - 0.0005, zm];
  const pMidR = [xm + hw, yMid - 0.0005, zm];
  const pMidTop = [xm, yMid + h, zm];

  const pos = [];
  // Left & right slopes from back to mid
  pushTri(pos, pBack, pMidL, pMidTop);
  pushTri(pos, pBack, pMidTop, pMidR);
  // Left & right slopes from mid to front
  pushTri(pos, pMidL, pFront, pMidTop);
  pushTri(pos, pMidTop, pFront, pMidR);
  return makeTriGeo(pos, hexColor);
}

/**
 * Mirrors a non-indexed BufferGeometry across X=0 and reverses triangle winding
 * so face normals remain 100% outward.
 */
function mirrorGeometryX(geo) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
  }
  const col = geo.attributes.color;
  for (let i = 0; i < pos.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = pos.array[(i + 1) * 3 + k];
      pos.array[(i + 1) * 3 + k] = pos.array[(i + 2) * 3 + k];
      pos.array[(i + 2) * 3 + k] = a;
    }
    if (col) {
      for (let k = 0; k < 3; k++) {
        const c = col.array[(i + 1) * 3 + k];
        col.array[(i + 1) * 3 + k] = col.array[(i + 2) * 3 + k];
        col.array[(i + 2) * 3 + k] = c;
      }
    }
  }
  pos.needsUpdate = true;
  if (col) col.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createAsset(opts = {}) {
  const style = opts.style || params.style.default;
  const hand = opts.hand || params.hand.default;
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];

  const bodyColor = opts.body ?? preset.body;
  const cuffColor = opts.cuff ?? preset.cuff;
  const stripeColor = opts.stripe ?? preset.stripe;
  const buttonColor = opts.button ?? preset.button;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const isKnitted = style === 'knitted';
  const parts = [];

  // 1. Softly domed organic palm / back of hand (4 rings, capped both ends -> 60 tris)
  const palmH = isKnitted ? 0.0375 : 0.0315;
  const palmW = isKnitted ? 0.0465 : 0.0435;
  const rWrist = palmRing(0.0, 0.0025, -0.072, palmW * 0.76, palmH * 0.82, 0, 0);
  const rBackMid = palmRing(-0.002, 0.0005, -0.036, palmW * 0.94, palmH * 0.97, 0, 0.001);
  const rMid = palmRing(-0.002, 0.000, -0.004, palmW, palmH, 0, 0.0025);
  const rKnuckle = palmRing(0.0, 0.0025, 0.028, palmW * 0.98, palmH * 0.82, 0, 0.0045);
  parts.push(buildLoft([rWrist, rBackMid, rMid, rKnuckle], bodyColor, true, true));

  // 2. Style-specific back detail & cuff (2.0cm positive overlap into palm wrist)
  if (isKnitted) {
    // Softly pillowed knitted stripe band across the back of the hand (3 rings -> 32 tris)
    const sBack = palmRing(-0.002, 0.0005, -0.037, palmW * 0.935, palmH * 0.965, 0.0003, 0.001);
    const sPeak = palmRing(-0.002, 0.000, -0.020, palmW * 0.975, palmH * 0.99, 0.0036, 0.002);
    const sFront = palmRing(-0.002, 0.000, -0.003, palmW * 1.00, palmH * 1.00, 0.0003, 0.0025);
    parts.push(buildLoft([sBack, sPeak, sFront], stripeColor, false, false));

    // Plush visibly fluted ribbed cuff at wrist (watertight, 94 tris)
    parts.push(...buildRibbedCuff(-0.126, -0.052, cuffColor));
  } else {
    // Three subtle tailored dorsal seam ribs (12 tris)
    parts.push(buildDorsalRib(-0.014, -0.021, 0.0315, -0.048, 0.014, cuffColor));
    parts.push(buildDorsalRib(0.000, 0.000, 0.0322, -0.050, 0.017, cuffColor));
    parts.push(buildDorsalRib(0.014, 0.021, 0.0315, -0.048, 0.014, cuffColor));

    // Sleek turned-back leather cuff + bevelled brass wrist button (watertight, 98 tris)
    parts.push(...buildLeatherCuff(-0.122, -0.052, cuffColor, buttonColor));
  }

  // 3. Four softly curled fingers seated cleanly inside the knuckle arch (4 * 42 = 168 tris)
  const rScale = isKnitted ? 1.06 : 0.93;
  const fingerSpecs = [
    // Index (-x side, near thumb)
    { x: -0.031, z0: 0.016, len: 0.089, rx: 0.0112, ry: 0.0108, splay: -0.007, curlY: 0.0072 },
    // Middle
    { x: -0.010, z0: 0.020, len: 0.098, rx: 0.0116, ry: 0.0112, splay: -0.001, curlY: 0.0078 },
    // Ring
    { x: 0.011, z0: 0.018, len: 0.091, rx: 0.0112, ry: 0.0108, splay: 0.004, curlY: 0.0072 },
    // Pinky (+x side)
    { x: 0.030, z0: 0.013, len: 0.072, rx: 0.0098, ry: 0.0094, splay: 0.010, curlY: 0.0065 },
  ];

  for (const f of fingerSpecs) {
    const rx = f.rx * rScale;
    const ry = f.ry * rScale;
    const z0 = f.z0;
    const z1 = z0 + f.len * 0.44;
    const z2 = z0 + f.len * 0.80;
    const z3 = z0 + f.len;
    const baseY = isKnitted ? 0.0165 : 0.0140;
    const spine = [
      { p: [f.x, baseY, z0], rx: rx * 0.90, ry: ry * 0.86 },
      { p: [f.x + f.splay * 0.42, baseY + f.curlY * 0.45, z1], rx: rx * 1.03, ry: ry * 1.00 },
      { p: [f.x + f.splay * 0.82, baseY - f.curlY * 0.25, z2], rx: rx * 0.94, ry: ry * 0.92 },
      { p: [f.x + f.splay, baseY - f.curlY * 0.80, z3], rx: rx * 0.72, ry: ry * 0.70 },
    ];
    parts.push(buildDigit(spine, bodyColor, isKnitted ? 0.36 : 0.42));
  }

  // 4. Plump organic thumb on -x side (42 tris)
  const thumbBaseY = isKnitted ? 0.016 : 0.0135;
  const thumbSpine = [
    { p: [-0.032, thumbBaseY, -0.034], rx: 0.0142 * rScale, ry: 0.0132 * rScale },
    { p: [-0.052, thumbBaseY + 0.0025, -0.008], rx: 0.0124 * rScale, ry: 0.0116 * rScale },
    { p: [-0.065, thumbBaseY - 0.001, 0.016], rx: 0.0112 * rScale, ry: 0.0104 * rScale },
    { p: [-0.069, thumbBaseY - 0.0045, 0.032], rx: 0.0084 * rScale, ry: 0.0080 * rScale },
  ];
  parts.push(buildDigit(thumbSpine, bodyColor, isKnitted ? 0.36 : 0.42));

  // Merge all geometry into a single mesh
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  if (hand === 'right') {
    mirrorGeometryX(merged);
  }

  // Ground to minY = 0 and center on X and Z
  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  merged.translate(-cx, -bb.min.y, -cz);
  merged.computeBoundingBox();

  const root = new THREE.Group();
  root.name = 'lost-glove';

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'glove-body';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  return root;
}

export default createAsset;
