import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

const POSES = [
  'humphrey',
  'dimity',
  'old-tuppence',
  'barrow',
  'ottoline',
  'fennimore',
  'mabel',
  'cuthbert',
  'agnes',
  'percival',
  'bramble',
  'dot',
  'ignatius',
  'winifred',
  'gussie',
  'pip',
  'wendell',
  'thistle',
  'morris',
  'nell',
  'lumpkin',
  'barnacle',
  'clod',
  'marigold',
];

const COLORWAYS = {
  classic: {
    hat: '#b63735',
    coat: '#2a3f8f',
    trousers: '#574836',
    beard: '#f9f5ec',
    prop: '#e8a825',
  },
  meadow: {
    hat: '#5f8a4a',
    coat: '#e8a825',
    trousers: '#7c6a4e',
    beard: '#f9f5ec',
    prop: '#b63735',
  },
  berry: {
    hat: '#e98aa6',
    coat: '#9a8cc4',
    trousers: '#33312f',
    beard: '#f9f5ec',
    prop: '#5f8a4a',
  },
  autumn: {
    hat: '#e8a825',
    coat: '#b63735',
    trousers: '#574836',
    beard: '#e8e4de',
    prop: '#2a3f8f',
  },
};

export const params = {
  pose: {
    type: 'choice',
    default: 'humphrey',
    options: POSES,
  },
  colorway: {
    type: 'choice',
    default: 'classic',
    options: Object.keys(COLORWAYS),
  },
  hat: {
    type: 'color',
    default: COLORWAYS.classic.hat,
  },
  coat: {
    type: 'color',
    default: COLORWAYS.classic.coat,
  },
  trousers: {
    type: 'color',
    default: COLORWAYS.classic.trousers,
  },
  beard: {
    type: 'color',
    default: COLORWAYS.classic.beard,
  },
  prop: {
    type: 'color',
    default: COLORWAYS.classic.prop,
  },
};

const PALETTE = {
  dark: '#211f1d',
  charcoal: '#33312f',
  cream: '#f9f5ec',
  warmCream: '#e8e4de',
  brass: '#e1af0f',
  brassTrim: '#c9a24a',
  red: '#b63735',
  yellow: '#e8a825',
  navy: '#2a3f8f',
  woodDark: '#574836',
  woodLight: '#7c6a4e',
  pondGreen: '#5f8a4a',
  pondShade: '#3f6634',
  pink: '#e98aa6',
  blue: '#7fb0cf',
  lavender: '#9a8cc4',
  chrome: '#c9ced8',
  skin: '#ecc3a6',
  cheek: '#e6988e',
  nose: '#de8e7b',
  tea: '#8f582c',
};

const UP = new THREE.Vector3(0, 1, 0);
const GLAZE_TINT = new THREE.Color('#fffbf2');
const SHADE_TINT = new THREE.Color('#1d1917');
const _tmpColor = new THREE.Color();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _n = new THREE.Vector3();

function paintGeometry(geometry, hexColor, glaze = true) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  const pos = g.attributes.position;
  const count = pos.count;
  const base = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 3) {
    _tmpColor.copy(base);
    if (glaze) {
      _vA.fromBufferAttribute(pos, i);
      _vB.fromBufferAttribute(pos, i + 1);
      _vC.fromBufferAttribute(pos, i + 2);
      _e1.subVectors(_vB, _vA);
      _e2.subVectors(_vC, _vA);
      _n.crossVectors(_e1, _e2);
      const len = _n.length();
      if (len > 1e-8) {
        const ny = _n.y / len;
        if (ny > 0.30) {
          // Crisp glazed ceramic sheen on upward-facing facets
          _tmpColor.lerp(GLAZE_TINT, Math.min(0.26, (ny - 0.30) * 0.36));
        } else if (ny < -0.45) {
          _tmpColor.lerp(SHADE_TINT, Math.min(0.10, (-ny - 0.45) * 0.16));
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const idx = (i + k) * 3;
      colors[idx] = _tmpColor.r;
      colors[idx + 1] = _tmpColor.g;
      colors[idx + 2] = _tmpColor.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function pushPart(parts, geo, color, glaze = true) {
  parts.push(paintGeometry(geo, color, glaze));
  geo.dispose();
}

function addBox(parts, sx, sy, sz, x, y, z, color, rx = 0, ry = 0, rz = 0, glaze = true) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  pushPart(parts, g, color, glaze);
}

function addCyl(parts, rt, rb, h, segs, x, y, z, color, rx = 0, ry = 0, rz = 0, glaze = true, openEnded = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs, 1, openEnded);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  pushPart(parts, g, color, glaze);
}

function addIco(parts, r, x, y, z, color, sx = 1, sy = 1, sz = 1, glaze = true) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  g.translate(x, y, z);
  pushPart(parts, g, color, glaze);
}

function addOct(parts, r, x, y, z, color, sx = 1, sy = 1, sz = 1, glaze = true, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.OctahedronGeometry(r, 0);
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  pushPart(parts, g, color, glaze);
}

function addLimb(parts, a, b, rBottom, rTop, segs, color, glaze = true, openEnded = false) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  if (len < 1e-5) return;
  const g = new THREE.CylinderGeometry(rTop, rBottom, len, segs, 1, openEnded);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  g.applyQuaternion(q);
  const mid = va.add(vb).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  pushPart(parts, g, color, glaze);
}

/**
 * Builds a seamless multi-ring sculpted profile with zero internal caps,
 * per-band colors, optional bottom/top flat polygon caps (segs-2 tris each),
 * and optional X/Z center offsets per ring (for curved hats, beards, stalks).
 *
 * Each ring: { y, r, rx?, rz?, x?, z?, color? }
 * Band i (between ring i and ring i+1) uses ring[i].color ?? defaultColor.
 */
function addProfile(parts, rings, segs, defaultColor, opts = {}) {
  const {
    capBottom = false,
    capTop = false,
    capBottomColor = null,
    capTopColor = null,
    glaze = true,
    transform = null,
    clampMinY = null,
  } = opts;

  const positions = [];
  const colors = [];
  const baseColorCache = new Map();
  const getColor = (hex) => {
    let c = baseColorCache.get(hex);
    if (!c) {
      c = new THREE.Color(hex);
      baseColorCache.set(hex, c);
    }
    return c;
  };

  const ringVerts = rings.map((rg) => {
    const cx = rg.x || 0;
    const cy = rg.y || 0;
    const cz = rg.z || 0;
    const radX = rg.rx !== undefined ? rg.rx : rg.r;
    const radZ = rg.rz !== undefined ? rg.rz : rg.r;
    if (radX <= 1e-6 && radZ <= 1e-6) {
      return [[cx, cy, cz]];
    }
    const pts = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      // U = (+1, 0, 0), V = (0, 0, -1) => CCW from +Y, outward normals!
      let vx = cx + Math.cos(a) * radX;
      let vy = cy;
      let vz = cz - Math.sin(a) * radZ;
      if (clampMinY !== null && vy < clampMinY) vy = clampMinY;
      pts.push([vx, vy, vz]);
    }
    return pts;
  });

  const pushTri = (a, b, c, hex) => {
    const base = getColor(hex);
    _tmpColor.copy(base);
    if (glaze) {
      _vA.set(a[0], a[1], a[2]);
      _vB.set(b[0], b[1], b[2]);
      _vC.set(c[0], c[1], c[2]);
      _e1.subVectors(_vB, _vA);
      _e2.subVectors(_vC, _vA);
      _n.crossVectors(_e1, _e2);
      const len = _n.length();
      if (len > 1e-8) {
        const ny = _n.y / len;
        if (ny > 0.30) {
          _tmpColor.lerp(GLAZE_TINT, Math.min(0.26, (ny - 0.30) * 0.36));
        } else if (ny < -0.45) {
          _tmpColor.lerp(SHADE_TINT, Math.min(0.10, (-ny - 0.45) * 0.16));
        }
      }
    }
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) {
      colors.push(_tmpColor.r, _tmpColor.g, _tmpColor.b);
    }
  };

  for (let i = 0; i < rings.length - 1; i++) {
    const v0 = ringVerts[i];
    const v1 = ringVerts[i + 1];
    const hex = rings[i].color || defaultColor;
    if (v0.length === 1 && v1.length === 1) continue;
    if (v0.length === 1) {
      const apex = v0[0];
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        pushTri(apex, v1[jn], v1[j], hex);
      }
    } else if (v1.length === 1) {
      const apex = v1[0];
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        pushTri(v0[j], v0[jn], apex, hex);
      }
    } else {
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        pushTri(v0[j], v0[jn], v1[jn], hex);
        pushTri(v0[j], v1[jn], v1[j], hex);
      }
    }
  }

  if (capBottom && ringVerts[0].length === segs) {
    const v = ringVerts[0];
    const hex = capBottomColor || rings[0].color || defaultColor;
    for (let j = 1; j < segs - 1; j++) {
      pushTri(v[0], v[j + 1], v[j], hex);
    }
  }
  if (capTop && ringVerts[ringVerts.length - 1].length === segs) {
    const v = ringVerts[ringVerts.length - 1];
    const hex = capTopColor || rings[rings.length - 1].color || rings[rings.length - 2].color || defaultColor;
    for (let j = 1; j < segs - 1; j++) {
      pushTri(v[0], v[j], v[j + 1], hex);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (transform) {
    g.applyMatrix4(transform);
  }
  g.computeVertexNormals();
  parts.push(g);
}

/**
 * Continuous bent tube along arbitrary 3D points (zero elbow gaps/internal caps).
 * pts: [[x,y,z], ...], radii: [r0, r1, ...], bandColors: [hex0, hex1, ...] or single hex
 */
function addTubePath(parts, pts, radii, bandColors, segs = 5, opts = {}) {
  const { capStart = false, capEnd = false, glaze = true } = opts;
  const n = pts.length;
  if (n < 2) return;

  const vecs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const tangents = [];
  for (let i = 0; i < n; i++) {
    const t = new THREE.Vector3();
    if (i === 0) t.subVectors(vecs[1], vecs[0]);
    else if (i === n - 1) t.subVectors(vecs[n - 1], vecs[n - 2]);
    else t.subVectors(vecs[i + 1], vecs[i - 1]);
    if (t.lengthSq() < 1e-10) t.set(0, 1, 0);
    else t.normalize();
    tangents.push(t);
  }

  // Parallel-transport orthonormal frame (U, V) so U x V = T
  const ref = Math.abs(tangents[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  let u = new THREE.Vector3().crossVectors(ref, tangents[0]).normalize();
  let v = new THREE.Vector3().crossVectors(tangents[0], u).normalize();

  const rings = [];
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const q = new THREE.Quaternion().setFromUnitVectors(tangents[i - 1], tangents[i]);
      u = u.clone().applyQuaternion(q).normalize();
      v = new THREE.Vector3().crossVectors(tangents[i], u).normalize();
    }
    const r = radii[i];
    if (r <= 1e-6) {
      rings.push([[vecs[i].x, vecs[i].y, vecs[i].z]]);
    } else {
      const ring = [];
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        const ca = Math.cos(a) * r;
        const sa = Math.sin(a) * r;
        ring.push([
          vecs[i].x + u.x * ca - v.x * sa,
          vecs[i].y + u.y * ca - v.y * sa,
          vecs[i].z + u.z * ca - v.z * sa,
        ]);
      }
      rings.push(ring);
    }
  }

  const positions = [];
  const colors = [];
  const getCol = (idx) => (Array.isArray(bandColors) ? bandColors[Math.min(idx, bandColors.length - 1)] : bandColors);

  const pushTri = (a, b, c, hex) => {
    _tmpColor.set(hex);
    if (glaze) {
      _vA.set(a[0], a[1], a[2]);
      _vB.set(b[0], b[1], b[2]);
      _vC.set(c[0], c[1], c[2]);
      _e1.subVectors(_vB, _vA);
      _e2.subVectors(_vC, _vA);
      _n.crossVectors(_e1, _e2);
      const len = _n.length();
      if (len > 1e-8) {
        const ny = _n.y / len;
        if (ny > 0.30) _tmpColor.lerp(GLAZE_TINT, Math.min(0.26, (ny - 0.30) * 0.36));
        else if (ny < -0.45) _tmpColor.lerp(SHADE_TINT, Math.min(0.10, (-ny - 0.45) * 0.16));
      }
    }
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) colors.push(_tmpColor.r, _tmpColor.g, _tmpColor.b);
  };

  for (let i = 0; i < n - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    const hex = getCol(i);
    if (r0.length === 1 && r1.length === 1) continue;
    if (r0.length === 1) {
      for (let j = 0; j < segs; j++) pushTri(r0[0], r1[(j + 1) % segs], r1[j], hex);
    } else if (r1.length === 1) {
      for (let j = 0; j < segs; j++) pushTri(r0[j], r0[(j + 1) % segs], r1[0], hex);
    } else {
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        pushTri(r0[j], r0[jn], r1[jn], hex);
        pushTri(r0[j], r1[jn], r1[j], hex);
      }
    }
  }

  if (capStart && rings[0].length === segs) {
    const v0 = rings[0];
    const hex = getCol(0);
    for (let j = 1; j < segs - 1; j++) pushTri(v0[0], v0[j + 1], v0[j], hex);
  }
  if (capEnd && rings[n - 1].length === segs) {
    const vn = rings[n - 1];
    const hex = getCol(n - 2);
    for (let j = 1; j < segs - 1; j++) pushTri(vn[0], vn[j], vn[j + 1], hex);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  parts.push(g);
}

