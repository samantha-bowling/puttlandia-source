import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const COLORWAYS = {
  meadow: {
    shell: '#7c6a4e',
    scute: '#a08a5c',
    groove: '#4a3d2d',
    plastron: '#e1cf9e',
    skin: '#8f9a6a',
    skinDark: '#6b7550',
    eye: '#211f1d',
  },
  sunny: {
    shell: '#a0742e',
    scute: '#e1af0f',
    groove: '#574836',
    plastron: '#f3e2b0',
    skin: '#b5a77a',
    skinDark: '#8c7e56',
    eye: '#211f1d',
  },
  slate: {
    shell: '#4f5650',
    scute: '#7d857c',
    groove: '#33312f',
    plastron: '#d9d3c7',
    skin: '#9a9b8a',
    skinDark: '#737466',
    eye: '#211f1d',
  },
  jetset: {
    shell: '#2a3f8f',
    scute: '#5a72c0',
    groove: '#211f1d',
    plastron: '#e8e4de',
    skin: '#a6a58c',
    skinDark: '#7d7c66',
    eye: '#211f1d',
  },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'meadow',
    options: ['meadow', 'sunny', 'slate', 'jetset'],
  },
  shell: { type: 'color', default: COLORWAYS.meadow.shell },
  scute: { type: 'color', default: COLORWAYS.meadow.scute },
  groove: { type: 'color', default: COLORWAYS.meadow.groove },
  plastron: { type: 'color', default: COLORWAYS.meadow.plastron },
  skin: { type: 'color', default: COLORWAYS.meadow.skin },
  skinDark: { type: 'color', default: COLORWAYS.meadow.skinDark },
  eye: { type: 'color', default: COLORWAYS.meadow.eye },
};

export const rig = {
  Head: { axis: 'y', range: [0, 30] },
  Neck: { axis: 'x', range: [0, 20] },
  NeckMid: { axis: 'x', range: [0, 20] },
  Tail: { axis: 'y', range: [0, 20] },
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

function resolvePalette(opts = {}) {
  const base = COLORWAYS[opts.colorway] || COLORWAYS.meadow;
  return {
    shell: opts.shell || base.shell,
    scute: opts.scute || base.scute,
    groove: opts.groove || base.groove,
    plastron: opts.plastron || base.plastron,
    skin: opts.skin || base.skin,
    skinDark: opts.skinDark || base.skinDark,
    eye: opts.eye || base.eye,
  };
}

function blendColor(hexA, hexB, t) {
  const c = new THREE.Color(hexA).lerp(new THREE.Color(hexB), t);
  return `#${c.getHexString()}`;
}

/**
 * Prepare a BufferGeometry for merging into the single SkinnedMesh:
 * non-indexed, no UVs, flat vertex colors, and per-vertex skin weights.
 */
function finalizePart(rawGeo, colorHex, weightFn) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');
  geo.computeVertexNormals();

  const pos = geo.getAttribute('position');
  const count = pos.count;
  const col = new THREE.Color(colorHex);
  const colors = new Float32Array(count * 3);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;

    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const pairs = weightFn(x, y, z);

    let sum = 0;
    const n = Math.min(4, pairs.length);
    for (let k = 0; k < n; k++) sum += pairs[k][1];
    if (sum <= 0) sum = 1;

    for (let k = 0; k < 4; k++) {
      if (k < n) {
        skinIndices[i * 4 + k] = pairs[k][0];
        skinWeights[i * 4 + k] = pairs[k][1] / sum;
      } else {
        skinIndices[i * 4 + k] = 0;
        skinWeights[i * 4 + k] = 0;
      }
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geo;
}

function rigidWeight(boneIdx) {
  return () => [[boneIdx, 1]];
}

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function buildTrianglesGeo(tris) {
  const arr = new Float32Array(tris.length * 9);
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    const o = i * 9;
    arr[o] = t[0]; arr[o + 1] = t[1]; arr[o + 2] = t[2];
    arr[o + 3] = t[3]; arr[o + 4] = t[4]; arr[o + 5] = t[5];
    arr[o + 6] = t[6]; arr[o + 7] = t[7]; arr[o + 8] = t[8];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * Build a multi-tiered pyramidal growth-ring hexagonal scute conforming to the carapace dome.
 * - Lower steeper bevel (base -> mid): `shell`
 * - Upper growth-ring bevel (mid -> top): `scute`
 * - Slightly lighter worn flat crown cap: `scuteCrown`
 */
function buildPyramidalScute({
  center,
  normal,
  tangent,
  sides = 6,
  rx = 0.062,
  rz = 0.056,
  height = 0.017,
  midScale = 0.77,
  midHeightFrac = 0.52,
  topScale = 0.46,
  sink = 0.020,
  rotOffset = 0,
}) {
  const n = normal.clone().normalize();
  const t = tangent.clone().sub(n.clone().multiplyScalar(tangent.dot(n))).normalize();
  const b = new THREE.Vector3().crossVectors(n, t).normalize();

  const botPts = [];
  const midPts = [];
  const topPts = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const dir = new THREE.Vector3()
      .addScaledVector(t, ca * rx)
      .addScaledVector(b, sa * rz);

    // Pull outer vertices inward along -n so large scutes wrap the dome without lifting
    botPts.push(center.clone().add(dir).addScaledVector(n, -sink));
    midPts.push(center.clone().addScaledVector(dir, midScale).addScaledVector(n, height * midHeightFrac - sink * 0.16));
    topPts.push(center.clone().addScaledVector(dir, topScale).addScaledVector(n, height));
  }

  const lowerTris = [];
  const upperTris = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const b0 = botPts[i];
    const b1 = botPts[j];
    const m0 = midPts[i];
    const m1 = midPts[j];
    const t0 = topPts[i];
    const t1 = topPts[j];

    lowerTris.push([b0.x, b0.y, b0.z, b1.x, b1.y, b1.z, m1.x, m1.y, m1.z]);
    lowerTris.push([b0.x, b0.y, b0.z, m1.x, m1.y, m1.z, m0.x, m0.y, m0.z]);

    upperTris.push([m0.x, m0.y, m0.z, m1.x, m1.y, m1.z, t1.x, t1.y, t1.z]);
    upperTris.push([m0.x, m0.y, m0.z, t1.x, t1.y, t1.z, t0.x, t0.y, t0.z]);
  }

  // Flat 6-gon worn crown cap using 4 triangles (clean flat facet, saves 2 tris/scute)
  const crownTris = [];
  const c0 = topPts[0];
  for (let i = 1; i < sides - 1; i++) {
    const c1 = topPts[i];
    const c2 = topPts[i + 1];
    crownTris.push([c0.x, c0.y, c0.z, c1.x, c1.y, c1.z, c2.x, c2.y, c2.z]);
  }

  return {
    lowerGeo: buildTrianglesGeo(lowerTris),
    upperGeo: buildTrianglesGeo(upperTris),
    crownGeo: buildTrianglesGeo(crownTris),
  };
}

