import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  Head: { axis: 'y', range: [0, 28] },
  Neck: { axis: 'x', range: [0, 15] },
  Jaw: { axis: 'x', range: [0, 12] },
  LeftEar: { axis: 'x', range: [0, -30] },
  RightEar: { axis: 'x', range: [0, -30] },
  Tail: { axis: 'y', range: [0, 24] },
  TailTip: { axis: 'x', range: [0, 16] },
  LeftFrontUpLeg: { axis: 'x', range: [0, -28] },
  LeftFrontElbow: { axis: 'x', range: [0, 30] },
  LeftFrontLeg: { axis: 'x', range: [0, 18] },
  LeftFrontFoot: { axis: 'x', range: [0, 15] },
  RightFrontUpLeg: { axis: 'x', range: [0, -28] },
  RightFrontElbow: { axis: 'x', range: [0, 30] },
  RightFrontLeg: { axis: 'x', range: [0, 18] },
  RightFrontFoot: { axis: 'x', range: [0, 15] },
  LeftHindUpLeg: { axis: 'x', range: [0, -25] },
  LeftHindLeg: { axis: 'x', range: [0, 30] },
  LeftHindHock: { axis: 'x', range: [0, -25] },
  LeftHindFoot: { axis: 'x', range: [0, 15] },
  RightHindUpLeg: { axis: 'x', range: [0, -25] },
  RightHindLeg: { axis: 'x', range: [0, 30] },
  RightHindHock: { axis: 'x', range: [0, -25] },
  RightHindFoot: { axis: 'x', range: [0, 15] },
};

const COLORWAYS = {
  fawn: {
    coat: '#c9a27a',
    white: '#f3ede2',
    muzzle: '#3a2e28',
    nose: '#211f1d',
    eye: '#211f1d',
    tongue: '#c7778e',
    brindle: '#c29970',
  },
  brindle: {
    coat: '#6a5040',
    white: '#f3ede2',
    muzzle: '#211f1d',
    nose: '#211f1d',
    eye: '#211f1d',
    tongue: '#c7778e',
    brindle: '#4a3830',
  },
  red: {
    coat: '#a85a38',
    white: '#f3ede2',
    muzzle: '#4a2e22',
    nose: '#211f1d',
    eye: '#211f1d',
    tongue: '#c7778e',
    brindle: '#9f5232',
  },
  pied: {
    coat: '#f3ede2',
    white: '#f3ede2',
    muzzle: '#3a2e28',
    nose: '#211f1d',
    eye: '#211f1d',
    tongue: '#c7778e',
    brindle: '#c9a27a',
  },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'fawn',
    options: ['fawn', 'brindle', 'red', 'pied'],
  },
  coat: { type: 'color', default: '#c9a27a' },
  white: { type: 'color', default: '#f3ede2' },
  muzzle: { type: 'color', default: '#3a2e28' },
  nose: { type: 'color', default: '#211f1d' },
  eye: { type: 'color', default: '#211f1d' },
  tongue: { type: 'color', default: '#c7778e' },
  brindle: { type: 'color', default: '#4a3830' },
};

// Bone index map (order matches skeleton.bones array — exact 26 bones)
const BONE_NAMES = [
  'Hips',
  'Spine',
  'Chest',
  'Neck',
  'Head',
  'Jaw',
  'LeftEar',
  'RightEar',
  'Tail',
  'TailTip',
  'LeftFrontUpLeg',
  'LeftFrontElbow',
  'LeftFrontLeg',
  'LeftFrontFoot',
  'RightFrontUpLeg',
  'RightFrontElbow',
  'RightFrontLeg',
  'RightFrontFoot',
  'LeftHindUpLeg',
  'LeftHindLeg',
  'LeftHindHock',
  'LeftHindFoot',
  'RightHindUpLeg',
  'RightHindLeg',
  'RightHindHock',
  'RightHindFoot',
];

const BI = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

/**
 * Normalize up to 4 (boneIndex, weight) pairs into fixed 4-element arrays.
 */
function normWeights(pairs) {
  const idx = [0, 0, 0, 0];
  const w = [0, 0, 0, 0];
  let sum = 0;
  const count = Math.min(4, pairs.length);
  for (let i = 0; i < count; i++) {
    idx[i] = pairs[i][0];
    w[i] = pairs[i][1];
    sum += pairs[i][1];
  }
  if (sum > 0) {
    for (let i = 0; i < count; i++) w[i] /= sum;
  } else {
    w[0] = 1;
  }
  return { idx, w };
}

/**
 * Build a non-indexed BufferGeometry from explicit triangles.
 */
function buildTriGeometry(tris) {
  const n = tris.length * 3;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);

  let pOff = 0;
  let cOff = 0;
  let sOff = 0;

  for (let t = 0; t < tris.length; t++) {
    const tri = tris[t];
    const verts = [tri.a, tri.b, tri.c];
    const ws = [tri.wa, tri.wb, tri.wc];
    const c = tri.color;

    for (let k = 0; k < 3; k++) {
      const v = verts[k];
      pos[pOff++] = v[0];
      pos[pOff++] = v[1];
      pos[pOff++] = v[2];

      col[cOff++] = c.r;
      col[cOff++] = c.g;
      col[cOff++] = c.b;

      const wk = ws[k];
      for (let j = 0; j < 4; j++) {
        si[sOff + j] = wk.idx[j];
        sw[sOff + j] = wk.w[j];
      }
      sOff += 4;
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.computeVertexNormals();
  return g;
}

/**
 * Prepare a standard Three.js BufferGeometry with flat vertex color and per-vertex skin weights.
 */
function skinGeometry(srcGeo, colorOrFn, weightOrFn) {
  const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  if (!g.getAttribute('normal')) g.computeVertexNormals();

  const pos = g.getAttribute('position');
  const count = pos.count;
  const col = new Float32Array(count * 3);
  const si = new Uint16Array(count * 4);
  const sw = new Float32Array(count * 4);

  const isColorFn = typeof colorOrFn === 'function';
  const isWeightFn = typeof weightOrFn === 'function';

  for (let i = 0; i < count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const c = isColorFn ? colorOrFn(cx, cy, cz, i / 3) : colorOrFn;

    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      col[vi * 3] = c.r;
      col[vi * 3 + 1] = c.g;
      col[vi * 3 + 2] = c.b;

      const x = pos.getX(vi);
      const y = pos.getY(vi);
      const z = pos.getZ(vi);
      const wk = isWeightFn ? weightOrFn(x, y, z) : weightOrFn;
      for (let j = 0; j < 4; j++) {
        si[vi * 4 + j] = wk.idx[j];
        sw[vi * 4 + j] = wk.w[j];
      }
    }
  }

  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return g;
}

