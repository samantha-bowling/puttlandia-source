import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  state: {
    type: 'choice',
    default: 'open',
    options: ['open', 'half', 'closed', 'inverted'],
  },
  colorway: {
    type: 'choice',
    default: 'umbrella-blue',
    options: ['umbrella-blue', 'pillar-red', 'city-black', 'cab-yellow', 'two-tone'],
  },
  canopy: { type: 'color', default: '#3f6fb5' },
  canopyAlt: { type: 'color', default: '#3f6fb5' },
  ribs: { type: 'color', default: '#33312f' },
  handle: { type: 'color', default: '#574836' },
  caps: { type: 'color', default: '#c9a24a' },
};

const COLORWAYS = {
  'umbrella-blue': {
    canopy: '#3f6fb5',
    canopyAlt: '#3f6fb5',
    ribs: '#33312f',
    handle: '#574836',
    caps: '#c9a24a',
  },
  'pillar-red': {
    canopy: '#b63735',
    canopyAlt: '#b63735',
    ribs: '#33312f',
    handle: '#7c6a4e',
    caps: '#c9a24a',
  },
  'city-black': {
    canopy: '#33312f',
    canopyAlt: '#33312f',
    ribs: '#211f1d',
    handle: '#7c6a4e',
    caps: '#c9a24a',
  },
  'cab-yellow': {
    canopy: '#e8a825',
    canopyAlt: '#e8a825',
    ribs: '#33312f',
    handle: '#574836',
    caps: '#e8e4de',
  },
  'two-tone': {
    canopy: '#2a3f8f',
    canopyAlt: '#f9f5ec',
    ribs: '#33312f',
    handle: '#574836',
    caps: '#c9a24a',
  },
};

function paintGeometry(geometry, hexColor) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const color = hexColor instanceof THREE.Color ? hexColor : new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function shadeHex(hexColor, factor) {
  const c = hexColor instanceof THREE.Color ? hexColor.clone() : new THREE.Color(hexColor);
  c.multiplyScalar(factor);
  return c;
}

function pushTri(positions, a, b, c) {
  positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

/**
 * Push a triangle ensuring its geometric normal faces the same hemisphere as `refNormal`.
 */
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

function makeTriGeo(positions, colorHex) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return paintGeometry(geo, colorHex);
}

/**
 * Build a solid cylinder/rod between two 3D points.
 */
function makeRodBetween(p0, p1, radiusTop, radiusBottom, radialSegments, colorHex, openEnded = false) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 1e-5) return null;
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, len, radialSegments, 1, openEnded);
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return paintGeometry(geo, colorHex);
}

/**
 * Plump rounded brass rib-tip bead tucked cleanly onto the canopy rim.
 */
function makeTipCap(pStart, dir, radius, len, colorHex) {
  const geo = new THREE.OctahedronGeometry(radius, 0);
  geo.scale(1, (len * 0.52) / radius, 1);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  geo.applyQuaternion(quat);
  const mid = pStart.clone().addScaledVector(dir, len * 0.45);
  geo.translate(mid.x, mid.y, mid.z);
  return paintGeometry(geo, colorHex);
}

/**
 * Build a smooth multi-segment 6-sided wooden J-crook handle with brass neck band.
 * Lowest vertex sits cleanly at y = 0; shaft enters at (0, shaftBottomY, 0).
 */
