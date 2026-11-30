import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  crown: { axis: 'x', range: [0, 12] },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'every-colour',
    options: ['every-colour', 'rush-hour', 'sun-faded'],
  },
  crown: { type: 'color', default: '#3f6fb5' },
  kerb: { type: 'color', default: '#efeadc' },
};

// The 5 Rain Umbrella colourways for cohesive pairing with loose umbrellas
const UMBRELLA_PALETTE = [
  { canopy: '#3f6fb5', canopyAlt: '#3f6fb5', ribs: '#33312f', handle: '#574836', caps: '#c9a24a' }, // 0: umbrella-blue
  { canopy: '#b63735', canopyAlt: '#b63735', ribs: '#33312f', handle: '#7c6a4e', caps: '#c9a24a' }, // 1: pillar-red
  { canopy: '#33312f', canopyAlt: '#33312f', ribs: '#211f1d', handle: '#7c6a4e', caps: '#c9a24a' }, // 2: city-black
  { canopy: '#e8a825', canopyAlt: '#e8a825', ribs: '#33312f', handle: '#574836', caps: '#e8e4de' }, // 3: cab-yellow
  { canopy: '#2a3f8f', canopyAlt: '#f9f5ec', ribs: '#33312f', handle: '#574836', caps: '#c9a24a' }, // 4: two-tone
];

const RUSH_HOUR_PALETTE = [
  { canopy: '#33312f', canopyAlt: '#33312f', ribs: '#211f1d', handle: '#7c6a4e', caps: '#c9a24a' }, // 0: city-black
  { canopy: '#2a3f8f', canopyAlt: '#2a3f8f', ribs: '#33312f', handle: '#574836', caps: '#c9a24a' }, // 1: navy
  { canopy: '#3f6fb5', canopyAlt: '#3f6fb5', ribs: '#33312f', handle: '#574836', caps: '#c9a24a' }, // 2: slate blue
  { canopy: '#2a3f8f', canopyAlt: '#f9f5ec', ribs: '#33312f', handle: '#574836', caps: '#c9a24a' }, // 3: two-tone
  { canopy: '#474441', canopyAlt: '#474441', ribs: '#211f1d', handle: '#7c6a4e', caps: '#c9a24a' }, // 4: charcoal
];

const COLORWAY_DEFAULTS = {
  'every-colour': { crown: '#3f6fb5', kerb: '#efeadc' },
  'rush-hour': { crown: '#b63735', kerb: '#efeadc' },
  'sun-faded': { crown: '#3f6fb5', kerb: '#efeadc' },
};

const FADE_TARGET = new THREE.Color('#e8e4de');

function maybeFade(hexColor, fadeAmount) {
  const c = new THREE.Color(hexColor);
  if (fadeAmount > 0) {
    c.lerp(FADE_TARGET, fadeAmount);
  }
  return c;
}

function shadeColor(colorOrHex, factor) {
  const c = colorOrHex instanceof THREE.Color ? colorOrHex.clone() : new THREE.Color(colorOrHex);
  c.multiplyScalar(factor);
  return c;
}

function paintGeometry(geometry, colorOrHex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const color = colorOrHex instanceof THREE.Color ? colorOrHex : new THREE.Color(colorOrHex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function pushTri(positions, a, b, c) {
  positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

function pushTriOriented(positions, a, b, c, refNormal) {
  const ab = new THREE.Vector3().subVectors(b, a);
  const ac = new THREE.Vector3().subVectors(c, a);
  const n = new THREE.Vector3().crossVectors(ab, ac);
  if (n.dot(refNormal) >= 0) {
    pushTri(positions, a, b, c);
  } else {
    pushTri(positions, a, c, b);
  }
}

function makeTriGeo(positions, colorOrHex) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return paintGeometry(geo, colorOrHex);
}

function makeRodBetween(p0, p1, rTop, rBot, sides, colorOrHex, openEnded = false) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 1e-5) return null;
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, sides, 1, openEnded);
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return paintGeometry(geo, colorOrHex);
}

/**
 * Transform an array of painted BufferGeometries by position + Euler rotation.
 */
function transformAndPush(localParts, pos, euler, targetParts) {
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion().setFromEuler(euler);
  mat.compose(pos, quat, new THREE.Vector3(1, 1, 1));
  for (const g of localParts) {
    g.applyMatrix4(mat);
    targetParts.push(g);
  }
}

/**
 * Compact plump furled closed umbrella for the mound & rising spears:
 * Local origin at bottom of furled cone; pointed brass ferrule extends to +y,
 * charming wooden J-crook handle extends to -y.
 * 38 tris each.
 */