/**
 * Chunky rounded gnome boot with flat grounded sole (22 tris).
 */
function addSculptedBoot(parts, x, y, z, rx = 0, ry = 0, color = PALETTE.dark) {
  // Build along +Y then rotate +90deg around X so it points along +Z with flat sole at local y = 0
  const m = new THREE.Matrix4()
    .makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)))
    .multiply(new THREE.Matrix4().makeTranslation(0, 0.0125, 0))
    .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));

  addProfile(
    parts,
    [
      { y: -0.018, rx: 0.0155, rz: 0.013, color },
      { y: 0.010, rx: 0.018, rz: 0.0145, color },
      { y: 0.025, rx: 0, rz: 0, z: 0.002, color },
    ],
    6,
    color,
    { capBottom: true, transform: m }
  );
}

/**
 * Stepped ceramic round plinth with clean bevelled rim at y = 0 (76 tris at segs=10, 60 tris at segs=8).
 */
function addPlinth(parts, segs = 10, topColor = PALETTE.pondGreen) {
  addProfile(
    parts,
    [
      { y: 0.000, r: 0.100, color: PALETTE.charcoal },
      { y: 0.011, r: 0.098, color: PALETTE.charcoal },
      { y: 0.016, r: 0.092, color: PALETTE.pondShade },
      { y: 0.028, r: 0.088, color: topColor },
    ],
    segs,
    topColor,
    {
      capBottom: true,
      capTop: true,
      capBottomColor: PALETTE.dark,
      capTopColor: topColor,
    }
  );
}

/**
 * Shared sculpted ceramic gnome figure builder.
 * Features:
 * - Chunky rounded boots & tapered trousers
 * - Contoured belted coat with hem flare, rounded shoulders, crisp collar & brass belt buckle
 * - Rosy cheeks, plump round button nose, friendly eyes, fuller sculpted layered beard & mustache tufts
 * - Graceful tapered & gently drooping pointed ceramic hat with rolled/bevelled brim rim
 * - Continuous bent-tube sleeves with flared cuffs & rounded hands (zero elbow gaps)
 */