function buildCrookHandle(shaftBottomY, handleColor, capColor, parts) {
  const rTube = 0.0145;
  const rBend = 0.044;
  const cy = rBend + rTube; // 0.0585
  const cx = rBend; // curves toward +x

  const pts = [
    new THREE.Vector3(0, shaftBottomY, 0),
    new THREE.Vector3(0, cy + 0.032, 0),
    new THREE.Vector3(0, cy, 0),
  ];
  const bendSteps = 8;
  for (let i = 1; i <= bendSteps; i++) {
    const t = i / bendSteps;
    const ang = Math.PI + t * (Math.PI * 1.07);
    pts.push(new THREE.Vector3(cx + Math.cos(ang) * rBend, cy + Math.sin(ang) * rBend, 0));
  }
  // Gentle upward tapered wooden tail
  const last = pts[pts.length - 1];
  pts.push(new THREE.Vector3(last.x - 0.004, last.y + 0.024, 0));

  const sides = 6;
  const rings = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    let tangent;
    if (i === 0) {
      tangent = new THREE.Vector3().subVectors(pts[1], pts[0]).normalize();
    } else if (i === pts.length - 1) {
      tangent = new THREE.Vector3().subVectors(pts[i], pts[i - 1]).normalize();
    } else {
      tangent = new THREE.Vector3().subVectors(pts[i + 1], pts[i - 1]).normalize();
    }
    const binormal = new THREE.Vector3(0, 0, 1);
    const normal = new THREE.Vector3().crossVectors(tangent, binormal).normalize();
    // Subtle organic wood taper: slightly slimmer near neck, full in bend, tapered tip
    let r = rTube;
    if (i === 0) r = rTube * 0.90;
    else if (i === pts.length - 1) r = rTube * 0.84;
    const ring = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const v = p
        .clone()
        .addScaledVector(normal, Math.cos(a) * r)
        .addScaledVector(binormal, Math.sin(a) * r);
      ring.push(v);
    }
    rings.push({ center: p, ring });
  }

  const pos = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i].ring;
    const r1 = rings[i + 1].ring;
    const cMid = new THREE.Vector3().addVectors(rings[i].center, rings[i + 1].center).multiplyScalar(0.5);
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      const a = r0[s];
      const b = r0[sNext];
      const c = r1[sNext];
      const d = r1[s];
      const faceCenter = new THREE.Vector3().add(a).add(b).add(c).add(d).multiplyScalar(0.25);
      const refOut = new THREE.Vector3().subVectors(faceCenter, cMid);
      pushTriOriented(pos, a, b, c, refOut);
      pushTriOriented(pos, a, c, d, refOut);
    }
  }

  // Rounded tip cap of the J-handle
  const tipRing = rings[rings.length - 1];
  const tipDir = new THREE.Vector3().subVectors(pts[pts.length - 1], pts[pts.length - 2]).normalize();
  const tipApex = tipRing.center.clone().addScaledVector(tipDir, 0.009);
  for (let s = 0; s < sides; s++) {
    const sNext = (s + 1) % sides;
    pushTriOriented(pos, tipRing.ring[s], tipRing.ring[sNext], tipApex, tipDir);
  }

  parts.push(makeTriGeo(pos, handleColor));

  // Sleek brass neck band (slightly tapered collar + crisp top step) where handle meets shaft
  const neckBand = new THREE.CylinderGeometry(0.0145, 0.0168, 0.022, 6);
  neckBand.translate(0, shaftBottomY + 0.004, 0);
  parts.push(paintGeometry(neckBand, capColor));
}

/**
 * Sleek stepped brass apex rosette + tapered ferrule + pointed brass ferrule tip.
 */
function buildApexAndFerrule(apexY, ferruleH, colors, parts) {
  // Lower brass rosette cup hugging the canopy apex
  const rosette = new THREE.CylinderGeometry(0.015, 0.023, 0.016, 6);
  rosette.translate(0, apexY + 0.007, 0);
  parts.push(paintGeometry(rosette, colors.caps));

  // Tapered dark ferrule sleeve
  const ferrule = new THREE.CylinderGeometry(0.0042, 0.0115, ferruleH, 6, 1, true);
  ferrule.translate(0, apexY + 0.014 + ferruleH * 0.5, 0);
  parts.push(paintGeometry(ferrule, colors.ribs));

  // Pointed brass ferrule tip
  const ferruleTip = new THREE.ConeGeometry(0.0052, 0.020, 6, 1, true);
  ferruleTip.translate(0, apexY + 0.014 + ferruleH + 0.009, 0);
  parts.push(paintGeometry(ferruleTip, colors.caps));
}

/**
 * Build the 8-panel scalloped gentleman's canopy (open, half, or inverted) with full double-sided
 * thickness, brass rib-tip caps, sleek runner collar, and dark ribs.
 */