function buildFurledMiniUmbrella(scheme, scale, fadeAmount, handleFlip = 1, fatness = 1.0) {
  const parts = [];
  const N = 6; // even so two-tone alternates cleanly
  const c0 = maybeFade(scheme.canopy, fadeAmount);
  const c1 = maybeFade(scheme.canopyAlt, fadeAmount);
  const len = 1.04 * scale;
  const rBot = 0.145 * scale * fatness;
  const rTop = 0.038 * scale * fatness;

  // 6-sided tapered furled cone (12 side tris + 4 bottom cap fan tris = 16 tris)
  const capVerts = [];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const col = i % 2 === 0 ? c0 : c1;
    const refOut = new THREE.Vector3(Math.cos(am), 0, Math.sin(am));
    const pos = [];

    const b0 = new THREE.Vector3(Math.cos(a0) * rBot, 0, Math.sin(a0) * rBot);
    const b1 = new THREE.Vector3(Math.cos(a1) * rBot, 0, Math.sin(a1) * rBot);
    const t0 = new THREE.Vector3(Math.cos(a0) * rTop, len, Math.sin(a0) * rTop);
    const t1 = new THREE.Vector3(Math.cos(a1) * rTop, len, Math.sin(a1) * rTop);
    capVerts.push(b0);

    pushTriOriented(pos, b0, b1, t1, refOut);
    pushTriOriented(pos, b0, t1, t0, refOut);
    parts.push(makeTriGeo(pos, col));
  }
  const capPos = [];
  for (let i = 1; i < N - 1; i++) {
    pushTriOriented(capPos, capVerts[0], capVerts[i], capVerts[i + 1], new THREE.Vector3(0, -1, 0));
  }
  parts.push(makeTriGeo(capPos, shadeColor(c0, 0.85)));

  // Pointed brass ferrule at +y (4-sided open cone = 4 tris)
  const ferrule = new THREE.ConeGeometry(0.032 * scale, 0.20 * scale, 4, 1, true);
  ferrule.translate(0, len + 0.10 * scale, 0);
  parts.push(paintGeometry(ferrule, scheme.caps));

  // Charming wooden J-crook handle at -y (3 connected 3-sided open segments = 18 tris)
  const rH = 0.032 * scale;
  const hx = handleFlip;
  const h0 = new THREE.Vector3(0, 0.03 * scale, 0);
  const h1 = new THREE.Vector3(0, -0.26 * scale, 0);
  const h2 = new THREE.Vector3(0.130 * scale * hx, -0.34 * scale, 0);
  const h3 = new THREE.Vector3(0.195 * scale * hx, -0.20 * scale, 0);
  const seg1 = makeRodBetween(h0, h1, rH, rH, 3, scheme.handle, true);
  const seg2 = makeRodBetween(h1, h2, rH, rH, 3, scheme.handle, true);
  const seg3 = makeRodBetween(h2, h3, rH * 0.88, rH, 3, scheme.handle, true);
  if (seg1) parts.push(seg1);
  if (seg2) parts.push(seg2);
  if (seg3) parts.push(seg3);

  return parts;
}

/**
 * Orient and place a furled umbrella proudly along the vector from pBase to pTip,
 * with local +x (J-crook curl direction) aligned outward/upward for maximum legibility.
 */
