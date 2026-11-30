import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const COLORWAYS = {
  bramble: {
    spines: '#6b5a48',
    tips: '#e8e4de',
    face: '#e8d9c2',
    belly: '#d9c6a8',
    nose: '#211f1d',
    eye: '#211f1d',
    paw: '#c9a08a',
  },
  moonlit: {
    spines: '#4a4e66',
    tips: '#d9dcea',
    face: '#e6e2ee',
    belly: '#cfcbdc',
    nose: '#211f1d',
    eye: '#211f1d',
    paw: '#bfa3b0',
  },
  snowdrop: {
    spines: '#e8e4de',
    tips: '#f9f5ec',
    face: '#f9f5ec',
    belly: '#efe6dc',
    nose: '#7a5a5a',
    eye: '#5a2a2a',
    paw: '#d9b5ad',
  },
  cinnamon: {
    spines: '#a0703e',
    tips: '#f3e2b0',
    face: '#f3e6d2',
    belly: '#e6d2b8',
    nose: '#33312f',
    eye: '#211f1d',
    paw: '#c9a08a',
  },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'bramble',
    options: ['bramble', 'moonlit', 'snowdrop', 'cinnamon'],
  },
  spines: { type: 'color', default: COLORWAYS.bramble.spines },
  tips: { type: 'color', default: COLORWAYS.bramble.tips },
  face: { type: 'color', default: COLORWAYS.bramble.face },
  belly: { type: 'color', default: COLORWAYS.bramble.belly },
  nose: { type: 'color', default: COLORWAYS.bramble.nose },
  eye: { type: 'color', default: COLORWAYS.bramble.eye },
  paw: { type: 'color', default: COLORWAYS.bramble.paw },
};

export const rig = {
  Head: { axis: 'y', range: [0, 30] },
  Neck: { axis: 'x', range: [0, 20] },
  LeftEar: { axis: 'x', range: [0, -20] },
  RightEar: { axis: 'x', range: [0, -20] },
  Spine: { axis: 'x', range: [0, 25] },
  Tail: { axis: 'y', range: [0, 15] },
  LeftFrontUpLeg: { axis: 'x', range: [0, -24] },
  LeftFrontLeg: { axis: 'x', range: [0, 28] },
  LeftFrontFoot: { axis: 'x', range: [0, 12] },
  RightFrontUpLeg: { axis: 'x', range: [0, -24] },
  RightFrontLeg: { axis: 'x', range: [0, 28] },
  RightFrontFoot: { axis: 'x', range: [0, 12] },
  LeftHindUpLeg: { axis: 'x', range: [0, -24] },
  LeftHindLeg: { axis: 'x', range: [0, 28] },
  LeftHindFoot: { axis: 'x', range: [0, 12] },
  RightHindUpLeg: { axis: 'x', range: [0, -24] },
  RightHindLeg: { axis: 'x', range: [0, 28] },
  RightHindFoot: { axis: 'x', range: [0, 12] },
};

const BONE_NAMES = [
  'Hips',
  'Spine',
  'Chest',
  'Neck',
  'Head',
  'LeftEar',
  'RightEar',
  'Tail',
  'LeftFrontUpLeg',
  'LeftFrontLeg',
  'LeftFrontFoot',
  'RightFrontUpLeg',
  'RightFrontLeg',
  'RightFrontFoot',
  'LeftHindUpLeg',
  'LeftHindLeg',
  'LeftHindFoot',
  'RightHindUpLeg',
  'RightHindLeg',
  'RightHindFoot',
];

const B = Object.fromEntries(BONE_NAMES.map((name, i) => [name, i]));

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function normalizeWeights(pairs) {
  const filtered = pairs.filter(([, w]) => w > 1e-4);
  filtered.sort((a, b) => b[1] - a[1]);
  const top = filtered.slice(0, 4);
  let sum = 0;
  for (const [, w] of top) sum += w;
  if (sum <= 0) return [[0, 1], [0, 0], [0, 0], [0, 0]];
  const out = [];
  for (let i = 0; i < 4; i++) {
    if (i < top.length) out.push([top[i][0], top[i][1] / sum]);
    else out.push([0, 0]);
  }
  return out;
}

function mixHex(hexA, hexB, t) {
  const c = new THREE.Color(hexA).lerp(new THREE.Color(hexB), t);
  return `#${c.getHexString()}`;
}

/**
 * Prepare a BufferGeometry: non-indexed, no UV, flat per-vertex color and skin weights.
 */