/**
 * Create a lofted tube from an array of ring definitions.
 */
function buildLoft(rings, colorFn, capStart = true, capEnd = true) {
  const tris = [];
  const R = rings.length;
  const N = rings[0].pts.length;

  for (let r = 0; r < R - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let s = 0; s < N; s++) {
      const sNext = (s + 1) % N;
      const p00 = r0.pts[s];
      const p01 = r0.pts[sNext];
      const p10 = r1.pts[s];
      const p11 = r1.pts[sNext];

      const w0 = Array.isArray(r0.weight) ? r0.weight[s] : r0.weight;
      const w0n = Array.isArray(r0.weight) ? r0.weight[sNext] : r0.weight;
      const w1 = Array.isArray(r1.weight) ? r1.weight[s] : r1.weight;
      const w1n = Array.isArray(r1.weight) ? r1.weight[sNext] : r1.weight;

      const fc = [
        (p00[0] + p01[0] + p10[0] + p11[0]) * 0.25,
        (p00[1] + p01[1] + p10[1] + p11[1]) * 0.25,
        (p00[2] + p01[2] + p10[2] + p11[2]) * 0.25,
      ];
      const col = colorFn(r, s, fc);

      tris.push({ a: p00, b: p10, c: p11, color: col, wa: w0, wb: w1, wc: w1n });
      tris.push({ a: p00, b: p11, c: p01, color: col, wa: w0, wb: w1n, wc: w0n });
    }
  }

  if (capStart) {
    const r0 = rings[0];
    const ctr = r0.center;
    const wc = Array.isArray(r0.weight) ? r0.weight[0] : r0.weight;
    for (let s = 0; s < N; s++) {
      const sNext = (s + 1) % N;
      const p0 = r0.pts[s];
      const p1 = r0.pts[sNext];
      const w0 = Array.isArray(r0.weight) ? r0.weight[s] : r0.weight;
      const w1 = Array.isArray(r0.weight) ? r0.weight[sNext] : r0.weight;
      const fc = [
        (ctr[0] + p0[0] + p1[0]) / 3,
        (ctr[1] + p0[1] + p1[1]) / 3,
        (ctr[2] + p0[2] + p1[2]) / 3,
      ];
      const col = colorFn(-1, s, fc);
      tris.push({ a: ctr, b: p0, c: p1, color: col, wa: wc, wb: w0, wc: w1 });
    }
  }

  if (capEnd) {
    const rL = rings[R - 1];
    const ctr = rL.center;
    const wc = Array.isArray(rL.weight) ? rL.weight[0] : rL.weight;
    for (let s = 0; s < N; s++) {
      const sNext = (s + 1) % N;
      const p0 = rL.pts[s];
      const p1 = rL.pts[sNext];
      const w0 = Array.isArray(rL.weight) ? rL.weight[s] : rL.weight;
      const w1 = Array.isArray(rL.weight) ? rL.weight[sNext] : rL.weight;
      const fc = [
        (ctr[0] + p0[0] + p1[0]) / 3,
        (ctr[1] + p0[1] + p1[1]) / 3,
        (ctr[2] + p0[2] + p1[2]) / 3,
      ];
      const col = colorFn(R, s, fc);
      tris.push({ a: ctr, b: p1, c: p0, color: col, wa: wc, wb: w1, wc: w0 });
    }
  }

  return buildTriGeometry(tris);
}

/**
 * Elliptical/sculpted ring perpendicular to Z (for lofts stepping -Z -> +Z).
 */
function makeZRing(cx, cy, z, rx, ry, N, shapeFn = null) {
  const pts = [];
  for (let s = 0; s < N; s++) {
    const a = -(s / N) * Math.PI * 2;
    let dx = Math.cos(a) * rx;
    let dy = Math.sin(a) * ry;
    let dz = 0;
    if (shapeFn) {
      const mod = shapeFn(a, dx, dy);
      dx = mod[0];
      dy = mod[1];
      dz = mod[2] || 0;
    }
    pts.push([cx + dx, cy + dy, z + dz]);
  }
  return { pts, center: [cx, cy, z] };
}

/**
 * Horizontal ring perpendicular to Y (for leg lofts stepping TOP -> BOTTOM).
 */
function makeYRing(cx, y, cz, rx, rz, N, shapeFn = null) {
  const pts = [];
  for (let s = 0; s < N; s++) {
    const a = -(s / N) * Math.PI * 2;
    let dx = Math.cos(a) * rx;
    let dz = Math.sin(a) * rz;
    let dy = 0;
    if (shapeFn) {
      const mod = shapeFn(a, dx, dz);
      dx = mod[0];
      dy = mod[1];
      dz = mod[2];
    }
    pts.push([cx + dx, y + dy, cz + dz]);
  }
  return { pts, center: [cx, y, cz] };
}

/**
 * Build a 3D curved tube loft along an array of stations:
 * station = { p: [x,y,z], rx, ry, weight, refUp?: [x,y,z], shapeFn?: (a, dx, dy) => [dx, dy] }
 * Right-handed frame (right x up = +T) with a = -2*PI*s/N ensures outward normals.
 */
function buildCurvedTube(stations, N, colorFn, capStart = true, capEnd = true) {
  const rings = [];
  const M = stations.length;
  const vPrev = new THREE.Vector3();
  const vNext = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const refUp = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();

  for (let i = 0; i < M; i++) {
    const st = stations[i];
    const p0 = stations[Math.max(0, i - 1)].p;
    const p1 = stations[Math.min(M - 1, i + 1)].p;
    vPrev.set(p0[0], p0[1], p0[2]);
    vNext.set(p1[0], p1[1], p1[2]);
    tangent.subVectors(vNext, vPrev).normalize();

    const ru = st.refUp || [0, 1, 0];
    refUp.set(ru[0], ru[1], ru[2]);
    if (Math.abs(tangent.dot(refUp)) > 0.96) {
      refUp.set(0, 0, 1);
    }
    right.crossVectors(refUp, tangent).normalize();
    up.crossVectors(tangent, right).normalize();

    const pts = [];
    for (let s = 0; s < N; s++) {
      const a = -(s / N) * Math.PI * 2;
      let dx = Math.cos(a) * st.rx;
      let dy = Math.sin(a) * st.ry;
      if (st.shapeFn) {
        const mod = st.shapeFn(a, dx, dy);
        dx = mod[0];
        dy = mod[1];
      }
      pts.push([
        st.p[0] + right.x * dx + up.x * dy,
        st.p[1] + right.y * dx + up.y * dy,
        st.p[2] + right.z * dx + up.z * dy,
      ]);
    }
    rings.push({ pts, center: st.p, weight: st.weight });
  }

  return buildLoft(rings, colorFn, capStart, capEnd);
}