/**
 * Build a continuous scalloped marginal rim plate spanning azimuths [v0, v1].
 * Includes a gently arched nuchal opening over the neck (+z) and a flared
 * supracaudal skirt over the tail (-z).
 */
function buildMarginalPlate(v0, v1, shellCenter, domeRx, domeRz) {
  const vMid = 0.5 * (v0 + v1);
  const dv = (v1 - v0) * 0.035;
  const va = v0 + dv;
  const vb = v1 - dv;

  function rimPt(v, rScale, yOff) {
    const cv = Math.cos(v);
    const sv = Math.sin(v);
    const frontFactor = Math.max(0, sv);
    const rearFactor = Math.max(0, -sv);
    // Gently arched nuchal opening over the neck
    const frontArch = 0.024 * Math.pow(frontFactor, 2.2);
    // Flared supracaudal skirt over the tail
    const rearFlare = 1.0 + 0.08 * Math.pow(rearFactor, 2.4);
    const rearDrop = -0.007 * Math.pow(rearFactor, 2.4);
    // Subtle waist tuck on flanks so the shell reads organic, not circular
    const sideWidth = 1.0 + 0.02 * rearFactor;
    return new THREE.Vector3(
      shellCenter.x + domeRx * rScale * sideWidth * cv,
      shellCenter.y + yOff + frontArch + rearDrop,
      shellCenter.z + domeRz * rScale * rearFlare * sv
    );
  }

  const inA = rimPt(v0, 0.91, 0.044);
  const inM = rimPt(vMid, 0.92, 0.046);
  const inB = rimPt(v1, 0.91, 0.044);

  const outTopA = rimPt(va, 1.03, 0.012);
  const outTopM = rimPt(vMid, 1.10, 0.014);
  const outTopB = rimPt(vb, 1.03, 0.012);

  const outBotA = rimPt(va, 1.01, -0.003);
  const outBotM = rimPt(vMid, 1.07, -0.003);
  const outBotB = rimPt(vb, 1.01, -0.003);

  const inBotA = rimPt(v0, 0.86, 0.000);
  const inBotB = rimPt(v1, 0.86, 0.000);

  const topTris = [
    [inA.x, inA.y, inA.z, outTopM.x, outTopM.y, outTopM.z, outTopA.x, outTopA.y, outTopA.z],
    [inA.x, inA.y, inA.z, inM.x, inM.y, inM.z, outTopM.x, outTopM.y, outTopM.z],
    [inM.x, inM.y, inM.z, outTopB.x, outTopB.y, outTopB.z, outTopM.x, outTopM.y, outTopM.z],
    [inM.x, inM.y, inM.z, inB.x, inB.y, inB.z, outTopB.x, outTopB.y, outTopB.z],
  ];

  const sideTris = [
    [outTopA.x, outTopA.y, outTopA.z, outTopM.x, outTopM.y, outTopM.z, outBotM.x, outBotM.y, outBotM.z],
    [outTopA.x, outTopA.y, outTopA.z, outBotM.x, outBotM.y, outBotM.z, outBotA.x, outBotA.y, outBotA.z],
    [outTopM.x, outTopM.y, outTopM.z, outTopB.x, outTopB.y, outTopB.z, outBotB.x, outBotB.y, outBotB.z],
    [outTopM.x, outTopM.y, outTopM.z, outBotB.x, outBotB.y, outBotB.z, outBotM.x, outBotM.y, outBotM.z],
    [inA.x, inA.y, inA.z, outTopA.x, outTopA.y, outTopA.z, outBotA.x, outBotA.y, outBotA.z],
    [inA.x, inA.y, inA.z, outBotA.x, outBotA.y, outBotA.z, inBotA.x, inBotA.y, inBotA.z],
    [inB.x, inB.y, inB.z, outBotB.x, outBotB.y, outBotB.z, outTopB.x, outTopB.y, outTopB.z],
    [inB.x, inB.y, inB.z, inBotB.x, inBotB.y, inBotB.z, outBotB.x, outBotB.y, outBotB.z],
    [outBotA.x, outBotA.y, outBotA.z, outBotM.x, outBotM.y, outBotM.z, inBotA.x, inBotA.y, inBotA.z],
    [outBotM.x, outBotM.y, outBotM.z, outBotB.x, outBotB.y, outBotB.z, inBotB.x, inBotB.y, inBotB.z],
    [outBotM.x, outBotM.y, outBotM.z, inBotB.x, inBotB.y, inBotB.z, inBotA.x, inBotA.y, inBotA.z],
  ];

  return {
    topGeo: buildTrianglesGeo(topTris),
    sidesGeo: buildTrianglesGeo(sideTris),
  };
}