function buildOpenCanopy(state, colors, parts) {
  const N = 8;
  const isInverted = state === 'inverted';
  const isHalf = state === 'half';

  let profile;
  let scallopRScale;
  let scallopYOffset;
  let thickness;
  let runnerY;

  if (state === 'open') {
    // Fuller, graceful Savile Row gentleman's bell/dome curve
    profile = [
      [0.012, 0.818],
      [0.205, 0.790],
      [0.390, 0.712],
      [0.505, 0.578],
    ];
    scallopRScale = 0.918;
    scallopYOffset = 0.032;
    thickness = 0.009;
    runnerY = 0.568;
  } else if (isHalf) {
    profile = [
      [0.012, 0.818],
      [0.135, 0.742],
      [0.250, 0.602],
      [0.320, 0.432],
    ];
    scallopRScale = 0.910;
    scallopYOffset = 0.030;
    thickness = 0.009;
    runnerY = 0.445;
  } else {
    // Livelier upturned tulip curve blown inside-out by a gust
    profile = [
      [0.014, 0.688],
      [0.150, 0.712],
      [0.305, 0.812],
      [0.435, 0.948],
    ];
    scallopRScale = 0.915;
    scallopYOffset = -0.034; // crisp downward dip between upturned tulip tips
    thickness = 0.009;
    runnerY = 0.572;
  }

  const thickSign = -1;

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const panelColor = i % 2 === 0 ? colors.canopy : colors.canopyAlt;
    const innerColor = shadeHex(panelColor, 0.85);

    const pt = (r, y, ang) => new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);

    const pApex = new THREE.Vector3(0, profile[0][1] + 0.004, 0);
    const p1_0 = pt(profile[1][0], profile[1][1], a0);
    const p1_1 = pt(profile[1][0], profile[1][1], a1);
    const p2_0 = pt(profile[2][0], profile[2][1], a0);
    const p2_1 = pt(profile[2][0], profile[2][1], a1);
    const p3_0 = pt(profile[3][0], profile[3][1], a0);
    const p3_1 = pt(profile[3][0], profile[3][1], a1);
    const p3_m = pt(profile[3][0] * scallopRScale, profile[3][1] + scallopYOffset, am);

    const dy = thickness * thickSign;
    const inOff = (v, rShrink) => {
      const lenXZ = Math.hypot(v.x, v.z);
      const s = lenXZ > 1e-4 ? Math.max(0.005, lenXZ - rShrink) / lenXZ : 1;
      return new THREE.Vector3(v.x * s, v.y + dy, v.z * s);
    };

    const qApex = new THREE.Vector3(0, profile[0][1] + dy, 0);
    const q1_0 = inOff(p1_0, 0.005);
    const q1_1 = inOff(p1_1, 0.005);
    const q2_0 = inOff(p2_0, 0.006);
    const q2_1 = inOff(p2_1, 0.006);
    const q3_0 = inOff(p3_0, 0.007);
    const q3_1 = inOff(p3_1, 0.007);
    const q3_m = inOff(p3_m, 0.007);

    const midDir = new THREE.Vector3(Math.cos(am), 0, Math.sin(am));
    const refOuter = isInverted
      ? new THREE.Vector3(-midDir.x * 0.4, 1, -midDir.z * 0.4).normalize()
      : new THREE.Vector3(midDir.x * 0.4, 1, midDir.z * 0.4).normalize();
    const refInner = refOuter.clone().negate();

    const outerPos = [];
    pushTriOriented(outerPos, pApex, p1_1, p1_0, refOuter);
    pushTriOriented(outerPos, p1_0, p1_1, p2_1, refOuter);
    pushTriOriented(outerPos, p1_0, p2_1, p2_0, refOuter);
    pushTriOriented(outerPos, p2_0, p3_m, p3_0, refOuter);
    pushTriOriented(outerPos, p2_0, p2_1, p3_m, refOuter);
    pushTriOriented(outerPos, p2_1, p3_1, p3_m, refOuter);
    parts.push(makeTriGeo(outerPos, panelColor));

    const innerPos = [];
    pushTriOriented(innerPos, qApex, q1_0, q1_1, refInner);
    pushTriOriented(innerPos, q1_0, q2_1, q1_1, refInner);
    pushTriOriented(innerPos, q1_0, q2_0, q2_1, refInner);
    pushTriOriented(innerPos, q2_0, q3_0, q3_m, refInner);
    pushTriOriented(innerPos, q2_0, q3_m, q2_1, refInner);
    pushTriOriented(innerPos, q2_1, q3_m, q3_1, refInner);
    parts.push(makeTriGeo(innerPos, innerColor));

    // Rim thickness edge connecting outer rim to inner rim
    const rimPos = [];
    pushTriOriented(rimPos, p3_0, p3_m, q3_m, midDir);
    pushTriOriented(rimPos, p3_0, q3_m, q3_0, midDir);
    pushTriOriented(rimPos, p3_m, p3_1, q3_1, midDir);
    pushTriOriented(rimPos, p3_m, q3_1, q3_m, midDir);
    parts.push(makeTriGeo(rimPos, panelColor));

    // Plump brass rib-tip bead at rib i (p3_0)
    const tipDir = new THREE.Vector3().subVectors(p3_0, p2_0).normalize();
    const tipStart = p3_0.clone().addScaledVector(tipDir, -0.002);
    parts.push(makeTipCap(tipStart, tipDir, 0.0105, 0.028, colors.caps));

    // Dark ribs
    const runnerPt = new THREE.Vector3(Math.cos(a0) * 0.015, runnerY, Math.sin(a0) * 0.015);
    if (isInverted) {
      // Crisp dark ribs bowing from runner collar up through inverted mid-rib to tulip tips
      const midTop = p2_0.clone().add(new THREE.Vector3(0, 0.006, 0));
      const tipTop = p3_0.clone().add(new THREE.Vector3(0, 0.005, 0));
      const r1 = makeRodBetween(runnerPt, midTop, 0.0055, 0.0062, 3, colors.ribs, true);
      const r2 = makeRodBetween(midTop, tipTop, 0.0048, 0.0055, 3, colors.ribs, true);
      if (r1) parts.push(r1);
      if (r2) parts.push(r2);
    } else {
      const strutTarget = q2_0.clone().add(new THREE.Vector3(0, -0.002, 0));
      const strut = makeRodBetween(runnerPt, strutTarget, 0.0045, 0.0052, 3, colors.ribs, true);
      if (strut) parts.push(strut);
    }
  }

  // Sleek runner collar with brass trim ring & release catch on +z
  const runner = new THREE.CylinderGeometry(0.0165, 0.0185, 0.036, 6);
  runner.translate(0, runnerY, 0);
  parts.push(paintGeometry(runner, colors.ribs));

  const runnerLip = new THREE.CylinderGeometry(0.020, 0.020, 0.008, 6, 1, true);
  runnerLip.translate(0, runnerY - 0.014, 0);
  parts.push(paintGeometry(runnerLip, colors.caps));

  const catchBtn = new THREE.BoxGeometry(0.009, 0.013, 0.011);
  catchBtn.translate(0, runnerY + 0.002, 0.019);
  parts.push(paintGeometry(catchBtn, colors.caps));

  // Apex brass rosette + sleek ferrule
  const apexY = profile[0][1];
  buildApexAndFerrule(apexY, isInverted ? 0.092 : 0.090, colors, parts);

  // Main straight shaft from handle top (0.148) to canopy apex
  const shaftBot = 0.148;
  const shaftLen = apexY - shaftBot;
  const shaft = new THREE.CylinderGeometry(0.0092, 0.0092, shaftLen, 6, 1, true);
  shaft.translate(0, shaftBot + shaftLen * 0.5, 0);
  parts.push(paintGeometry(shaft, colors.ribs));

  // Smooth multi-segment wooden J-crook handle
  buildCrookHandle(shaftBot, colors.handle, colors.caps, parts);
}

