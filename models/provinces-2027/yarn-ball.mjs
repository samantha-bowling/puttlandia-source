import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  colorway: {
    type: 'choice',
    default: 'pumpkin',
    options: ['pumpkin', 'cranberry', 'moss', 'oatmeal'],
  },
  yarn: { type: 'color', default: '#d9652b' },
  bands: { type: 'color', default: '#b85424' },
  needles: { type: 'color', default: '#7c6a4e' },
  knobs: { type: 'color', default: '#c9a24a' },
};

const COLORWAYS = {
  pumpkin: {
    yarn: '#d9652b',
    bands: '#b85424',
    needles: '#7c6a4e',
    knobs: '#c9a24a',
  },
  cranberry: {
    yarn: '#9e2f45',
    bands: '#7f2437',
    needles: '#7c6a4e',
    knobs: '#c9a24a',
  },
  moss: {
    yarn: '#6d7d3a',
    bands: '#58662e',
    needles: '#574836',
    knobs: '#e8e4de',
  },
  oatmeal: {
    yarn: '#efe2c6',
    bands: '#d9c9a4',
    needles: '#574836',
    knobs: '#b63735',
  },
};

function paintGeometry(geometry, colorInput) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const color = colorInput instanceof THREE.Color ? colorInput : new THREE.Color(colorInput);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function blendHex(hexA, hexB, t) {
  return new THREE.Color(hexA).lerp(new THREE.Color(hexB), t);
}

/**
 * Builds a plump, softly rounded open-backed yarn band (3-facet pillowed arch cross-section)
 * wrapping around the squashed wool ball along a tilted great-circle plane.
 * Eliminates the buried inner face to save 25% triangles while reading as thick soft yarn,
 * never flat rectangular tape.
 */