function placeFurledBetween(localParts, pBase, pTip, rollRad, targetParts) {
  const yAxis = new THREE.Vector3().subVectors(pTip, pBase).normalize();
  const upRef = Math.abs(yAxis.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3().crossVectors(upRef, yAxis).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
  const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  if (rollRad !== 0) {
    basis.multiply(new THREE.Matrix4().makeRotationY(rollRad));
  }
  const posMat = new THREE.Matrix4().makeTranslation(pBase.x, pBase.y, pBase.z);
  posMat.multiply(basis);
  for (const g of localParts) {
    g.applyMatrix4(posMat);
    targetParts.push(g);
  }
}

/**
 * Half-open rising umbrella with crisp 8-panel scalloped rim, brass apex collar & ferrule.
 * Local origin at shaft base (buried in mound).
 * ~82 tris each.
 */
function buildHalfOpenRisingUmbrella(scheme, shaftHeight, canopyRadius, fadeAmount) {
  const parts = [];
  const N = 8;
  const c0 = maybeFade(scheme.canopy, fadeAmount);
  const c1 = maybeFade(scheme.canopyAlt, fadeAmount);
  const apexY = shaftHeight;
  const rimY = shaftHeight - canopyRadius * 0.72;
  const midR = canopyRadius * 0.58;
  const midY = shaftHeight - canopyRadius * 0.22;
  const scallopR = canopyRadius * 0.912;
  const scallopY = rimY + canopyRadius * 0.072;
  const thickness = 0.020;

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const col = i % 2 === 0 ? c0 : c1;
    const inCol = shadeColor(col, 0.84);
    const midDir = new THREE.Vector3(Math.cos(am), 0, Math.sin(am));
    const refOut = new THREE.Vector3(midDir.x * 0.5, 1, midDir.z * 0.5).normalize();
    const refIn = refOut.clone().negate();

    const pApex = new THREE.Vector3(0, apexY, 0);
    const p1_0 = new THREE.Vector3(Math.cos(a0) * midR, midY, Math.sin(a0) * midR);
    const p1_1 = new THREE.Vector3(Math.cos(a1) * midR, midY, Math.sin(a1) * midR);
    const p2_0 = new THREE.Vector3(Math.cos(a0) * canopyRadius, rimY, Math.sin(a0) * canopyRadius);
    const p2_1 = new THREE.Vector3(Math.cos(a1) * canopyRadius, rimY, Math.sin(a1) * canopyRadius);
    const p2_m = new THREE.Vector3(Math.cos(am) * scallopR, scallopY, Math.sin(am) * scallopR);

    const qApex = new THREE.Vector3(0, apexY - thickness, 0);
    const q1_0 = p1_0.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q1_1 = p1_1.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_0 = p2_0.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_1 = p2_1.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_m = p2_m.clone().add(new THREE.Vector3(0, -thickness, 0));

    // Outer scalloped 2-band canopy (4 tris/panel = 32 tris)
    const outPos = [];
    pushTriOriented(outPos, pApex, p1_1, p1_0, refOut);
    pushTriOriented(outPos, p1_0, p2_m, p2_0, refOut);
    pushTriOriented(outPos, p1_0, p1_1, p2_m, refOut);
    pushTriOriented(outPos, p1_1, p2_1, p2_m, refOut);
    parts.push(makeTriGeo(outPos, col));

    // Inner canopy (4 tris/panel = 32 tris)
    const inPos = [];
    pushTriOriented(inPos, qApex, q1_0, q1_1, refIn);
    pushTriOriented(inPos, q1_0, q2_0, q2_m, refIn);
    pushTriOriented(inPos, q1_0, q2_m, q1_1, refIn);
    pushTriOriented(inPos, q1_1, q2_m, q2_1, refIn);
    parts.push(makeTriGeo(inPos, inCol));
  }

  // Shaft (4-sided open = 8 tris)
  const shaft = new THREE.CylinderGeometry(0.022, 0.022, apexY, 4, 1, true);
  shaft.translate(0, apexY * 0.5, 0);
  parts.push(paintGeometry(shaft, scheme.ribs));

  // Brass apex collar + pointed ferrule (6 + 4 = 10 tris)
  const collar = new THREE.CylinderGeometry(0.026, 0.038, 0.042, 4, 1, true);
  collar.translate(0, apexY + 0.018, 0);
  parts.push(paintGeometry(collar, scheme.caps));

  const ferrule = new THREE.ConeGeometry(0.024, 0.16, 4, 1, true);
  ferrule.translate(0, apexY + 0.11, 0);
  parts.push(paintGeometry(ferrule, scheme.caps));

  return parts;
}

/**
 * Inverted gag umbrella near the top of the mound:
 * Blown inside out into a lively scalloped tulip shape showing 8 crisp dark ribs.
 * ~132 tris.
 */