/**
 * Build a sculpted bevelled wedge (used for overlapping forelimb scale plates & blunt toenails).
 * Centered around origin; tapers from back (-z) / base (-y) toward front (+z) / tip.
 */
function buildBevelWedge(w, h, d, tipScaleX = 0.68, tipScaleY = 0.55) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const tw = hw * tipScaleX;
  const thTop = -hh + h * tipScaleY;

  // Back quad (z = -hd)
  const bbl = [-hw, -hh, -hd];
  const bbr = [hw, -hh, -hd];
  const btr = [hw * 0.88, hh, -hd];
  const btl = [-hw * 0.88, hh, -hd];

  // Front tapered tip quad (z = +hd)
  const fbl = [-tw, -hh, hd];
  const fbr = [tw, -hh, hd];
  const ftr = [tw * 0.82, thTop, hd];
  const ftl = [-tw * 0.82, thTop, hd];

  const quad = (a, b, c, e) => [
    [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]],
    [a[0], a[1], a[2], c[0], c[1], c[2], e[0], e[1], e[2]],
  ];

  const tris = [
    ...quad(btl, ftl, ftr, btr), // top sloped face
    ...quad(fbl, fbr, ftr, ftl), // front blunt tip
    ...quad(bbr, bbl, btl, btr), // back
    ...quad(bbl, fbl, ftl, btl), // left
    ...quad(fbr, bbr, btr, ftr), // right
    ...quad(bbl, bbr, fbr, fbl), // bottom
  ];
  return buildTrianglesGeo(tris);
}

function buildLoftedRings(rings, capStart = false, capEnd = false) {
  const tris = [];
  const segs = rings[0].length;

  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const a = r0[i];
      const b = r0[j];
      const c = r1[j];
      const d = r1[i];
      tris.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]);
      tris.push([a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z]);
    }
  }

  if (capStart) {
    const r0 = rings[0];
    const c = new THREE.Vector3();
    for (const p of r0) c.add(p);
    c.divideScalar(segs);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      tris.push([c.x, c.y, c.z, r0[j].x, r0[j].y, r0[j].z, r0[i].x, r0[i].y, r0[i].z]);
    }
  }

  if (capEnd) {
    const rN = rings[rings.length - 1];
    const c = new THREE.Vector3();
    for (const p of rN) c.add(p);
    c.divideScalar(segs);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      tris.push([c.x, c.y, c.z, rN[i].x, rN[i].y, rN[i].z, rN[j].x, rN[j].y, rN[j].z]);
    }
  }

  return buildTrianglesGeo(tris);
}

function makeRing(center, right, up, rx, ry, segs, phase = 0) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = phase + (i / segs) * Math.PI * 2;
    pts.push(
      center.clone()
        .addScaledVector(right, Math.cos(a) * rx)
        .addScaledVector(up, Math.sin(a) * ry)
    );
  }
  return pts;
}