function makeRoundedYarnBand({
  ballCenterY,
  rx,
  ry,
  rz,
  rotX,
  rotY,
  rotZ,
  bandWidth = 0.026,
  proud = 0.0085,
  inset = 0.0055,
  segments = 9,
  offsetNormal = 0,
  swellPhase = 0,
}) {
  const euler = new THREE.Euler(rotX, rotY, rotZ, 'XYZ');
  const basisU = new THREE.Vector3(1, 0, 0).applyEuler(euler).normalize();
  const basisV = new THREE.Vector3(0, 1, 0).applyEuler(euler).normalize();
  const basisN = new THREE.Vector3(0, 0, 1).applyEuler(euler).normalize();

  const rings = [];
  const halfW = bandWidth * 0.5;

  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);

    // Subtle hand-wound thickness swell along the strand
    const plySwell = 1.0 + 0.05 * Math.sin(theta * 3 + swellPhase);
    const localProud = proud * plySwell;
    const localHalfW = halfW * (0.97 + 0.05 * Math.cos(theta * 2 + swellPhase));

    const dir = new THREE.Vector3()
      .addScaledVector(basisU, c)
      .addScaledVector(basisV, s)
      .addScaledVector(basisN, offsetNormal)
      .normalize();

    // Point on squashed cushion ball surface
    const surf = new THREE.Vector3(
      dir.x * rx,
      ballCenterY + dir.y * ry,
      dir.z * rz
    );

    // Outward ellipsoid normal
    const outN = new THREE.Vector3(
      dir.x / rx,
      dir.y / ry,
      dir.z / rz
    ).normalize();

    // Tangent along the loop
    const tang = new THREE.Vector3()
      .addScaledVector(basisU, -s)
      .addScaledVector(basisV, c)
      .normalize();

    // Lateral width vector perpendicular to tangent and outward normal
    const side = new THREE.Vector3().crossVectors(tang, outN).normalize();

    // 4-point rounded arch cross-section hugging the wool cushion closely (zero polygonal elbows)
    const p0 = surf.clone().addScaledVector(outN, -inset).addScaledVector(side, -localHalfW);
    const p1 = surf.clone().addScaledVector(outN, localProud).addScaledVector(side, -localHalfW * 0.50);
    const p2 = surf.clone().addScaledVector(outN, localProud).addScaledVector(side, localHalfW * 0.50);
    const p3 = surf.clone().addScaledVector(outN, -inset).addScaledVector(side, localHalfW);

    for (const p of [p0, p1, p2, p3]) {
      if (p.y < 0.001) p.y = 0.001;
    }

    rings.push([p0, p1, p2, p3]);
  }

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < segments; i++) {
    const cur = rings[i];
    const nxt = rings[(i + 1) % segments];
    // 3 outer arched quads (k = 0..2), no wasted inner back face (outward winding: side x tang = +outN)
    for (let k = 0; k < 3; k++) {
      const a = cur[k];
      const b = cur[k + 1];
      const c = nxt[k + 1];
      const d = nxt[k];
      pushTri(a, b, c);
      pushTri(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a plump, softly rounded 5-sided swept wool tail resting organically on y = 0,
 * with a gentle natural taper toward its soft cut tip.
 */
function makeWoollyTail(points, baseRadius) {
  const n = points.length;
  const rings = [];
  const up = new THREE.Vector3(0, 1, 0);
  const sides = 5;

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const tang = new THREE.Vector3().subVectors(next, prev).normalize();

    let side = new THREE.Vector3().crossVectors(up, tang);
    if (side.lengthSq() < 1e-5) {
      side = new THREE.Vector3(1, 0, 0);
    } else {
      side.normalize();
    }
    const localUp = new THREE.Vector3().crossVectors(tang, side).normalize();

    // Subtle organic wool thickness with gentle soft taper at the cut tip
    const r = baseRadius * (1.0 - 0.22 * t * t) * (1.0 + 0.06 * Math.sin(t * Math.PI * 4));
    const ring = [];
    for (let k = 0; k < sides; k++) {
      // Orient pentagon so a flat edge rests cleanly on y = 0 and a rounded ridge crowns the top
      const angle = (k / sides) * Math.PI * 2 + Math.PI * 0.5;
      const vx = Math.cos(angle) * r * 1.12;
      const vy = Math.sin(angle) * r * 0.92;
      const v = p.clone().addScaledVector(side, vx).addScaledVector(localUp, vy);
      if (v.y < 0) v.y = 0;
      ring.push(v);
    }
    rings.push(ring);
  }

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < n - 1; i++) {
    const cur = rings[i];
    const nxt = rings[i + 1];
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      pushTri(cur[k], cur[k2], nxt[k2]);
      pushTri(cur[k], nxt[k2], nxt[k]);
    }
  }

  // Softly rounded end cap at tip (+tang outward)
  const tipCenter = points[n - 1].clone();
  const lastTang = new THREE.Vector3().subVectors(points[n - 1], points[n - 2]).normalize();
  tipCenter.addScaledVector(lastTang, baseRadius * 0.45);
  if (tipCenter.y < baseRadius * 0.35) tipCenter.y = baseRadius * 0.35;
  const rN = rings[n - 1];
  for (let k = 0; k < sides; k++) {
    const k2 = (k + 1) % sides;
    pushTri(rN[k], rN[k2], tipCenter);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds one sleek tapered knitting needle (pointed tip + slender shaft + rounded finial knob)
 * oriented along `dir` passing through `center` so it pierces cleanly through the yarn ball.
 */
function makeKnittingNeedle(parts, {
  center,
  dir,
  length = 0.295,
  shaftRadius = 0.0048,
  knobRadius = 0.0155,
  needleColor,
  knobColor,
}) {
  const axis = dir.clone().normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const mat = new THREE.Matrix4().compose(center, quat, new THREE.Vector3(1, 1, 1));

  // Pierce cleanly through the ball: ~47.5% extends below center so tapered tips emerge
  // boldly on the far side, forming a razor-crisp X from straight above AND 3/4 view
  const tipLen = 0.048;
  const shaftLen = length - tipLen - knobRadius * 1.1;
  const bottomY = -length * 0.475;

  // Open-based 5-sided tapered tip (5 tris)
  const tip = new THREE.ConeGeometry(shaftRadius, tipLen, 5, 1, true);
  tip.rotateX(Math.PI);
  tip.translate(0, bottomY + tipLen * 0.5, 0);
  tip.applyMatrix4(mat);
  parts.push(paintGeometry(tip, needleColor));

  // Slender 5-sided shaft (10 tris)
  const shaft = new THREE.CylinderGeometry(shaftRadius * 1.06, shaftRadius, shaftLen, 5, 1, true);
  shaft.translate(0, bottomY + tipLen + shaftLen * 0.5, 0);
  shaft.applyMatrix4(mat);
  parts.push(paintGeometry(shaft, needleColor));

  // Rounded faceted finial knob (icosphere subdiv 0 = 20 tris)
  const knob = new THREE.IcosahedronGeometry(knobRadius, 0);
  knob.translate(0, bottomY + tipLen + shaftLen + knobRadius * 0.55, 0);
  knob.applyMatrix4(mat);
  parts.push(paintGeometry(knob, knobColor));
}

export function createAsset(opts = {}) {
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const baseCw = COLORWAYS[cwKey];
  const colors = {
    yarn: opts.yarn ?? baseCw.yarn,
    bands: opts.bands ?? baseCw.bands,
    needles: opts.needles ?? baseCw.needles,
    knobs: opts.knobs ?? baseCw.knobs,
  };

  // Subtle wool-ply tonal depth derived directly from yarn & bands slots
  const yarnLight = blendHex(colors.yarn, '#fff6e8', 0.14);
  const yarnMid = blendHex(colors.yarn, colors.bands, 0.45);
  const yarnDeep = new THREE.Color(colors.bands);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const parts = [];

  // 1. Plump squashed wool cushion core (~0.168m wide, flattened underside at y = 0)
  const rx = 0.084;
  const ry = 0.070;
  const rz = 0.084;
  const ballCenterY = 0.060;

  const core = new THREE.IcosahedronGeometry(1.0, 1);
  const corePos = core.attributes.position;
  for (let i = 0; i < corePos.count; i++) {
    const ux = corePos.getX(i);
    const uy = corePos.getY(i);
    const uz = corePos.getZ(i);
    // Gentle organic hand-wound wool puffiness (~3.5% harmonic variation)
    const puff = 1.0 + 0.035 * Math.sin(ux * 4.2 + uz * 3.1) * Math.cos(uy * 3.5);
    const x = ux * rx * puff;
    let y = uy * ry * puff + ballCenterY;
    const z = uz * rz * puff;
    if (y < 0) y = 0;
    corePos.setXYZ(i, x, y, z);
  }
  corePos.needsUpdate = true;
  parts.push(paintGeometry(core, colors.yarn));

  // 2. Six thick, softly rounded overlapping yarn bands hugging the cushion core cleanly
  const bandSpecs = [
    { rotX: 0.48, rotY: 0.22, rotZ: 0.12, bandWidth: 0.030, proud: 0.0056, inset: 0.007, offsetNormal: 0.05, swellPhase: 0.2, segments: 10, tone: yarnDeep },
    { rotX: -0.62, rotY: 1.18, rotZ: 0.28, bandWidth: 0.028, proud: 0.0062, inset: 0.007, offsetNormal: -0.06, swellPhase: 1.4, segments: 10, tone: yarnMid },
    { rotX: 1.06, rotY: -0.52, rotZ: 0.18, bandWidth: 0.027, proud: 0.0054, inset: 0.007, offsetNormal: 0.07, swellPhase: 2.5, segments: 10, tone: yarnLight },
    { rotX: 0.20, rotY: 2.08, rotZ: -0.40, bandWidth: 0.028, proud: 0.0064, inset: 0.007, offsetNormal: -0.03, swellPhase: 3.7, segments: 10, tone: yarnDeep },
    { rotX: 1.30, rotY: 0.74, rotZ: 0.16, bandWidth: 0.026, proud: 0.0058, inset: 0.007, offsetNormal: 0.09, swellPhase: 4.9, segments: 10, tone: yarnMid },
    { rotX: -0.25, rotY: -1.35, rotZ: 0.58, bandWidth: 0.025, proud: 0.0052, inset: 0.007, offsetNormal: -0.10, swellPhase: 5.8, segments: 9, tone: yarnLight },
  ];

  for (const spec of bandSpecs) {
    const bandGeo = makeRoundedYarnBand({
      ballCenterY,
      rx,
      ry,
      rz,
      ...spec,
    });
    parts.push(paintGeometry(bandGeo, spec.tone));
  }

  // 3. Two sleek crossed knitting needles piercing cleanly through the ball
  // Bold protruding lower tips + finial knobs form a crisp ~94° X from straight above AND 3/4 view!
  makeKnittingNeedle(parts, {
    center: new THREE.Vector3(0.0, 0.094, 0.004),
    dir: new THREE.Vector3(0.64, 0.48, 0.60),
    length: 0.320,
    needleColor: colors.needles,
    knobColor: colors.knobs,
  });

  makeKnittingNeedle(parts, {
    center: new THREE.Vector3(0.0, 0.100, -0.004),
    dir: new THREE.Vector3(-0.64, 0.48, 0.60),
    length: 0.320,
    needleColor: colors.needles,
    knobColor: colors.knobs,
  });

  // 4. Thick, softly curled woolly tail strand resting organically on y = 0
  const tailRadius = 0.0084;
  const tailPts = [
    new THREE.Vector3(0.056, 0.026, 0.044),
    new THREE.Vector3(0.084, 0.011, 0.066),
    new THREE.Vector3(0.114, tailRadius * 0.9, 0.072),
    new THREE.Vector3(0.138, tailRadius * 0.9, 0.056),
    new THREE.Vector3(0.146, tailRadius * 0.9, 0.028),
    new THREE.Vector3(0.134, tailRadius * 0.9, 0.004),
    new THREE.Vector3(0.110, tailRadius * 0.9, -0.002),
    new THREE.Vector3(0.096, tailRadius * 0.9, 0.014),
    new THREE.Vector3(0.104, tailRadius * 0.9, 0.032),
  ];
  const tailGeo = makeWoollyTail(tailPts, tailRadius);
  parts.push(paintGeometry(tailGeo, yarnMid));

  const merged = mergeGeometries(parts, false);
  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  // Center on X and Z, ground exact lowest vertex at y = 0
  const offsetX = -(bb.min.x + bb.max.x) * 0.5;
  const offsetY = -bb.min.y;
  const offsetZ = -(bb.min.z + bb.max.z) * 0.5;
  merged.translate(offsetX, offsetY, offsetZ);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();

  const root = new THREE.Group();
  root.name = 'yarn-ball';
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  return root;
}

export default createAsset;