function addGnome(parts, c, cfg = {}) {
  const {
    ox = 0,
    oy = 0.028,
    oz = 0,
    scale = 1.0,
    yaw = 0,
    torsoLeanX = 0,
    torsoLeanZ = 0,
    crouch = 0,
    seated = false,
    recline = 0,
    headTiltX = 0,
    headTiltY = 0,
    headTiltZ = 0,
    hatDroopX = -0.016,
    hatDroopZ = -0.020,
    hatTipPom = false,
    eyesClosed = false,
    sunglasses = false,
    leftHand = null,
    leftElbow = null,
    rightHand = null,
    rightElbow = null,
    compact = false,
    rightBootLift = 0,
    leftBootLift = 0,
    feetForward = 0,
  } = cfg;

  const localParts = [];
  const segBody = compact ? 6 : 8;
  const segLimb = 5;
  const segHat = compact ? 6 : 8;

  const drop = crouch * 0.036;
  const hipY = (seated ? 0.044 : 0.066) - drop;
  const torsoH = 0.118;
  const torsoMidY = hipY + torsoH * 0.5;
  const shoulderY = hipY + torsoH - 0.014;

  // Boots & legs
  if (seated) {
    const legZ = 0.056 + feetForward;
    for (const side of [-1, 1]) {
      const lx = side * 0.028;
      addLimb(localParts, [lx, hipY + 0.012, 0.006], [lx, 0.015, legZ], 0.020, 0.0155, segLimb, c.trousers, true, true);
      addSculptedBoot(localParts, lx, 0.001, legZ + 0.005, 0.14, side * 0.14, PALETTE.dark);
    }
  } else {
    for (const side of [-1, 1]) {
      const lx = side * 0.028;
      const lift = side < 0 ? leftBootLift : rightBootLift;
      const bootZ = 0.006 + (lift > 0 ? 0.028 : 0);
      addSculptedBoot(localParts, lx, lift, bootZ, 0, side * 0.14, PALETTE.dark);
      addLimb(
        localParts,
        [lx, 0.014 + lift, bootZ - 0.004],
        [lx * 0.88, hipY + 0.018, 0],
        0.0175,
        0.0205,
        segLimb,
        c.trousers,
        true,
        true
      );
    }
  }

  // Torso group
  const torsoParts = [];

  // Plump rounded belted coat with chubby belly swell, cinched dark belt, rounded shoulders & collar
  addProfile(
    torsoParts,
    [
      { y: -0.004, r: 0.066, color: c.coat },
      { y: 0.025, r: 0.072, color: PALETTE.dark },
      { y: 0.043, r: 0.072, color: c.coat },
      { y: 0.078, r: 0.067, color: c.coat },
      { y: 0.104, r: 0.051, color: c.coat },
      { y: 0.118, r: 0.039, color: PALETTE.warmCream },
      { y: 0.126, r: 0.042, color: PALETTE.warmCream },
    ],
    segBody,
    c.coat,
    { capBottom: true, capBottomColor: PALETTE.charcoal }
  );

  // Brass belt buckle seated flush into the dark belt band (zero gap)
  addBox(torsoParts, 0.023, 0.019, 0.012, 0, 0.034, 0.068, PALETTE.brass);
  if (!compact) {
    // Crisp dark inner buckle recess accent embedded flush on brass buckle
    addBox(torsoParts, 0.011, 0.009, 0.005, 0, 0.034, 0.073, PALETTE.dark);
  }

  // Head + face + rosy cheeks + sculpted beard + rolled-brim drooping hat
  const headParts = [];
  const headY = 0.030;

  // Plump, rounder head sphere nestled cozily into collar
  addIco(headParts, 0.047, 0, headY, 0, PALETTE.skin, 1.06, 0.96, 1.02);

  // Plump round button nose embedded solidly into face & upper beard under hat brim
  if (compact) {
    addOct(headParts, 0.016, 0, headY - 0.002, 0.041, PALETTE.nose, 1.12, 0.96, 0.96);
  } else {
    addIco(headParts, 0.0155, 0, headY - 0.002, 0.041, PALETTE.nose, 1.12, 0.96, 0.96);
  }

  // Warm rosy cheeks embedded cleanly into face beside the nose
  addOct(headParts, 0.0135, -0.026, headY - 0.004, 0.031, PALETTE.cheek, 1.15, 0.85, 0.82);
  addOct(headParts, 0.0135, 0.026, headY - 0.004, 0.031, PALETTE.cheek, 1.15, 0.85, 0.82);

  // Eyes or sunglasses (all embedded directly into face with positive overlap)
  if (sunglasses) {
    addBox(headParts, 0.022, 0.014, 0.012, -0.017, headY + 0.010, 0.040, PALETTE.dark, 0, 0.14, 0);
    addBox(headParts, 0.022, 0.014, 0.012, 0.017, headY + 0.010, 0.040, PALETTE.dark, 0, -0.14, 0);
    addBox(headParts, 0.015, 0.0045, 0.009, 0, headY + 0.012, 0.042, PALETTE.brass);
  } else if (eyesClosed) {
    addBox(headParts, 0.014, 0.0045, 0.010, -0.016, headY + 0.008, 0.037, PALETTE.dark, 0, 0, -0.16);
    addBox(headParts, 0.014, 0.0045, 0.010, 0.016, headY + 0.008, 0.037, PALETTE.dark, 0, 0, 0.16);
  } else {
    addOct(headParts, 0.0064, -0.016, headY + 0.009, 0.0365, PALETTE.dark);
    addOct(headParts, 0.0064, 0.016, headY + 0.009, 0.0365, PALETTE.dark);
  }

  // Fuller, rounder sculpted layered beard deeply merged into face and chest
  addProfile(
    headParts,
    [
      { y: headY - 0.090, r: 0, z: 0.026, color: c.beard },
      { y: headY - 0.062, rx: 0.034, rz: 0.028, z: 0.025, color: c.beard },
      { y: headY - 0.028, rx: 0.050, rz: 0.036, z: 0.018, color: c.beard },
      { y: headY - 0.002, rx: 0.049, rz: 0.034, z: 0.008, color: c.beard },
    ],
    compact ? 6 : 8,
    c.beard
  );

  // Plump mustache tufts deeply embedded into upper beard directly under the nose
  addOct(headParts, 0.0145, -0.016, headY - 0.012, 0.038, c.beard, 1.50, 0.80, 0.95, true, 0.10, 0.28, -0.22);
  addOct(headParts, 0.0145, 0.016, headY - 0.012, 0.038, c.beard, 1.50, 0.80, 0.95, true, 0.10, -0.28, 0.22);

  // Cozy plump drooping ceramic hat whose inner brim wraps snugly INTO the skull (zero gap)
  const hatBaseY = headY + 0.016;
  const hatMat = new THREE.Matrix4()
    .makeTranslation(0, hatBaseY, -0.002)
    .multiply(new THREE.Matrix4().makeRotationX(-0.10));

  addProfile(
    headParts,
    [
      { y: -0.010, r: 0.036, color: c.hat }, // Inner brim tucked inside head (zero gap)
      { y: 0.004, r: 0.058, color: c.hat },  // Plump rolled brim outer lip
      { y: 0.018, r: 0.050, color: c.hat },  // Soft brim top bevel into crown
      { y: 0.068, r: 0.038, x: hatDroopX * 0.25, z: hatDroopZ * 0.25, color: c.hat },
      { y: 0.116, r: 0.020, x: hatDroopX * 0.64, z: hatDroopZ * 0.64, color: c.hat },
      { y: 0.150, r: 0, x: hatDroopX, z: hatDroopZ, color: c.hat },
    ],
    segHat,
    c.hat,
    { transform: hatMat }
  );

  if (hatTipPom) {
    const pomPos = new THREE.Vector3(hatDroopX * 0.96, 0.146, hatDroopZ * 0.96).applyMatrix4(hatMat);
    addIco(headParts, 0.0165, pomPos.x, pomPos.y, pomPos.z, PALETTE.cream);
  }

  // Apply head tilt and mount cozily on torso top
  const headMat = new THREE.Matrix4()
    .makeTranslation(0, torsoH - 0.004, 0)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(headTiltX, headTiltY, headTiltZ)));
  for (const g of headParts) {
    g.applyMatrix4(headMat);
    torsoParts.push(g);
  }

  // Continuous bent-tube arms anchored deeply into shoulders with flared cuffs & plump mittens
  const shY = torsoH - 0.018;
  const lSh = [-0.036, shY, 0.002];
  const rSh = [0.036, shY, 0.002];

  const lHandTarget = leftHand || [-0.064, shY - 0.068, 0.016];
  const rHandTarget = rightHand || [0.064, shY - 0.068, 0.016];

  const buildArm = (sh, el, hd) => {
    const prev = el || sh;
    const dx = hd[0] - prev[0];
    const dy = hd[1] - prev[1];
    const dz = hd[2] - prev[2];
    const dlen = Math.hypot(dx, dy, dz) || 1;
    // Sleeve cuff overlaps deeply into hand center (zero wrist gap)
    const back = Math.min(0.006, dlen * 0.22);
    const cuff = [hd[0] - (dx / dlen) * back, hd[1] - (dy / dlen) * back, hd[2] - (dz / dlen) * back];
    if (el) {
      if (compact) {
        addTubePath(torsoParts, [sh, el, cuff], [0.018, 0.015, 0.0155], c.coat, segLimb);
      } else {
        const wrist = [hd[0] - (dx / dlen) * (back + 0.012), hd[1] - (dy / dlen) * (back + 0.012), hd[2] - (dz / dlen) * (back + 0.012)];
        addTubePath(torsoParts, [sh, el, wrist, cuff], [0.0185, 0.0155, 0.0135, 0.016], [c.coat, c.coat, PALETTE.warmCream], segLimb);
      }
    } else {
      addTubePath(torsoParts, [sh, cuff], [0.018, 0.0155], c.coat, segLimb);
    }
    // Plump rounded mitten/hand
    addOct(torsoParts, 0.015, hd[0], hd[1], hd[2], PALETTE.skin, 1.08, 1.00, 1.12);
  };
  buildArm(lSh, leftElbow, lHandTarget);
  buildArm(rSh, rightElbow, rHandTarget);

  // Transform torso parts into gnome local space
  const torsoMat = new THREE.Matrix4()
    .makeTranslation(0, hipY, 0)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(torsoLeanX + recline, 0, torsoLeanZ)));
  for (const g of torsoParts) {
    g.applyMatrix4(torsoMat);
    localParts.push(g);
  }

  // Apply overall gnome scale, yaw, and world offset
  const rootMat = new THREE.Matrix4()
    .makeTranslation(ox, oy, oz)
    .multiply(new THREE.Matrix4().makeRotationY(yaw))
    .multiply(new THREE.Matrix4().makeScale(scale, scale, scale));

  for (const g of localParts) {
    g.applyMatrix4(rootMat);
    parts.push(g);
  }

  // Compute exact world-space anchor points for zero-gap prop attachment
  const toWorld = (pt) => new THREE.Vector3(pt[0], pt[1], pt[2]).applyMatrix4(torsoMat).applyMatrix4(rootMat);
  const leftHandWorld = toWorld(lHandTarget);
  const rightHandWorld = toWorld(rHandTarget);
  const tipWorld = new THREE.Vector3(hatDroopX, 0.150, hatDroopZ)
    .applyMatrix4(hatMat)
    .applyMatrix4(headMat)
    .applyMatrix4(torsoMat)
    .applyMatrix4(rootMat);

  return { hipY, torsoMidY, shoulderY, tipWorld, leftHandWorld, rightHandWorld };
}