function buildInvertedGagUmbrella(scheme, shaftHeight, canopyRadius, fadeAmount) {
  const parts = [];
  const N = 8;
  const c0 = maybeFade(scheme.canopy, fadeAmount);
  const c1 = maybeFade(scheme.canopyAlt, fadeAmount);
  const notchY = shaftHeight;
  const midR = canopyRadius * 0.54;
  const midY = notchY + canopyRadius * 0.15;
  const rimY = notchY + canopyRadius * 0.58;
  const scallopR = canopyRadius * 0.912;
  const scallopY = rimY - canopyRadius * 0.075; // downward dip between upturned tulip points
  const runnerY = notchY - 0.24;
  const thickness = 0.020;

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const col = i % 2 === 0 ? c0 : c1;
    const outCol = shadeColor(col, 0.85);
    const midDir = new THREE.Vector3(Math.cos(am), 0, Math.sin(am));
    const refUp = new THREE.Vector3(-midDir.x * 0.35, 1, -midDir.z * 0.35).normalize();
    const refDown = refUp.clone().negate();

    const pApex = new THREE.Vector3(0, notchY, 0);
    const p1_0 = new THREE.Vector3(Math.cos(a0) * midR, midY, Math.sin(a0) * midR);
    const p1_1 = new THREE.Vector3(Math.cos(a1) * midR, midY, Math.sin(a1) * midR);
    const p2_0 = new THREE.Vector3(Math.cos(a0) * canopyRadius, rimY, Math.sin(a0) * canopyRadius);
    const p2_1 = new THREE.Vector3(Math.cos(a1) * canopyRadius, rimY, Math.sin(a1) * canopyRadius);
    const p2_m = new THREE.Vector3(Math.cos(am) * scallopR, scallopY, Math.sin(am) * scallopR);

    const qApex = new THREE.Vector3(0, notchY - thickness, 0);
    const q1_0 = p1_0.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q1_1 = p1_1.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_0 = p2_0.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_1 = p2_1.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_m = p2_m.clone().add(new THREE.Vector3(0, -thickness, 0));

    // Upper/inside scalloped tulip surface (4 tris/panel = 32 tris)
    const upPos = [];
    pushTriOriented(upPos, pApex, p1_1, p1_0, refUp);
    pushTriOriented(upPos, p1_0, p2_m, p2_0, refUp);
    pushTriOriented(upPos, p1_0, p1_1, p2_m, refUp);
    pushTriOriented(upPos, p1_1, p2_1, p2_m, refUp);
    parts.push(makeTriGeo(upPos, col));

    // Underside outer tulip surface (4 tris/panel = 32 tris)
    const dnPos = [];
    pushTriOriented(dnPos, qApex, q1_0, q1_1, refDown);
    pushTriOriented(dnPos, q1_0, q2_0, q2_m, refDown);
    pushTriOriented(dnPos, q1_0, q2_m, q1_1, refDown);
    pushTriOriented(dnPos, q1_1, q2_m, q2_1, refDown);
    parts.push(makeTriGeo(dnPos, outCol));

    // Crisp dark exposed rib running from runner collar up to the upturned tip (3-sided open = 6 tris)
    const rStart = new THREE.Vector3(Math.cos(a0) * 0.026, runnerY, Math.sin(a0) * 0.026);
    const rEnd = p2_0.clone().add(new THREE.Vector3(0, 0.012, 0));
    const rib = makeRodBetween(rStart, rEnd, 0.010, 0.012, 3, scheme.ribs, true);
    if (rib) parts.push(rib);
  }

  // Shaft + runner collar + brass ferrule sticking up from center of tulip
  const shaft = new THREE.CylinderGeometry(0.022, 0.022, notchY + 0.14, 4, 1, true);
  shaft.translate(0, (notchY + 0.14) * 0.5, 0);
  parts.push(paintGeometry(shaft, scheme.ribs));

  const runner = new THREE.CylinderGeometry(0.036, 0.036, 0.06, 4, 1, true);
  runner.translate(0, runnerY, 0);
  parts.push(paintGeometry(runner, scheme.ribs));

  const ferrule = new THREE.ConeGeometry(0.024, 0.16, 4, 1, true);
  ferrule.translate(0, notchY + 0.22, 0);
  parts.push(paintGeometry(ferrule, scheme.caps));

  return parts;
}

/**
 * Iconic 2.24 m open crown umbrella inside the `crown` hinge group.
 * Local origin (0, 0, 0) is the hinge pivot where the shaft enters the mound (world y = 1.15 m).
 * Canopy rim sits at local y = 2.48 m (world y = 3.63 m), apex at local y = 3.08 m (world y = 4.23 m).
 * Clears all mound & rising umbrellas cleanly at crown = 12° around +x!
 */
