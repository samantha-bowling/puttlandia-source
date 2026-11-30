import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  'wheel-fl': { axis: 'x', range: [0, 360], type: 'spin' },
  'wheel-fr': { axis: 'x', range: [0, 360], type: 'spin' },
  'wheel-rl': { axis: 'x', range: [0, 360], type: 'spin' },
  'wheel-rr': { axis: 'x', range: [0, 360], type: 'spin' },
  'steer-fl': { axis: 'y', range: [-30, 30] },
  'steer-fr': { axis: 'y', range: [-30, 30] },
};

const COLORWAYS = {
  clubhouse: {
    body: '#f9f5ec',
    canopy: '#5f8a4a',
    seat: '#7c6a4e',
    trim: '#c9ced8',
    fringe: '#f9f5ec',
    bag: '#2a3f8f',
    bagAccent: '#e1af0f',
  },
  'country-club': {
    body: '#2a3f8f',
    canopy: '#f9f5ec',
    seat: '#7c6a4e',
    trim: '#c9ced8',
    fringe: '#2a3f8f',
    bag: '#b63735',
    bagAccent: '#f9f5ec',
  },
  sherbet: {
    body: '#e98aa6',
    canopy: '#f9f5ec',
    seat: '#e8e4de',
    trim: '#c9ced8',
    fringe: '#b63735',
    bag: '#5f8a4a',
    bagAccent: '#e8a825',
  },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'clubhouse',
    options: ['clubhouse', 'country-club', 'sherbet'],
  },
  body: { type: 'color', default: COLORWAYS.clubhouse.body },
  canopy: { type: 'color', default: COLORWAYS.clubhouse.canopy },
  seat: { type: 'color', default: COLORWAYS.clubhouse.seat },
  trim: { type: 'color', default: COLORWAYS.clubhouse.trim },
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

function pushPart(parts, geo, colorHex) {
  parts.push(paintGeometry(geo, colorHex));
  geo.dispose();
}

function makeChamferedRectShape(w, h, cut) {
  const hw = w / 2;
  const hh = h / 2;
  const c = Math.min(cut, hw * 0.45, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hh);
  s.lineTo(hw - c, -hh);
  s.lineTo(hw, -hh + c);
  s.lineTo(hw, hh - c);
  s.lineTo(hw - c, hh);
  s.lineTo(-hw + c, hh);
  s.lineTo(-hw, hh - c);
  s.lineTo(-hw, -hh + c);
  s.closePath();
  return s;
}