export function createAsset(opts = {}) {
  const cwKey = opts.colorway && COLORWAYS[opts.colorway] ? opts.colorway : 'fawn';
  const preset = COLORWAYS[cwKey];

  const cCoat = new THREE.Color(opts.coat ?? preset.coat);
  const cWhite = new THREE.Color(opts.white ?? preset.white);
  const cMuzzle = new THREE.Color(opts.muzzle ?? preset.muzzle);
  const cNose = new THREE.Color(opts.nose ?? preset.nose);
  const cEye = new THREE.Color(opts.eye ?? preset.eye);
  const cTongue = new THREE.Color(opts.tongue ?? preset.tongue);
  const cBrindle = new THREE.Color(opts.brindle ?? preset.brindle);
  const cTooth = new THREE.Color('#f9f5ec');
  const cGlint = new THREE.Color('#f9f5ec');
  // Subtle warm inner ear & mouth interior shading derived from palette
  const cInnerEar = cCoat.clone().lerp(cMuzzle, 0.28);
  const cMouthDark = cMuzzle.clone().lerp(cNose, 0.65);

  const isPied = cwKey === 'pied';
  const isBrindle = cwKey === 'brindle';
  const hasBrindleOverride = opts.brindle !== undefined;

  // Color helper for torso with soft white brisket bib, natural brindle stripes, or pied patches
  function pickBodyColor(ringIdx, segIdx, fc) {
    const [x, y, z] = fc;

    // Soft white brisket / front chest bib and plush belly
    if (z > 0.088 && y < 0.228 && Math.abs(x) < 0.105) return cWhite;
    if (z > 0.125 && y < 0.252 && Math.abs(x) < 0.088) return cWhite;
    if (z > -0.015 && y < 0.122 && Math.abs(x) < 0.078) return cWhite;
    if (y < 0.112 && Math.abs(x) < 0.058) return cWhite;

    // Pied: white base with natural tan saddle & rump patches
    if (isPied) {
      if (z > -0.065 && z < 0.085 && y > 0.148 && x < 0.075) return cBrindle;
      if (z <= -0.105 && y > 0.155 && x > -0.048) return cBrindle;
      return cCoat;
    }

    // Natural brindle tiger-stripes across ribs, loin & back
    if (isBrindle || hasBrindleOverride) {
      if (ringIdx >= 1 && ringIdx <= 6 && y > 0.132) {
        const stripe = Math.floor((z + 0.22) * 26 + (y - 0.13) * 8);
        if (stripe % 2 === 0) return cBrindle;
      }
    }

    return cCoat;
  }

  const parts = [];

  // =========================================================================
  // 1. PLUMP COMPACT CHIBI BARREL TORSO
  //    Softly rounded cross-sections, plush brisket, gentle roach back & rump
  // =========================================================================
  const torsoN = 14;

  function makeSoftTorsoShape(profile) {
    // profile: { flatTop, bellyFull, shoulderSoft }
    return (a, dx, dy) => {
      const s = Math.sin(a);
      let nx = dx;
      let ny = dy;
      // Gentle smooth dorsal rounding (no sharp corners)
      if (s > 0) {
        ny *= 1.0 - (1.0 - profile.flatTop) * s * s;
      }
      // Subtle soft shoulder/rib fullness
      const midBand = Math.exp(-Math.pow((s - 0.15) / 0.55, 2));
      nx *= 1.0 + profile.shoulderSoft * midBand;
      // Softly rounded plush belly / brisket curve (no harsh pinch)
      if (s < 0) {
        const b = s * s;
        ny -= profile.bellyFull * b;
      }
      return [nx, ny, 0];
    };
  }

  const pRump = makeSoftTorsoShape({ flatTop: 0.94, bellyFull: 0.002, shoulderSoft: 0.02 });
  const pLoin = makeSoftTorsoShape({ flatTop: 0.96, bellyFull: 0.000, shoulderSoft: 0.00 });
  const pRibs = makeSoftTorsoShape({ flatTop: 0.92, bellyFull: 0.008, shoulderSoft: 0.04 });
  const pShld = makeSoftTorsoShape({ flatTop: 0.91, bellyFull: 0.010, shoulderSoft: 0.05 });
  const pBrsk = makeSoftTorsoShape({ flatTop: 0.94, bellyFull: 0.006, shoulderSoft: 0.02 });

  const torsoDefs = [
    // [cy, z, rx, ry, shape, weights]
    [0.184, -0.196, 0.052, 0.048, pRump, normWeights([[BI.Hips, 1]])],                                   // soft rounded croup rear
    [0.196, -0.164, 0.098, 0.084, pRump, normWeights([[BI.Hips, 0.90], [BI.Spine, 0.10]])],              // plump rounded rump
    [0.202, -0.122, 0.108, 0.088, pRump, normWeights([[BI.Hips, 0.62], [BI.Spine, 0.38]])],              // cozy haunch
    [0.204, -0.074, 0.105, 0.086, pLoin, normWeights([[BI.Hips, 0.22], [BI.Spine, 0.78]])],              // compact soft loin
    [0.200, -0.026, 0.118, 0.094, pRibs, normWeights([[BI.Spine, 0.60], [BI.Chest, 0.40]])],             // plump mid-barrel
    [0.194,  0.024, 0.138, 0.106, pRibs, normWeights([[BI.Spine, 0.22], [BI.Chest, 0.78]])],             // plush ribcage
    [0.194,  0.074, 0.146, 0.110, pShld, normWeights([[BI.Chest, 1]])],                                  // broad cozy chest/shoulders
    [0.192,  0.118, 0.132, 0.102, pShld, normWeights([[BI.Chest, 0.92], [BI.Neck, 0.08]])],              // rounded front chest
    [0.186,  0.154, 0.094, 0.078, pBrsk, normWeights([[BI.Chest, 0.84], [BI.Neck, 0.16]])],              // plush white brisket front
    [0.182,  0.174, 0.050, 0.044, pBrsk, normWeights([[BI.Chest, 0.80], [BI.Neck, 0.20]])],              // soft brisket tip
  ];

  const torsoRings = torsoDefs.map(([cy, z, rx, ry, shape, w]) => {
    const r = makeZRing(0, cy, z, rx, ry, torsoN, shape);
    r.weight = w;
    return r;
  });
  // Gently dome rear and front caps for silkier silhouette
  torsoRings[0].center = [0, 0.184, -0.204];
  torsoRings[torsoRings.length - 1].center = [0, 0.182, 0.180];
  parts.push(buildLoft(torsoRings, pickBodyColor, true, true));

  // =========================================================================
  // 2. PLUSH SHORT CHIBI NECK & SINGLE SOFT THROAT DEWLAP CUSHION
  // =========================================================================
  const neckN = 12;
  const neckDefs = [
    [0.214, 0.064, 0.124, 0.088, normWeights([[BI.Chest, 0.88], [BI.Neck, 0.12]])],
    [0.232, 0.102, 0.120, 0.092, normWeights([[BI.Chest, 0.54], [BI.Neck, 0.46]])],
    [0.248, 0.136, 0.114, 0.092, normWeights([[BI.Chest, 0.16], [BI.Neck, 0.84]])],
    [0.260, 0.164, 0.108, 0.088, normWeights([[BI.Neck, 0.78], [BI.Head, 0.22]])],
    [0.268, 0.186, 0.098, 0.082, normWeights([[BI.Neck, 0.40], [BI.Head, 0.60]])],
  ];
  const neckRings = neckDefs.map(([cy, z, rx, ry, w]) => {
    const r = makeZRing(0, cy, z, rx, ry, neckN);
    r.weight = w;
    return r;
  });
  parts.push(
    buildLoft(
      neckRings,
      (rIdx, sIdx, fc) => {
        if (fc[1] < 0.232 && Math.abs(fc[0]) < 0.088) return cWhite;
        if (isPied) return cCoat;
        if ((isBrindle || hasBrindleOverride) && (rIdx === 1 || rIdx === 2) && sIdx % 2 === 0 && fc[1] > 0.242) {
          return cBrindle;
        }
        return cCoat;
      },
      true,
      true
    )
  );

  // Single plush rounded throat dewlap cushion blending warmly into the white chest
  const wDewlap = normWeights([[BI.Neck, 0.65], [BI.Chest, 0.35]]);
  parts.push(
    buildCurvedTube(
      [
        { p: [-0.072, 0.216, 0.156], rx: 0.016, ry: 0.015, weight: wDewlap },
        { p: [-0.032, 0.194, 0.174], rx: 0.024, ry: 0.022, weight: wDewlap },
        { p: [ 0.032, 0.194, 0.174], rx: 0.024, ry: 0.022, weight: wDewlap },
        { p: [ 0.072, 0.216, 0.156], rx: 0.016, ry: 0.015, weight: wDewlap },
      ],
      8,
      () => cWhite,
      true,
      true
    )
  );

  // =========================================================================
  // 3. BIG, SOFT, ROUNDED SQUARE-CHIBI CRANIUM (~15% FULLER & ROUNDER)
  //    Smooth rounded cheeks, gentle forehead dimple, zero harsh polygon creases
  // =========================================================================
  const wHead = normWeights([[BI.Head, 1]]);
  const headN = 14;

  function makeChibiCraniumShape(cfg) {
    // cfg: { cheekPlump, furrow, flatFront }
    return (a, dx, dy) => {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const ac = Math.abs(c);
      const as = Math.abs(s);
      // Soft plush rounded-square superellipse (0.91/0.93 — warm & round, never boxy!)
      const sx = Math.sign(c) * Math.pow(ac, 0.91);
      const sy = Math.sign(s) * Math.pow(as, 0.93);
      const rx = ac > 1e-4 ? Math.abs(dx / c) : 0;
      const ry = as > 1e-4 ? Math.abs(dy / s) : 0;

      let nx = sx * rx;
      let ny = sy * ry;
      let nz = 0;

      // Smooth cosine cheek plumpness on lower-lateral sides (no sudden kink)
      const cheekEnv = Math.exp(-Math.pow((s + 0.28) / 0.55, 2)) * ac;
      nx *= 1.0 + cfg.cheekPlump * cheekEnv;

      // Very gentle soft median forehead dimple
      if (cfg.furrow > 0 && s > 0.55) {
        const topEnv = (s - 0.55) / 0.45;
        const midEnv = Math.exp(-Math.pow(ac / 0.28, 2));
        ny -= cfg.furrow * topEnv * midEnv;
      }

      // Subtle soft flattening at the front stop plane
      if (cfg.flatFront > 0) {
        const frontEnv = Math.exp(-Math.pow(ac / 0.45, 2)) * Math.exp(-Math.pow((s - 0.05) / 0.55, 2));
        nz -= cfg.flatFront * frontEnv;
      }

      return [nx, ny, nz];
    };
  }

  const hBack  = makeChibiCraniumShape({ cheekPlump: 0.05, furrow: 0.001, flatFront: 0.000 });
  const hMid   = makeChibiCraniumShape({ cheekPlump: 0.11, furrow: 0.003, flatFront: 0.000 });
  const hFull  = makeChibiCraniumShape({ cheekPlump: 0.13, furrow: 0.004, flatFront: 0.002 });
  const hFace  = makeChibiCraniumShape({ cheekPlump: 0.10, furrow: 0.003, flatFront: 0.006 });
  const hFront = makeChibiCraniumShape({ cheekPlump: 0.05, furrow: 0.001, flatFront: 0.008 });

  const headDefs = [
    // [cy, z, rx, ry, shape, weight]
    [0.264, 0.110, 0.088, 0.076, hBack,  normWeights([[BI.Neck, 0.48], [BI.Head, 0.52]])], // smooth nape-to-head flow
    [0.276, 0.142, 0.110, 0.093, hBack,  normWeights([[BI.Neck, 0.14], [BI.Head, 0.86]])], // plush back of skull
    [0.280, 0.178, 0.120, 0.099, hMid,   wHead], // big round chibi cranium & cheeks
    [0.278, 0.210, 0.118, 0.097, hFull,  wHead], // full cute face & cheeks
    [0.274, 0.234, 0.102, 0.084, hFace,  wHead], // soft brow & eye plane
    [0.266, 0.249, 0.074, 0.060, hFront, wHead], // soft rounded muzzle-stop cushion
    [0.258, 0.257, 0.044, 0.036, hFront, wHead], // stop-to-muzzle blend
  ];

  const headRings = headDefs.map(([cy, z, rx, ry, shape, w]) => {
    const r = makeZRing(0, cy, z, rx, ry, headN, shape);
    r.weight = w;
    return r;
  });
  headRings[0].center = [0, 0.264, 0.102];
  headRings[headRings.length - 1].center = [0, 0.258, 0.261];

  parts.push(
    buildLoft(
      headRings,
      (rIdx, sIdx, fc) => {
        const [x, y, z] = fc;
        if (isPied) {
          if (x > 0.012 && y > 0.228 && z > 0.130) return cBrindle;
          return cCoat;
        }
        // Classic soft white forehead blaze flowing cleanly from nose-rope up the crown
        const blazeT = THREE.MathUtils.clamp((z - 0.155) / 0.092, 0, 1);
        const blazeHalfW = THREE.MathUtils.lerp(0.020, 0.034, blazeT);
        if (Math.abs(x) < blazeHalfW && y > 0.264 && z > 0.155) return cWhite;
        // Soft white lower chin/throat transition
        if (y < 0.218 && z > 0.165) return cWhite;
        if ((isBrindle || hasBrindleOverride) && (rIdx === 1 || rIdx === 2) && y > 0.292 && sIdx % 2 === 0) {
          return cBrindle;
        }
        return cCoat;
      },
      true,
      true
    )
  );

  // =========================================================================
  // 4. SOFT ROUNDED BROW CUSHIONS & PLUSH DRAPED NOSE-ROPE
  // =========================================================================
  // (a) Soft, kind, plump brow cushions nestled warmly into the forehead above each eye
  for (const side of [1, -1]) {
    const browCol = isPied && side === 1 ? cBrindle : cCoat;
    const pts = [
      { p: [side * 0.028, 0.334, 0.232], rx: 0.009, ry: 0.008, weight: wHead },
      { p: [side * 0.056, 0.336, 0.237], rx: 0.013, ry: 0.011, weight: wHead },
      { p: [side * 0.082, 0.324, 0.226], rx: 0.012, ry: 0.010, weight: wHead },
      { p: [side * 0.098, 0.304, 0.210], rx: 0.008, ry: 0.008, weight: wHead },
    ];
    const ordered = side === 1 ? pts : pts.slice().reverse();
    parts.push(buildCurvedTube(ordered, 6, () => browCol, true, true));
  }

  // (b) Iconic soft plush draped bulldog "nose rope" curving warmly above the button nose
  parts.push(
    buildCurvedTube(
      [
        { p: [-0.072, 0.252, 0.242], rx: 0.012, ry: 0.011, weight: wHead },
        { p: [-0.044, 0.270, 0.259], rx: 0.017, ry: 0.014, weight: wHead },
        { p: [ 0.000, 0.278, 0.266], rx: 0.018, ry: 0.015, weight: wHead },
        { p: [ 0.044, 0.270, 0.259], rx: 0.017, ry: 0.014, weight: wHead },
        { p: [ 0.072, 0.252, 0.242], rx: 0.012, ry: 0.011, weight: wHead },
      ],
      8,
      (rIdx, sIdx, fc) => {
        if (isPied) return fc[0] > 0.016 ? cBrindle : cCoat;
        if (Math.abs(fc[0]) < 0.026 && fc[1] > 0.266) return cWhite;
        return cCoat;
      },
      true,
      true
    )
  );

  // =========================================================================
  // 5. BIG, KIND, SOULFUL DARK CHIBI EYES WITH WARM CREAM CATCHLIGHTS
  //    Smooth rounded Icosahedron(1) eyes — zero jagged eyelid shards!
  // =========================================================================
  for (const side of [1, -1]) {
    const ex = side * 0.062;
    const ey = 0.296;
    const ez = 0.244;

    // Smooth big soulful dark chibi eye seated warmly on the soft face plane
    const eye = new THREE.IcosahedronGeometry(0.0245, 1);
    eye.scale(1.0, 1.04, 0.72);
    eye.rotateY(side * 0.28);
    eye.translate(ex, ey, ez);
    parts.push(skinGeometry(eye, cEye, wHead));

    // Crisp warm cream catchlight on upper-outer cornea for instant living warmth
    const glint = new THREE.OctahedronGeometry(0.0066, 0);
    glint.scale(1.0, 1.0, 0.42);
    glint.rotateY(side * 0.28);
    glint.translate(ex + side * 0.0072, ey + 0.0080, ez + 0.0168);
    parts.push(skinGeometry(glint, cGlint, wHead));
  }

  // =========================================================================
  // 6. SHORT BROAD MUZZLE, PLUMP BUTTON NOSE & SQUISHY ROUNDED JOWLS (FLEWS)
  // =========================================================================
  // (a) Short soft dark muzzle cushion
  {
    const muzN = 8;
    const muzDefs = [
      [0.244, 0.244, 0.052, 0.028],
      [0.246, 0.264, 0.048, 0.026],
      [0.248, 0.278, 0.032, 0.018],
    ];
    const muzRings = muzDefs.map(([cy, z, rx, ry]) => {
      const r = makeZRing(0, cy, z, rx, ry, muzN);
      r.weight = wHead;
      return r;
    });
    parts.push(buildLoft(muzRings, () => cMuzzle, true, true));
  }

  // (b) Cute plump rounded upturned bulldog button nose
  {
    const noseN = 8;
    const noseShape = (a, dx, dy) => {
      const s = Math.sin(a);
      const nx = dx * (s > 0 ? 1.08 : 0.84);
      const ny = dy * (s > 0 ? 0.94 : 1.02);
      return [nx, ny, 0];
    };
    const noseDefs = [
      [0.258, 0.265, 0.027, 0.019],
      [0.261, 0.281, 0.033, 0.021],
      [0.263, 0.292, 0.021, 0.014],
    ];
    const noseRings = noseDefs.map(([cy, z, rx, ry]) => {
      const r = makeZRing(0, cy, z, rx, ry, noseN, noseShape);
      r.weight = wHead;
      return r;
    });
    noseRings[noseRings.length - 1].center = [0, 0.263, 0.295];
    parts.push(buildLoft(noseRings, () => cNose, true, true));
  }

  // (c) Squishy, plump, softly rounded hanging jowls (flews) blended across Head + Jaw
  for (const side of [1, -1]) {
    const wFlew0 = normWeights([[BI.Head, 0.92], [BI.Jaw, 0.08]]);
    const wFlew1 = normWeights([[BI.Head, 0.78], [BI.Jaw, 0.22]]);
    const wFlew2 = normWeights([[BI.Head, 0.56], [BI.Jaw, 0.44]]);
    const wFlew3 = normWeights([[BI.Head, 0.45], [BI.Jaw, 0.55]]);
    const wFlew4 = normWeights([[BI.Head, 0.70], [BI.Jaw, 0.30]]);

    const flewShape = (a, dx, dy) => {
      // Plush rounded jowl pillows nestled warmly against the chibi cheeks
      return [dx * 0.94, dy * 1.06];
    };

    const flewStations = [
      { p: [side * 0.032, 0.244, 0.273], rx: 0.020, ry: 0.019, weight: wFlew0, shapeFn: flewShape },
      { p: [side * 0.058, 0.230, 0.264], rx: 0.030, ry: 0.030, weight: wFlew1, shapeFn: flewShape },
      { p: [side * 0.072, 0.214, 0.244], rx: 0.031, ry: 0.031, weight: wFlew2, shapeFn: flewShape },
      { p: [side * 0.074, 0.212, 0.218], rx: 0.026, ry: 0.027, weight: wFlew3, shapeFn: flewShape },
      { p: [side * 0.068, 0.226, 0.194], rx: 0.018, ry: 0.019, weight: wFlew4, shapeFn: flewShape },
    ];
    parts.push(
      buildCurvedTube(
        flewStations,
        8,
        (rIdx, sIdx, fc) => {
          const [cx, cy, cz] = fc;
          // Soft dark lip border along inner-front edge
          if (cz > 0.262 && Math.abs(cx) < 0.054 && cy > 0.210) return cMuzzle;
          // Soft cream/white lower cushion edge
          if (cy < 0.196 && cz > 0.226) return cWhite;
          if (isPied && side === 1 && cy > 0.224) return cBrindle;
          return cCoat;
        },
        true,
        true
      )
    );
  }

  // =========================================================================
  // 7. CHEERFUL UNDERSHOT CHIBI LOWER JAW, TINY LOWER TEETH & PINK TONGUE
  // =========================================================================
  const wJaw = normWeights([[BI.Jaw, 1]]);
  {
    const jawN = 8;
    const jawShape = (a, dx, dy) => {
      const s = Math.sin(a);
      return [dx, s > 0 ? dy * 0.76 : dy * 1.10, 0];
    };
    const jawDefs = [
      [0.216, 0.200, 0.056, 0.019], // jaw hinge tucked under cheeks
      [0.208, 0.234, 0.054, 0.020], // mid jaw body
      [0.206, 0.264, 0.047, 0.018], // broad cute undershot chin
      [0.209, 0.281, 0.033, 0.013], // soft rounded chin front
    ];
    const jawRings = jawDefs.map(([cy, z, rx, ry]) => {
      const r = makeZRing(0, cy, z, rx, ry, jawN, jawShape);
      r.weight = wJaw;
      return r;
    });
    jawRings[jawRings.length - 1].center = [0, 0.209, 0.285];
    parts.push(
      buildLoft(
        jawRings,
        (rIdx, sIdx, fc) => {
          const [, cy, cz] = fc;
          if (cy > 0.212 && cz < 0.262) return cMouthDark;
          if (cz > 0.260 && cy > 0.208) return cMuzzle;
          return cWhite;
        },
        true,
        true
      )
    );
  }

  // Two cute tiny blunt lower canines peeking cheerfully over the underbite
  for (const side of [1, -1]) {
    const tooth = new THREE.CylinderGeometry(0.0032, 0.0046, 0.0095, 5);
    tooth.rotateX(0.14);
    tooth.rotateZ(-side * 0.14);
    tooth.translate(side * 0.025, 0.222, 0.278);
    parts.push(skinGeometry(tooth, cTooth, wJaw));
  }

  // Cute softly curved pink tongue peeking out cheerfully
  parts.push(
    buildCurvedTube(
      [
        { p: [0.000, 0.220, 0.254], rx: 0.015, ry: 0.0060, weight: wJaw },
        { p: [0.001, 0.218, 0.272], rx: 0.017, ry: 0.0066, weight: wJaw },
        { p: [0.002, 0.212, 0.288], rx: 0.015, ry: 0.0058, weight: wJaw },
        { p: [0.003, 0.205, 0.298], rx: 0.010, ry: 0.0042, weight: wJaw },
      ],
      6,
      () => cTongue,
      false,
      true
    )
  );

  // =========================================================================
  // 8. SOFT FOLDED "ROSE" EARS (PLUSH ROUNDED CURVED FLAPS)
  // =========================================================================
  for (const side of [1, -1]) {
    const earBone = side === 1 ? BI.LeftEar : BI.RightEar;
    const wEar0 = normWeights([[BI.Head, 0.60], [earBone, 0.40]]);
    const wEar1 = normWeights([[BI.Head, 0.20], [earBone, 0.80]]);
    const wEar2 = normWeights([[earBone, 1.0]]);
    const earOuterCol = isPied ? (side === 1 ? cBrindle : cCoat) : cCoat;

    const earStations = [
      { p: [side * 0.088, 0.328, 0.180], rx: 0.017, ry: 0.012, weight: wEar0, refUp: [0, 1, 0] },
      { p: [side * 0.110, 0.340, 0.178], rx: 0.021, ry: 0.011, weight: wEar1, refUp: [0, 1, 0] },
      { p: [side * 0.128, 0.335, 0.166], rx: 0.022, ry: 0.009, weight: wEar2, refUp: [0, 1, 0] },
      { p: [side * 0.134, 0.318, 0.151], rx: 0.018, ry: 0.008, weight: wEar2, refUp: [0, 1, 0] },
      { p: [side * 0.128, 0.302, 0.140], rx: 0.011, ry: 0.006, weight: wEar2, refUp: [0, 1, 0] },
    ];
    parts.push(
      buildCurvedTube(
        earStations,
        6,
        (rIdx, sIdx, fc) => {
          if (rIdx >= 1 && fc[1] < 0.334 && fc[2] > 0.148) return cInnerEar;
          return earOuterCol;
        },
        false,
        true
      )
    );
  }

  // =========================================================================
  // 9. CUTE PLUMP KINKED STUB TAIL
  // =========================================================================
  {
    const tailN = 6;
    const wTail0 = normWeights([[BI.Hips, 0.50], [BI.Tail, 0.50]]);
    const wTail1 = normWeights([[BI.Tail, 0.88], [BI.TailTip, 0.12]]);
    const wTail2 = normWeights([[BI.Tail, 0.42], [BI.TailTip, 0.58]]);
    const wTail3 = normWeights([[BI.Tail, 0.12], [BI.TailTip, 0.88]]);
    const wTail4 = normWeights([[BI.TailTip, 1]]);

    const tailDefs = [
      [0.014, 0.156, -0.246, 0.011, 0.011, wTail4], // cute rounded kinked tip
      [0.010, 0.165, -0.232, 0.018, 0.017, wTail3], // classic bulldog twist
      [0.004, 0.173, -0.216, 0.024, 0.022, wTail2],
      [0.000, 0.179, -0.199, 0.029, 0.027, wTail1],
      [0.000, 0.182, -0.180, 0.033, 0.030, wTail0], // cozy root tucked into rump
    ];
    const tailRings = tailDefs.map(([cx, cy, z, rx, ry, w]) => {
      const r = makeZRing(cx, cy, z, rx, ry, tailN);
      r.weight = w;
      return r;
    });
    tailRings[0].center = [0.015, 0.155, -0.251];
    parts.push(buildLoft(tailRings, () => (isPied ? cBrindle : cCoat), true, true));
  }

  // =========================================================================
  // 10. SHORTER CHUBBY STURDY FORELEGS & CUTE ROUNDED PAWS
  // =========================================================================
  const legN = 9;

  // Helper: cute plump pillowy stub toes nestled into the rounded paw (5-sided, 2 rings + soft dome = 15 tris each)
  function addCuteRoundedToes(pawX, toeSpread, toeZBase, toeLen, toeW, toeH, footBone) {
    const wFoot = normWeights([[footBone, 1]]);
    for (const idx of [-1, 0, 1]) {
      const tx = pawX + idx * toeSpread;
      const tz0 = toeZBase - Math.abs(idx) * 0.005;
      const tz1 = tz0 + toeLen * 0.80;
      const tzTip = tz0 + toeLen;
      const r0 = makeZRing(tx, toeH * 0.56, tz0, toeW, toeH * 0.56, 5);
      const r1 = makeZRing(tx, toeH * 0.48, tz1, toeW * 0.82, toeH * 0.46, 5);
      r1.center = [tx, toeH * 0.42, tzTip]; // gentle pillowy rounded toe front
      r0.weight = wFoot;
      r1.weight = wFoot;
      parts.push(buildLoft([r0, r1], () => cWhite, false, true));
    }
  }

  for (const side of [1, -1]) {
    const upB = side === 1 ? BI.LeftFrontUpLeg : BI.RightFrontUpLeg;
    const elB = side === 1 ? BI.LeftFrontElbow : BI.RightFrontElbow;
    const lgB = side === 1 ? BI.LeftFrontLeg : BI.RightFrontLeg;
    const ftB = side === 1 ? BI.LeftFrontFoot : BI.RightFrontFoot;

    const frontDefs = [
      // [cx, y, cz, rx, rz, weight]
      [side * 0.082, 0.246, 0.068, 0.026, 0.036, normWeights([[BI.Chest, 0.92], [upB, 0.08]])], // tucked smoothly into torso
      [side * 0.118, 0.214, 0.072, 0.044, 0.050, normWeights([[BI.Chest, 0.54], [upB, 0.46]])], // plush rounded shoulder
      [side * 0.138, 0.172, 0.074, 0.046, 0.048, normWeights([[upB, 0.88], [elB, 0.12]])],      // chubby upper arm
      [side * 0.144, 0.128, 0.073, 0.041, 0.042, normWeights([[upB, 0.40], [elB, 0.60]])],      // gentle bowed elbow
      [side * 0.138, 0.090, 0.080, 0.037, 0.039, normWeights([[elB, 0.82], [lgB, 0.18]])],      // chubby sturdy forearm
      [side * 0.131, 0.052, 0.086, 0.032, 0.034, normWeights([[elB, 0.28], [lgB, 0.72]])],      // soft plump wrist
      [side * 0.130, 0.026, 0.096, 0.038, 0.043, normWeights([[lgB, 0.25], [ftB, 0.75]])],      // cute rounded paw top
      [side * 0.130, 0.000, 0.096, 0.036, 0.041, normWeights([[ftB, 1.0]])],                    // grounded flat sole y=0
    ];

    const frontRings = frontDefs.map(([cx, y, cz, rx, rz, w]) => {
      const r = makeYRing(cx, y, cz, rx, rz, legN);
      r.weight = w;
      return r;
    });

    parts.push(
      buildLoft(
        frontRings,
        (rIdx, sIdx, fc) => {
          if (fc[1] < 0.056) return cWhite;
          if (isPied) return cCoat;
          if ((isBrindle || hasBrindleOverride) && (rIdx === 1 || rIdx === 3 || rIdx === 4) && sIdx % 2 === 0) {
            return cBrindle;
          }
          return cCoat;
        },
        true,
        true
      )
    );

    // Cute soft pillowy front toe bumps
    addCuteRoundedToes(side * 0.130, 0.0175, 0.124, 0.017, 0.0125, 0.023, ftB);
  }

  // =========================================================================
  // 11. SHORTER CHUBBY ROUNDED HIND LEGS & SOFT ROUNDED PAWS
  // =========================================================================
  for (const side of [1, -1]) {
    const upB = side === 1 ? BI.LeftHindUpLeg : BI.RightHindUpLeg;
    const lgB = side === 1 ? BI.LeftHindLeg : BI.RightHindLeg;
    const hkB = side === 1 ? BI.LeftHindHock : BI.RightHindHock;
    const ftB = side === 1 ? BI.LeftHindFoot : BI.RightHindFoot;

    const hindDefs = [
      // [cx, y, cz, rx, rz, weight]
      [side * 0.062, 0.234, -0.128, 0.026, 0.036, normWeights([[BI.Hips, 0.92], [upB, 0.08]])], // tucked smoothly into rump
      [side * 0.095, 0.204, -0.127, 0.043, 0.054, normWeights([[BI.Hips, 0.54], [upB, 0.46]])], // plump rounded haunch
      [side * 0.108, 0.160, -0.123, 0.044, 0.051, normWeights([[upB, 0.88], [lgB, 0.12]])],      // chubby soft thigh
      [side * 0.110, 0.116, -0.114, 0.036, 0.040, normWeights([[upB, 0.40], [lgB, 0.60]])],      // gentle rounded stifle
      [side * 0.109, 0.084, -0.131, 0.031, 0.034, normWeights([[lgB, 0.82], [hkB, 0.18]])],      // soft chubby gaskin
      [side * 0.108, 0.052, -0.142, 0.028, 0.031, normWeights([[lgB, 0.28], [hkB, 0.72]])],      // gentle soft hock curve
      [side * 0.108, 0.024, -0.128, 0.035, 0.040, normWeights([[hkB, 0.28], [ftB, 0.72]])],      // cute rounded hind paw
      [side * 0.108, 0.000, -0.128, 0.033, 0.038, normWeights([[ftB, 1.0]])],                    // grounded flat sole y=0
    ];

    const hindRings = hindDefs.map(([cx, y, cz, rx, rz, w]) => {
      const r = makeYRing(cx, y, cz, rx, rz, legN);
      r.weight = w;
      return r;
    });

    parts.push(
      buildLoft(
        hindRings,
        (rIdx, sIdx, fc) => {
          if (fc[1] < 0.052) return cWhite;
          if (isPied) return cCoat;
          if ((isBrindle || hasBrindleOverride) && (rIdx === 1 || rIdx === 2 || rIdx === 4) && sIdx % 2 === 0) {
            return cBrindle;
          }
          return cCoat;
        },
        true,
        true
      )
    );

    // Cute soft pillowy hind toe bumps
    addCuteRoundedToes(side * 0.108, 0.0155, -0.102, 0.016, 0.0115, 0.021, ftB);
  }

  // =========================================================================
  // 12. MERGE INTO ONE SINGLE SKINNED MESH & NORMALIZE minY === 0
  // =========================================================================
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  merged.computeBoundingBox();
  const minY = merged.boundingBox.min.y;
  if (Math.abs(minY) > 1e-7) {
    merged.translate(0, -minY, 0);
  }
  const yShift = -minY;

  // =========================================================================
  // 13. BUILD SKELETON (EXACT 26 BONES, ZERO REST ROTATION ON EVERY BONE)
  // =========================================================================
  const worldPos = {
    Hips:            [ 0.000, 0.194 + yShift, -0.128],
    Spine:           [ 0.000, 0.200 + yShift, -0.044],
    Chest:           [ 0.000, 0.194 + yShift,  0.068],
    Neck:            [ 0.000, 0.242 + yShift,  0.128],
    Head:            [ 0.000, 0.270 + yShift,  0.172],
    Jaw:             [ 0.000, 0.218 + yShift,  0.212],
    LeftEar:         [ 0.098, 0.338 + yShift,  0.178],
    RightEar:        [-0.098, 0.338 + yShift,  0.178],
    Tail:            [ 0.000, 0.180 + yShift, -0.192],
    TailTip:         [ 0.007, 0.168 + yShift, -0.224],

    LeftFrontUpLeg:  [ 0.138, 0.184 + yShift,  0.072],
    LeftFrontElbow:  [ 0.148, 0.126 + yShift,  0.072],
    LeftFrontLeg:    [ 0.132, 0.052 + yShift,  0.086],
    LeftFrontFoot:   [ 0.130, 0.024 + yShift,  0.096],

    RightFrontUpLeg: [-0.138, 0.184 + yShift,  0.072],
    RightFrontElbow: [-0.148, 0.126 + yShift,  0.072],
    RightFrontLeg:   [-0.132, 0.052 + yShift,  0.086],
    RightFrontFoot:  [-0.130, 0.024 + yShift,  0.096],

    LeftHindUpLeg:   [ 0.106, 0.178 + yShift, -0.126],
    LeftHindLeg:     [ 0.112, 0.116 + yShift, -0.114],
    LeftHindHock:    [ 0.108, 0.052 + yShift, -0.144],
    LeftHindFoot:    [ 0.108, 0.022 + yShift, -0.128],

    RightHindUpLeg:  [-0.106, 0.178 + yShift, -0.126],
    RightHindLeg:    [-0.112, 0.116 + yShift, -0.114],
    RightHindHock:   [-0.108, 0.052 + yShift, -0.144],
    RightHindFoot:   [-0.108, 0.022 + yShift, -0.128],
  };

  const parentMap = {
    Hips: null,
    Spine: 'Hips',
    Chest: 'Spine',
    Neck: 'Chest',
    Head: 'Neck',
    Jaw: 'Head',
    LeftEar: 'Head',
    RightEar: 'Head',
    Tail: 'Hips',
    TailTip: 'Tail',

    LeftFrontUpLeg: 'Chest',
    LeftFrontElbow: 'LeftFrontUpLeg',
    LeftFrontLeg: 'LeftFrontElbow',
    LeftFrontFoot: 'LeftFrontLeg',

    RightFrontUpLeg: 'Chest',
    RightFrontElbow: 'RightFrontUpLeg',
    RightFrontLeg: 'RightFrontElbow',
    RightFrontFoot: 'RightFrontLeg',

    LeftHindUpLeg: 'Hips',
    LeftHindLeg: 'LeftHindUpLeg',
    LeftHindHock: 'LeftHindLeg',
    LeftHindFoot: 'LeftHindHock',

    RightHindUpLeg: 'Hips',
    RightHindLeg: 'RightHindUpLeg',
    RightHindHock: 'RightHindLeg',
    RightHindFoot: 'RightHindHock',
  };

  const boneMap = {};
  const bones = BONE_NAMES.map((name) => {
    const b = new THREE.Bone();
    b.name = name;
    boneMap[name] = b;
    return b;
  });

  for (const name of BONE_NAMES) {
    const b = boneMap[name];
    const pName = parentMap[name];
    const wp = worldPos[name];
    if (pName) {
      const pp = worldPos[pName];
      b.position.set(wp[0] - pp[0], wp[1] - pp[1], wp[2] - pp[2]);
      boneMap[pName].add(b);
    } else {
      b.position.set(wp[0], wp[1], wp[2]);
    }
    b.rotation.set(0, 0, 0);
  }

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const mesh = new THREE.SkinnedMesh(merged, material);
  mesh.name = 'BulldogMesh';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const skeleton = new THREE.Skeleton(bones);
  mesh.add(boneMap.Hips);
  mesh.updateMatrixWorld(true);
  mesh.bind(skeleton);

  const root = new THREE.Group();
  root.name = 'Bulldog';
  root.add(mesh);

  return root;
}

export default createAsset;