function buildCrownUmbrella(crownHex, fadeAmount, material) {
  const parts = [];
  const N = 8;
  const col = maybeFade(crownHex, fadeAmount);
  const inCol = shadeColor(col, 0.85);
  const ribCol = '#33312f';
  const capCol = '#c9a24a';

  // Fuller gentleman's bell/dome curve matching rain-umbrella.mjs
  const profile = [
    [0.032, 3.08],
    [0.475, 3.00],
    [0.880, 2.79],
    [1.120, 2.48],
  ];
  const scallopRScale = 0.918;
  const scallopYOffset = 0.068;
  const thickness = 0.024;
  const runnerY = 2.44;

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const midDir = new THREE.Vector3(Math.cos(am), 0, Math.sin(am));
    const refOut = new THREE.Vector3(midDir.x * 0.4, 1, midDir.z * 0.4).normalize();
    const refIn = refOut.clone().negate();

    const pt = (r, y, ang) => new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
    const pApex = new THREE.Vector3(0, profile[0][1] + 0.01, 0);
    const p1_0 = pt(profile[1][0], profile[1][1], a0);
    const p1_1 = pt(profile[1][0], profile[1][1], a1);
    const p2_0 = pt(profile[2][0], profile[2][1], a0);
    const p2_1 = pt(profile[2][0], profile[2][1], a1);
    const p3_0 = pt(profile[3][0], profile[3][1], a0);
    const p3_1 = pt(profile[3][0], profile[3][1], a1);
    const p3_m = pt(profile[3][0] * scallopRScale, profile[3][1] + scallopYOffset, am);

    const qApex = new THREE.Vector3(0, profile[0][1] - thickness, 0);
    const q1_0 = p1_0.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q1_1 = p1_1.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_0 = p2_0.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q2_1 = p2_1.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q3_0 = p3_0.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q3_1 = p3_1.clone().add(new THREE.Vector3(0, -thickness, 0));
    const q3_m = p3_m.clone().add(new THREE.Vector3(0, -thickness, 0));

    // Outer 3-band scalloped canopy (6 tris/panel = 48 tris)
    const outPos = [];
    pushTriOriented(outPos, pApex, p1_1, p1_0, refOut);
    pushTriOriented(outPos, p1_0, p1_1, p2_1, refOut);
    pushTriOriented(outPos, p1_0, p2_1, p2_0, refOut);
    pushTriOriented(outPos, p2_0, p3_m, p3_0, refOut);
    pushTriOriented(outPos, p2_0, p2_1, p3_m, refOut);
    pushTriOriented(outPos, p2_1, p3_1, p3_m, refOut);
    parts.push(makeTriGeo(outPos, col));

    // Inner canopy (6 tris/panel = 48 tris)
    const inPos = [];
    pushTriOriented(inPos, qApex, q1_0, q1_1, refIn);
    pushTriOriented(inPos, q1_0, q2_1, q1_1, refIn);
    pushTriOriented(inPos, q1_0, q2_0, q2_1, refIn);
    pushTriOriented(inPos, q2_0, q3_0, q3_m, refIn);
    pushTriOriented(inPos, q2_0, q3_m, q2_1, refIn);
    pushTriOriented(inPos, q2_1, q3_m, q3_1, refIn);
    parts.push(makeTriGeo(inPos, inCol));

    // Brass rib-tip cap (4-sided open cone = 4 tris x 8 = 32 tris)
    const tipDir = new THREE.Vector3().subVectors(p3_0, p2_0).normalize();
    const tipGeo = new THREE.ConeGeometry(0.025, 0.075, 4, 1, true);
    tipGeo.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipDir)
    );
    const tipCenter = p3_0.clone().addScaledVector(tipDir, 0.030);
    tipGeo.translate(tipCenter.x, tipCenter.y, tipCenter.z);
    parts.push(paintGeometry(tipGeo, capCol));

    // Underside stretcher rib from runner collar to mid-rib (3-sided open rod = 6 tris x 8 = 48 tris)
    const rStart = new THREE.Vector3(Math.cos(a0) * 0.04, runnerY, Math.sin(a0) * 0.04);
    const rib = makeRodBetween(rStart, q2_0, 0.011, 0.013, 3, ribCol, true);
    if (rib) parts.push(rib);
  }

  // Main shaft (6-sided open = 12 tris)
  const shaft = new THREE.CylinderGeometry(0.032, 0.036, 3.18, 6, 1, true);
  shaft.translate(0, 1.49, 0);
  parts.push(paintGeometry(shaft, ribCol));

  // Runner collar + brass lower flange (12 + 12 = 24 tris)
  const runner = new THREE.CylinderGeometry(0.052, 0.056, 0.11, 6, 1, true);
  runner.translate(0, runnerY, 0);
  parts.push(paintGeometry(runner, ribCol));

  const runnerFlange = new THREE.CylinderGeometry(0.062, 0.062, 0.028, 6, 1, true);
  runnerFlange.translate(0, runnerY - 0.045, 0);
  parts.push(paintGeometry(runnerFlange, capCol));

  // Sleek brass apex rosette + tapered dark ferrule + brass tip (24 + 12 + 6 = 42 tris)
  const apexCollar = new THREE.CylinderGeometry(0.046, 0.068, 0.052, 6);
  apexCollar.translate(0, 3.095, 0);
  parts.push(paintGeometry(apexCollar, capCol));

  const ferrule = new THREE.CylinderGeometry(0.014, 0.032, 0.22, 6, 1, true);
  ferrule.translate(0, 3.22, 0);
  parts.push(paintGeometry(ferrule, ribCol));

  const ferruleTip = new THREE.ConeGeometry(0.018, 0.060, 6, 1, true);
  ferruleTip.translate(0, 3.355, 0);
  parts.push(paintGeometry(ferruleTip, capCol));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const crownGroup = new THREE.Group();
  crownGroup.name = 'crown';
  crownGroup.position.set(0, 1.15, 0);
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'crown-umbrella';
  crownGroup.add(mesh);
  return crownGroup;
}

/**
 * Grounded shaded plinth + 12 dressed, chamfered chalk-stone kerb blocks with subtle tonal variation
 * at y = 0, plus an organically faceted dark packed-umbrella mound core.
 */