export function createAsset(opts = {}) {
  const pal = resolvePalette(opts);
  const scuteCrown = blendColor(pal.scute, pal.plastron, 0.24);
  const chinTone = blendColor(pal.skin, pal.plastron, 0.28);

  // --- 1. Skeleton (18 exact bones, ALL zero rotation at rest) ---
  const boneMap = {};
  const bones = [];

  function addBone(name, parent, wx, wy, wz) {
    const b = new THREE.Bone();
    b.name = name;
    if (parent) {
      b.position.set(
        wx - parent.userData.wx,
        wy - parent.userData.wy,
        wz - parent.userData.wz
      );
      parent.add(b);
    } else {
      b.position.set(wx, wy, wz);
    }
    b.userData.wx = wx;
    b.userData.wy = wy;
    b.userData.wz = wz;
    boneMap[name] = bones.length;
    bones.push(b);
    return b;
  }

  // Body core (plump, compact chibi tortoise proportions)
  const hips = addBone('Hips', null, 0, 0.078, -0.044);
  const spine = addBone('Spine', hips, 0, 0.104, -0.018);

  // Soft wrinkled neck seated deeply beneath the arched nuchal carapace opening
  // Positioned so the larger chibi head stays below 0.62 * maxY and tucks cleanly under rim in sleep
  const neck = addBone('Neck', spine, 0, 0.088, 0.098);
  const neckMid = addBone('NeckMid', neck, 0, 0.094, 0.120);
  const head = addBone('Head', neckMid, 0, 0.101, 0.142);

  // Cute tapered tortoise tail beneath the flared supracaudal skirt
  const tail = addBone('Tail', hips, 0, 0.072, -0.154);

  // Four shorter, chubbier cute elephantine legs
  const legSpecs = [
    {
      side: 'Left', sign: 1, end: 'Front', parent: spine,
      ux: 0.088, uy: 0.076, uz: 0.056,
      kx: 0.102, ky: 0.045, kz: 0.064,
      fx: 0.098, fy: 0.018, fz: 0.069,
    },
    {
      side: 'Right', sign: -1, end: 'Front', parent: spine,
      ux: -0.088, uy: 0.076, uz: 0.056,
      kx: -0.102, ky: 0.045, kz: 0.064,
      fx: -0.098, fy: 0.018, fz: 0.069,
    },
    {
      side: 'Left', sign: 1, end: 'Hind', parent: hips,
      ux: 0.088, uy: 0.074, uz: -0.090,
      kx: 0.099, ky: 0.043, kz: -0.099,
      fx: 0.096, fy: 0.018, fz: -0.091,
    },
    {
      side: 'Right', sign: -1, end: 'Hind', parent: hips,
      ux: -0.088, uy: 0.074, uz: -0.090,
      kx: -0.099, ky: 0.043, kz: -0.099,
      fx: -0.096, fy: 0.018, fz: -0.091,
    },
  ];

  for (const l of legSpecs) {
    const up = addBone(`${l.side}${l.end}UpLeg`, l.parent, l.ux, l.uy, l.uz);
    const mid = addBone(`${l.side}${l.end}Leg`, up, l.kx, l.ky, l.kz);
    addBone(`${l.side}${l.end}Foot`, mid, l.fx, l.fy, l.fz);
  }

  const I = boneMap;
  const parts = [];

  // --- 2. Compact Plump High-Domed Carapace (100% strictly weighted to Spine!) ---
  const shellCenter = new THREE.Vector3(0, 0.078, -0.022);
  const domeRx = 0.136;
  const domeRy = 0.145;
  const domeRz = 0.144;

  function domePointAndNormal(u, v) {
    const su = Math.sin(u);
    const cu = Math.cos(u);
    const cv = Math.cos(v);
    const sv = Math.sin(v);

    const frontFactor = Math.max(0, sv);
    const rearFactor = Math.max(0, -sv);

    // Gently arched nuchal opening over the neck
    const frontArch = 0.024 * Math.pow(frontFactor, 2.2) * Math.pow(su, 2.5);
    // Plump high dome + flared supracaudal skirt over the tail
    const rearHeightBoost = 0.011 * rearFactor * su * cu;
    const rearWidthBoost = 1.0 + 0.04 * rearFactor * su;
    const rearLengthFlare = 1.0 + 0.06 * Math.pow(rearFactor, 2.0) * Math.pow(su, 2.0);
    const rearDrop = -0.006 * Math.pow(rearFactor, 2.4) * Math.pow(su, 3.0);

    const x = shellCenter.x + domeRx * rearWidthBoost * su * cv;
    const y = shellCenter.y + domeRy * cu + frontArch + rearHeightBoost + rearDrop;
    const z = shellCenter.z + domeRz * rearLengthFlare * su * sv;

    const n = new THREE.Vector3(
      (su * cv) / domeRx,
      cu / domeRy,
      (su * sv) / domeRz
    ).normalize();

    return { pos: new THREE.Vector3(x, y, z), normal: n };
  }

  // 2a. Inner dark groove dome (peeks through as crisp narrow seam channels between scutes)
  {
    const segs = 12;
    const rings = [];
    const us = [Math.PI * 0.50, Math.PI * 0.39, Math.PI * 0.27, Math.PI * 0.15, Math.PI * 0.05];
    for (let r = 0; r < us.length; r++) {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const v = -(i / segs) * Math.PI * 2;
        ring.push(domePointAndNormal(us[r], v).pos);
      }
      rings.push(ring);
    }
    const domeGeo = buildLoftedRings(rings, true, true);
    parts.push(finalizePart(domeGeo, pal.groove, rigidWeight(I.Spine)));
  }

  // 2b. Multi-tiered Pyramidal Growth-Ring Scutes (tightly tessellated across plump dome)
  const centralScutes = [
    { u: 0.62, v: Math.PI * 0.5, rx: 0.072, rz: 0.062, h: 0.016 },  // front vertebral
    { u: 0.04, v: -Math.PI * 0.5, rx: 0.082, rz: 0.068, h: 0.020 }, // plump crown hero scute
    { u: 0.64, v: -Math.PI * 0.5, rx: 0.075, rz: 0.064, h: 0.017 }, // rear vertebral
    { u: 1.14, v: -Math.PI * 0.5, rx: 0.054, rz: 0.044, h: 0.013 }, // lower rear supracaudal scute
  ];

  for (const s of centralScutes) {
    const { pos, normal } = domePointAndNormal(s.u, s.v);
    const { lowerGeo, upperGeo, crownGeo } = buildPyramidalScute({
      center: pos,
      normal,
      tangent: new THREE.Vector3(1, 0, 0),
      sides: 6,
      rx: s.rx,
      rz: s.rz,
      height: s.h,
      midScale: 0.78,
      midHeightFrac: 0.54,
      topScale: 0.48,
      sink: 0.024,
      rotOffset: 0,
    });
    parts.push(finalizePart(lowerGeo, pal.shell, rigidWeight(I.Spine)));
    parts.push(finalizePart(upperGeo, pal.scute, rigidWeight(I.Spine)));
    parts.push(finalizePart(crownGeo, scuteCrown, rigidWeight(I.Spine)));
  }

  // Costal (flank) scutes: 4 large tightly-tessellated pyramidal plates per side
  const flankAngles = [
    { u: 0.96, v: 0.98, rx: 0.075, rz: 0.070, h: 0.015 },  // front-flank
    { u: 0.85, v: 0.31, rx: 0.074, rz: 0.070, h: 0.017 },  // mid-front-flank
    { u: 0.85, v: -0.33, rx: 0.074, rz: 0.070, h: 0.017 }, // mid-rear-flank
    { u: 0.96, v: -0.95, rx: 0.072, rz: 0.068, h: 0.015 }, // rear-flank
  ];

  for (const sideSign of [1, -1]) {
    for (const f of flankAngles) {
      const v = sideSign === 1 ? f.v : Math.PI - f.v;
      const { pos, normal } = domePointAndNormal(f.u, v);
      const tangent = new THREE.Vector3(-Math.sin(v), 0, Math.cos(v)).normalize();
      const { lowerGeo, upperGeo, crownGeo } = buildPyramidalScute({
        center: pos,
        normal,
        tangent,
        sides: 6,
        rx: f.rx,
        rz: f.rz,
        height: f.h,
        midScale: 0.77,
        midHeightFrac: 0.52,
        topScale: 0.46,
        sink: 0.022,
        rotOffset: 0,
      });
      parts.push(finalizePart(lowerGeo, pal.shell, rigidWeight(I.Spine)));
      parts.push(finalizePart(upperGeo, pal.scute, rigidWeight(I.Spine)));
      parts.push(finalizePart(crownGeo, scuteCrown, rigidWeight(I.Spine)));
    }
  }

  // 2c. Continuous Scalloped Marginal Rim (12 plates: arched nuchal front + flared supracaudal rear)
  {
    const rimCount = 12;
    const step = (Math.PI * 2) / rimCount;
    for (let i = 0; i < rimCount; i++) {
      const v0 = i * step;
      const v1 = (i + 1) * step;
      const { topGeo, sidesGeo } = buildMarginalPlate(v0, v1, shellCenter, domeRx, domeRz);
      parts.push(finalizePart(topGeo, pal.scute, rigidWeight(I.Spine)));
      parts.push(finalizePart(sidesGeo, pal.shell, rigidWeight(I.Spine)));
    }
  }

  // 2d. Sculpted Shell Bridge (left & right bony flanks joining carapace rim down to plastron)
  for (const sideSign of [1, -1]) {
    const zStations = [0.020, -0.022, -0.064];
    const bridgeRings = zStations.map((z, idx) => {
      const bulge = idx === 1 ? 0.008 : 0.0;
      const xOuter = sideSign * (0.124 + bulge);
      const xLower = sideSign * (0.102 + bulge * 0.5);
      const xInner = sideSign * 0.084;
      // Ordered so (b - a) x (c - a) with +z -> -z gives outward normals on both sides
      const pts = [
        new THREE.Vector3(xOuter, 0.080, z),
        new THREE.Vector3(xLower, 0.058, z),
        new THREE.Vector3(xInner, 0.050, z),
        new THREE.Vector3(xInner, 0.080, z),
      ];
      return sideSign === 1 ? pts : pts.reverse();
    });
    const bridgeGeo = buildLoftedRings(bridgeRings, true, true);
    parts.push(finalizePart(bridgeGeo, pal.shell, rigidWeight(I.Spine)));
  }

  // 2e. Sculpted Plastron (underside plate with leg pockets, rests cleanly at y=0.050 so sleep bodyY=-0.05 touches ground)
  {
    const segs = 12;
    const pRings = [];
    const levels = [
      { y: 0.050, s: 0.74 }, // flat underside resting at y=0.050
      { y: 0.063, s: 0.87 }, // lower beveled rim
      { y: 0.078, s: 0.91 }, // upper rim tucking neatly under marginal rim
    ];
    for (const lv of levels) {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const v = -(i / segs) * Math.PI * 2;
        const cv = Math.cos(v);
        const sv = Math.sin(v);
        const diag = Math.abs(Math.sin(2 * v));
        const frontTrim = sv > 0.70 ? 0.90 : 1.0;
        const rearNotch = sv < -0.75 ? 0.88 : 1.0;
        const cutout = (1 - 0.16 * diag * diag) * frontTrim * rearNotch;
        const x = shellCenter.x + domeRx * lv.s * cutout * cv;
        const z = shellCenter.z + domeRz * lv.s * cutout * sv;
        ring.push(new THREE.Vector3(x, lv.y, z));
      }
      pRings.push(ring);
    }
    const plastronGeo = buildLoftedRings(pRings, true, true);
    parts.push(finalizePart(plastronGeo, pal.plastron, rigidWeight(I.Spine)));
  }

  // --- 3. Soft Plump Chibi Neck (solidly sealed from nuchal opening into head, zero spikes) ---
  function neckWeight(x, y, z) {
    const t = clamp01((z - 0.082) / (0.146 - 0.082));
    if (t < 0.28) {
      const u = t / 0.28;
      return [[I.Spine, 1 - u], [I.Neck, u]];
    }
    if (t < 0.68) {
      const u = (t - 0.28) / 0.40;
      return [[I.Neck, 1 - u], [I.NeckMid, u]];
    }
    const u = (t - 0.68) / 0.32;
    return [[I.NeckMid, 1 - u], [I.Head, u]];
  }

  {
    const segs = 10;
    const right = new THREE.Vector3(1, 0, 0);
    // Smooth, organic tortoise neck folds without sharp overhang spikes; overlaps deeply into head
    const stations = [
      { y: 0.084, z: 0.076, rx: 0.036, ry: 0.032 }, // anchored deeply inside nuchal opening
      { y: 0.086, z: 0.090, rx: 0.035, ry: 0.031 }, // soft fold 1
      { y: 0.088, z: 0.102, rx: 0.030, ry: 0.027 }, // gentle crease 1 (Neck pivot)
      { y: 0.092, z: 0.114, rx: 0.034, ry: 0.030 }, // soft fold 2
      { y: 0.095, z: 0.125, rx: 0.031, ry: 0.028 }, // gentle crease 2 (NeckMid pivot)
      { y: 0.100, z: 0.138, rx: 0.034, ry: 0.030 }, // collar smoothly widening into head
      { y: 0.104, z: 0.154, rx: 0.032, ry: 0.028 }, // deeply seated inside occiput (seals junction!)
    ];

    const builtRings = stations.map((st, idx) => {
      const prev = stations[Math.max(0, idx - 1)];
      const next = stations[Math.min(stations.length - 1, idx + 1)];
      const fwd = new THREE.Vector3(0, next.y - prev.y, next.z - prev.z).normalize();
      const up = new THREE.Vector3().crossVectors(fwd, right).normalize();
      const pts = [];
      for (let i = 0; i < segs; i++) {
        // Increasing angle in (right=+X, up=+Y) along +Z -> outward normals!
        const a = (Math.PI / segs) + (i / segs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        pts.push(
          new THREE.Vector3(0, st.y, st.z)
            .addScaledVector(right, ca * st.rx)
            .addScaledVector(up, sa * st.ry)
        );
      }
      return pts;
    });

    for (let i = 0; i < builtRings.length - 1; i++) {
      const bandGeo = buildLoftedRings(
        [builtRings[i], builtRings[i + 1]],
        i === 0,
        i === builtRings.length - 2
      );
      const isCrease = i === 1 || i === 3;
      parts.push(finalizePart(bandGeo, isCrease ? pal.skinDark : pal.skin, neckWeight));
    }
  }

  // --- 4. Adorable Chibi Rounded Low-Poly Tortoise Head (100% Head-weighted, maxY <= 0.144m < 0.62*maxY) ---
  {
    const segs = 10;
    // Larger, rounder, softer cute tortoise head with gentle cheeks & blunt rounded snout
    const headStations = [
      { z: 0.134, y: 0.103, rx: 0.030, ryTop: 0.026, ryBot: 0.024, cheek: 0.001 }, // sealed overlap into neck
      { z: 0.148, y: 0.106, rx: 0.041, ryTop: 0.035, ryBot: 0.028, cheek: 0.003 }, // plump rounded occiput
      { z: 0.165, y: 0.108, rx: 0.045, ryTop: 0.036, ryBot: 0.028, cheek: 0.005 }, // widest adorable chibi head
      { z: 0.181, y: 0.108, rx: 0.043, ryTop: 0.033, ryBot: 0.026, cheek: 0.004 }, // soft eye plane
      { z: 0.195, y: 0.106, rx: 0.034, ryTop: 0.025, ryBot: 0.022, cheek: 0.002 }, // rounded forehead / muzzle
      { z: 0.206, y: 0.104, rx: 0.023, ryTop: 0.017, ryBot: 0.016, cheek: 0.000 }, // cute blunt snout
      { z: 0.212, y: 0.103, rx: 0.011, ryTop: 0.009, ryBot: 0.009, cheek: 0.000 }, // soft rounded tip
    ];

    const headRings = headStations.map((st) => {
      const pts = [];
      for (let i = 0; i < segs; i++) {
        // CRITICAL: INCREASING angle in (+X, +Y) while z increases (+Z) ensures OUTWARD normals!
        const a = (Math.PI / segs) + (i / segs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);

        let rx = st.rx;
        const ry = sa >= 0 ? st.ryTop : st.ryBot;

        // Soft chubby cheek fullness on lower-outer sides
        if (sa < 0.15 && sa > -0.75) {
          rx += st.cheek * Math.abs(ca);
        }
        // Gently flatten underside of jaw/chin
        let yOff = sa * ry;
        if (sa < -0.65) {
          yOff *= 0.86;
        }

        pts.push(new THREE.Vector3(ca * rx, st.y + yOff, st.z));
      }
      return pts;
    });

    // Split upper/side head skin (pal.skin) and soft lower chin/jaw facets (chinTone) cleanly in one watertight loft!
    const skinTris = [];
    const chinTris = [];
    for (let r = 0; r < headRings.length - 1; r++) {
      const r0 = headRings[r];
      const r1 = headRings[r + 1];
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        const a = r0[i];
        const b = r0[j];
        const c = r1[j];
        const d = r1[i];
        // Lower 3 facets of the 10-gon ring (indices 6, 7, 8 -> angles around -90 deg) get warm chinTone
        const target = (i >= 6 && i <= 8) ? chinTris : skinTris;
        target.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]);
        target.push([a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z]);
      }
    }
    // Start cap (rear occiput, outward -Z)
    {
      const r0 = headRings[0];
      const c = new THREE.Vector3();
      for (const p of r0) c.add(p);
      c.divideScalar(segs);
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        skinTris.push([c.x, c.y, c.z, r0[j].x, r0[j].y, r0[j].z, r0[i].x, r0[i].y, r0[i].z]);
      }
    }
    // End cap (snout tip, outward +Z)
    {
      const rN = headRings[headRings.length - 1];
      const c = new THREE.Vector3();
      for (const p of rN) c.add(p);
      c.divideScalar(segs);
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        skinTris.push([c.x, c.y, c.z, rN[i].x, rN[i].y, rN[i].z, rN[j].x, rN[j].y, rN[j].z]);
      }
    }

    parts.push(finalizePart(buildTrianglesGeo(skinTris), pal.skin, rigidWeight(I.Head)));
    parts.push(finalizePart(buildTrianglesGeo(chinTris), chinTone, rigidWeight(I.Head)));

    // Big glossy dark chibi eyes + warm cream catchlights (no clunky eyelids or cheek boxes!)
    for (const side of [-1, 1]) {
      const ex = side * 0.0295;
      const ey = 0.1155;
      const ez = 0.1865;

      // Big expressive glossy dark eye nestled cleanly into the rounded chibi head
      const eyeGeo = new THREE.IcosahedronGeometry(0.0132, 0);
      eyeGeo.scale(0.84, 1.02, 0.94);
      eyeGeo.translate(ex, ey, ez);
      parts.push(finalizePart(eyeGeo, pal.eye, rigidWeight(I.Head)));

      // Crisp warm cream catchlight flush on upper-front eye facet (stays inside eye silhouette)
      const glintGeo = new THREE.OctahedronGeometry(0.0029, 0);
      glintGeo.translate(ex + side * 0.0038, ey + 0.0038, ez + 0.0076);
      parts.push(finalizePart(glintGeo, pal.plastron, rigidWeight(I.Head)));
    }

    // Gentle sweet smile sitting cleanly along the outer surface of the rounded chibi snout
    const smilePts = [
      { x: -0.0255, y: 0.1010, z: 0.1990 },
      { x: -0.0145, y: 0.0975, z: 0.2088 },
      { x: 0.0, y: 0.0965, z: 0.2130 },
      { x: 0.0145, y: 0.0975, z: 0.2088 },
      { x: 0.0255, y: 0.1010, z: 0.1990 },
    ];
    for (let i = 0; i < smilePts.length - 1; i++) {
      const a = new THREE.Vector3(smilePts[i].x, smilePts[i].y, smilePts[i].z);
      const b = new THREE.Vector3(smilePts[i + 1].x, smilePts[i + 1].y, smilePts[i + 1].z);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b) + 0.0014;
      const segGeo = new THREE.BoxGeometry(len, 0.0024, 0.0028);
      const dir = b.clone().sub(a).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      segGeo.applyQuaternion(quat);
      segGeo.translate(mid.x, mid.y, mid.z);
      parts.push(finalizePart(segGeo, pal.groove, rigidWeight(I.Head)));
    }

    // Two cute tiny flush nostrils on the rounded snout tip
    for (const side of [-1, 1]) {
      const nosGeo = new THREE.OctahedronGeometry(0.0022, 0);
      nosGeo.translate(side * 0.0070, 0.1072, 0.2116);
      parts.push(finalizePart(nosGeo, pal.groove, rigidWeight(I.Head)));
    }
  }

  // --- 5. Chubby Cute Elephantine Limbs with Sleek Forelimb Scales & 3 Blunt Toenail Nubs ---
  for (const l of legSpecs) {
    const upIdx = I[`${l.side}${l.end}UpLeg`];
    const legIdx = I[`${l.side}${l.end}Leg`];
    const footIdx = I[`${l.side}${l.end}Foot`];
    const isFront = l.end === 'Front';

    const legWeight = (x, y) => {
      if (y >= l.uy - 0.008) return [[upIdx, 1]];
      if (y >= l.ky) {
        const t = clamp01((l.uy - 0.008 - y) / (l.uy - 0.008 - l.ky));
        return [[upIdx, 1 - t], [legIdx, t]];
      }
      if (y >= l.fy) {
        const t = clamp01((l.ky - y) / (l.ky - l.fy));
        return [[legIdx, 1 - t], [footIdx, t]];
      }
      return [[footIdx, 1]];
    };

    const segs = 8;
    const right = new THREE.Vector3(1, 0, 0);
    const fwd = new THREE.Vector3(0, 0, 1);

    // Shorter, plumper, chubbier elephantine legs grounded cleanly at y = 0
    const legStations = isFront
      ? [
          { x: l.ux, y: l.uy + 0.008, z: l.uz, rx: 0.032, ry: 0.034 },
          { x: l.ux + l.sign * 0.009, y: l.uy - 0.012, z: l.uz + 0.004, rx: 0.035, ry: 0.037 },
          { x: l.kx + l.sign * 0.002, y: l.ky, z: l.kz + 0.002, rx: 0.033, ry: 0.035 },
          { x: l.fx + l.sign * 0.001, y: l.fy + 0.010, z: l.fz - 0.001, rx: 0.032, ry: 0.034 },
          { x: l.fx, y: l.fy - 0.005, z: l.fz + 0.002, rx: 0.036, ry: 0.038 },
          { x: l.fx, y: 0.000, z: l.fz + 0.003, rx: 0.038, ry: 0.040 },
        ]
      : [
          { x: l.ux, y: l.uy + 0.008, z: l.uz, rx: 0.032, ry: 0.035 },
          { x: l.ux + l.sign * 0.007, y: l.uy - 0.012, z: l.uz - 0.004, rx: 0.034, ry: 0.037 },
          { x: l.kx + l.sign * 0.002, y: l.ky, z: l.kz, rx: 0.032, ry: 0.034 },
          { x: l.fx + l.sign * 0.001, y: l.fy + 0.010, z: l.fz - 0.002, rx: 0.031, ry: 0.033 },
          { x: l.fx, y: l.fy - 0.005, z: l.fz + 0.001, rx: 0.035, ry: 0.037 },
          { x: l.fx, y: 0.000, z: l.fz + 0.002, rx: 0.037, ry: 0.039 },
        ];

    const legRings = [];
    for (let s = legStations.length - 1; s >= 0; s--) {
      const st = legStations[s];
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = -(i / segs) * Math.PI * 2 + Math.PI / segs;
        ring.push(
          new THREE.Vector3(st.x, st.y, st.z)
            .addScaledVector(right, Math.cos(a) * st.rx)
            .addScaledVector(fwd, Math.sin(a) * st.ry)
        );
      }
      legRings.push(ring);
    }

    for (let i = 0; i < legRings.length - 1; i++) {
      const segGeo = buildLoftedRings(
        [legRings[i], legRings[i + 1]],
        i === 0,
        i === legRings.length - 2
      );
      const col = i >= 3 ? pal.skinDark : pal.skin;
      parts.push(finalizePart(segGeo, col, legWeight));
    }

    // 3 cute blunt sculpted tortoise toenail nubs per foot
    const toeAngles = [-0.46, 0, 0.46];
    for (const ta of toeAngles) {
      const tx = l.fx + Math.sin(ta) * 0.035 + l.sign * 0.002;
      const tz = l.fz + 0.003 + Math.cos(ta) * 0.038;
      const nubGeo = buildBevelWedge(0.0135, 0.0115, 0.0145, 0.66, 0.50);
      nubGeo.rotateY(ta);
      nubGeo.translate(tx, 0.0062, tz);
      parts.push(finalizePart(nubGeo, pal.plastron, rigidWeight(footIdx)));
    }
  }

  // --- 6. Cute Tapered Tortoise Tail (tucked cleanly beneath flared supracaudal skirt) ---
  {
    const tailWeight = (x, y, z) => {
      const t = clamp01((-0.144 - z) / (-0.144 - (-0.208)));
      if (t < 0.25) {
        const u = t / 0.25;
        return [[I.Hips, 1 - u], [I.Tail, u]];
      }
      return [[I.Tail, 1]];
    };

    const segs = 6;
    const right = new THREE.Vector3(1, 0, 0);
    const tailStations = [
      { y: 0.074, z: -0.140, rx: 0.022, ry: 0.018 },
      { y: 0.071, z: -0.166, rx: 0.017, ry: 0.014 },
      { y: 0.067, z: -0.190, rx: 0.010, ry: 0.009 },
      { y: 0.064, z: -0.208, rx: 0.0025, ry: 0.0025 },
    ];

    const tailRings = [];
    for (let s = tailStations.length - 1; s >= 0; s--) {
      const st = tailStations[s];
      const up = new THREE.Vector3(0, 1, 0);
      tailRings.push(makeRing(new THREE.Vector3(0, st.y, st.z), right, up, st.rx, st.ry, segs));
    }

    for (let i = 0; i < tailRings.length - 1; i++) {
      const tGeo = buildLoftedRings([tailRings[i], tailRings[i + 1]], i === 0, i === tailRings.length - 2);
      parts.push(finalizePart(tGeo, i === 0 ? pal.skinDark : pal.skin, tailWeight));
    }
  }

  // --- 7. Merge into ONE SkinnedMesh & Bind Skeleton ---
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  merged.computeBoundingBox();
  const minY = merged.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) {
    merged.translate(0, -minY, 0);
    hips.position.y -= minY;
    merged.computeBoundingBox();
  }
  merged.computeBoundingSphere();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const skinnedMesh = new THREE.SkinnedMesh(merged, material);
  skinnedMesh.name = 'TortoiseMesh';
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.add(hips);

  const group = new THREE.Group();
  group.name = 'Tortoise';
  group.add(skinnedMesh);

  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.bind(skeleton);

  return group;
}

export default createAsset;