function finalizePart(rawGeo, colorHex, weightFn) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (geo.attributes.uv) geo.deleteAttribute('uv');

  const pos = geo.attributes.position;
  const count = pos.count;
  const col = new THREE.Color(colorHex);
  const colors = new Float32Array(count * 3);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;

    const w = normalizeWeights(weightFn(x, y, z));
    for (let k = 0; k < 4; k++) {
      skinIndices[i * 4 + k] = w[k][0];
      skinWeights[i * 4 + k] = w[k][1];
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a multi-color non-indexed geometry from explicit triangles with per-triangle color.
 */
function buildTriListPart(tris, weightFn) {
  const count = tris.length * 3;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const tmpColor = new THREE.Color();

  for (let t = 0; t < tris.length; t++) {
    const { a, b, c, color } = tris[t];
    tmpColor.set(color);
    const verts = [a, b, c];
    for (let v = 0; v < 3; v++) {
      const idx = t * 3 + v;
      const p = verts[v];
      positions[idx * 3] = p[0];
      positions[idx * 3 + 1] = p[1];
      positions[idx * 3 + 2] = p[2];

      colors[idx * 3] = tmpColor.r;
      colors[idx * 3 + 1] = tmpColor.g;
      colors[idx * 3 + 2] = tmpColor.b;

      const w = normalizeWeights(weightFn(p[0], p[1], p[2]));
      for (let k = 0; k < 4; k++) {
        skinIndices[idx * 4 + k] = w[k][0];
        skinWeights[idx * 4 + k] = w[k][1];
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lean 3-sided tapered two-tone blunt agouti quill (13 tris: 6 base shaft, 6 tip band, 1 blunt cap).
 * Oriented along +Y in local space before transforming to (basePos, dirVec).
 */
function buildAgoutiQuill(basePos, dirVec, length, baseRadius, tipRadius, shaftColor, tipColor, rollRad, weightFn) {
  const splitFrac = 0.60;
  const midRadius = baseRadius * 0.56 + tipRadius * 0.44;
  const midY = length * splitFrac;

  const up = dirVec.clone().normalize();
  const ref = Math.abs(up.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(ref, up).normalize();
  const fwd = new THREE.Vector3().crossVectors(up, right).normalize();

  const toWorld = (lx, ly, lz) => [
    basePos.x + right.x * lx + up.x * ly + fwd.x * lz,
    basePos.y + right.y * lx + up.y * ly + fwd.y * lz,
    basePos.z + right.z * lx + up.z * ly + fwd.z * lz,
  ];

  // 3-sided crisp triangular cross-section for lean budget & sharp low-poly facets
  const ring = (r, y) => {
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const a = rollRad + (i * Math.PI * 2) / 3;
      pts.push(toWorld(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    return pts;
  };

  const r0 = ring(baseRadius, -0.005); // embedded into mantle so no gaps when curling
  const r1 = ring(midRadius, midY);
  const r2 = ring(tipRadius, length);

  const tris = [];
  for (let i = 0; i < 3; i++) {
    const n = (i + 1) % 3;
    // Lower shaft
    tris.push({ a: r0[i], b: r0[n], c: r1[n], color: shaftColor });
    tris.push({ a: r0[i], b: r1[n], c: r1[i], color: shaftColor });
    // Upper banded tip
    tris.push({ a: r1[i], b: r1[n], c: r2[n], color: tipColor });
    tris.push({ a: r1[i], b: r2[n], c: r2[i], color: tipColor });
  }
  // Blunt triangular cap (soft, never a razor needle)
  tris.push({ a: r2[0], b: r2[1], c: r2[2], color: tipColor });

  return buildTriListPart(tris, weightFn);
}

/**
 * Build a sculpted loft from rings: { points: [[x,y,z], ...], color, colorFn? }
 */
function buildLoft(rings, capStart, capEnd, weightFn) {
  const tris = [];
  const segs = rings[0].points.length;

  for (let r = 0; r < rings.length - 1; r++) {
    const A = rings[r].points;
    const Bpts = rings[r + 1].points;
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const col = rings[r].colorFn ? rings[r].colorFn(i, r) : rings[r].color;
      tris.push({ a: A[i], b: Bpts[i], c: Bpts[n], color: col });
      tris.push({ a: A[i], b: Bpts[n], c: A[n], color: col });
    }
  }

  if (capStart) {
    const A = rings[0].points;
    const col = rings[0].capStartColor || rings[0].color;
    const center = [0, 0, 0];
    for (const p of A) {
      center[0] += p[0] / segs;
      center[1] += p[1] / segs;
      center[2] += p[2] / segs;
    }
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      tris.push({ a: center, b: A[i], c: A[n], color: col });
    }
  }

  if (capEnd) {
    const Z = rings[rings.length - 1].points;
    const col = rings[rings.length - 1].capEndColor || rings[rings.length - 1].color;
    const center = [0, 0, 0];
    for (const p of Z) {
      center[0] += p[0] / segs;
      center[1] += p[1] / segs;
      center[2] += p[2] / segs;
    }
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      tris.push({ a: center, b: Z[n], c: Z[i], color: col });
    }
  }

  return buildTriListPart(tris, weightFn);
}

/**
 * Resolve palette from colorway + individual overrides, plus derived harmonic living tones.
 */
function resolvePalette(opts = {}) {
  const cw = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const base = COLORWAYS[cw];
  const spines = opts.spines || base.spines;
  const tips = opts.tips || base.tips;
  const face = opts.face || base.face;
  const belly = opts.belly || base.belly;
  const nose = opts.nose || base.nose;
  const eye = opts.eye || base.eye;
  const paw = opts.paw || base.paw;

  return {
    spines,
    tips,
    face,
    belly,
    nose,
    eye,
    paw,
    // Derived living anatomical shading (automatically respects all colorways & overrides)
    spinesDark: mixHex(spines, '#1d1916', 0.22),
    spinesMid: mixHex(spines, tips, 0.26),
    tipsWarm: mixHex(tips, spines, 0.20),
    faceBridge: mixHex(face, spines, 0.16),
    faceSocket: mixHex(face, spines, 0.44),
    bellyShadow: mixHex(belly, spines, 0.15),
    noseSheen: mixHex(nose, '#7a756f', 0.24),
    earInner: mixHex(paw, face, 0.22),
  };
}

export function createAsset(opts = {}) {
  const pal = resolvePalette(opts);

  // =========================================================================
  // 1. SKELETON DEFINITION (world positions, ZERO rest rotation on all bones)
  // =========================================================================
  const boneWorldPos = {
    Hips: [0, 0.080, -0.048],
    Spine: [0, 0.090, -0.002],
    Chest: [0, 0.090, 0.036],
    Neck: [0, 0.084, 0.064],
    Head: [0, 0.081, 0.086],
    LeftEar: [0.033, 0.095, 0.087],
    RightEar: [-0.033, 0.095, 0.087],
    Tail: [0, 0.038, -0.122],

    LeftFrontUpLeg: [0.039, 0.035, 0.044],
    LeftFrontLeg: [0.039, 0.020, 0.042],
    LeftFrontFoot: [0.039, 0.008, 0.048],

    RightFrontUpLeg: [-0.039, 0.035, 0.044],
    RightFrontLeg: [-0.039, 0.020, 0.042],
    RightFrontFoot: [-0.039, 0.008, 0.048],

    LeftHindUpLeg: [0.042, 0.036, -0.052],
    LeftHindLeg: [0.042, 0.020, -0.057],
    LeftHindFoot: [0.042, 0.008, -0.050],

    RightHindUpLeg: [-0.042, 0.036, -0.052],
    RightHindLeg: [-0.042, 0.020, -0.057],
    RightHindFoot: [-0.042, 0.008, -0.050],
  };

  const boneParents = {
    Hips: null,
    Spine: 'Hips',
    Chest: 'Spine',
    Neck: 'Chest',
    Head: 'Neck',
    LeftEar: 'Head',
    RightEar: 'Head',
    Tail: 'Hips',
    LeftFrontUpLeg: 'Chest',
    LeftFrontLeg: 'LeftFrontUpLeg',
    LeftFrontFoot: 'LeftFrontLeg',
    RightFrontUpLeg: 'Chest',
    RightFrontLeg: 'RightFrontUpLeg',
    RightFrontFoot: 'RightFrontLeg',
    LeftHindUpLeg: 'Hips',
    LeftHindLeg: 'LeftHindUpLeg',
    LeftHindFoot: 'LeftHindLeg',
    RightHindUpLeg: 'Hips',
    RightHindLeg: 'RightHindUpLeg',
    RightHindFoot: 'RightHindLeg',
  };

  // =========================================================================
  // 2. WEIGHT FUNCTIONS
  // =========================================================================
  const bodyWeightFn = (x, y, z) => {
    if (z < -0.055) {
      const t = smoothstep(-0.098, -0.055, z);
      return [
        [B.Hips, 1 - t * 0.45],
        [B.Spine, t * 0.45],
      ];
    }
    if (z < 0.005) {
      const t = smoothstep(-0.055, 0.005, z);
      return [
        [B.Hips, 0.55 * (1 - t)],
        [B.Spine, 0.45 + 0.55 * t],
      ];
    }
    if (z < 0.050) {
      const t = smoothstep(0.005, 0.050, z);
      return [
        [B.Spine, 1 - t],
        [B.Chest, t],
      ];
    }
    if (y < 0.070 && z >= 0.050) {
      const t = smoothstep(0.050, 0.076, z);
      return [
        [B.Chest, 1 - t * 0.62],
        [B.Neck, t * 0.62],
      ];
    }
    return [[B.Chest, 1]];
  };

  const makeSpineQuillWeightFn = (baseZ) => () => {
    if (baseZ < -0.055) {
      const t = smoothstep(-0.106, -0.055, baseZ);
      return [
        [B.Hips, 0.65 * (1 - t)],
        [B.Spine, 0.35 + 0.65 * t],
      ];
    }
    if (baseZ < 0.015) {
      const t = smoothstep(-0.015, 0.015, baseZ);
      return [
        [B.Spine, 1 - t * 0.5],
        [B.Chest, t * 0.5],
      ];
    }
    return [[B.Chest, 1]];
  };

  const neckHeadWeightFn = (x, y, z) => {
    if (z < 0.064) {
      const t = smoothstep(0.048, 0.064, z);
      return [
        [B.Chest, 1 - t],
        [B.Neck, t],
      ];
    }
    if (z < 0.080) {
      const t = smoothstep(0.064, 0.080, z);
      return [
        [B.Neck, 1 - t],
        [B.Head, t],
      ];
    }
    return [[B.Head, 1]];
  };

  const headOnlyWeightFn = () => [[B.Head, 1]];
  const makeEarWeightFn = (earBone) => () => [[earBone, 1]];

  const tailWeightFn = (x, y, z) => {
    const t = smoothstep(-0.114, -0.130, z);
    return [
      [B.Hips, 1 - t],
      [B.Tail, t],
    ];
  };

  const makeLegWeightFn = (upBone, legBone, footBone) => (x, y, z) => {
    if (y > 0.025) {
      return [[upBone, 1]];
    }
    if (y > 0.014) {
      const t = smoothstep(0.025, 0.014, y);
      return [
        [upBone, 1 - t],
        [legBone, t],
      ];
    }
    if (y > 0.007) {
      const t = smoothstep(0.014, 0.007, y);
      return [
        [legBone, 1 - t],
        [footBone, t],
      ];
    }
    return [[footBone, 1]];
  };

  const parts = [];

  // =========================================================================
  // 3. TEARDROP LIVING BODY MANTLE & OVERHANGING FUR SKIRT (256 tris)
  // =========================================================================
  // Pear/teardrop silhouette: fuller rounded haunches, gently tapered shoulders,
  // sculpted mantle lip overhanging the softer narrower fur belly skirt.
  const bodySegs = 16;
  const bodyProfile = [
    // [z, rx, yCenter, ryTop, ryBot, isHoodEdge]
    [-0.126, 0.024, 0.059, 0.022, 0.022, false],
    [-0.106, 0.058, 0.066, 0.048, 0.040, false],
    [-0.076, 0.082, 0.072, 0.063, 0.050, false],
    [-0.040, 0.088, 0.074, 0.068, 0.052, false], // fullest haunch/mid-back
    [0.000, 0.085, 0.074, 0.067, 0.052, false],
    [0.036, 0.074, 0.072, 0.059, 0.048, false],  // tapered shoulders
    [0.060, 0.060, 0.072, 0.049, 0.042, false],
    [0.073, 0.049, 0.074, 0.043, 0.038, true],   // scalloped brow hood
  ];

  const bodyTris = [];
  const bodyRings = bodyProfile.map(([z, rx, yc, ryTop, ryBot, isHood]) => {
    const pts = [];
    for (let i = 0; i < bodySegs; i++) {
      const a = (i / bodySegs) * Math.PI * 2;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const ry = cosA >= 0 ? ryTop : ryBot;

      // Subtle living mantle overhang lip around cosA ~ -0.18..0.05,
      // and narrower soft fur skirt tucked beneath
      let radialScale = 1.0;
      if (cosA > -0.22 && cosA < 0.15) {
        radialScale = 1.045; // mantle rim flare
      } else if (cosA <= -0.22) {
        radialScale = 0.90; // tucked soft underbelly skirt
      }

      let px = sinA * rx * radialScale;
      let py = yc + cosA * ry;
      let pz = z;

      // Slight dorsal spine arch flattening on very bottom so belly sits low & natural
      if (cosA < -0.65) {
        py += (-0.65 - cosA) * 0.008;
      }

      // Natural scalloped brow hood framing the forehead & temples
      if (isHood && cosA > -0.30) {
        const browPeak = Math.max(0, cosA) * 0.012;
        const scallop = (i % 2 === 0 ? 1 : -1) * 0.0055 * Math.max(0.3, cosA + 0.3);
        pz += browPeak + scallop;
        py += (i % 2 === 0 ? 0.0020 : -0.0018) * Math.max(0, cosA);
      }
      pts.push([px, py, pz]);
    }
    return pts;
  });

  for (let r = 0; r < bodyRings.length - 1; r++) {
    const A = bodyRings[r];
    const Bpts = bodyRings[r + 1];
    for (let i = 0; i < bodySegs; i++) {
      const n = (i + 1) % bodySegs;
      const midA = ((i + 0.5) / bodySegs) * Math.PI * 2;
      const cosM = Math.cos(midA);
      let col;
      if (cosM > -0.18) {
        // Subtle darker mantle underside near the overhanging skirt rim
        col = cosM < 0.05 ? pal.spinesDark : pal.spines;
      } else {
        col = cosM < -0.72 ? pal.bellyShadow : pal.belly;
      }
      bodyTris.push({ a: A[i], b: Bpts[i], c: Bpts[n], color: col });
      bodyTris.push({ a: A[i], b: Bpts[n], c: A[n], color: col });
    }
  }

  // Rear rump cap
  {
    const A = bodyRings[0];
    const center = [0, 0.061, -0.132];
    for (let i = 0; i < bodySegs; i++) {
      const n = (i + 1) % bodySegs;
      const midA = ((i + 0.5) / bodySegs) * Math.PI * 2;
      const col = Math.cos(midA) > -0.18 ? pal.spines : pal.belly;
      bodyTris.push({ a: center, b: A[i], c: A[n], color: col });
    }
  }

  // Front hood interior cap (closed behind head so sleep curl never exposes hollow interior)
  {
    const Z = bodyRings[bodyRings.length - 1];
    const center = [0, 0.074, 0.066];
    for (let i = 0; i < bodySegs; i++) {
      const n = (i + 1) % bodySegs;
      const midA = ((i + 0.5) / bodySegs) * Math.PI * 2;
      const col = Math.cos(midA) > 0.12 ? pal.face : pal.belly;
      bodyTris.push({ a: center, b: Z[n], c: Z[i], color: col });
    }
  }
  parts.push(buildTriListPart(bodyTris, bodyWeightFn));

  // =========================================================================
  // 4. SWEPT LAYERED AGOUTI QUILL MANTLE (81 lean 3-sided quills = 1,053 tris)
  // =========================================================================
  const mantleSurface = (z, azimRad) => {
    const clampedZ = Math.max(-0.124, Math.min(0.072, z));
    let idx = 0;
    for (let i = 0; i < bodyProfile.length - 1; i++) {
      if (clampedZ >= bodyProfile[i][0] && clampedZ <= bodyProfile[i + 1][0]) {
        idx = i;
        break;
      }
    }
    const p0 = bodyProfile[idx];
    const p1 = bodyProfile[idx + 1];
    const f = (clampedZ - p0[0]) / Math.max(1e-5, p1[0] - p0[0]);
    const rx = p0[1] + (p1[1] - p0[1]) * f;
    const yc = p0[2] + (p1[2] - p0[2]) * f;
    const ryTop = p0[3] + (p1[3] - p0[3]) * f;
    const ryBot = p0[4] + (p1[4] - p0[4]) * f;

    const sinA = Math.sin(azimRad);
    const cosA = Math.cos(azimRad);
    const ry = cosA >= 0 ? ryTop : ryBot;
    // Tuck lowest lateral quills cleanly against the curved mantle skirt so none poke out like splinters
    const isLowLateral = Math.abs(sinA) > 0.85;
    const lipBoost = isLowLateral ? 0.94 : (cosA > -0.22 && cosA < 0.15 ? 1.01 : 0.97);
    const lateralOut = isLowLateral ? 0.32 : 0.50;

    const pos = new THREE.Vector3(sinA * rx * lipBoost, yc + cosA * ry * 0.96, clampedZ);
    // Natural swept-back flow: strongly angled along -z with gentle radial loft
    const norm = new THREE.Vector3(sinA * lateralOut, Math.max(0.04, cosA * 0.60), -1.18).normalize();
    return { pos, norm };
  };

  // 10 staggered overlapping rows -> 81 quills total (forehead crown fringe -> seamless rump carpet)
  // [z, azimuthDegreesList, length, baseR, tipR, backBias, liftBias, yOffset]
  const spineRows = [
    // Row 0: Scalloped forehead-to-mantle crown fringe (4 short quills flowing into pale face)
    [0.072, [-36, -12, 12, 36], 0.017, 0.0080, 0.0025, 0.58, 0.12, 0.0],
    // Row 1: Front scalloped brow hood (7 sleek quills)
    [0.062, [-72, -48, -24, 0, 24, 48, 72], 0.021, 0.0092, 0.0028, 0.45, 0.13, 0.0],
    // Row 2: Shoulder crown (9 quills, staggered)
    [0.042, [-84, -63, -42, -21, 0, 21, 42, 63, 84], 0.026, 0.0102, 0.0030, 0.36, 0.10, 0.0],
    // Row 3: Upper back (10 quills)
    [0.018, [-88, -69, -50, -30, -10, 10, 30, 50, 69, 88], 0.029, 0.0108, 0.0031, 0.32, 0.08, 0.0],
    // Row 4: Mid-back arch (11 quills)
    [-0.008, [-91, -73, -55, -36, -18, 0, 18, 36, 55, 73, 91], 0.031, 0.0112, 0.0032, 0.30, 0.06, 0.0],
    // Row 5: Haunch widest (11 quills, slightly offset)
    [-0.034, [-90, -72, -54, -36, -18, 0, 18, 36, 54, 72, 90], 0.031, 0.0112, 0.0032, 0.32, 0.04, 0.0],
    // Row 6: Lower haunch (10 quills)
    [-0.060, [-88, -68, -49, -29, -10, 10, 29, 49, 68, 88], 0.029, 0.0106, 0.0030, 0.36, 0.01, 0.0],
    // Row 7: Rump slope (8 quills)
    [-0.084, [-82, -59, -35, -12, 12, 35, 59, 82], 0.025, 0.0098, 0.0028, 0.44, -0.05, 0.0],
    // Row 8: Rump upper cap (6 quills)
    [-0.105, [-68, -41, -14, 14, 41, 68], 0.022, 0.0090, 0.0026, 0.54, -0.16, -0.003],
    // Row 9: Lower rump skirt above tail (5 downward/backward-swept quills closing rear bare patch)
    [-0.118, [-60, -30, 0, 30, 60], 0.020, 0.0086, 0.0025, 0.65, -0.36, -0.012],
  ];

  const shaftPalette = [pal.spines, pal.spinesDark, pal.spines, pal.spinesMid];
  const tipPalette = [pal.tips, pal.tipsWarm, pal.tips, pal.tipsWarm, pal.spinesMid];

  for (let rIdx = 0; rIdx < spineRows.length; rIdx++) {
    const [z, angles, len, baseR, tipR, backBias, liftBias, yOffset] = spineRows[rIdx];
    const qWeightFn = makeSpineQuillWeightFn(z);
    for (let qIdx = 0; qIdx < angles.length; qIdx++) {
      const deg = angles[qIdx];
      // Deterministic organic variation (mirrored gently left/right for balanced silhouette)
      const symKey = Math.abs(Math.round(deg)) + rIdx * 31;
      const hash = ((symKey * 73 + 19) % 100) / 100;
      const lenVar = len * (0.93 + hash * 0.14);
      const rad = ((deg + (hash - 0.5) * 3.0) * Math.PI) / 180;
      const { pos, norm } = mantleSurface(z, rad);
      pos.y += yOffset;

      const dir = norm
        .clone()
        .add(new THREE.Vector3(0, liftBias + (hash - 0.5) * 0.05, -backBias))
        .normalize();

      const shaftCol = shaftPalette[(rIdx * 3 + qIdx) % shaftPalette.length];
      const tipCol = tipPalette[(rIdx * 2 + qIdx * 3) % tipPalette.length];
      const roll = ((rIdx + qIdx) % 3) * (Math.PI / 3);

      parts.push(
        buildAgoutiQuill(pos, dir, lenVar, baseR, tipR, shaftCol, tipCol, roll, qWeightFn)
      );
    }
  }

  // =========================================================================
  // 5. LIVING SCULPTED HEAD, TAPERED WEDGE SNOUT & RECESSED EYE SOCKETS
  // =========================================================================
  // 12-sided anatomical loft from neck collar (z=0.055) to sleek snout tip (z=0.145)
  // Indices: 0=top bridge, 1/11=brow ridge, 2/10=eye socket, 3/9=cheekbone,
  // 4/8=lower cheek/jaw, 5/7=under-jaw, 6=chin/throat
  const headSegs = 12;
  const headProfile = [
    // [z, rx, yc, ryTop, ryBot, socketIndent, browLift, cheekFlare, chinTuck]
    [0.055, 0.047, 0.076, 0.038, 0.029, 0.0000, 0.0000, 0.0000, 0.0000], // neck inside hood
    [0.072, 0.048, 0.077, 0.038, 0.028, 0.0000, 0.0010, 0.0015, 0.0000], // skull/temples
    [0.092, 0.043, 0.077, 0.034, 0.024, 0.0045, 0.0028, 0.0032, 0.0015], // brow & orbital rear
    [0.108, 0.034, 0.075, 0.026, 0.019, 0.0052, 0.0018, 0.0022, 0.0022], // eye socket & zygomatic
    [0.124, 0.022, 0.072, 0.016, 0.013, 0.0010, 0.0000, 0.0000, 0.0018], // tapered muzzle wedge
    [0.137, 0.013, 0.071, 0.010, 0.008, 0.0000, 0.0000, 0.0000, 0.0012], // snout bridge
    [0.145, 0.008, 0.071, 0.0065, 0.0055, 0.0000, 0.0000, 0.0000, 0.0005], // snout tip behind nose
  ];

  const headRings = headProfile.map(
    ([z, rx, yc, ryTop, ryBot, socketIndent, browLift, cheekFlare, chinTuck], rIdx) => {
      const points = [];
      for (let i = 0; i < headSegs; i++) {
        const a = (i / headSegs) * Math.PI * 2;
        const sinA = Math.sin(a);
        const cosA = Math.cos(a);
        const ry = cosA >= 0 ? ryTop : ryBot;

        let px = sinA * rx;
        let py = yc + cosA * ry;
        let pz = z;

        // Brow ridge (indices 1 & 11)
        if (i === 1 || i === 11) {
          py += browLift;
          px += Math.sign(sinA) * browLift * 0.4;
        }
        // Recessed eye socket (indices 2 & 10)
        if (i === 2 || i === 10) {
          px -= Math.sign(sinA) * socketIndent;
          py -= socketIndent * 0.25;
        }
        // Subtle sculpted cheekbone plane (indices 3 & 9)
        if (i === 3 || i === 9) {
          px += Math.sign(sinA) * cheekFlare;
        }
        // Slender tucked chin & throat (indices 5, 6, 7)
        if (i === 6) {
          py += chinTuck;
        } else if (i === 5 || i === 7) {
          py += chinTuck * 0.6;
        }

        points.push([px, py, pz]);
      }

      const colorFn = (segIdx) => {
        // Subtle darker dorsal nasal bridge & forehead mask (classic living hedgehog)
        if ((segIdx === 0 || segIdx === 11) && rIdx >= 1 && rIdx <= 4) {
          return pal.faceBridge;
        }
        // Shadowed orbital socket around the eyes (rings 2..3, segments flanking i=2 and i=10)
        if ((rIdx === 2 || rIdx === 3) && (segIdx === 1 || segIdx === 2 || segIdx === 9 || segIdx === 10)) {
          return pal.faceSocket;
        }
        // Soft belly/throat tone under the jaw
        if (segIdx === 5 || segIdx === 6) {
          return rIdx <= 2 ? pal.belly : pal.face;
        }
        return pal.face;
      };

      return { points, color: pal.face, colorFn };
    }
  );
  parts.push(buildLoft(headRings, true, true, neckHeadWeightFn));

  // Sleek wet-look dark nose pad (sculpted 6-sided chamfered wedge, 30 tris)
  {
    const noseSegs = 6;
    const noseRings = [
      { z: 0.142, rx: 0.0072, ry: 0.0058, yc: 0.0715, color: pal.nose },
      { z: 0.149, rx: 0.0080, ry: 0.0064, yc: 0.0724, color: pal.nose }, // slight upward tilt
      { z: 0.153, rx: 0.0046, ry: 0.0038, yc: 0.0726, color: pal.nose }, // crisp chamfered wet tip
    ].map(({ z, rx, ry, yc, color }, rIdx) => {
      const points = [];
      for (let i = 0; i < noseSegs; i++) {
        const a = (i / noseSegs) * Math.PI * 2;
        const sinA = Math.sin(a);
        const cosA = Math.cos(a);
        // Subtle heart/rhombus pinch at bottom of nose pad
        const bottomPinch = cosA < -0.4 ? 0.78 : 1.0;
        points.push([sinA * rx * bottomPinch, yc + cosA * ry, z]);
      }
      const colorFn = (segIdx) => (rIdx === 1 && (segIdx === 0 || segIdx === 5) ? pal.noseSheen : pal.nose);
      return { points, color, colorFn, capEndColor: pal.nose };
    });
    parts.push(buildLoft(noseRings, false, true, headOnlyWeightFn));
  }

  // Alert dark eyes nestled cleanly inside the sculpted eye sockets + crisp tiny catchlights
  for (const side of [-1, 1]) {
    const eyeGeo = new THREE.IcosahedronGeometry(0.0074, 0); // crisp 20-tri low-poly eye
    eyeGeo.scale(0.82, 1.0, 0.92);
    eyeGeo.translate(side * 0.0278, 0.0835, 0.1075);
    parts.push(finalizePart(eyeGeo, pal.eye, headOnlyWeightFn));

    // Tiny warm cream catchlight seated flush on upper-front cornea facet
    const glintGeo = new THREE.OctahedronGeometry(0.0018, 0);
    glintGeo.scale(0.65, 0.95, 0.85);
    glintGeo.translate(side * 0.0298, 0.0862, 0.1124);
    parts.push(finalizePart(glintGeo, '#f9f5ec', headOnlyWeightFn));
  }

  // Thin, papery, cupped living ears anchored cleanly on the temples along the mantle line
  for (const [side, earBone] of [[1, B.LeftEar], [-1, B.RightEar]]) {
    const earWFn = makeEarWeightFn(earBone);
    const ex = side * 0.033;
    const ey = 0.095;
    const ez = 0.087;

    // Build a thin cupped oval shell (28 tris per ear)
    const rimSegs = 7;
    const earRx = 0.0105;
    const earRy = 0.0130;
    const rimFront = [];
    const rimBack = [];

    // Local ear frame tilted naturally outward & slightly backward along the temple
    const yaw = side * -0.48;
    const roll = side * -0.28;
    const pitch = -0.14;
    const euler = new THREE.Euler(pitch, yaw, roll, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(euler);
    const offset = new THREE.Vector3(ex + side * 0.0065, ey + 0.0055, ez - 0.001);

    const xform = (lx, ly, lz) => {
      const v = new THREE.Vector3(lx, ly, lz).applyQuaternion(q).add(offset);
      return [v.x, v.y, v.z];
    };

    for (let i = 0; i < rimSegs; i++) {
      const a = (i / rimSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Slight papery cup curve (rim curves forward slightly at edges)
      const cupZ = 0.0022;
      rimFront.push(xform(ca * earRx, sa * earRy, cupZ));
      rimBack.push(xform(ca * earRx * 0.96, sa * earRy * 0.96, -0.0018));
    }

    const innerCenter = xform(0, -0.001, -0.0012); // recessed concave ear bowl
    const outerCenter = xform(0, 0, -0.0042);      // thin convex ear back

    const earTris = [];
    for (let i = 0; i < rimSegs; i++) {
      const n = (i + 1) % rimSegs;
      // Front concave inner ear cup
      earTris.push({ a: innerCenter, b: rimFront[i], c: rimFront[n], color: pal.earInner });
      // Thin papery ear rim edge
      earTris.push({ a: rimFront[i], b: rimBack[i], c: rimBack[n], color: pal.face });
      earTris.push({ a: rimFront[i], b: rimBack[n], c: rimFront[n], color: pal.face });
      // Back outer ear shell
      earTris.push({ a: outerCenter, b: rimBack[n], c: rimBack[i], color: pal.faceBridge });
    }
    parts.push(buildTriListPart(earTris, earWFn));
  }

  // =========================================================================
  // 6. LIVING CROUCHED SLENDER LEGS & ARTICULATED 3-TOE PAWS
  // =========================================================================
  const legSpecs = [
    { isFront: true, side: 1, z: 0.044, x: 0.039, up: B.LeftFrontUpLeg, leg: B.LeftFrontLeg, foot: B.LeftFrontFoot },
    { isFront: true, side: -1, z: 0.044, x: -0.039, up: B.RightFrontUpLeg, leg: B.RightFrontLeg, foot: B.RightFrontFoot },
    { isFront: false, side: 1, z: -0.052, x: 0.042, up: B.LeftHindUpLeg, leg: B.LeftHindLeg, foot: B.LeftHindFoot },
    { isFront: false, side: -1, z: -0.052, x: -0.042, up: B.RightHindUpLeg, leg: B.RightHindLeg, foot: B.RightHindFoot },
  ];

  const legSegs = 6;
  for (const ls of legSpecs) {
    const legWFn = makeLegWeightFn(ls.up, ls.leg, ls.foot);
    // Natural crouched leg profile: upper thigh/arm tucked in belly skirt,
    // distinct elbow/hock bend, slender lower ankle
    const legProfile = ls.isFront
      ? [
          // [y, rx, rz, zOff, color]
          [0.006, 0.0062, 0.0068, 0.0040, pal.paw],       // slender wrist
          [0.017, 0.0074, 0.0082, -0.0015, pal.paw],      // subtle forearm/elbow
          [0.027, 0.0105, 0.0115, -0.0020, pal.belly],    // upper arm
          [0.038, 0.0130, 0.0140, 0.0000, pal.bellyShadow], // tucked inside skirt
        ]
      : [
          [0.006, 0.0064, 0.0072, 0.0020, pal.paw],       // slender hind ankle
          [0.018, 0.0080, 0.0095, -0.0055, pal.paw],      // distinct hind hock bend
          [0.029, 0.0115, 0.0130, -0.0010, pal.belly],    // haunch/thigh
          [0.040, 0.0140, 0.0155, 0.0020, pal.bellyShadow], // tucked inside skirt
        ];

    const lRings = legProfile.map(([y, rx, rz, zOff, color]) => {
      const points = [];
      for (let i = 0; i < legSegs; i++) {
        const a = (i / legSegs) * Math.PI * 2;
        points.push([ls.x + Math.cos(a) * rx, y, ls.z + zOff + Math.sin(a) * rz]);
      }
      return { points, color };
    });
    parts.push(buildLoft(lRings, false, true, legWFn));

    // Articulated dainty 3-toe sculpted paw resting flat on y = 0 (36 tris)
    const pawZBase = ls.z + (ls.isFront ? 0.008 : 0.007);
    const pawScaleZ = ls.isFront ? 1.0 : 1.14;
    // 9-point sculpted paw silhouette (counterclockwise in XZ for outward normals)
    // with 3 distinct front toe lobes and 2 crisp valleys
    const pawOutline = [
      [0.0092, 0.0010],  // right side pad
      [0.0090, 0.0112],  // right toe tip
      [0.0044, 0.0086],  // right toe valley
      [0.0000, 0.0142],  // center toe tip (+z)
      [-0.0044, 0.0086], // left toe valley
      [-0.0090, 0.0112], // left toe tip
      [-0.0092, 0.0010], // left side pad
      [-0.0062, -0.0082],// left heel
      [0.0062, -0.0082], // right heel
    ];

    const pawBot = pawOutline.map(([ox, oz]) => [ls.x + ox, 0.0, pawZBase + oz * pawScaleZ]);
    const pawTop = pawOutline.map(([ox, oz]) => [
      ls.x + ox * 0.82,
      oz > 0.008 ? 0.0048 : 0.0072, // toes slope down cleanly toward tips
      pawZBase + oz * 0.88 * pawScaleZ,
    ]);

    const pawRings = [
      { points: pawBot, color: pal.paw },
      { points: pawTop, color: pal.paw },
    ];
    parts.push(buildLoft(pawRings, true, true, () => [[ls.foot, 1]]));
  }

  // =========================================================================
  // 7. TUCKED STUB TAIL (18 tris)
  // =========================================================================
  {
    const tailGeo = new THREE.ConeGeometry(0.0085, 0.022, 6);
    tailGeo.rotateX(-Math.PI * 0.68);
    tailGeo.translate(0, 0.039, -0.129);
    parts.push(finalizePart(tailGeo, pal.bellyShadow, tailWeightFn));
  }

  // =========================================================================
  // 8. MERGE INTO ONE GEOMETRY & GROUND EXACTLY TO y = 0
  // =========================================================================
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  merged.computeBoundingBox();
  const minY = merged.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) {
    merged.translate(0, -minY, 0);
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();

  // =========================================================================
  // 9. BUILD SKELETON (ZERO REST ROTATION ON EVERY BONE)
  // =========================================================================
  const bones = [];
  const boneMap = {};

  for (const name of BONE_NAMES) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.rotation.set(0, 0, 0);
    bones.push(bone);
    boneMap[name] = bone;
  }

  for (const name of BONE_NAMES) {
    const parentName = boneParents[name];
    const [wx, wy, wz] = boneWorldPos[name];
    const adjY = wy - minY;
    if (parentName) {
      const [px, py, pz] = boneWorldPos[parentName];
      boneMap[name].position.set(wx - px, adjY - (py - minY), wz - pz);
      boneMap[parentName].add(boneMap[name]);
    } else {
      boneMap[name].position.set(wx, adjY, wz);
    }
  }

  // =========================================================================
  // 10. CREATE THE ONE SHARED MATERIAL, SKINNED MESH & ROOT GROUP
  // =========================================================================
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const mesh = new THREE.SkinnedMesh(merged, material);
  mesh.name = 'Hedgehog';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  mesh.add(boneMap.Hips);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);

  const root = new THREE.Group();
  root.name = 'hedgehog';
  root.add(mesh);

  return root;
}

export default createAsset;