function buildKerbAndMound(kerbHex, parts) {
  const kerbCol = new THREE.Color(kerbHex);
  const plinthCol = shadeColor(kerbCol, 0.86);

  // Grounded lower plinth rim at y = 0..0.11, r = 2.02..2.05 (48 tris)
  const plinth = new THREE.CylinderGeometry(2.02, 2.05, 0.11, 12);
  plinth.translate(0, 0.055, 0);
  parts.push(paintGeometry(plinth, plinthCol));

  // 12 individual dressed, chamfered chalk-stone kerb blocks with subtle tonal variation (144 tris)
  const N = 12;
  const blockTones = [1.00, 0.94, 1.03, 0.96, 1.01, 0.93, 0.99, 1.02, 0.95, 1.01, 0.94, 1.02];
  const rIn = 1.66;
  const rOut = 1.98;
  const rTopOut = 1.935;
  const rTopIn = 1.695;
  const yBot = 0.105;
  const yChamf = 0.235;
  const yTop = 0.275;
  const gap = 0.018; // crisp mortar joint half-gap in radians

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2 + gap;
    const a1 = ((i + 1) / N) * Math.PI * 2 - gap;
    const am = (a0 + a1) * 0.5;
    const col = shadeColor(kerbCol, blockTones[i]);

    const pt = (r, y, a) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    // Outer bottom, outer chamfer shoulder, top outer, top inner, inner bottom
    const ob0 = pt(rOut, yBot, a0);
    const ob1 = pt(rOut, yBot, a1);
    const oc0 = pt(rOut, yChamf, a0);
    const oc1 = pt(rOut, yChamf, a1);
    const to0 = pt(rTopOut, yTop, a0);
    const to1 = pt(rTopOut, yTop, a1);
    const ti0 = pt(rTopIn, yTop, a0);
    const ti1 = pt(rTopIn, yTop, a1);
    const ib0 = pt(rIn, yBot, a0);
    const ib1 = pt(rIn, yBot, a1);

    const outDir = new THREE.Vector3(Math.cos(am), 0, Math.sin(am));
    const upDir = new THREE.Vector3(0, 1, 0);
    const inDir = outDir.clone().negate();
    const side0 = new THREE.Vector3(Math.sin(a0), 0, -Math.cos(a0));
    const side1 = new THREE.Vector3(-Math.sin(a1), 0, Math.cos(a1));

    const pos = [];
    // Outer vertical face (2 tris)
    pushTriOriented(pos, ob0, ob1, oc1, outDir);
    pushTriOriented(pos, ob0, oc1, oc0, outDir);
    // Outer chamfer bevel (2 tris)
    pushTriOriented(pos, oc0, oc1, to1, new THREE.Vector3(outDir.x, 1, outDir.z).normalize());
    pushTriOriented(pos, oc0, to1, to0, new THREE.Vector3(outDir.x, 1, outDir.z).normalize());
    // Top dressed face (2 tris)
    pushTriOriented(pos, to0, to1, ti1, upDir);
    pushTriOriented(pos, to0, ti1, ti0, upDir);
    // Mortar joint end caps (2 tris each = 4 tris; inner face hidden inside mound)
    pushTriOriented(pos, ob0, oc0, ti0, side0);
    pushTriOriented(pos, ob0, ti0, ib0, side0);
    pushTriOriented(pos, ob1, ti1, oc1, side1);
    pushTriOriented(pos, ob1, ib1, ti1, side1);

    parts.push(makeTriGeo(pos, col));
  }

  // Organically faceted dark packed-umbrella mound core (y = 0.22..1.04, 36 tris)
  // Compact enough that the 14 plump furled umbrellas rest proudly ON TOP of the heap!
  const rBase = 1.66;
  const rMid = 1.04;
  const yBase = 0.22;
  const yMid = 0.76;
  const yMoundTop = 1.04;
  const moundTones = ['#312e2b', '#393531', '#2c2927', '#3d3935'];
  const rJit = [0.03, -0.02, 0.04, -0.02, 0.03, -0.03, 0.04, -0.02, 0.03, -0.02, 0.02, -0.03];
  const yJit = [0.02, -0.02, 0.03, -0.02, 0.02, -0.02, 0.03, -0.02, 0.02, -0.02, 0.02, -0.02];

  const apex = new THREE.Vector3(0, yMoundTop, 0);
  for (let i = 0; i < N; i++) {
    const iNext = (i + 1) % N;
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const refOut = new THREE.Vector3(Math.cos(am), 0.7, Math.sin(am)).normalize();

    const b0 = new THREE.Vector3(Math.cos(a0) * rBase, yBase, Math.sin(a0) * rBase);
    const b1 = new THREE.Vector3(Math.cos(a1) * rBase, yBase, Math.sin(a1) * rBase);
    const m0 = new THREE.Vector3(
      Math.cos(a0) * (rMid + rJit[i]),
      yMid + yJit[i],
      Math.sin(a0) * (rMid + rJit[i])
    );
    const m1 = new THREE.Vector3(
      Math.cos(a1) * (rMid + rJit[iNext]),
      yMid + yJit[iNext],
      Math.sin(a1) * (rMid + rJit[iNext])
    );

    const pos = [];
    pushTriOriented(pos, b0, b1, m1, refOut);
    pushTriOriented(pos, b0, m1, m0, refOut);
    pushTriOriented(pos, m0, m1, apex, refOut);
    parts.push(makeTriGeo(pos, moundTones[i % moundTones.length]));
  }
}