/**
 * Build the closed furled umbrella state (~0.12 m wide x 0.92 m tall):
 * Crisp 8-pleated furled cone (alternating rib ridges & tucked fabric valleys),
 * wrap tie strap with overlapping tab & brass popper, gathered brass rib-tip caps,
 * sleek ferrule, shaft & smooth wooden J-crook handle.
 */
function buildClosedUmbrella(colors, parts) {
  const N = 8;
  const isTwoTone = colors.canopy.toLowerCase() !== colors.canopyAlt.toLowerCase();

  // Furled canopy from apex (0.818) down to gathered tips (0.242) with real pleat depth
  const rings = [
    { y: 0.818, r: 0.016, flute: 0.001 },
    { y: 0.650, r: 0.038, flute: 0.0065 },
    { y: 0.458, r: 0.055, flute: 0.0095 },
    { y: 0.312, r: 0.060, flute: 0.0105 },
    { y: 0.242, r: 0.026, flute: 0.0045 },
  ];

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const panelColor = i % 2 === 0 ? colors.canopy : colors.canopyAlt;
    // Slight crease shading on the tucked pleat half so folds read crisply on solid colourways too
    const valleyColor = isTwoTone ? panelColor : shadeHex(panelColor, 0.92);

    const posA = [];
    const posB = [];

    for (let k = 0; k < rings.length - 1; k++) {
      const rA = rings[k];
      const rB = rings[k + 1];
      const rAm = rA.r - rA.flute;
      const rBm = rB.r - rB.flute;

      const p00 = new THREE.Vector3(Math.cos(a0) * rA.r, rA.y, Math.sin(a0) * rA.r);
      const p0m = new THREE.Vector3(Math.cos(am) * rAm, rA.y, Math.sin(am) * rAm);
      const p01 = new THREE.Vector3(Math.cos(a1) * rA.r, rA.y, Math.sin(a1) * rA.r);

      const p10 = new THREE.Vector3(Math.cos(a0) * rB.r, rB.y, Math.sin(a0) * rB.r);
      const p1m = new THREE.Vector3(Math.cos(am) * rBm, rB.y, Math.sin(am) * rBm);
      const p11 = new THREE.Vector3(Math.cos(a1) * rB.r, rB.y, Math.sin(a1) * rB.r);

      const refA = new THREE.Vector3(Math.cos((a0 + am) * 0.5), 0, Math.sin((a0 + am) * 0.5));
      const refB = new THREE.Vector3(Math.cos((am + a1) * 0.5), 0, Math.sin((am + a1) * 0.5));

      pushTriOriented(posA, p00, p0m, p1m, refA);
      pushTriOriented(posA, p00, p1m, p10, refA);

      pushTriOriented(posB, p0m, p01, p11, refB);
      pushTriOriented(posB, p0m, p11, p1m, refB);
    }

    // Bottom cap to shaft
    const rBot = rings[rings.length - 1];
    const rBotM = rBot.r - rBot.flute;
    const b0 = new THREE.Vector3(Math.cos(a0) * rBot.r, rBot.y, Math.sin(a0) * rBot.r);
    const bm = new THREE.Vector3(Math.cos(am) * rBotM, rBot.y, Math.sin(am) * rBotM);
    const b1 = new THREE.Vector3(Math.cos(a1) * rBot.r, rBot.y, Math.sin(a1) * rBot.r);
    const bC = new THREE.Vector3(0, rBot.y, 0);
    pushTriOriented(posA, b0, bm, bC, new THREE.Vector3(0, -1, 0));
    pushTriOriented(posB, bm, b1, bC, new THREE.Vector3(0, -1, 0));

    parts.push(makeTriGeo(posA, panelColor));
    parts.push(makeTriGeo(posB, valleyColor));

    // Gathered brass rib-tip bead peeking neatly at the base of each pleat ridge
    const tipStart = new THREE.Vector3(Math.cos(a0) * 0.025, 0.246, Math.sin(a0) * 0.025);
    const tipDir = new THREE.Vector3(Math.cos(a0) * 0.10, -1, Math.sin(a0) * 0.10).normalize();
    parts.push(makeTipCap(tipStart, tipDir, 0.0068, 0.020, colors.caps));
  }

  // Contoured wrap tie strap around the pleated cone at y = 0.458
  const strapColor = shadeHex(colors.canopy, 0.78);
  const strap = new THREE.CylinderGeometry(0.0565, 0.0585, 0.032, 8);
  strap.translate(0, 0.458, 0);
  parts.push(paintGeometry(strap, strapColor));

  // Crisp overlapping strap tongue + brass popper stud on +z
  const tab = new THREE.BoxGeometry(0.026, 0.028, 0.011);
  tab.translate(0.009, 0.458, 0.056);
  parts.push(paintGeometry(tab, shadeHex(colors.canopy, 0.72)));

  const popper = new THREE.CylinderGeometry(0.0085, 0.0092, 0.008, 6);
  popper.rotateX(Math.PI / 2);
  popper.translate(0.011, 0.458, 0.063);
  parts.push(paintGeometry(popper, colors.caps));

  // Apex brass rosette + sleek ferrule
  buildApexAndFerrule(0.818, 0.084, colors, parts);

  // Exposed lower shaft + smooth wooden J-crook handle
  const shaftBot = 0.148;
  const shaftLen = 0.252 - shaftBot;
  const shaft = new THREE.CylinderGeometry(0.0092, 0.0092, shaftLen, 6, 1, true);
  shaft.translate(0, shaftBot + shaftLen * 0.5, 0);
  parts.push(paintGeometry(shaft, colors.ribs));

  buildCrookHandle(shaftBot, colors.handle, colors.caps, parts);
}

export function createAsset(opts = {}) {
  const state = params.state.options.includes(opts.state) ? opts.state : params.state.default;
  const cwName = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const base = COLORWAYS[cwName];

  const canopy = opts.canopy ?? base.canopy;
  const canopyAlt =
    opts.canopyAlt ??
    (opts.canopy !== undefined && base.canopyAlt === base.canopy ? opts.canopy : base.canopyAlt);

  const colors = {
    canopy,
    canopyAlt,
    ribs: opts.ribs ?? base.ribs,
    handle: opts.handle ?? base.handle,
    caps: opts.caps ?? base.caps,
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const parts = [];
  if (state === 'closed') {
    buildClosedUmbrella(colors, parts);
  } else {
    buildOpenCanopy(state, colors, parts);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  // Guarantee lowest vertex sits at exactly y = 0
  merged.computeBoundingBox();
  const minY = merged.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) {
    merged.translate(0, -minY, 0);
  }

  const root = new THREE.Group();
  root.name = 'rain-umbrella';
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'umbrella-body';
  root.add(mesh);

  return root;
}

export default createAsset;