const POSE_BUILDERS = {
  // 1. Humphrey: Reading a blank newspaper
  humphrey(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      oz: -0.014,
      headTiltX: 0.22,
      hatDroopX: -0.014,
      hatDroopZ: -0.022,
      leftElbow: [-0.058, 0.062, 0.032],
      leftHand: [-0.052, 0.088, 0.064],
      rightElbow: [0.058, 0.062, 0.032],
      rightHand: [0.052, 0.088, 0.064],
    });
    // Crisp open V-folded blank newspaper with outer page curl & top masthead accent
    const py = 0.174;
    const pz = 0.066;
    addBox(parts, 0.054, 0.080, 0.005, -0.024, py, pz, PALETTE.cream, -0.32, 0.34, 0);
    addBox(parts, 0.054, 0.080, 0.005, 0.024, py, pz, PALETTE.warmCream, -0.32, -0.34, 0);
    // Subtle outer page wings curving back toward Humphrey's hands
    addBox(parts, 0.020, 0.078, 0.005, -0.052, py, pz - 0.012, PALETTE.warmCream, -0.32, 0.72, 0);
    addBox(parts, 0.020, 0.078, 0.005, 0.052, py, pz - 0.012, PALETTE.cream, -0.32, -0.72, 0);
    // Center fold spine & top header bar (no text)
    addBox(parts, 0.007, 0.080, 0.007, 0, py, pz + 0.010, PALETTE.charcoal, -0.32, 0, 0);
    addBox(parts, 0.044, 0.010, 0.006, -0.024, py + 0.028, pz + 0.010, c.prop, -0.32, 0.34, 0);
    addBox(parts, 0.044, 0.010, 0.006, 0.024, py + 0.028, pz + 0.010, c.prop, -0.32, -0.34, 0);
  },

  // 2. Dimity: Crouched under an oversized spotted mushroom cap
  dimity(parts, c) {
    addPlinth(parts, 8);
    addGnome(parts, c, {
      ox: 0.016,
      oz: 0.018,
      scale: 0.85,
      crouch: 1.0,
      torsoLeanX: 0.16,
      headTiltX: -0.08,
      hatDroopX: 0.022,
      hatDroopZ: -0.012,
      compact: true,
      leftHand: [-0.048, 0.048, 0.038],
      rightHand: [0.046, 0.056, 0.034],
    });
    // Gracefully curved continuous mushroom stalk + stem collar
    addTubePath(
      parts,
      [
        [-0.048, 0.026, -0.034],
        [-0.044, 0.120, -0.028],
        [-0.028, 0.215, -0.014],
        [-0.006, 0.304, 0.000],
      ],
      [0.026, 0.019, 0.016, 0.015],
      [PALETTE.warmCream, PALETTE.cream, PALETTE.cream],
      6
    );
    // Seamless sculpted dome mushroom cap (under-gills -> flared rim -> rounded dome -> crown)
    const capMat = new THREE.Matrix4()
      .makeTranslation(-0.004, 0.298, 0.002)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.08, 0, -0.08)));
    addProfile(
      parts,
      [
        { y: 0.000, r: 0.018, color: PALETTE.warmCream },
        { y: 0.006, r: 0.106, color: PALETTE.warmCream }, // Under-gills
        { y: 0.016, r: 0.118, color: c.prop }, // Rolled cap rim
        { y: 0.052, r: 0.094, color: c.prop }, // Mid dome
        { y: 0.080, r: 0.046, color: c.prop }, // Upper dome
        { y: 0.092, r: 0, color: c.prop }, // Crown peak
      ],
      8,
      c.prop,
      { transform: capMat }
    );
    // Flat-domed ceramic spots nestled cleanly on the mushroom cap exterior
    const spots = [
      [-0.064, 0.050, 0.058, 0.019, 0.62, 0, 0.68],
      [0.062, 0.050, 0.060, 0.018, 0.62, 0, -0.68],
      [0.004, 0.077, 0.046, 0.017, 0.52, 0, 0],
      [-0.050, 0.064, -0.056, 0.018, -0.58, 0, 0.56],
      [0.052, 0.058, -0.052, 0.016, -0.55, 0, -0.58],
    ];
    for (const [sx, sy, sz, sr, rx, ry, rz] of spots) {
      const m = capMat
        .clone()
        .multiply(new THREE.Matrix4().makeTranslation(sx, sy, sz))
        .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
      addProfile(
        parts,
        [
          { y: 0.000, r: sr, color: PALETTE.cream },
          { y: 0.005, r: sr * 0.72, color: PALETTE.cream },
          { y: 0.008, r: 0, color: PALETTE.cream },
        ],
        5,
        PALETTE.cream,
        { transform: m }
      );
    }
  },

  // 3. Old-Tuppence: Fishing with a little rod
  'old-tuppence'(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      oz: -0.024,
      torsoLeanX: -0.08,
      headTiltX: 0.12,
      hatDroopX: -0.020,
      hatDroopZ: -0.018,
      leftElbow: [-0.048, 0.060, 0.028],
      leftHand: [-0.012, 0.076, 0.062],
      rightElbow: [0.052, 0.064, 0.026],
      rightHand: [0.016, 0.084, 0.066],
    });
    // Tapered wooden fishing rod with cork grip, brass ferrule & graceful curve
    const butt = [-0.016, 0.156, 0.024];
    const gripEnd = [0.002, 0.194, 0.060];
    const mid = [0.026, 0.264, 0.124];
    const tip = [0.046, 0.334, 0.196];
    addTubePath(
      parts,
      [butt, gripEnd, mid, tip],
      [0.0085, 0.0065, 0.0045, 0.0022],
      [PALETTE.woodDark, PALETTE.woodLight, PALETTE.woodLight],
      5,
      { capStart: true, capEnd: true }
    );
    // Brass fishing reel + side crank knob
    addCyl(parts, 0.013, 0.013, 0.013, 6, 0.014, 0.172, 0.056, PALETTE.brass, 0, 0, Math.PI / 2);
    addBox(parts, 0.008, 0.004, 0.012, 0.022, 0.176, 0.060, PALETTE.dark);
    // Taut fishing line dropping to a classic sculpted quill bobber float
    const bobberTop = [0.046, 0.132, 0.196];
    addLimb(parts, tip, bobberTop, 0.0018, 0.0018, 4, PALETTE.chrome, true, true);
    addProfile(
      parts,
      [
        { y: 0.094, r: 0, x: 0.046, z: 0.196, color: PALETTE.cream },
        { y: 0.106, r: 0.011, x: 0.046, z: 0.196, color: PALETTE.dark },
        { y: 0.111, r: 0.0115, x: 0.046, z: 0.196, color: c.prop },
        { y: 0.124, r: 0.009, x: 0.046, z: 0.196, color: c.prop },
        { y: 0.134, r: 0, x: 0.046, z: 0.196, color: c.prop },
      ],
      6,
      c.prop
    );
  },

  // 4. Barrow: Pushing an empty wheelbarrow
  barrow(parts, c) {
    addPlinth(parts, 8);
    addGnome(parts, c, {
      oz: -0.048,
      torsoLeanX: 0.20,
      headTiltX: 0.04,
      hatDroopX: 0.012,
      hatDroopZ: -0.026,
      compact: true,
      leftElbow: [-0.054, 0.062, 0.030],
      leftHand: [-0.036, 0.046, 0.070],
      rightElbow: [0.054, 0.062, 0.030],
      rightHand: [0.036, 0.046, 0.070],
    });
    // Wooden wheelbarrow handles routed cleanly underneath tub to wheel axle
    addTubePath(parts, [[-0.036, 0.128, 0.020], [-0.030, 0.072, 0.090], [-0.018, 0.058, 0.148]], [0.0065, 0.006, 0.0055], PALETTE.woodLight, 5, { capStart: true });
    addTubePath(parts, [[0.036, 0.128, 0.020], [0.030, 0.072, 0.090], [0.018, 0.058, 0.148]], [0.0065, 0.006, 0.0055], PALETTE.woodLight, 5, { capStart: true });
    // Seamless tapered hollow wheelbarrow tub (clean non-coplanar rim & inner floor)
    const tubMat = new THREE.Matrix4()
      .makeTranslation(0, 0.082, 0.094)
      .multiply(new THREE.Matrix4().makeRotationX(0.14))
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4));
    addProfile(
      parts,
      [
        { y: 0.000, rx: 0.044, rz: 0.052, color: c.prop }, // Outer bottom
        { y: 0.042, rx: 0.064, rz: 0.076, color: c.prop }, // Outer flared top
        { y: 0.046, rx: 0.061, rz: 0.073, color: c.prop }, // Rolled top lip
        { y: 0.042, rx: 0.055, rz: 0.067, color: PALETTE.charcoal }, // Inner lip
        { y: 0.010, rx: 0.038, rz: 0.046, color: PALETTE.charcoal }, // Inner cavity
      ],
      4,
      c.prop,
      { capBottom: true, capTop: true, capTopColor: PALETTE.charcoal, transform: tubMat }
    );
    // Support legs resting cleanly on the plinth
    addLimb(parts, [-0.030, 0.078, 0.056], [-0.032, 0.028, 0.050], 0.005, 0.005, 4, PALETTE.charcoal, true, true);
    addLimb(parts, [0.030, 0.078, 0.056], [0.032, 0.028, 0.050], 0.005, 0.005, 4, PALETTE.charcoal, true, true);
    // Chunky front wheel with rubber tire + chrome rim + hub axle
    addCyl(parts, 0.030, 0.030, 0.015, 8, 0, 0.058, 0.148, PALETTE.dark, 0, 0, Math.PI / 2);
    addCyl(parts, 0.016, 0.016, 0.018, 6, 0, 0.058, 0.148, PALETTE.chrome, 0, 0, Math.PI / 2);
    addCyl(parts, 0.006, 0.006, 0.040, 5, 0, 0.058, 0.148, PALETTE.charcoal, 0, 0, Math.PI / 2);
  },

  // 5. Ottoline: Looking through binoculars
  ottoline(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      torsoLeanX: 0.08,
      headTiltX: -0.06,
      hatDroopX: 0.022,
      hatDroopZ: -0.016,
      leftElbow: [-0.064, 0.090, 0.036],
      leftHand: [-0.030, 0.132, 0.064],
      rightElbow: [0.064, 0.090, 0.036],
      rightHand: [0.030, 0.132, 0.064],
    });
    // Stepped twin-barrel binoculars with flared objective bells & recessed glass lenses
    const by = 0.238;
    const bz = 0.062;
    for (const side of [-1, 1]) {
      const m = new THREE.Matrix4()
        .makeTranslation(side * 0.016, by, bz)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      addProfile(
        parts,
        [
          { y: -0.018, r: 0.009, color: PALETTE.dark }, // Eyepiece cup
          { y: -0.006, r: 0.011, color: PALETTE.charcoal }, // Mid barrel
          { y: 0.018, r: 0.015, color: c.prop }, // Flared objective bell
          { y: 0.025, r: 0.016, color: c.prop }, // Brass objective rim
        ],
        6,
        PALETTE.charcoal,
        { capTop: true, capTopColor: PALETTE.blue, transform: m }
      );
    }
    // Center bridge & brass focus wheel
    addBox(parts, 0.022, 0.008, 0.018, 0, by + 0.003, bz - 0.002, PALETTE.charcoal);
    addCyl(parts, 0.007, 0.007, 0.012, 6, 0, by + 0.007, bz - 0.002, PALETTE.brass, Math.PI / 2, 0, 0);
  },

  // 6. Fennimore: Sitting on a tiny suitcase
  fennimore(parts, c) {
    addPlinth(parts, 10);
    // Vintage suitcase with corner brass bumpers, leather straps, clasps & arched handle
    const sy = 0.066;
    addBox(parts, 0.128, 0.076, 0.088, 0, sy, -0.004, c.prop);
    // Brass corner protectors (4 front-facing corners)
    for (const sx of [-0.062, 0.062]) {
      for (const dy of [-0.036, 0.036]) {
        addBox(parts, 0.014, 0.014, 0.092, sx, sy + dy, -0.004, PALETTE.brassTrim);
      }
    }
    // Twin leather straps & brass clasps
    addBox(parts, 0.014, 0.080, 0.093, -0.032, sy, -0.004, PALETTE.woodDark);
    addBox(parts, 0.014, 0.080, 0.093, 0.032, sy, -0.004, PALETTE.woodDark);
    addBox(parts, 0.014, 0.014, 0.009, -0.032, sy + 0.014, 0.043, PALETTE.brass);
    addBox(parts, 0.014, 0.014, 0.009, 0.032, sy + 0.014, 0.043, PALETTE.brass);
    // Arched U-shaped suitcase handle on front
    addTubePath(
      parts,
      [
        [-0.018, sy + 0.004, 0.040],
        [-0.016, sy + 0.004, 0.055],
        [0.016, sy + 0.004, 0.055],
        [0.018, sy + 0.004, 0.040],
      ],
      [0.005, 0.005, 0.005, 0.005],
      PALETTE.woodDark,
      4
    );

    addGnome(parts, c, {
      oy: 0.058,
      oz: -0.006,
      seated: true,
      headTiltY: 0.14,
      hatDroopX: -0.022,
      hatDroopZ: -0.014,
      leftElbow: [-0.058, 0.062, 0.018],
      leftHand: [-0.038, 0.024, 0.048],
      rightElbow: [0.058, 0.062, 0.018],
      rightHand: [0.038, 0.024, 0.048],
    });
  },

  // 7. Mabel: Holding a watering can, mid-pour
  mabel(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      ox: -0.014,
      torsoLeanX: 0.10,
      headTiltX: 0.16,
      headTiltY: -0.18,
      hatDroopX: -0.018,
      hatDroopZ: -0.016,
      leftElbow: [-0.052, 0.064, 0.030],
      leftHand: [0.006, 0.072, 0.064],
      rightElbow: [0.056, 0.078, 0.022],
      rightHand: [0.042, 0.094, 0.046],
    });
    // Classic British watering can tilted mid-pour
    const canMat = new THREE.Matrix4()
      .makeTranslation(0.024, 0.162, 0.062)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.54, 0.12, -0.28)));
    addProfile(
      parts,
      [
        { y: -0.032, r: 0.031, color: PALETTE.brass }, // Base rim
        { y: -0.026, r: 0.030, color: c.prop },
        { y: 0.026, r: 0.026, color: PALETTE.brass }, // Top rim
        { y: 0.032, r: 0.027, color: PALETTE.brass },
      ],
      7,
      c.prop,
      { capBottom: true, capTop: true, capTopColor: PALETTE.charcoal, transform: canMat }
    );
    // Half-hood splash guard over front half of watering can top
    const hoodPos = new THREE.Vector3(0, 0.034, 0.009).applyMatrix4(canMat);
    addBox(parts, 0.044, 0.006, 0.024, hoodPos.x, hoodPos.y, hoodPos.z, c.prop, 0.54, 0.12, -0.28);
    // Curved rear D-handle
    const hPts = [
      [0, 0.026, -0.025],
      [0, 0.018, -0.044],
      [0, -0.014, -0.044],
      [0, -0.024, -0.028],
    ].map((p) => {
      const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(canMat);
      return [v.x, v.y, v.z];
    });
    addTubePath(parts, hPts, [0.0045, 0.0045, 0.0045, 0.0045], PALETTE.brass, 4);
    // Long tapered spout + flared brass watering rose
    const spStart = new THREE.Vector3(0, -0.016, 0.024).applyMatrix4(canMat);
    const spEnd = new THREE.Vector3(0, 0.022, 0.088).applyMatrix4(canMat);
    addTubePath(parts, [[spStart.x, spStart.y, spStart.z], [spEnd.x, spEnd.y, spEnd.z]], [0.009, 0.0048], c.prop, 5);
    const roseMat = new THREE.Matrix4()
      .makeTranslation(spEnd.x, spEnd.y, spEnd.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.1, 0, -0.22)));
    addProfile(
      parts,
      [
        { y: -0.004, r: 0.0055, color: PALETTE.brass },
        { y: 0.010, r: 0.015, color: PALETTE.brass },
      ],
      6,
      PALETTE.brass,
      { capTop: true, capTopColor: PALETTE.brassTrim, transform: roseMat }
    );
    // Stylized pouring water droplets arcing from rose
    addOct(parts, 0.0075, spEnd.x + 0.006, spEnd.y - 0.026, spEnd.z + 0.016, PALETTE.blue, 0.68, 1.45, 0.68);
    addOct(parts, 0.0070, spEnd.x + 0.011, spEnd.y - 0.054, spEnd.z + 0.022, PALETTE.blue, 0.68, 1.45, 0.68);
    addOct(parts, 0.0095, spEnd.x + 0.004, spEnd.y - 0.082, spEnd.z + 0.018, PALETTE.blue, 1.25, 0.55, 1.25);
  },

  // 8. Cuthbert: Asleep, in a nightcap, leaning on a tiny pillow
  cuthbert(parts, c) {
    addPlinth(parts, 10);
    // Plump sculpted tufted pillow with 4 corner tassels on the right of the plinth
    const pilMat = new THREE.Matrix4()
      .makeTranslation(0.044, 0.056, -0.008)
      .multiply(new THREE.Matrix4().makeRotationY(0.18));
    addProfile(
      parts,
      [
        { y: -0.026, rx: 0.036, rz: 0.030, color: c.prop },
        { y: -0.010, rx: 0.054, rz: 0.044, color: c.prop },
        { y: 0.010, rx: 0.054, rz: 0.044, color: c.prop },
        { y: 0.026, rx: 0.034, rz: 0.028, color: c.prop },
      ],
      8,
      c.prop,
      { capBottom: true, capTop: true, transform: pilMat }
    );
    // 4 cute cream corner tassels
    for (const [tx, tz] of [[-0.048, -0.034], [0.048, -0.034], [-0.048, 0.034], [0.048, 0.034]]) {
      const tp = new THREE.Vector3(tx, 0, tz).applyMatrix4(pilMat);
      addOct(parts, 0.009, tp.x, tp.y, tp.z, PALETTE.cream);
    }

    // Snoozing gnome reclining cozily onto the pillow in a drooping nightcap
    addGnome(parts, c, {
      ox: -0.022,
      oy: 0.030,
      oz: 0.006,
      seated: true,
      torsoLeanZ: -0.46,
      headTiltZ: -0.26,
      headTiltX: 0.12,
      hatDroopX: 0.058,
      hatDroopZ: -0.018,
      hatTipPom: true,
      eyesClosed: true,
      leftElbow: [-0.046, 0.058, 0.024],
      leftHand: [-0.012, 0.046, 0.056],
      rightElbow: [0.054, 0.072, 0.022],
      rightHand: [0.046, 0.104, 0.036],
    });
  },

  // 9. Agnes: Holding a teacup and saucer
  agnes(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      headTiltY: -0.10,
      headTiltX: 0.10,
      hatDroopX: 0.018,
      hatDroopZ: -0.018,
      leftElbow: [-0.058, 0.068, 0.026],
      leftHand: [-0.026, 0.078, 0.068],
      rightElbow: [0.060, 0.076, 0.028],
      rightHand: [0.032, 0.098, 0.066],
    });
    // Flared china saucer with foot ring & brass gilt rim in left hand
    addProfile(
      parts,
      [
        { y: 0.168, r: 0.014, x: -0.016, z: 0.074, color: PALETTE.warmCream },
        { y: 0.172, r: 0.029, x: -0.016, z: 0.074, color: PALETTE.cream },
        { y: 0.178, r: 0.033, x: -0.016, z: 0.074, color: PALETTE.brass },
        { y: 0.180, r: 0.031, x: -0.016, z: 0.074, color: PALETTE.cream },
      ],
      8,
      PALETTE.cream,
      { capBottom: true, capTop: true, capTopColor: PALETTE.cream }
    );
    // Flared china teacup with colored band, gilt rim, warm tea & curved loop handle
    addProfile(
      parts,
      [
        { y: 0.182, r: 0.011, x: 0.006, z: 0.074, color: PALETTE.warmCream },
        { y: 0.194, r: 0.018, x: 0.006, z: 0.074, color: c.prop },
        { y: 0.203, r: 0.021, x: 0.006, z: 0.074, color: PALETTE.brass },
        { y: 0.207, r: 0.022, x: 0.006, z: 0.074, color: PALETTE.brass },
      ],
      8,
      PALETTE.cream,
      { capBottom: true, capTop: true, capTopColor: PALETTE.tea }
    );
    // Dainty curved loop teacup handle
    addTubePath(
      parts,
      [
        [0.025, 0.202, 0.074],
        [0.034, 0.200, 0.074],
        [0.034, 0.190, 0.074],
        [0.022, 0.188, 0.074],
      ],
      [0.0032, 0.0032, 0.0032, 0.0032],
      PALETTE.brass,
      4
    );
  },

  // 10. Percival: Saluting smartly
  percival(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      headTiltX: -0.04,
      hatDroopX: 0.004,
      hatDroopZ: -0.008,
      leftHand: [-0.054, 0.024, 0.004],
      rightElbow: [0.086, 0.114, 0.014],
      rightHand: [0.052, 0.168, 0.036], // Smartly saluting right edge of hat brim
    });
    // Ribboned brass chest medal & sculpted brass-fringed shoulder epaulettes
    addBox(parts, 0.014, 0.016, 0.006, -0.020, 0.184, 0.048, c.prop);
    addCyl(parts, 0.009, 0.009, 0.005, 6, -0.020, 0.170, 0.050, PALETTE.brass, Math.PI / 2, 0, 0);
    // Sculpted epaulettes hugging the shoulders
    addBox(parts, 0.024, 0.007, 0.016, -0.044, 0.208, 0.002, c.prop, 0, 0, 0.18);
    addBox(parts, 0.024, 0.007, 0.016, 0.044, 0.208, 0.002, c.prop, 0, 0, -0.18);
    addBox(parts, 0.008, 0.009, 0.017, -0.054, 0.205, 0.002, PALETTE.brass, 0, 0, 0.18);
    addBox(parts, 0.008, 0.009, 0.017, 0.054, 0.205, 0.002, PALETTE.brass, 0, 0, -0.18);
  },

  // 11. Bramble: Walking a snail on a lead (the snail included)
  bramble(parts, c) {
    addPlinth(parts, 8);
    addGnome(parts, c, {
      ox: -0.024,
      oz: -0.028,
      yaw: 0.24,
      torsoLeanX: 0.08,
      headTiltX: 0.20,
      hatDroopX: -0.030,
      hatDroopZ: -0.018,
      compact: true,
      leftHand: [-0.054, 0.036, 0.018],
      rightElbow: [0.056, 0.070, 0.024],
      rightHand: [0.032, 0.060, 0.068],
    });
    // Charming sculpted garden snail angled in 3/4 profile on front-right of plinth
    const snailMat = new THREE.Matrix4()
      .makeTranslation(0.034, 0.034, 0.050)
      .multiply(new THREE.Matrix4().makeRotationY(0.82));
    const sPt = (x, y, z) => {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(snailMat);
      return [v.x, v.y, v.z];
    };
    // Soft tapered snail body with raised head
    addTubePath(
      parts,
      [sPt(0, 0.004, -0.026), sPt(0, 0.007, 0), sPt(0, 0.010, 0.022), sPt(0, 0.015, 0.030)],
      [0.005, 0.012, 0.011, 0.006],
      PALETTE.warmCream,
      6,
      { capStart: true, capEnd: true }
    );
    // Cute eye stalks with tiny dark eye tips
    const e1a = sPt(-0.005, 0.014, 0.026);
    const e1b = sPt(-0.009, 0.031, 0.035);
    const e2a = sPt(0.005, 0.014, 0.026);
    const e2b = sPt(0.009, 0.031, 0.035);
    addLimb(parts, e1a, e1b, 0.0024, 0.0022, 4, PALETTE.warmCream);
    addLimb(parts, e2a, e2b, 0.0024, 0.0022, 4, PALETTE.warmCream);
    addOct(parts, 0.0036, e1b[0], e1b[1] + 0.001, e1b[2], PALETTE.dark);
    addOct(parts, 0.0036, e2b[0], e2b[1] + 0.001, e2b[2], PALETTE.dark);
    // Sculpted domed spiral shell (clearly visible in 3/4 side profile!)
    const shMat = snailMat
      .clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, 0.023, -0.004))
      .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
    addProfile(
      parts,
      [
        { y: -0.014, r: 0.006, color: PALETTE.woodDark },
        { y: -0.010, r: 0.024, color: c.prop },
        { y: 0.010, r: 0.024, color: PALETTE.woodDark },
        { y: 0.015, r: 0.011, color: PALETTE.cream },
        { y: 0.018, r: 0, color: PALETTE.cream },
      ],
      7,
      c.prop,
      { capBottom: true, transform: shMat }
    );
    // Gently sagging red lead from Bramble's right hand to the snail's neck collar
    const collarPos = sPt(0, 0.013, 0.015);
    addTubePath(
      parts,
      [
        [0.022, 0.148, 0.034],
        [0.034, 0.088, 0.048],
        collarPos,
      ],
      [0.0028, 0.0026, 0.0028],
      PALETTE.red,
      4
    );
  },

  // 12. Dot: Pointing at nothing in particular
  dot(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      yaw: -0.16,
      torsoLeanZ: -0.06,
      headTiltY: 0.26,
      headTiltX: -0.14,
      hatDroopX: -0.034,
      hatDroopZ: -0.018,
      leftElbow: [-0.072, 0.064, 0.004],
      leftHand: [-0.048, 0.042, 0.026],
      rightElbow: [0.078, 0.118, 0.024],
      rightHand: [0.112, 0.156, 0.056],
    });
    // Cleanly sculpted pointing index finger extending from Dot's raised right hand
    addTubePath(
      parts,
      [
        [0.098, 0.242, 0.066],
        [0.122, 0.262, 0.090],
      ],
      [0.0055, 0.0032],
      PALETTE.skin,
      5,
      { capEnd: true }
    );
    // Draped neckerchief tucked cleanly around collar with jaunty side knot (zero beard clip!)
    addProfile(
      parts,
      [
        { y: 0.194, r: 0.047, z: 0.000, color: c.prop },
        { y: 0.207, r: 0.042, z: 0.000, color: c.prop },
      ],
      8,
      c.prop
    );
    addOct(parts, 0.012, -0.034, 0.194, 0.032, c.prop, 1.0, 1.25, 0.75, true, 0, -0.5, 0.3);
  },

  // 13. Ignatius: Reading a blank map, upside down
  ignatius(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      oz: -0.018,
      headTiltZ: 0.26,
      headTiltX: 0.16,
      hatDroopX: 0.026,
      hatDroopZ: -0.016,
      leftElbow: [-0.066, 0.074, 0.032],
      leftHand: [-0.058, 0.098, 0.064],
      rightElbow: [0.066, 0.074, 0.032],
      rightHand: [0.058, 0.092, 0.064],
    });
    // Wide tri-fold parchment map held crooked/upside-down
    const my = 0.184;
    const mz = 0.066;
    addBox(parts, 0.044, 0.086, 0.005, 0, my, mz, PALETTE.warmCream, -0.22, 0, 0.10);
    addBox(parts, 0.044, 0.086, 0.005, -0.041, my + 0.004, mz - 0.008, PALETTE.cream, -0.22, 0.34, 0.10);
    addBox(parts, 0.044, 0.086, 0.005, 0.041, my - 0.004, mz - 0.008, PALETTE.cream, -0.22, -0.34, 0.10);
    // Decorative scroll dowel & brass finials along the BOTTOM edge (upside-down visual cue!)
    addCyl(parts, 0.0075, 0.0075, 0.126, 6, 0, my - 0.044, mz + 0.006, c.prop, 0, 0, Math.PI / 2 + 0.10);
    addOct(parts, 0.010, -0.066, my - 0.038, mz + 0.006, PALETTE.brass);
    addOct(parts, 0.010, 0.066, my - 0.050, mz + 0.006, PALETTE.brass);
  },

  // 14. Winifred: Holding up a lantern
  winifred(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      ox: -0.010,
      headTiltY: 0.16,
      headTiltX: -0.08,
      hatDroopX: -0.022,
      hatDroopZ: -0.012,
      leftElbow: [-0.062, 0.062, 0.006],
      leftHand: [-0.046, 0.042, 0.028],
      rightElbow: [0.068, 0.122, 0.020],
      rightHand: [0.074, 0.174, 0.042],
    });
    // Classic 4-post carriage lantern suspended from raised right hand
    const lx = 0.064;
    const ly = 0.222;
    const lz = 0.046;
    // Curved bail handle hooked cleanly in right hand
    addTubePath(
      parts,
      [
        [lx - 0.014, ly + 0.026, lz],
        [lx, ly + 0.048, lz],
        [lx + 0.014, ly + 0.026, lz],
      ],
      [0.0032, 0.0032, 0.0032],
      PALETTE.charcoal,
      4
    );
    // Stepped lantern chimney & roof cap
    addProfile(
      parts,
      [
        { y: ly + 0.014, r: 0.030, x: lx, z: lz, color: c.prop },
        { y: ly + 0.028, r: 0.014, x: lx, z: lz, color: PALETTE.charcoal },
        { y: ly + 0.036, r: 0.008, x: lx, z: lz, color: PALETTE.brass },
      ],
      6,
      c.prop,
      { capBottom: true, capTop: true }
    );
    // Stepped lantern base
    addProfile(
      parts,
      [
        { y: ly - 0.036, r: 0.028, x: lx, z: lz, color: c.prop },
        { y: ly - 0.024, r: 0.026, x: lx, z: lz, color: c.prop },
      ],
      6,
      c.prop,
      { capBottom: true, capTop: true }
    );
    // Warm glowing lantern glass core
    addCyl(parts, 0.017, 0.017, 0.040, 6, lx, ly - 0.004, lz, PALETTE.yellow, 0, 0, 0, true, true);
    // 4 slim corner mullions
    for (const [mx, mz] of [[-0.020, 0.014], [0.020, 0.014], [-0.020, -0.014], [0.020, -0.014]]) {
      addBox(parts, 0.004, 0.042, 0.004, lx + mx, ly - 0.004, lz + mz, PALETTE.charcoal);
    }
  },

  // 15. Gussie: A golf club over the shoulder
  gussie(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      yaw: 0.10,
      headTiltY: -0.18,
      hatDroopX: -0.032,
      hatDroopZ: -0.018,
      leftElbow: [-0.068, 0.062, 0.006],
      leftHand: [-0.046, 0.040, 0.026],
      rightElbow: [0.070, 0.104, 0.018],
      rightHand: [0.046, 0.132, 0.036],
    });
    // Golf club angled jauntily over right shoulder with sloped iron/wood head
    const butt = [0.062, 0.194, 0.094];
    const gripTop = [0.054, 0.218, 0.048];
    const hosel = [0.024, 0.296, -0.088];
    addTubePath(
      parts,
      [butt, gripTop, hosel],
      [0.0075, 0.0062, 0.0040],
      [PALETTE.dark, PALETTE.chrome],
      5,
      { capStart: true, capEnd: true }
    );
    // Brass butt cap & sculpted angled golf club head
    addOct(parts, 0.008, butt[0], butt[1], butt[2], PALETTE.brass);
    addBox(parts, 0.036, 0.016, 0.022, hosel[0] + 0.018, hosel[1] + 0.006, hosel[2] - 0.008, c.prop, 0.42, -0.28, 0.26);
    addBox(parts, 0.034, 0.005, 0.024, hosel[0] + 0.018, hosel[1] - 0.002, hosel[2] - 0.006, PALETTE.chrome, 0.42, -0.28, 0.26);
  },

  // 16. Pip: Holding the hand of a smaller gnome
  pip(parts, c) {
    addPlinth(parts, 8);
    // Main gnome shifted left, holding hands with smaller companion
    addGnome(parts, c, {
      ox: -0.030,
      oz: 0.000,
      scale: 0.94,
      headTiltY: 0.18,
      hatDroopX: -0.020,
      hatDroopZ: -0.014,
      compact: true,
      leftHand: [-0.054, 0.038, 0.014],
      rightElbow: [0.054, 0.064, 0.008],
      rightHand: [0.060, 0.032, 0.010],
    });
    // Refined miniature companion gnome at +x using prop color for its hat
    const mx = 0.056;
    const my = 0.028;
    const mz = 0.006;
    // Chunky little boots & trouser legs
    addBox(parts, 0.018, 0.015, 0.026, mx - 0.013, my + 0.0075, mz + 0.004, PALETTE.dark, 0, -0.12, 0);
    addBox(parts, 0.018, 0.015, 0.026, mx + 0.013, my + 0.0075, mz + 0.004, PALETTE.dark, 0, 0.12, 0);
    addCyl(parts, 0.022, 0.024, 0.024, 5, mx, my + 0.026, mz, c.trousers, 0, 0, 0, true, true);
    // Contoured mini coat with belt + brass buckle
    addProfile(
      parts,
      [
        { y: my + 0.034, r: 0.034, x: mx, z: mz, color: c.coat },
        { y: my + 0.050, r: 0.030, x: mx, z: mz, color: PALETTE.dark },
        { y: my + 0.060, r: 0.030, x: mx, z: mz, color: c.coat },
        { y: my + 0.098, r: 0.022, x: mx, z: mz, color: PALETTE.warmCream },
      ],
      6,
      c.coat,
      { capBottom: true }
    );
    addBox(parts, 0.012, 0.010, 0.008, mx, my + 0.055, mz + 0.029, PALETTE.brass);
    // Mini head, button nose, rosy cheeks, eyes & sculpted beard
    addIco(parts, 0.024, mx, my + 0.118, mz, PALETTE.skin);
    addOct(parts, 0.009, mx, my + 0.116, mz + 0.024, PALETTE.nose);
    addOct(parts, 0.006, mx - 0.014, my + 0.114, mz + 0.020, PALETTE.cheek, 1.1, 0.75, 0.6);
    addOct(parts, 0.006, mx + 0.014, my + 0.114, mz + 0.020, PALETTE.cheek, 1.1, 0.75, 0.6);
    addOct(parts, 0.0038, mx - 0.009, my + 0.123, mz + 0.021, PALETTE.dark);
    addOct(parts, 0.0038, mx + 0.009, my + 0.123, mz + 0.021, PALETTE.dark);
    addProfile(
      parts,
      [
        { y: my + 0.072, r: 0, x: mx, z: mz + 0.016, color: c.beard },
        { y: my + 0.096, r: 0.021, x: mx, z: mz + 0.014, color: c.beard },
        { y: my + 0.110, r: 0.022, x: mx, z: mz + 0.008, color: c.beard },
      ],
      5,
      c.beard
    );
    // Rolled-brim drooping little hat in prop color
    addProfile(
      parts,
      [
        { y: my + 0.128, r: 0.026, x: mx, z: mz, color: c.prop },
        { y: my + 0.134, r: 0.031, x: mx, z: mz, color: c.prop },
        { y: my + 0.142, r: 0.026, x: mx, z: mz, color: c.prop },
        { y: my + 0.180, r: 0.014, x: mx + 0.006, z: mz - 0.003, color: c.prop },
        { y: my + 0.214, r: 0, x: mx + 0.015, z: mz - 0.008, color: c.prop },
      ],
      6,
      c.prop
    );
    // Arms: left arm clasping Pip's right hand cleanly at (0.026, 0.122, 0.009)
    addTubePath(parts, [[mx - 0.020, my + 0.092, mz], [0.026, 0.122, 0.009]], [0.009, 0.008], c.coat, 4);
    addTubePath(parts, [[mx + 0.020, my + 0.092, mz], [mx + 0.032, my + 0.056, mz + 0.006]], [0.009, 0.008], c.coat, 4);
    addOct(parts, 0.008, mx + 0.032, my + 0.054, mz + 0.006, PALETTE.skin);
  },

  // 17. Wendell: Standing on a tiny ladder
  wendell(parts, c) {
    addPlinth(parts, 8);
    // Crisp wooden A-frame step-ladder with flat rails, brass hinges & spreader bar
    const lTopY = 0.118;
    // Left & right front rails
    addBox(parts, 0.009, 0.098, 0.014, -0.040, 0.072, 0.027, PALETTE.woodLight, -0.38, 0, -0.08);
    addBox(parts, 0.009, 0.098, 0.014, 0.040, 0.072, 0.027, PALETTE.woodLight, -0.38, 0, 0.08);
    // Rear support struts
    addBox(parts, 0.008, 0.098, 0.012, -0.040, 0.072, -0.026, PALETTE.woodDark, 0.38, 0, -0.08);
    addBox(parts, 0.008, 0.098, 0.012, 0.040, 0.072, -0.026, PALETTE.woodDark, 0.38, 0, 0.08);
    // Spreader bars & brass top hinge brackets
    addBox(parts, 0.005, 0.005, 0.060, -0.040, 0.068, 0, PALETTE.brass);
    addBox(parts, 0.005, 0.005, 0.060, 0.040, 0.068, 0, PALETTE.brass);
    // 2 flat rungs + top step platform
    addBox(parts, 0.084, 0.008, 0.018, 0, 0.056, 0.034, c.prop);
    addBox(parts, 0.078, 0.008, 0.018, 0, 0.086, 0.022, c.prop);
    addBox(parts, 0.088, 0.012, 0.050, 0, lTopY, 0.002, c.prop);

    // Wendell balancing cheerfully on top of the ladder
    addGnome(parts, c, {
      oy: lTopY + 0.006,
      scale: 0.78,
      headTiltZ: -0.10,
      hatDroopX: 0.022,
      hatDroopZ: -0.012,
      compact: true,
      leftElbow: [-0.072, 0.096, 0.004],
      leftHand: [-0.096, 0.118, 0.012],
      rightElbow: [0.072, 0.096, 0.004],
      rightHand: [0.096, 0.112, 0.012],
    });
  },

  // 18. Thistle: A little bird sitting on her hat
  thistle(parts, c) {
    addPlinth(parts, 10);
    const { tipWorld } = addGnome(parts, c, {
      headTiltX: -0.10,
      headTiltZ: 0.06,
      hatDroopX: -0.018,
      hatDroopZ: -0.012,
      leftElbow: [-0.056, 0.062, 0.024],
      leftHand: [-0.016, 0.052, 0.056],
      rightElbow: [0.056, 0.062, 0.024],
      rightHand: [0.016, 0.052, 0.056],
    });
    // Plump little songbird perched securely RIGHT on Thistle's hat tip!
    const bx = tipWorld.x;
    const by = tipWorld.y + 0.016;
    const bz = tipWorld.z + 0.002;
    // Bird body & round head
    addIco(parts, 0.022, bx, by, bz, c.prop, 0.92, 0.86, 1.20);
    addIco(parts, 0.014, bx + 0.002, by + 0.017, bz + 0.018, c.prop);
    // Tiny dark eyes, yellow beak & feathered tail
    addOct(parts, 0.003, bx - 0.008, by + 0.020, bz + 0.027, PALETTE.dark);
    addOct(parts, 0.003, bx + 0.012, by + 0.020, bz + 0.027, PALETTE.dark);
    addCyl(parts, 0.001, 0.0055, 0.014, 4, bx + 0.002, by + 0.015, bz + 0.034, PALETTE.yellow, Math.PI / 2, 0, 0);
    addBox(parts, 0.015, 0.005, 0.024, bx - 0.002, by + 0.008, bz - 0.028, PALETTE.dark, 0.36, 0, 0);
    // Tucked cream wings
    addOct(parts, 0.014, bx - 0.018, by + 0.002, bz - 0.002, PALETTE.cream, 0.42, 0.72, 1.25, true, 0.1, 0, 0.18);
    addOct(parts, 0.014, bx + 0.018, by + 0.002, bz - 0.002, PALETTE.cream, 0.42, 0.72, 1.25, true, 0.1, 0, -0.18);
  },

  // 19. Morris: Playing an accordion
  morris(parts, c) {
    addPlinth(parts, 8);
    addGnome(parts, c, {
      crouch: 0.24,
      headTiltZ: -0.16,
      hatDroopX: 0.028,
      hatDroopZ: -0.016,
      compact: true,
      leftElbow: [-0.068, 0.072, 0.030],
      leftHand: [-0.056, 0.078, 0.066],
      rightElbow: [0.068, 0.072, 0.030],
      rightHand: [0.056, 0.078, 0.066],
    });
    // Expressive fan-angled pleated concertina/accordion across chest
    const ay = 0.166;
    const az = 0.066;
    // Left & right lacquered end boxes tilted outward in a lively fan
    addBox(parts, 0.022, 0.068, 0.038, -0.050, ay, az, c.prop, 0, 0.24, 0.12);
    addBox(parts, 0.022, 0.068, 0.038, 0.050, ay, az, c.prop, 0, -0.24, -0.12);
    // Cream treble keyboard strip on right box + brass trim strip on left
    addBox(parts, 0.008, 0.054, 0.014, 0.056, ay, az + 0.018, PALETTE.cream, 0, -0.24, -0.12);
    addBox(parts, 0.006, 0.044, 0.010, -0.056, ay, az + 0.016, PALETTE.brass, 0, 0.24, 0.12);
    // Fan-pleated alternating bellows ribs
    for (let i = -2; i <= 2; i++) {
      const rx = i * 0.0145;
      const col = i % 2 === 0 ? PALETTE.cream : PALETTE.charcoal;
      addBox(parts, 0.010, 0.060, 0.030, rx, ay + Math.abs(i) * 0.0018, az + 0.004, col, 0, 0, -i * 0.05);
    }
  },

  // 20. Nell: Sunbathing, leaning back, in sunglasses
  nell(parts, c) {
    addPlinth(parts, 10);
    // Striped beach towel mat built as adjacent non-overlapping bands (zero z-fighting!)
    addBox(parts, 0.118, 0.007, 0.034, 0, 0.0315, -0.056, c.prop);
    addBox(parts, 0.118, 0.007, 0.020, 0, 0.0315, -0.029, PALETTE.cream);
    addBox(parts, 0.118, 0.007, 0.038, 0, 0.0315, 0.000, c.prop);
    addBox(parts, 0.118, 0.007, 0.020, 0, 0.0315, 0.029, PALETTE.cream);
    addBox(parts, 0.118, 0.007, 0.034, 0, 0.0315, 0.056, c.prop);
    // Subtle cream fringe edge bars at front & back
    addBox(parts, 0.116, 0.004, 0.006, 0, 0.030, -0.076, PALETTE.warmCream);
    addBox(parts, 0.116, 0.004, 0.006, 0, 0.030, 0.076, PALETTE.warmCream);

    // Relaxed sunbathing gnome leaning back, propped on hands, wearing stylish sunglasses
    addGnome(parts, c, {
      oy: 0.035,
      oz: -0.014,
      seated: true,
      recline: -0.52,
      feetForward: 0.024,
      headTiltX: 0.24,
      hatDroopX: 0.014,
      hatDroopZ: -0.028,
      sunglasses: true,
      leftElbow: [-0.058, 0.034, -0.036],
      leftHand: [-0.052, -0.010, -0.050],
      rightElbow: [0.058, 0.034, -0.036],
      rightHand: [0.052, -0.010, -0.050],
    });
  },

  // 21. Lumpkin: Holding a blank scorecard and a pencil
  lumpkin(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      headTiltX: 0.22,
      headTiltY: 0.10,
      hatDroopX: -0.016,
      hatDroopZ: -0.018,
      leftElbow: [-0.058, 0.068, 0.026],
      leftHand: [-0.030, 0.084, 0.064],
      rightElbow: [0.060, 0.072, 0.028],
      rightHand: [0.024, 0.094, 0.066],
    });
    // Blank cream scorecard on a mini wooden/colored clipboard with brass spring clip
    addBox(parts, 0.056, 0.072, 0.006, -0.018, 0.178, 0.066, c.prop, -0.45, 0.22, 0.08);
    addBox(parts, 0.046, 0.058, 0.004, -0.016, 0.177, 0.070, PALETTE.cream, -0.45, 0.22, 0.08);
    addBox(parts, 0.022, 0.010, 0.008, -0.024, 0.207, 0.056, PALETTE.brass, -0.45, 0.22, 0.08);
    // Chunky hexagonal yellow pencil with pink eraser, brass ferrule & sharpened tip
    addTubePath(
      parts,
      [
        [0.044, 0.208, 0.084],
        [0.038, 0.204, 0.082],
        [0.000, 0.181, 0.073],
        [-0.008, 0.176, 0.071],
      ],
      [0.0052, 0.0052, 0.0050, 0.0005],
      [PALETTE.pink, PALETTE.yellow, PALETTE.woodLight],
      5,
      { capStart: true }
    );
  },

  // 22. Barnacle: Sitting in a tiny rowboat, on the grass
  barnacle(parts, c) {
    addPlinth(parts, 8, PALETTE.pondGreen);
    // Seamless tapered wooden rowboat with closed pointed bow, flat stern, bench & gunwale trim
    const by = 0.054;
    // Hull floor (rectangular rear + tapered bow triangle)
    addBox(parts, 0.088, 0.010, 0.114, 0, 0.034, -0.008, PALETTE.woodDark);
    addBox(parts, 0.054, 0.010, 0.034, 0, 0.034, 0.058, PALETTE.woodDark, 0, Math.PI / 4, 0);
    // Left & right hull sides (from z=-0.064 to z=+0.050)
    addBox(parts, 0.010, 0.044, 0.116, -0.048, by, -0.008, PALETTE.woodLight, 0, 0, 0.18);
    addBox(parts, 0.010, 0.044, 0.116, 0.048, by, -0.008, PALETTE.woodLight, 0, 0, -0.18);
    // Painted gunwale trim stripes
    addBox(parts, 0.012, 0.009, 0.118, -0.052, by + 0.020, -0.008, c.prop, 0, 0, 0.18);
    addBox(parts, 0.012, 0.009, 0.118, 0.052, by + 0.020, -0.008, c.prop, 0, 0, -0.18);
    // Flat stern (-z), cleanly joined pointed bow (+z) & thwart seat bench
    addBox(parts, 0.092, 0.044, 0.010, 0, by, -0.064, PALETTE.woodDark);
    addBox(parts, 0.058, 0.044, 0.010, -0.024, by, 0.066, PALETTE.woodLight, 0, 0.68, 0);
    addBox(parts, 0.058, 0.044, 0.010, 0.024, by, 0.066, PALETTE.woodLight, 0, -0.68, 0);
    addBox(parts, 0.090, 0.008, 0.026, 0, by - 0.004, -0.012, PALETTE.woodDark);

    // Two tapered wooden oars resting cleanly on the gunwales with painted blades
    addTubePath(parts, [[-0.030, 0.144, 0.022], [-0.084, 0.044, -0.056]], [0.0045, 0.0052], PALETTE.cream, 4, { capStart: true });
    addTubePath(parts, [[0.030, 0.144, 0.022], [0.084, 0.044, -0.056]], [0.0045, 0.0052], PALETTE.cream, 4, { capStart: true });
    addBox(parts, 0.018, 0.005, 0.036, -0.088, 0.042, -0.066, c.prop, 0.4, 0.3, 0);
    addBox(parts, 0.018, 0.005, 0.036, 0.088, 0.042, -0.066, c.prop, 0.4, -0.3, 0);

    addGnome(parts, c, {
      oy: 0.032,
      oz: -0.012,
      scale: 0.85,
      seated: true,
      compact: true,
      hatDroopX: -0.026,
      hatDroopZ: -0.024,
      leftElbow: [-0.054, 0.066, 0.020],
      leftHand: [-0.036, 0.066, 0.042],
      rightElbow: [0.054, 0.066, 0.020],
      rightHand: [0.036, 0.066, 0.042],
    });
  },

  // 23. Clod: Digging with a spade
  clod(parts, c) {
    addPlinth(parts, 10);
    addGnome(parts, c, {
      ox: -0.014,
      oz: -0.014,
      torsoLeanX: 0.14,
      headTiltX: 0.16,
      hatDroopX: -0.028,
      hatDroopZ: -0.016,
      rightBootLift: 0.038,
      leftElbow: [-0.048, 0.072, 0.026],
      leftHand: [0.014, 0.100, 0.056],
      rightElbow: [0.054, 0.078, 0.024],
      rightHand: [0.042, 0.100, 0.052],
    });
    // Garden spade planted into a little mound of soil right under Clod's raised boot
    const bladeX = 0.026;
    const bladeZ = 0.058;
    // Turned earth mound at blade base
    addOct(parts, 0.024, bladeX, 0.030, bladeZ + 0.006, PALETTE.woodDark, 1.35, 0.48, 1.15);
    // Pointed steel spade blade + top boot-tread lip
    addBox(parts, 0.056, 0.048, 0.007, bladeX, 0.054, bladeZ, PALETTE.chrome, 0.12, 0, 0);
    addBox(parts, 0.036, 0.018, 0.006, bladeX, 0.030, bladeZ + 0.004, PALETTE.chrome, 0.12, 0, 0);
    addBox(parts, 0.058, 0.006, 0.014, bladeX, 0.078, bladeZ - 0.003, PALETTE.charcoal, 0.12, 0, 0);
    // Wooden shaft & compact sculpted D-grip handle cleanly gripped by both hands
    addTubePath(
      parts,
      [
        [bladeX, 0.076, bladeZ - 0.002],
        [bladeX + 0.006, 0.190, bladeZ - 0.010],
      ],
      [0.0075, 0.0062],
      PALETTE.woodLight,
      5
    );
    // Compact rounded D-grip handle frame
    addTubePath(
      parts,
      [
        [bladeX + 0.006, 0.188, bladeZ - 0.010],
        [bladeX - 0.012, 0.206, bladeZ - 0.012],
        [bladeX + 0.024, 0.206, bladeZ - 0.012],
        [bladeX + 0.006, 0.188, bladeZ - 0.010],
      ],
      [0.0055, 0.0055, 0.0055, 0.0055],
      c.prop,
      4
    );
  },

  // 24. Marigold: Under an open umbrella
  marigold(parts, c) {
    addPlinth(parts, 8);
    addGnome(parts, c, {
      ox: -0.010,
      scale: 0.90,
      headTiltY: 0.10,
      hatDroopX: -0.018,
      hatDroopZ: -0.016,
      compact: true,
      leftHand: [-0.050, 0.042, 0.020],
      rightElbow: [0.058, 0.074, 0.018],
      rightHand: [0.040, 0.094, 0.038],
    });
    // Umbrella shaft with curved brass J-hook handle held in right hand
    const uBase = [0.030, 0.160, 0.034];
    const uTop = [0.006, 0.412, 0.002];
    addTubePath(parts, [uBase, uTop], [0.005, 0.0045], PALETTE.woodDark, 5);
    addTubePath(
      parts,
      [
        [uBase[0], uBase[1], uBase[2]],
        [uBase[0], uBase[1] - 0.016, uBase[2]],
        [uBase[0] + 0.014, uBase[1] - 0.018, uBase[2]],
        [uBase[0] + 0.016, uBase[1] - 0.008, uBase[2]],
      ],
      [0.0048, 0.0048, 0.0048, 0.0045],
      PALETTE.brass,
      4,
      { capEnd: true }
    );
    // Graceful seamless 8-ribbed dome umbrella canopy + cream rim trim + brass finial
    const umbMat = new THREE.Matrix4()
      .makeTranslation(0.006, 0.354, 0.002)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.06, 0, 0.08)));
    addProfile(
      parts,
      [
        { y: 0.000, r: 0.122, color: PALETTE.cream }, // Trim edge
        { y: 0.009, r: 0.119, color: c.prop }, // Lower canopy
        { y: 0.038, r: 0.088, color: c.prop }, // Mid dome
        { y: 0.064, r: 0.036, color: c.prop }, // Upper dome
        { y: 0.070, r: 0.008, color: PALETTE.brass }, // Ferrule base
        { y: 0.092, r: 0, color: PALETTE.brass }, // Brass finial tip
      ],
      8,
      c.prop,
      { capBottom: true, capBottomColor: PALETTE.charcoal, transform: umbMat }
    );
  },
};

export function createAsset(opts = {}) {
  const pose = POSE_BUILDERS[opts.pose] ? opts.pose : params.pose.default;
  const cw = COLORWAYS[opts.colorway] ? COLORWAYS[opts.colorway] : COLORWAYS[params.colorway.default];

  const colors = {
    hat: opts.hat ?? cw.hat,
    coat: opts.coat ?? cw.coat,
    trousers: opts.trousers ?? cw.trousers,
    beard: opts.beard ?? cw.beard,
    prop: opts.prop ?? cw.prop,
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `gnome-${pose}`;

  const parts = [];
  POSE_BUILDERS[pose](parts, colors);

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeBoundingBox();

  // Guarantee exact minY === 0 while keeping the round plinth centered on X and Z
  const bb = merged.boundingBox;
  if (Math.abs(bb.min.y) > 1e-6) {
    merged.translate(0, -bb.min.y, 0);
  }

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = pose;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  return root;
}

export default createAsset;