export function createAsset(opts = {}) {
  const cwName = COLORWAY_DEFAULTS[opts.colorway] ? opts.colorway : params.colorway.default;
  const base = COLORWAY_DEFAULTS[cwName];
  const crownHex = opts.crown ?? base.crown;
  const kerbHex = opts.kerb ?? base.kerb;
  const fadeAmount = cwName === 'sun-faded' ? 0.4 : 0;
  const palette = cwName === 'rush-hour' ? RUSH_HOUR_PALETTE : UMBRELLA_PALETTE;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const staticParts = [];

  // 1. Dressed chalk-stone kerb blocks + organically faceted mound core
  buildKerbAndMound(kerbHex, staticParts);

  // 2. 14 plump furled umbrellas packed PROUDLY ON TOP of the mound slope & crown,
  //    blanketing the dark mound core with colourful cones, charming wooden J-crook handles
  //    & gleaming brass ferrules peeking out 360° (all within r <= 2.15m)!
  const moundSurfaceY = (x, z) => {
    const r = Math.hypot(x, z);
    if (r >= 1.66) return 0.22;
    if (r >= 1.04) return 0.22 + ((1.66 - r) / 0.62) * 0.54;
    return 0.76 + ((1.04 - r) / 1.04) * 0.28;
  };
  const onMound = (x, z, lift) => new THREE.Vector3(x, moundSurfaceY(x, z) + lift, z);

  // Lower skirt ring (8 fat overlapping umbrellas wrapping the slope) + upper blanket (6 umbrellas)
  // Zero neighbouring colour repeats; wooden J-crooks curl visibly outward/upward!
  const moundUmbrellas = [
    // Lower ring: 8 plump umbrellas crisscrossing along the slope above the chalk kerb
    { base: [1.48, 0.34], tip: [0.84, 1.06], liftB: 0.14, liftT: 0.12, scale: 1.08, ci: 0, flip: 1, roll: 0.5 },
    { base: [0.96, 1.18], tip: [-0.04, 1.30], liftB: 0.14, liftT: 0.14, scale: 1.06, ci: 3, flip: -1, roll: -0.4 },
    { base: [0.12, 1.50], tip: [-0.88, 1.10], liftB: 0.14, liftT: 0.13, scale: 1.10, ci: 1, flip: 1, roll: 0.6 },
    { base: [-0.94, 1.18], tip: [-1.42, 0.26], liftB: 0.14, liftT: 0.13, scale: 1.06, ci: 4, flip: -1, roll: -0.5 },
    { base: [-1.48, 0.30], tip: [-1.14, -0.78], liftB: 0.14, liftT: 0.13, scale: 1.08, ci: 2, flip: 1, roll: 0.5 },
    { base: [-1.14, -0.96], tip: [-0.18, -1.36], liftB: 0.14, liftT: 0.14, scale: 1.06, ci: 3, flip: -1, roll: -0.4 },
    { base: [-0.16, -1.50], tip: [0.86, -1.14], liftB: 0.14, liftT: 0.13, scale: 1.08, ci: 0, flip: 1, roll: 0.5 },
    { base: [1.06, -1.06], tip: [1.44, -0.08], liftB: 0.14, liftT: 0.13, scale: 1.06, ci: 4, flip: -1, roll: -0.5 },
    // Upper blanket: 6 plump umbrellas crisscrossing the mid/top dome so minimal dark core shows
    { base: [1.08, 0.66], tip: [0.22, 0.88], liftB: 0.16, liftT: 0.16, scale: 1.04, ci: 3, flip: 1, roll: 0.8 },
    { base: [0.18, 1.12], tip: [-0.72, 0.62], liftB: 0.18, liftT: 0.16, scale: 1.06, ci: 0, flip: -1, roll: -0.7 },
    { base: [-1.06, 0.56], tip: [-0.52, -0.44], liftB: 0.16, liftT: 0.16, scale: 1.04, ci: 1, flip: 1, roll: 0.7 },
    { base: [-0.62, -0.98], tip: [0.36, -0.82], liftB: 0.16, liftT: 0.16, scale: 1.04, ci: 4, flip: -1, roll: -0.7 },
    { base: [0.88, -0.76], tip: [0.76, 0.24], liftB: 0.16, liftT: 0.16, scale: 1.04, ci: 1, flip: 1, roll: 0.7 },
    { base: [-0.46, 0.34], tip: [0.54, -0.22], liftB: 0.16, liftT: 0.16, scale: 1.02, ci: 3, flip: -1, roll: 0.3 },
  ];

  for (const u of moundUmbrellas) {
    const scheme = palette[u.ci % palette.length];
    const uParts = buildFurledMiniUmbrella(scheme, u.scale, fadeAmount, u.flip, 1.12);
    placeFurledBetween(
      uParts,
      onMound(u.base[0], u.base[1], u.liftB),
      onMound(u.tip[0], u.tip[1], u.liftT),
      u.roll,
      staticParts
    );
  }

  // 3. 7 umbrellas rising out of the mound at 12–32° tilts:
  //    - 3 scalloped half-open canopies (each a distinct colourway!)
  //    - 3 closed rising spears
  //    - 1 scalloped inverted gag umbrella near the top (distinct colourway from all neighbours!)
  //    All kept strictly below world y = 3.05 m so the crown umbrella clears them easily at 12°!

  // 3a. Three half-open rising umbrellas (120° apart, zero neighbouring colour repeats)
  const halfOpenConfigs = [
    // Front-right (pillar-red in every-colour, navy in rush-hour)
    { pos: [0.68, 0.60, 0.56], rot: [0.32, 0.68, -0.32], h: 1.94, r: 0.56, ci: 1 },
    // Back-left (cab-yellow in every-colour, two-tone in rush-hour)
    { pos: [-0.72, 0.62, -0.44], rot: [-0.28, -0.40, 0.34], h: 2.00, r: 0.58, ci: 3 },
    // Back-right (city-black in every-colour, slate-blue in rush-hour)
    { pos: [0.22, 0.66, -0.70], rot: [-0.34, 0.20, -0.16], h: 1.88, r: 0.54, ci: 2 },
  ];

  for (const h of halfOpenConfigs) {
    const scheme = palette[h.ci % palette.length];
    const hParts = buildHalfOpenRisingUmbrella(scheme, h.h, h.r, fadeAmount);
    transformAndPush(
      hParts,
      new THREE.Vector3(h.pos[0], h.pos[1], h.pos[2]),
      new THREE.Euler(h.rot[0], h.rot[1], h.rot[2], 'YXZ'),
      staticParts
    );
  }

  // 3b. Three closed rising spears sticking out at 15–30° tilts
  const closedRisingConfigs = [
    // Front-left low spear (pillar-red)
    { pos: [-0.88, 0.96, 0.66], rot: [0.36, 0.25, 0.34], scale: 1.12, ci: 1, flip: 1 },
    // Right flank spear (umbrella-blue)
    { pos: [1.06, 0.90, -0.18], rot: [-0.14, 0.15, -0.44], scale: 1.10, ci: 0, flip: -1 },
    // Back-left high spear (pillar-red)
    { pos: [-0.36, 1.08, -0.92], rot: [-0.40, -0.20, 0.22], scale: 1.12, ci: 1, flip: 1 },
  ];

  for (const c of closedRisingConfigs) {
    const scheme = palette[c.ci % palette.length];
    const cParts = buildFurledMiniUmbrella(scheme, c.scale, fadeAmount, c.flip, 0.76);
    transformAndPush(
      cParts,
      new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]),
      new THREE.Euler(c.rot[0], c.rot[1], c.rot[2], 'YXZ'),
      staticParts
    );
  }

  // 3c. One inverted gag umbrella near the top (front-left, tilted ~22° outward)
  //     Uses ci=4 (two-tone navy/cream in every-colour, charcoal in rush-hour) -> zero neighbouring colour repeats!
  const gagScheme = palette[4];
  const gagParts = buildInvertedGagUmbrella(gagScheme, 1.66, 0.50, fadeAmount);
  transformAndPush(
    gagParts,
    new THREE.Vector3(-0.62, 0.94, 0.52),
    new THREE.Euler(0.28, -0.45, 0.32, 'YXZ'),
    staticParts
  );

  // Merge all static parts into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  for (const p of staticParts) p.dispose();

  // Ensure exact minY = 0 on static base
  mergedStatic.computeBoundingBox();
  const minY = mergedStatic.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) {
    mergedStatic.translate(0, -minY, 0);
  }

  const root = new THREE.Group();
  root.name = 'umbrella-mountain';

  const baseMesh = new THREE.Mesh(mergedStatic, material);
  baseMesh.name = 'mound-and-umbrellas';
  root.add(baseMesh);

  // 4. Iconic 2.24 m open crown umbrella inside the `crown` hinge group
  const crownGroup = buildCrownUmbrella(crownHex, fadeAmount, material);
  root.add(crownGroup);

  return root;
}

export default createAsset;