// Revolved strip around X axis with outward-facing normals (profile ordered -x -> +x)
function makeRevolvedX(profile, segments) {
  const positions = [];
  for (let i = 0; i < segments; i++) {
    const a0 = ((i + 0.5) / segments) * Math.PI * 2;
    const a1 = ((i + 1.5) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    for (let j = 0; j < profile.length - 1; j++) {
      const [x0, r0] = profile[j];
      const [x1, r1] = profile[j + 1];
      const p00 = [x0, r0 * c0, r0 * s0];
      const p01 = [x0, r0 * c1, r0 * s1];
      const p10 = [x1, r1 * c0, r1 * s0];
      const p11 = [x1, r1 * c1, r1 * s1];
      positions.push(...p00, ...p01, ...p11, ...p00, ...p11, ...p10);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

const WHEEL_SEGS = 8;
const WHEEL_R = 0.238;
const WY = WHEEL_R * Math.cos(Math.PI / WHEEL_SEGS); // exact flat bottom sits at y = 0

function makeWheelMesh(name, isLeft, trimColor, material) {
  const parts = [];
  const tyreDark = '#211f1d';
  const sidewallDark = '#33312f';
  const s = isLeft ? 1 : -1;

  // Chunky chamfered Polyfork tyre (8-sided, flat bottom at y = -WY -> 0 world)
  const tyreProfile = isLeft
    ? [
        [-0.078, WHEEL_R],
        [0.066, WHEEL_R],
        [0.082, 0.214],
        [0.072, 0.138],
      ]
    : [
        [-0.072, 0.138],
        [-0.082, 0.214],
        [-0.066, WHEEL_R],
        [0.078, WHEEL_R],
      ];
  pushPart(parts, makeRevolvedX(tyreProfile, WHEEL_SEGS), tyreDark);

  // Inner backing disc so wheel is completely solid from underneath (clears y = 0 cleanly)
  const innerDisc = new THREE.CircleGeometry(WHEEL_R * 0.85, 4);
  innerDisc.rotateY(isLeft ? -Math.PI / 2 : Math.PI / 2);
  innerDisc.translate(-s * 0.078, 0, 0);
  pushPart(parts, innerDisc, sidewallDark);

  // Recessed metallic rim dish on outer face
  const dishWall = isLeft
    ? [
        [0.072, 0.138],
        [0.054, 0.118],
      ]
    : [
        [-0.054, 0.118],
        [-0.072, 0.138],
      ];
  pushPart(parts, makeRevolvedX(dishWall, WHEEL_SEGS), trimColor);

  const rimFace = new THREE.CircleGeometry(0.118, WHEEL_SEGS);
  rimFace.rotateY(isLeft ? Math.PI / 2 : -Math.PI / 2);
  rimFace.translate(s * 0.054, 0, 0);
  pushPart(parts, rimFace, trimColor);

  // Domed center hubcap boss
  const hubcap = new THREE.CylinderGeometry(0.044, 0.054, 0.022, 4, 1, true);
  hubcap.rotateZ(Math.PI / 2);
  hubcap.translate(s * 0.064, 0, 0);
  pushPart(parts, hubcap, trimColor);

  const hubTop = new THREE.CircleGeometry(0.044, 4);
  hubTop.rotateY(isLeft ? Math.PI / 2 : -Math.PI / 2);
  hubTop.translate(s * 0.075, 0, 0);
  pushPart(parts, hubTop, trimColor);

  // Two crisp crossed wheel spokes inside the recessed dish so wheel spin reads clearly
  const spoke1 = new THREE.PlaneGeometry(0.024, 0.21);
  spoke1.rotateY(isLeft ? Math.PI / 2 : -Math.PI / 2);
  spoke1.translate(s * 0.057, 0, 0);
  pushPart(parts, spoke1, sidewallDark);

  const spoke2 = new THREE.PlaneGeometry(0.21, 0.024);
  spoke2.rotateY(isLeft ? Math.PI / 2 : -Math.PI / 2);
  spoke2.translate(s * 0.057, 0, 0);
  pushPart(parts, spoke2, sidewallDark);

  const mesh = new THREE.Mesh(mergeGeometries(parts, false), material);
  mesh.name = `${name}-mesh`;
  return mesh;
}

function addPostBetween(parts, p0, p1, radius, colorHex, sides = 4) {
  const v0 = new THREE.Vector3(...p0);
  const v1 = new THREE.Vector3(...p1);
  const dir = v1.clone().sub(v0);
  const len = dir.length();
  const cyl = new THREE.CylinderGeometry(radius, radius, len, sides, 1, true);
  const mid = v0.clone().add(v1).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  cyl.applyMatrix4(mat);
  pushPart(parts, cyl, colorHex);
}

// Clean symmetric scalloped valance (3 tris front + 3 back per scallop = 6 tris)
function makeCleanScallopedValance(length, height, count) {
  const positions = [];
  const halfL = length / 2;
  const seg = length / count;
  for (let i = 0; i < count; i++) {
    const x0 = -halfL + i * seg;
    const xm = x0 + seg * 0.5;
    const x1 = x0 + seg;
    const tl = [x0, 0, 0.004];
    const tr = [x1, 0, 0.004];
    const bm = [xm, -height, 0.004];
    const bl = [x0, -height * 0.44, 0.004];
    const br = [x1, -height * 0.44, 0.004];
    positions.push(...tl, ...bl, ...tr, ...tr, ...bl, ...br, ...bl, ...bm, ...br);
    const tlB = [x0, 0, -0.004];
    const trB = [x1, 0, -0.004];
    const bmB = [xm, -height, -0.004];
    const blB = [x0, -height * 0.44, -0.004];
    const brB = [x1, -height * 0.44, -0.004];
    positions.push(...trB, ...blB, ...tlB, ...brB, ...blB, ...trB, ...brB, ...bmB, ...blB);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// Lean integrated polygonal wheel arch flare (16 tris each, outward-facing)
function makeWheelArchFlare(thickness) {
  const ht = thickness / 2;
  const pts = [
    [-0.24, -0.085],
    [-0.16, 0.020],
    [0.16, 0.020],
    [0.24, -0.085],
  ];
  const inner = [
    [-0.20, -0.098],
    [-0.135, -0.018],
    [0.135, -0.018],
    [0.20, -0.098],
  ];
  const positions = [];
  function quad(a, b, c, d) {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  for (let i = 0; i < 3; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1];
    const [iz0, iy0] = inner[i], [iz1, iy1] = inner[i + 1];
    // Top outer ridge (normal pointing outward/up)
    quad([-ht, y0, z0], [-ht, y1, z1], [ht, y1, z1], [ht, y0, z0]);
    // Outer face (+x)
    quad([ht, iy0, iz0], [ht, iy1, iz1], [ht, y1, z1], [ht, y0, z0]);
    // Outer face (-x)
    quad([-ht, y0, z0], [-ht, y1, z1], [-ht, iy1, iz1], [-ht, iy0, iz0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createAsset(opts = {}) {
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwKey];

  const bodyColor = opts.body ?? cw.body;
  const canopyColor = opts.canopy ?? cw.canopy;
  const seatColor = opts.seat ?? cw.seat;
  const trimColor = opts.trim ?? cw.trim;
  const fringeColor = cw.fringe;
  const bagColor = cw.bag;
  const bagAccent = cw.bagAccent;

  const dark = '#211f1d';
  const charcoal = '#33312f';
  const cream = '#f9f5ec';
  const warmCream = '#e8e4de';
  const tailRed = '#b63735';
  const amber = '#e8a825';
  const brass = '#e1af0f';
  const seatShade = '#574836';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'golf-cart';

  const bodyParts = [];

  // --- Underbody Chassis Frame & Axles (|x| <= 0.27 clears steered front wheels cleanly) ---
  const chassisSpine = new THREE.BoxGeometry(0.52, 0.11, 2.04);
  chassisSpine.translate(0, 0.24, 0.02);
  pushPart(bodyParts, chassisSpine, dark);

  const frontAxle = new THREE.CylinderGeometry(0.030, 0.030, 0.92, 4, 1, true);
  frontAxle.rotateZ(Math.PI / 2);
  frontAxle.translate(0, WY, 0.76);
  pushPart(bodyParts, frontAxle, charcoal);

  const rearAxle = new THREE.CylinderGeometry(0.036, 0.036, 0.92, 4, 1, true);
  rearAxle.rotateZ(Math.PI / 2);
  rearAxle.translate(0, WY, -0.72);
  pushPart(bodyParts, rearAxle, charcoal);

  // --- Cabin Floorboard, Step-In Running Boards & Clean Smooth Decal-Ready Side Panels ---
  const floorboard = new THREE.BoxGeometry(1.08, 0.07, 0.90);
  floorboard.translate(0, 0.315, 0.01);
  pushPart(bodyParts, floorboard, charcoal);

  for (const side of [-1, 1]) {
    // One clean smooth unbroken side panel per side between wheels for game decals
    const sidePanel = new THREE.BoxGeometry(0.068, 0.31, 0.86);
    sidePanel.translate(side * 0.545, 0.485, 0.01);
    pushPart(bodyParts, sidePanel, bodyColor);

    // Contour-matched chrome rocker sill / step-in trim bar
    const rockerSill = new THREE.BoxGeometry(0.088, 0.052, 0.88);
    rockerSill.translate(side * 0.556, 0.31, 0.01);
    pushPart(bodyParts, rockerSill, trimColor);

    // Dark rubber step-in grip pad on top of sill
    const stepPad = new THREE.PlaneGeometry(0.62, 0.048);
    stepPad.rotateX(-Math.PI / 2);
    stepPad.rotateY(Math.PI / 2);
    stepPad.translate(side * 0.566, 0.338, 0.01);
    pushPart(bodyParts, stepPad, dark);

    // Upper chrome waist accent strip
    const waistTrim = new THREE.PlaneGeometry(0.86, 0.026);
    waistTrim.rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    waistTrim.translate(side * 0.581, 0.622, 0.01);
    pushPart(bodyParts, waistTrim, trimColor);
  }

  // --- Sculpted Polyfork Rounded Front Bonnet / Cowl (above front wheel arch clearance y >= 0.51) ---
  const noseInner = new THREE.BoxGeometry(0.52, 0.25, 0.58);
  noseInner.translate(0, 0.41, 0.76);
  pushPart(bodyParts, noseInner, bodyColor);

  // Contoured sloped bonnet profile extruded across width (clean chamfered silhouette)
  const bonnetProfile = new THREE.Shape();
  bonnetProfile.moveTo(0.43, 0.51);
  bonnetProfile.lineTo(1.06, 0.51);
  bonnetProfile.lineTo(1.10, 0.61);
  bonnetProfile.lineTo(1.06, 0.78);
  bonnetProfile.lineTo(0.94, 0.84);
  bonnetProfile.lineTo(0.56, 0.89);
  bonnetProfile.lineTo(0.43, 0.95);
  bonnetProfile.closePath();

  const bonnetGeo = new THREE.ExtrudeGeometry(bonnetProfile, {
    depth: 1.12,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  bonnetGeo.translate(0, 0, -0.56);
  bonnetGeo.rotateY(-Math.PI / 2);
  pushPart(bodyParts, bonnetGeo, bodyColor);

  // Chunky integrated wheel-arch fender flares over all 4 wheel wells (clears steered wheels cleanly)
  for (const side of [-1, 1]) {
    for (const wz of [0.76, -0.72]) {
      const arch = makeWheelArchFlare(0.068);
      arch.translate(side * 0.576, 0.532, wz);
      pushPart(bodyParts, arch, bodyColor);
    }
  }

  // --- Front Fascia: Recessed Chrome Grille, Bezelled Round Headlamps & Amber Turn Pips ---
  const grilleBezel = new THREE.BoxGeometry(0.48, 0.17, 0.026);
  grilleBezel.translate(0, 0.645, 1.090);
  pushPart(bodyParts, grilleBezel, trimColor);

  const grilleCavity = new THREE.PlaneGeometry(0.42, 0.128);
  grilleCavity.translate(0, 0.645, 1.105);
  pushPart(bodyParts, grilleCavity, dark);

  for (const gy of [0.618, 0.672]) {
    const slat = new THREE.PlaneGeometry(0.40, 0.018);
    slat.translate(0, gy, 1.108);
    pushPart(bodyParts, slat, trimColor);
  }

  // Round chrome-bezelled headlamps with recessed warm cream lenses + amber indicator pips
  for (const side of [-1, 1]) {
    const lampPod = new THREE.CylinderGeometry(0.094, 0.100, 0.048, 8, 1, true);
    lampPod.rotateX(Math.PI / 2);
    lampPod.translate(side * 0.37, 0.695, 1.076);
    pushPart(bodyParts, lampPod, trimColor);

    const lampRim = new THREE.CircleGeometry(0.094, 8);
    lampRim.translate(side * 0.37, 0.695, 1.100);
    pushPart(bodyParts, lampRim, trimColor);

    const lampDark = new THREE.CircleGeometry(0.078, 8);
    lampDark.translate(side * 0.37, 0.695, 1.103);
    pushPart(bodyParts, lampDark, charcoal);

    const lampLens = new THREE.CircleGeometry(0.067, 8);
    lampLens.translate(side * 0.37, 0.695, 1.106);
    pushPart(bodyParts, lampLens, cream);

    const indicator = new THREE.PlaneGeometry(0.092, 0.032);
    indicator.translate(side * 0.37, 0.568, 1.095);
    pushPart(bodyParts, indicator, amber);
  }

  // --- Sculpted Rear Body Deck, Quarter Panels & Tail-Lamp Clusters ---
  const rearShape = makeChamferedRectShape(1.14, 0.68, 0.07);
  const rearDeck = new THREE.ExtrudeGeometry(rearShape, {
    depth: 0.33,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  rearDeck.rotateX(-Math.PI / 2);
  rearDeck.translate(0, 0.515, -0.74);
  pushPart(bodyParts, rearDeck, bodyColor);

  const rearLower = new THREE.BoxGeometry(1.06, 0.22, 0.10);
  rearLower.translate(0, 0.43, -1.03);
  pushPart(bodyParts, rearLower, bodyColor);

  const plateRecess = new THREE.PlaneGeometry(0.32, 0.12);
  plateRecess.rotateY(Math.PI);
  plateRecess.translate(0, 0.66, -1.084);
  pushPart(bodyParts, plateRecess, charcoal);

  // Two rear tail-lamp clusters (chrome bezel + red brake lens + amber turn pip)
  for (const side of [-1, 1]) {
    const tailBezel = new THREE.BoxGeometry(0.17, 0.086, 0.024);
    tailBezel.translate(side * 0.39, 0.68, -1.082);
    pushPart(bodyParts, tailBezel, trimColor);

    const tailRedLens = new THREE.PlaneGeometry(0.095, 0.056);
    tailRedLens.rotateY(Math.PI);
    tailRedLens.translate(side * 0.365, 0.68, -1.096);
    pushPart(bodyParts, tailRedLens, tailRed);

    const tailAmberLens = new THREE.PlaneGeometry(0.042, 0.056);
    tailAmberLens.rotateY(Math.PI);
    tailAmberLens.translate(side * 0.442, 0.68, -1.096);
    pushPart(bodyParts, tailAmberLens, amber);
  }

  // --- Chrome Front & Rear Bumpers with Vintage Overrider Guards (z = -1.20 .. +1.20) ---
  for (const [zPos, dir] of [[1.155, 1], [-1.155, -1]]) {
    const bumperBar = new THREE.BoxGeometry(1.08, 0.082, 0.088);
    bumperBar.translate(0, 0.34, zPos);
    pushPart(bodyParts, bumperBar, trimColor);

    for (const side of [-1, 1]) {
      const endCap = new THREE.BoxGeometry(0.056, 0.076, 0.084);
      endCap.translate(side * 0.562, 0.34, zPos);
      pushPart(bodyParts, endCap, dark);

      const guard = new THREE.BoxGeometry(0.046, 0.150, 0.056);
      guard.translate(side * 0.26, 0.375, zPos + dir * 0.022);
      pushPart(bodyParts, guard, trimColor);

      const guardFace = new THREE.PlaneGeometry(0.036, 0.105);
      if (dir < 0) guardFace.rotateY(Math.PI);
      guardFace.translate(side * 0.26, 0.375, zPos + dir * 0.052);
      pushPart(bodyParts, guardFace, dark);
    }
  }

  // --- Sculpted Dashboard, Instrument Pod, Steering Column/Wheel & Floor Pedals ---
  const dashUpper = new THREE.BoxGeometry(1.06, 0.12, 0.18);
  dashUpper.translate(0, 0.90, 0.47);
  pushPart(bodyParts, dashUpper, charcoal);

  const binnacle = new THREE.BoxGeometry(0.28, 0.10, 0.11);
  binnacle.translate(-0.26, 0.96, 0.45);
  pushPart(bodyParts, binnacle, dark);

  const dialFace = new THREE.CircleGeometry(0.040, 8);
  dialFace.rotateY(Math.PI);
  dialFace.translate(-0.26, 0.965, 0.392);
  pushPart(bodyParts, dialFace, cream);

  const gloveTrim = new THREE.PlaneGeometry(0.26, 0.024);
  gloveTrim.rotateY(Math.PI);
  gloveTrim.translate(0.26, 0.90, 0.378);
  pushPart(bodyParts, gloveTrim, trimColor);

  // Twin floor pedals (driver side x = -0.26)
  for (const px of [-0.33, -0.20]) {
    const pedal = new THREE.PlaneGeometry(0.060, 0.092);
    pedal.rotateY(Math.PI);
    pedal.rotateX(0.55);
    pedal.translate(px, 0.41, 0.36);
    pushPart(bodyParts, pedal, dark);
  }

  // Angled steering column + 3-spoke steering wheel
  addPostBetween(bodyParts, [-0.26, 0.36, 0.48], [-0.26, 0.97, 0.25], 0.024, charcoal, 4);

  const wheelRing = new THREE.TorusGeometry(0.135, 0.018, 3, 8);
  wheelRing.rotateX(0.45);
  wheelRing.translate(-0.26, 0.99, 0.23);
  pushPart(bodyParts, wheelRing, dark);

  const wheelHub = new THREE.BoxGeometry(0.054, 0.054, 0.026);
  wheelHub.rotateX(0.45);
  wheelHub.translate(-0.26, 0.99, 0.23);
  pushPart(bodyParts, wheelHub, trimColor);

  const spokeH = new THREE.BoxGeometry(0.24, 0.020, 0.014);
  spokeH.rotateX(0.45);
  spokeH.translate(-0.26, 0.99, 0.23);
  pushPart(bodyParts, spokeH, trimColor);

  const spokeV = new THREE.BoxGeometry(0.022, 0.12, 0.014);
  spokeV.rotateX(0.45);
  spokeV.translate(-0.26, 0.935, 0.255);
  pushPart(bodyParts, spokeV, trimColor);

  // --- Plush Tufted Bench Seat, Backrest & Curved Side Armrests ---
  const seatBox = new THREE.BoxGeometry(1.00, 0.27, 0.50);
  seatBox.translate(0, 0.49, -0.21);
  pushPart(bodyParts, seatBox, bodyColor);

  // Two plush side-by-side tufted seat cushions + backrests (clean seam between seats)
  for (const sx of [-0.26, 0.26]) {
    const cushion = new THREE.BoxGeometry(0.49, 0.14, 0.49);
    cushion.translate(sx, 0.695, -0.19);
    pushPart(bodyParts, cushion, seatColor);

    const backPad = new THREE.BoxGeometry(0.48, 0.36, 0.13);
    backPad.rotateX(-0.14);
    backPad.translate(sx, 0.985, -0.44);
    pushPart(bodyParts, backPad, seatColor);
  }

  for (const side of [-1, 1]) {
    const armPad = new THREE.BoxGeometry(0.068, 0.050, 0.40);
    armPad.translate(side * 0.525, 0.835, -0.22);
    pushPart(bodyParts, armPad, seatShade);

    addPostBetween(bodyParts, [side * 0.525, 0.64, -0.05], [side * 0.525, 0.82, -0.06], 0.014, trimColor, 4);
    addPostBetween(bodyParts, [side * 0.525, 0.64, -0.39], [side * 0.525, 0.82, -0.39], 0.014, trimColor, 4);
  }

  // --- Four Slim Canopy Struts, Corner Grab Handles & Half-Windscreen Bar ---
  for (const side of [-1, 1]) {
    addPostBetween(bodyParts, [side * 0.50, 0.90, 0.50], [side * 0.50, 1.71, 0.39], 0.018, charcoal, 4);
    addPostBetween(bodyParts, [side * 0.50, 0.83, -0.68], [side * 0.50, 1.71, -0.68], 0.018, charcoal, 4);
    addPostBetween(bodyParts, [side * 0.50, 1.38, 0.43], [side * 0.50, 1.56, 0.32], 0.012, trimColor, 4);
  }

  const windBarMid = new THREE.BoxGeometry(1.00, 0.024, 0.024);
  windBarMid.translate(0, 1.34, 0.44);
  pushPart(bodyParts, windBarMid, trimColor);

  // --- Crowned Canopy Roof & Genuine Scalloped Fringe Valance (top at exact y = 1.80) ---
  const canopyShape = makeChamferedRectShape(1.24, 1.48, 0.09);
  const canopyBase = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 0.068,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  canopyBase.rotateX(-Math.PI / 2);
  canopyBase.translate(0, 1.696, -0.14);
  pushPart(bodyParts, canopyBase, canopyColor);

  const canopyCrown = new THREE.BoxGeometry(1.04, 0.036, 1.26);
  canopyCrown.translate(0, 1.782, -0.14);
  pushPart(bodyParts, canopyCrown, canopyColor);

  // Crisp scalloped fringe valance around all 4 sides
  const frontValance = makeCleanScallopedValance(1.16, 0.092, 4);
  frontValance.translate(0, 1.700, 0.59);
  pushPart(bodyParts, frontValance, fringeColor);

  const backValance = makeCleanScallopedValance(1.16, 0.092, 4);
  backValance.translate(0, 1.700, -0.87);
  pushPart(bodyParts, backValance, fringeColor);

  for (const xEdge of [-0.61, 0.61]) {
    const sideValance = makeCleanScallopedValance(1.40, 0.092, 4);
    sideValance.rotateY(Math.PI / 2);
    sideValance.translate(xEdge, 1.700, -0.14);
    pushPart(bodyParts, sideValance, fringeColor);
  }

  // --- Rear Golf Bag Cradle, Strapped Golf Bag & 3 Clubs (Driver, Iron, Brass Putter) ---
  const bagShelf = new THREE.BoxGeometry(0.76, 0.042, 0.28);
  bagShelf.translate(0, 0.56, -1.03);
  pushPart(bodyParts, bagShelf, charcoal);

  const bagRail = new THREE.BoxGeometry(0.76, 0.024, 0.024);
  bagRail.translate(0, 1.05, -0.95);
  pushPart(bodyParts, bagRail, trimColor);
  for (const side of [-1, 1]) {
    addPostBetween(bodyParts, [side * 0.37, 0.58, -1.06], [side * 0.37, 1.05, -0.95], 0.014, trimColor, 4);
  }

  const bagGroupGeo = [];
  const bagBody = new THREE.CylinderGeometry(0.148, 0.130, 0.72, 6, 1, true);
  bagBody.translate(0, 0.36, 0);
  pushPart(bagGroupGeo, bagBody, bagColor);

  const bagCollar = new THREE.CylinderGeometry(0.158, 0.150, 0.085, 6, 1, true);
  bagCollar.translate(0, 0.715, 0);
  pushPart(bagGroupGeo, bagCollar, warmCream);

  const bagTop = new THREE.CircleGeometry(0.158, 6);
  bagTop.rotateX(-Math.PI / 2);
  bagTop.translate(0, 0.7575, 0);
  pushPart(bagGroupGeo, bagTop, dark);

  const bagBase = new THREE.CylinderGeometry(0.140, 0.140, 0.07, 6, 1, true);
  bagBase.translate(0, 0.035, 0);
  pushPart(bagGroupGeo, bagBase, dark);

  const bagPocket = new THREE.BoxGeometry(0.17, 0.34, 0.075);
  bagPocket.translate(0, 0.30, -0.142);
  pushPart(bagGroupGeo, bagPocket, bagAccent);

  const bagStrap = new THREE.CylinderGeometry(0.154, 0.154, 0.045, 6, 1, true);
  bagStrap.translate(0, 0.46, 0);
  pushPart(bagGroupGeo, bagStrap, dark);

  const buckle = new THREE.BoxGeometry(0.055, 0.055, 0.032);
  buckle.translate(0, 0.46, -0.165);
  pushPart(bagGroupGeo, buckle, brass);

  const clubSpecs = [
    { x: -0.060, z: 0.025, h: 0.36, rx: -0.12, rz: 0.16, headColor: dark, shape: 'driver' },
    { x: 0.005, z: -0.030, h: 0.28, rx: 0.07, rz: -0.02, headColor: trimColor, shape: 'iron' },
    { x: 0.070, z: 0.035, h: 0.23, rx: -0.07, rz: -0.17, headColor: brass, shape: 'putter' },
  ];
  for (const c of clubSpecs) {
    const shaft = new THREE.CylinderGeometry(0.008, 0.008, c.h, 4, 1, true);
    shaft.translate(0, c.h / 2, 0);
    let head;
    if (c.shape === 'driver') {
      head = new THREE.BoxGeometry(0.074, 0.058, 0.084);
    } else if (c.shape === 'putter') {
      head = new THREE.BoxGeometry(0.082, 0.028, 0.026);
    } else {
      head = new THREE.BoxGeometry(0.064, 0.038, 0.020);
    }
    head.translate(0.024, c.h, 0);

    const m = new THREE.Matrix4()
      .makeTranslation(c.x, 0.72, c.z)
      .multiply(new THREE.Matrix4().makeRotationX(c.rx))
      .multiply(new THREE.Matrix4().makeRotationZ(c.rz));

    shaft.applyMatrix4(m);
    head.applyMatrix4(m);
    pushPart(bagGroupGeo, shaft, trimColor);
    pushPart(bagGroupGeo, head, c.headColor);
  }

  const bagTransform = new THREE.Matrix4()
    .makeTranslation(0.14, 0.58, -1.02)
    .multiply(new THREE.Matrix4().makeRotationX(0.14));
  for (const g of bagGroupGeo) {
    g.applyMatrix4(bagTransform);
    bodyParts.push(g);
  }

  const bodyMesh = new THREE.Mesh(mergeGeometries(bodyParts, false), material);
  bodyMesh.name = 'cart-body';
  root.add(bodyMesh);

  // --- Moving Wheel & Steer Groups (exact motor-pool hierarchy) ---
  const steerFL = new THREE.Group();
  steerFL.name = 'steer-fl';
  steerFL.position.set(0.515, WY, 0.76);
  root.add(steerFL);

  const wheelFL = new THREE.Group();
  wheelFL.name = 'wheel-fl';
  wheelFL.position.set(0, 0, 0);
  wheelFL.add(makeWheelMesh('wheel-fl', true, trimColor, material));
  steerFL.add(wheelFL);

  const steerFR = new THREE.Group();
  steerFR.name = 'steer-fr';
  steerFR.position.set(-0.515, WY, 0.76);
  root.add(steerFR);

  const wheelFR = new THREE.Group();
  wheelFR.name = 'wheel-fr';
  wheelFR.position.set(0, 0, 0);
  wheelFR.add(makeWheelMesh('wheel-fr', false, trimColor, material));
  steerFR.add(wheelFR);

  const wheelRL = new THREE.Group();
  wheelRL.name = 'wheel-rl';
  wheelRL.position.set(0.515, WY, -0.72);
  wheelRL.add(makeWheelMesh('wheel-rl', true, trimColor, material));
  root.add(wheelRL);

  const wheelRR = new THREE.Group();
  wheelRR.name = 'wheel-rr';
  wheelRR.position.set(-0.515, WY, -0.72);
  wheelRR.add(makeWheelMesh('wheel-rr', false, trimColor, material));
  root.add(wheelRR);

  return root;
}

export default createAsset;
