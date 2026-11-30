import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  colorway: {
    type: 'choice',
    default: 'market',
    options: ['market', 'painted-red'],
  },
  pail: { type: 'color', default: '#a9b0b3' },
  hoops: { type: 'color', default: '#8e979a' },
  needles: { type: 'color', default: '#7c6a4e' },
  scarfA: { type: 'color', default: '#9e2f45' },
  scarfB: { type: 'color', default: '#efe2c6' },
};

const COLORWAYS = {
  market: {
    pail: '#a9b0b3',
    hoops: '#8e979a',
    needles: '#7c6a4e',
    scarfA: '#9e2f45',
    scarfB: '#efe2c6',
  },
  'painted-red': {
    pail: '#b63735',
    hoops: '#8f2a28',
    needles: '#574836',
    scarfA: '#6d7d3a',
    scarfB: '#efe2c6',
  },
};

const KNOB_PALETTE = ['#d9652b', '#9e2f45', '#6d7d3a', '#e1af0f'];
const WOOD_GRIP_HEX = '#574836';
const INTERIOR_DARK_HEX = '#33312f';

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
 * Builds a tapered open-ended cylinder shell (no hidden bottom cap at y = 0).
 */
function makeBucketShell(rBot, rTop, yBot, yTop, sides) {
  const positions = [];
  const pt = (i, y, r) => {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const b0 = pt(i, yBot, rBot);
    const b1 = pt(next, yBot, rBot);
    const t0 = pt(i, yTop, rTop);
    const t1 = pt(next, yTop, rTop);

    positions.push(...b0, ...t0, ...b1);
    positions.push(...b1, ...t0, ...t1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a flat circular polygon facing +Y (recessed dark pail interior floor).
 */
function makeDiskTop(r, y, sides) {
  const positions = [];
  const pt = (i) => {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let i = 1; i < sides - 1; i++) {
    positions.push(...pt(0), ...pt(i + 1), ...pt(i));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a crisp rolled top rim collar (outer lip + top lip + deeper inward return to interior floor).
 */
function makeRolledRim(rInner, rOuter, yBot, yTop, yInnerFloor, sides) {
  const positions = [];
  const pt = (i, y, r) => {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const ob0 = pt(i, yBot, rOuter);
    const ob1 = pt(next, yBot, rOuter);
    const ot0 = pt(i, yTop, rOuter);
    const ot1 = pt(next, yTop, rOuter);
    const it0 = pt(i, yTop, rInner);
    const it1 = pt(next, yTop, rInner);
    const ib0 = pt(i, yInnerFloor, rInner);
    const ib1 = pt(next, yInnerFloor, rInner);

    // Outer lip
    positions.push(...ob0, ...ot0, ...ob1);
    positions.push(...ob1, ...ot0, ...ot1);
    // Top flat lip
    positions.push(...ot0, ...it0, ...ot1);
    positions.push(...ot1, ...it0, ...it1);
    // Inner lip down to recessed dark floor
    positions.push(...it0, ...ib0, ...it1);
    positions.push(...it1, ...ib0, ...ib1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds one softly pillowed knitted scarf stripe band between two profile slices.
 * Front face has a gently raised central crown (`pillow`) so the scarf reads as plump soft wool
 * rather than a flat rigid slab, while undulating smoothly along an S-curve and gathering onto the needles.
 */
function makePillowedScarfBand(s0, s1, capStart = false, capEnd = false) {
  const sliceVerts = (s) => {
    const hw = s.w / 2;
    const ht = s.t / 2;
    const ny = s.n[1];
    const nz = s.n[2];
    const cx = s.p[0];
    const cy = s.p[1];
    const cz = s.p[2];
    const crown = ht + s.pillow;
    const edgeFront = ht * 0.55;
    return {
      fL: [cx - hw, cy + edgeFront * ny, cz + edgeFront * nz],
      fC: [cx, cy + crown * ny, cz + crown * nz],
      fR: [cx + hw, cy + edgeFront * ny, cz + edgeFront * nz],
      bL: [cx - hw, cy - ht * ny, cz - ht * nz],
      bR: [cx + hw, cy - ht * ny, cz - ht * nz],
    };
  };

  const a = sliceVerts(s0);
  const b = sliceVerts(s1);
  const positions = [];

  // Pillowed front face (two soft angled facets meeting at the plush center ridge)
  positions.push(...a.fL, ...b.fL, ...a.fC, ...a.fC, ...b.fL, ...b.fC);
  positions.push(...a.fC, ...b.fC, ...a.fR, ...a.fR, ...b.fC, ...b.fR);

  // Back face
  positions.push(...a.bR, ...b.bR, ...a.bL, ...a.bL, ...b.bR, ...b.bL);

  // Soft selvedge edges
  positions.push(...a.bL, ...b.bL, ...a.fL, ...a.fL, ...b.bL, ...b.fL);
  positions.push(...a.fR, ...b.fR, ...a.bR, ...a.bR, ...b.fR, ...b.bR);

  // Top tucked-in cap (3 tris closing the inner scarf end)
  if (capStart) {
    positions.push(...a.bL, ...a.fL, ...a.fC);
    positions.push(...a.bL, ...a.fC, ...a.bR);
    positions.push(...a.bR, ...a.fC, ...a.fR);
  }

  // Bottom live-stitch cap (3 tris closing the pillowed cross-section)
  if (capEnd) {
    positions.push(...b.fL, ...b.bL, ...b.fC);
    positions.push(...b.fC, ...b.bL, ...b.bR);
    positions.push(...b.fC, ...b.bR, ...b.fR);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds one knitting needle (3-sided tapered shaft + faceted round knob end)
 * oriented from `pStart` to `pEnd` (knob sits at `pEnd`).
 */
function makeNeedleParts(pStart, pEnd, shaftRadius, knobRadius, shaftColor, knobColor) {
  const dir = new THREE.Vector3().subVectors(pEnd, pStart);
  const len = dir.length();
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  const mid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);

  const shaft = new THREE.CylinderGeometry(shaftRadius, shaftRadius * 0.72, len, 3, 1, true);
  shaft.applyQuaternion(quat);
  shaft.translate(mid.x, mid.y, mid.z);

  const knob = new THREE.OctahedronGeometry(knobRadius, 0);
  knob.applyQuaternion(quat);
  knob.translate(pEnd.x, pEnd.y, pEnd.z);

  return [paintGeometry(shaft, shaftColor), paintGeometry(knob, knobColor)];
}

/**
 * Builds a thin 3-sided wire bar between two 3D points (6 tris).
 */
function makeWireBar(p0, p1, radius, colorHex) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  const geo = new THREE.CylinderGeometry(radius, radius, len, 3, 1, true);
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return paintGeometry(geo, colorHex);
}

/**
 * Builds a bevelled 6-sided wooden bail handle grip with tapered end chamfers (24 tris).
 */
function makeBevelledGrip(p0, p1, radius, colorHex) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const half = len / 2;
  const bevel = Math.min(0.011, len * 0.16);
  const sides = 6;
  const positions = [];

  const pt = (i, y, r) => {
    const a = (i / sides) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const b0 = pt(i, -half + bevel, radius);
    const b1 = pt(next, -half + bevel, radius);
    const t0 = pt(i, half - bevel, radius);
    const t1 = pt(next, half - bevel, radius);

    // Main barrel
    positions.push(...b0, ...t0, ...b1);
    positions.push(...b1, ...t0, ...t1);

    // Tapered wooden bevel caps at both ends
    positions.push(0, -half, 0, ...b0, ...b1);
    positions.push(0, half, 0, ...t1, ...t0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return paintGeometry(geo, colorHex);
}

export function createAsset(opts = {}) {
  const colorwayKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];
  const colors = {
    pail: opts.pail || preset.pail,
    hoops: opts.hoops || preset.hoops,
    needles: opts.needles || preset.needles,
    scarfA: opts.scarfA || preset.scarfA,
    scarfB: opts.scarfB || preset.scarfB,
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'needle-bucket';

  const parts = [];
  const sides = 8;

  // --- 1. Refined Tapered Galvanised Market Pail (y = 0 to 0.286) ---
  const rBot = 0.112;
  const rTop = 0.150;
  const pailH = 0.275;
  const interiorY = 0.232;

  parts.push(paintGeometry(makeBucketShell(rBot, rTop, 0, pailH, sides), colors.pail));

  // Crisp rolled top rim collar with deeper recessed inner wall
  parts.push(
    paintGeometry(makeRolledRim(rTop - 0.015, rTop + 0.011, 0.262, 0.286, interiorY, sides), colors.hoops)
  );

  // Recessed dark interior floor
  parts.push(paintGeometry(makeDiskTop(rTop - 0.013, interiorY, sides), INTERIOR_DARK_HEX));

  // Two crisp proud raised hoops wrapping the tapered body (~9-10mm proud, zero z-fighting)
  for (const hy of [0.092, 0.192]) {
    const t = hy / pailH;
    const rAtY = rBot + (rTop - rBot) * t;
    const hoop = makeBucketShell(rAtY + 0.0092, rAtY + 0.0102, hy - 0.010, hy + 0.010, sides);
    parts.push(paintGeometry(hoop, colors.hoops));
  }

  // --- 2. Wire Bail Handle with Bevelled Wooden Grip Folded to the +X Side ---
  // Lugs anchored cleanly inside the rolled rim collar (zero stray sliver poking out)
  const lugB = new THREE.Vector3(0.02, 0.268, -0.142);
  const lugF = new THREE.Vector3(0.02, 0.268, 0.142);
  const elbowB = new THREE.Vector3(0.164, 0.148, -0.088);
  const elbowF = new THREE.Vector3(0.164, 0.148, 0.088);
  const gripB = new THREE.Vector3(0.164, 0.148, -0.056);
  const gripF = new THREE.Vector3(0.164, 0.148, 0.056);

  parts.push(makeWireBar(lugB, elbowB, 0.0042, colors.hoops));
  parts.push(makeWireBar(lugF, elbowF, 0.0042, colors.hoops));
  parts.push(makeWireBar(elbowB, elbowF, 0.0042, colors.hoops));
  parts.push(makeBevelledGrip(gripB, gripF, 0.0145, WOOD_GRIP_HEX));

  // --- 3. Lively Colourful 12-Needle Fan Standing Naturally Inside the Pail ---
  const needleSpecs = [
    // [angleDeg, baseAngleOffsetDeg, baseR, topR, topY, knobIdx]
    [12, 165, 0.052, 0.162, 0.548, 0],
    [42, 195, 0.064, 0.172, 0.514, 1],
    [74, 175, 0.044, 0.154, 0.542, 2],
    [106, 188, 0.062, 0.174, 0.506, 3],
    [138, 170, 0.050, 0.158, 0.544, 0],
    [170, 192, 0.066, 0.168, 0.518, 1],
    [202, 176, 0.046, 0.152, 0.534, 2],
    [234, 190, 0.060, 0.170, 0.512, 3],
    [266, 172, 0.048, 0.156, 0.540, 0],
    [298, 186, 0.062, 0.166, 0.522, 1],
    [330, 174, 0.045, 0.150, 0.530, 2],
    [210, 160, 0.028, 0.062, 0.556, 3],
  ];

  for (const [deg, bOff, bR, tR, tY, kIdx] of needleSpecs) {
    const a = (deg * Math.PI) / 180;
    const ba = ((deg + bOff) * Math.PI) / 180;
    const pStart = new THREE.Vector3(Math.cos(ba) * bR, interiorY - 0.015, Math.sin(ba) * bR);
    const pEnd = new THREE.Vector3(Math.cos(a) * tR, tY, Math.sin(a) * tR);
    parts.push(...makeNeedleParts(pStart, pEnd, 0.0044, 0.0165, colors.needles, KNOB_PALETTE[kIdx]));
  }

  // --- 4. Plump, Softly Undulating Half-Knitted Striped Scarf Over the Front (+z) Rim ---
  // 5 connected pillowed stripe bands: short inner tuck -> plump rounded crest OVER rolled rim (y=0.286)
  // -> softly undulating S-curve clearly proud of pail wall & hoops -> cozy gather onto the 2 live needles
  const scarfSlices = [
    { p: [0.0, 0.274, 0.110], n: [0, 0.55, -0.84], w: 0.104, t: 0.018, pillow: 0.006 }, // short cozy inner tuck
    { p: [0.002, 0.304, 0.136], n: [0, 0.99, 0.12], w: 0.122, t: 0.020, pillow: 0.009 }, // plump crest cleanly OVER rim
    { p: [0.006, 0.260, 0.172], n: [0, 0.34, 0.94], w: 0.130, t: 0.020, pillow: 0.011 }, // upper billow proud of rim lip
    { p: [-0.004, 0.204, 0.160], n: [0, -0.05, 1.0], w: 0.124, t: 0.019, pillow: 0.010 }, // soft S-curve tuck proud of hoops
    { p: [0.003, 0.150, 0.170], n: [0, 0.08, 1.0], w: 0.112, t: 0.020, pillow: 0.011 }, // lower soft swell
    { p: [0.0, 0.104, 0.158], n: [0, -0.14, 0.99], w: 0.086, t: 0.022, pillow: 0.009 }, // cozy gathered live-stitch hem
  ];
  const bandColors = [colors.scarfA, colors.scarfB, colors.scarfA, colors.scarfB, colors.scarfA];

  for (let i = 0; i < 5; i++) {
    const seg = makePillowedScarfBand(scarfSlices[i], scarfSlices[i + 1], i === 0, i === 4);
    parts.push(paintGeometry(seg, bandColors[i]));
  }

  // Two active knitting needles holding the gathered live-stitch bottom edge
  const snLStart = new THREE.Vector3(0.038, 0.108, 0.156);
  const snLEnd = new THREE.Vector3(-0.145, 0.090, 0.184);
  parts.push(...makeNeedleParts(snLStart, snLEnd, 0.0044, 0.0155, colors.needles, KNOB_PALETTE[0]));

  const snRStart = new THREE.Vector3(-0.038, 0.104, 0.162);
  const snREnd = new THREE.Vector3(0.145, 0.096, 0.186);
  parts.push(...makeNeedleParts(snRStart, snREnd, 0.0044, 0.0155, colors.needles, KNOB_PALETTE[3]));

  const mesh = new THREE.Mesh(mergeGeometries(parts, false), material);
  mesh.name = 'needle-bucket-mesh';
  root.add(mesh);

  // Recenter on X and Z (keep Y grounded exactly at 0)
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  mesh.position.x -= (box.min.x + box.max.x) / 2;
  mesh.position.z -= (box.min.z + box.max.z) / 2;

  return root;
}

export default createAsset;
