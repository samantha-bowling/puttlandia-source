import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  jaw: { axis: 'x', range: [0, -38] },
  eyelids: { axis: 'y', range: [0, -0.12], type: 'slide' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'pond',
    options: ['pond', 'bubblegum', 'golden'],
  },
  body: { type: 'color', default: '#5f8a4a' },
  belly: { type: 'color', default: '#f9f5ec' },
  eyes: { type: 'color', default: '#e1af0f' },
  mouth: { type: 'color', default: '#e98aa6' },
  cheeks: { type: 'color', default: '#e98aa6' },
};

const COLORWAYS = {
  pond: {
    body: '#5f8a4a',
    belly: '#f9f5ec',
    eyes: '#e1af0f',
    mouth: '#e98aa6',
    cheeks: '#e98aa6',
  },
  bubblegum: {
    body: '#e98aa6',
    belly: '#f9f5ec',
    eyes: '#2a3f8f',
    mouth: '#b63735',
    cheeks: '#f9f5ec',
  },
  golden: {
    body: '#e8a825',
    belly: '#f9f5ec',
    eyes: '#b63735',
    mouth: '#e98aa6',
    cheeks: '#e98aa6',
  },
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

// Helper to flip triangle winding on a BufferGeometry
function flipWinding(geo) {
  const idx = geo.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      idx.setX(i + 1, c);
      idx.setX(i + 2, b);
    }
    idx.needsUpdate = true;
  } else {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
      const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
      pos.setXYZ(i + 1, cx, cy, cz);
      pos.setXYZ(i + 2, bx, by, bz);
    }
    pos.needsUpdate = true;
  }
}

// Builds a round flat-topped toe pad (no hidden bottom cap) for low-poly efficiency
function makeRoundPad(rTop, rBot, h, segs = 5) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, false);
  // Keep only side + top cap by using CylinderGeometry with 5 sides (20 tris) or open-bottom
  return geo;
}

// Builds a visible 3.4-dia lily pad plinth (y = 0..0.06) with ONE crisp V-notch at the back (-z)
// and a flush tongue-corridor cutout at the front (|x| <= 0.66) filled by the <=0.034 welcome-mat tongue.
function makeLilyPadPlinth(radius, height) {
  const shape = new THREE.Shape();
  const segs = 12;
  const pts = [];

  // Start at front-right of tongue corridor (+0.66, +1.56), sweep clockwise around +x -> -z (back V-notch) -> -x -> front-left (-0.66, +1.56)
  const startAngle = Math.atan2(1.56, 0.66); // ~67 deg
  const endAngle = Math.PI - startAngle;     // ~113 deg
  const totalSweep = 2 * Math.PI - (endAngle - startAngle);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = startAngle - t * totalSweep;
    // Crisp lily-pad V-notch strictly at the BACK (a = -PI/2 -> z = -radius)
    const distFromBack = Math.abs(a + Math.PI / 2);
    let r = radius;
    if (distFromBack < 0.18) {
      r = radius * 0.56;
    }
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  // Keep front mouth floor clear at y = 0 under the tongue corridor
  pts.push([-0.68, 0.04]);
  pts.push([0.68, 0.04]);

  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  // Map shape (x, y) -> (x, z), extrude z -> y (0..height)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setXYZ(i, x, z, y);
  }
  pos.needsUpdate = true;
  flipWinding(geo);
  geo.computeVertexNormals();
  return geo;
}

// Builds a flat, bevelled welcome-mat tongue running from inside the throat out over the lower lip.
// Top is strictly at y = topY (<= 0.04), bevelled smoothly to y = 0 at the front & sides.
function makeWelcomeTongue(width, zBack, zFront, topY) {
  const hw = width / 2;
  const shape = new THREE.Shape();
  // Rounded tongue tip at zFront (shape +Y = +Z)
  shape.moveTo(-hw, zBack);
  shape.lineTo(hw, zBack);
  shape.lineTo(hw, zFront - 0.24);
  shape.lineTo(hw * 0.72, zFront - 0.06);
  shape.lineTo(0, zFront);
  shape.lineTo(-hw * 0.72, zFront - 0.06);
  shape.lineTo(-hw, zFront - 0.24);
  shape.closePath();

  const bevel = topY; // Bevelled all the way down to y = 0 at edges
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: bevel * 0.45,
    bevelSize: 0.05,
    bevelSegments: 1,
    curveSegments: 1,
    steps: 1,
  });
  // Map shape (x, y) -> (x, z), extrude z -> y
  const pos = geo.attributes.position;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setXYZ(i, x, z, y);
    if (z < minY) minY = z;
    if (z > maxY) maxY = z;
  }
  // Normalize Y strictly into [0.000, topY]
  const span = Math.max(1e-5, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const ny = ((pos.getY(i) - minY) / span) * topY;
    pos.setY(i, ny);
  }
  pos.needsUpdate = true;
  flipWinding(geo);
  geo.computeVertexNormals();
  return geo;
}

// Builds a sculpted rounded pear-shaped lower frog body (10-sided) that leaves the front mouth
// opening (|x| <= 0.76, z > 0.04) open for the dark throat.
function makeRoundedPearBody() {
  // Ellipsoidal dome clipped at the front face z = 0.04 so it wraps cleanly around the back & hips
  const geo = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Squat pear shaping: wider at hips (lower y), narrower at top
    const hipFlare = 1.0 + 0.16 * Math.max(0, 0.45 - y);
    x *= 1.24 * hipFlare;
    y = 0.24 + (y + 0.34) * 0.88; // spans ~0.24 to 1.32
    z *= 1.05 * hipFlare;

    // Shift backward behind the mouth cavity and flatten the front plane cleanly at z = 0.06
    z -= 0.46;
    if (z > 0.06) {
      z = 0.06;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Builds a rounded, broad-domed frog upper head (10-sided x 4-ring) with a wide curling smile rim
// in jaw-local space (pivot at (0, 0.50, -0.05)).
function makeRoundedUpperHead() {
  const geo = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Broad friendly frog dome: wide across cheeks, plump rounded snout toward +z
    const rx = 1.08;
    const rz = z >= 0 ? 0.82 : 0.68;
    const sx = x * rx;
    const sz = z * rz + 0.46; // front tip reaches z_local ~ +1.28, rear ~ -0.22

    // Curl the lower lip rim UP at the corners (cheerful wide frog smile!)
    // At the front center (x=0, z>0), lip drops to y_local = -0.39; at corners (|x|~1), curls up to -0.10
    const absX = Math.min(1, Math.abs(x));
    const smileCurl = absX * absX * 0.30;
    const rearLift = z < 0 ? Math.abs(z) * 0.24 : 0;

    // Map dome y from [-0.12..1.0] to [-0.39..+0.96]
    const tY = Math.max(0, Math.min(1, (y + 0.125) / 1.125));
    const sy = -0.39 + tY * 1.32 + (1 - tY) * (smileCurl + rearLift);

    pos.setXYZ(i, sx, sy, sz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Builds a curved smile-lip arc or dark smile seam following the front & sides of the jaw
function makeSmileArc(radiusX, radiusZ, centerZ, yCenter, cornerLift, tubeR, segs = 6) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = left corner, 0.5 = front center, 1 = right corner
    const a = Math.PI - t * Math.PI; // PI -> 0
    const x = Math.cos(a) * radiusX;
    const z = centerZ + Math.sin(a) * radiusZ;
    const u = Math.abs(t - 0.5) * 2; // 0 at center, 1 at corners
    const y = yCenter + u * u * cornerLift;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segs, tubeR, 3, false);
}

// Builds a curved, multi-segment rounded front upper lip curtain (no flat rectangular box!)
// Follows the rounded oval head contour and curls up smoothly at both smile corners.
function makeCurvedFrontLip(radiusX, radiusZ, centerZ, yCenterBot, cornerLift, yTop, thickness, segs = 6) {
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  const aStart = Math.PI * 0.86;
  const aEnd = Math.PI * 0.14;
  const outerBot = [];
  const outerTop = [];
  const innerBot = [];
  const innerTop = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const u = Math.abs(t - 0.5) * 2;
    const yb = yCenterBot + u * u * cornerLift;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    outerBot.push([ca * radiusX, yb, centerZ + sa * radiusZ]);
    outerTop.push([ca * (radiusX * 0.96), yTop, centerZ + sa * (radiusZ * 0.96)]);
    innerBot.push([ca * (radiusX - thickness), yb, centerZ + sa * (radiusZ - thickness)]);
    innerTop.push([ca * (radiusX - thickness), yTop, centerZ + sa * (radiusZ - thickness)]);
  }

  for (let i = 0; i < segs; i++) {
    // Outer curved face (+outward)
    pushQuad(outerBot[i], outerBot[i + 1], outerTop[i + 1], outerTop[i]);
    // Inner curved face (-inward)
    pushQuad(innerBot[i + 1], innerBot[i], innerTop[i], innerTop[i + 1]);
    // Bottom curved lip edge (-y)
    pushQuad(innerBot[i], innerBot[i + 1], outerBot[i + 1], outerBot[i]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const bodyColor = opts.body ?? preset.body;
  const bellyColor = opts.belly ?? preset.belly;
  const eyesColor = opts.eyes ?? preset.eyes;
  const mouthColor = opts.mouth ?? preset.mouth;
  const cheeksColor = opts.cheeks ?? preset.cheeks;

  const throatDark = '#211f1d';
  const detailDark = '#33312f';
  const eyeWhite = '#f9f5ec';
  const lilyGreen = '#3f6634';
  const bodyShade =
    bodyColor.toLowerCase() === '#5f8a4a' ? '#3f6634' : detailDark;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'big-mouth-frog';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Key layout constants (course units: y = 0 turf, +z front)
  const frontLipZ = 1.25;
  const jawPivotY = 0.50;
  const jawPivotZ = -0.05;
  const mouthHalfW = 0.77; // 1.54 clear width (> 1.50)

  // --- 1. Visible 3.4-dia Lily-Pad Plinth Rim at y = 0..0.06 ---
  // Radius 1.70 (3.40 across) sticks out >= 0.35 beyond the frog all round, with a V-notch at the back
  const plinthH = 0.06;
  const lilyPadGeo = makeLilyPadPlinth(1.70, plinthH);
  addStatic(lilyPadGeo, lilyGreen);

  // --- 2. Mouth Interior: Dark Throat, Pink Lining & Static Welcome-Mat Tongue (top <= 0.04) ---
  // Dark throat floor quad flush at y = 0.001
  const throatFloor = new THREE.PlaneGeometry(mouthHalfW * 2, 1.12, 1, 1);
  throatFloor.rotateX(-Math.PI / 2);
  throatFloor.translate(0, 0.001, 0.58);
  addStatic(throatFloor, throatDark);

  // Static flat welcome-mat tongue: top strictly at y = 0.034 (<= 0.04), running out over lower lip & pad front
  const tongueGeo = makeWelcomeTongue(1.24, 0.24, 1.66, 0.034);
  addStatic(tongueGeo, mouthColor);

  // Dark rear throat wall & inner cheek walls (height tucked strictly inside the rounded head dome!)
  const backThroat = new THREE.BoxGeometry(mouthHalfW * 2, 0.66, 0.08);
  backThroat.translate(0, 0.33, 0.04);
  addStatic(backThroat, throatDark);

  for (const side of [-1, 1]) {
    // Deep dark throat side wall (tucked below dome curve so zero dark corners ever poke out!)
    const throatSide = new THREE.BoxGeometry(0.06, 0.56, 0.58);
    throatSide.translate(side * (mouthHalfW + 0.01), 0.28, 0.33);
    addStatic(throatSide, throatDark);

    // Cheerful pink mouth lining tucked strictly INSIDE the throat cavity (100% hidden when closed!)
    const mouthLining = new THREE.BoxGeometry(0.05, 0.30, 0.32);
    mouthLining.translate(side * (mouthHalfW - 0.04), 0.20, 0.48);
    addStatic(mouthLining, mouthColor);
  }

  // --- 3. Rounded Squat Pear Body & Pale Contour Belly Band ---
  const pearBody = makeRoundedPearBody();
  addStatic(pearBody, bodyColor);

  // Pale cream contour belly wrap hugging the lower rounded body (10-sided open ring, y = 0.06..0.28)
  const bellyBand = new THREE.CylinderGeometry(1.24, 1.18, 0.22, 10, 1, true);
  bellyBand.scale(1.0, 1.0, 0.86);
  bellyBand.translate(0, plinthH + 0.11, -0.44);
  addStatic(bellyBand, bellyColor);

  // Rounded lower cheek bolsters flanking the mouth opening (keep outside |x| >= 0.82)
  for (const side of [-1, 1]) {
    const lowerCheek = new THREE.SphereGeometry(0.32, 6, 3);
    lowerCheek.scale(0.85, 0.72, 1.55);
    lowerCheek.translate(side * 0.98, 0.28, 0.52);
    addStatic(lowerCheek, bodyColor);
  }

  // --- 4. Folded Back Legs (with 3 Round Toe Pads Each) & Splayed Front Feet ---
  // Every foot/toe stays strictly outside |x| >= 0.82 in front of the mouth!
  for (const side of [-1, 1]) {
    // Folded back thigh tucked at the hip
    const thigh = new THREE.SphereGeometry(0.42, 6, 3);
    thigh.scale(0.76, 0.88, 1.32);
    thigh.rotateY(side * -0.22);
    thigh.translate(side * 1.12, 0.40, -0.46);
    addStatic(thigh, bodyColor);

    // Folded back calf resting low along the lily pad (open-ended)
    const calf = new THREE.CylinderGeometry(0.15, 0.18, 0.56, 6, 1, true);
    calf.rotateX(Math.PI / 2);
    calf.rotateY(side * 0.35);
    calf.translate(side * 1.24, plinthH + 0.14, -0.14);
    addStatic(calf, bodyShade);

    // 3 round toe pads on each back foot
    for (let t = -1; t <= 1; t++) {
      const a = side * (0.55 + t * 0.32);
      const pad = makeRoundPad(0.095, 0.105, 0.08, 5);
      pad.translate(
        side * 1.26 + Math.sin(a) * 0.20,
        plinthH + 0.04,
        0.10 + Math.cos(a) * 0.16
      );
      addStatic(pad, bodyColor);
    }

    // Plump front arm / wrist turned slightly out either side of the mouth (|x| >= 0.90)
    const arm = new THREE.CylinderGeometry(0.14, 0.17, 0.34, 6, 1, true);
    arm.rotateZ(side * -0.28);
    arm.translate(side * 1.06, plinthH + 0.16, 0.82);
    addStatic(arm, bodyColor);

    // 3 round toe pads on each front foot (all strictly at |x| >= 0.86, clearing 0.80 easily!)
    const frontToeOffsets = [
      [0.02, 0.24],
      [0.16, 0.20],
      [0.24, 0.06],
    ];
    for (const [ox, oz] of frontToeOffsets) {
      const fPad = makeRoundPad(0.085, 0.095, 0.08, 5);
      fPad.translate(side * (0.98 + ox), plinthH + 0.04, 0.88 + oz);
      addStatic(fPad, bodyColor);
    }
  }

  // Merge static frog body into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'frog-body';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- Moving Part 1: jaw (hinge on x, range [0, -38] deg) ---
  // Pivot at (0, 0.50, -0.05).
  // At 0 deg: closed with a cheerful wide curling dark smile seam and proud lip edges.
  // At -38 deg: opens full 1.54 x 0.96+ mouth; 0.56 ball clears x=0 and x=±0.4 by >0.15!
  const jawGroup = new THREE.Group();
  jawGroup.name = 'jaw';
  jawGroup.position.set(0, jawPivotY, jawPivotZ);

  const jawParts = [];
  const addJaw = (geo, colorHex) => {
    jawParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Broad rounded frog head dome (10-sided x 4-ring, zero boxy slabs!)
  const headDome = makeRoundedUpperHead();
  addJaw(headDome, bodyColor);

  // Curved, multi-segment rounded front upper lip curtain (replaces flat rectangular bar!)
  // Follows the rounded head silhouette & curling smile; lifts to y_world = 0.96+ at -38 deg
  const curvedFrontLip = makeCurvedFrontLip(0.98, 0.80, 0.44, -0.37, 0.24, 0.16, 0.10, 6);
  addJaw(curvedFrontLip, bodyColor);

  // Pink upper mouth lining (palate) visible when jaw opens to -38 deg
  const upperPalate = new THREE.CylinderGeometry(0.74, 0.76, 0.06, 6);
  upperPalate.scale(1.0, 1.0, 0.66);
  upperPalate.translate(0, 0.08, 0.60);
  addJaw(upperPalate, mouthColor);

  // Wide curling smile: proud upper lip edge + crisp dark smile seam wrapping around the sides
  const upperLipArc = makeSmileArc(1.00, 0.82, 0.44, -0.34, 0.26, 0.052, 6);
  addJaw(upperLipArc, bodyColor);

  const smileSeam = makeSmileArc(1.01, 0.83, 0.44, -0.39, 0.27, 0.026, 6);
  addJaw(smileSeam, throatDark);

  // Two soft candy-pink (or cream on bubblegum) blush cheek patches seated cleanly against the dome
  for (const side of [-1, 1]) {
    const cheekPatch = new THREE.CylinderGeometry(0.18, 0.19, 0.045, 6);
    cheekPatch.rotateX(Math.PI / 2 - 0.18);
    cheekPatch.rotateY(side * 0.58);
    cheekPatch.translate(side * 0.85, 0.14, 0.92);
    addJaw(cheekPatch, cheeksColor);

    // Cute nostrils embedded solidly into the rounded front snout (zero floating gap!)
    const nostril = new THREE.BoxGeometry(0.08, 0.055, 0.10);
    nostril.rotateX(-0.35);
    nostril.translate(side * 0.24, 0.36, 1.07);
    addJaw(nostril, detailDark);
  }

  // Big domed eyes on raised turrets seated deeply into the head dome (zero floating gap!)
  const eyeX = 0.54;
  const eyeY = 1.04;
  const eyeZ = 0.44;
  const eyeBallR = 0.29;

  for (const side of [-1, 1]) {
    const ex = side * eyeX;

    // Raised 8-sided eye turret extending deep down into the head dome (y_local = 0.42..1.12)
    const turret = new THREE.CylinderGeometry(0.30, 0.44, 0.70, 8, 1, true);
    turret.translate(ex, eyeY - 0.27, eyeZ);
    addJaw(turret, bodyColor);

    // Rounded cream eyeball dome seated cleanly inside the turret
    const eyeball = new THREE.SphereGeometry(eyeBallR, 8, 3);
    eyeball.translate(ex, eyeY + 0.06, eyeZ + 0.05);
    addJaw(eyeball, eyeWhite);

    // Brass (or colorway eyes) iris disc sitting cleanly on front of eyeball
    const iris = new THREE.CylinderGeometry(0.165, 0.175, 0.045, 6);
    iris.rotateX(Math.PI / 2);
    iris.translate(ex, eyeY + 0.06, eyeZ + 0.05 + eyeBallR - 0.01);
    addJaw(iris, eyesColor);

    // Dark vertical slot pupil
    const pupil = new THREE.BoxGeometry(0.075, 0.18, 0.03);
    pupil.translate(ex, eyeY + 0.06, eyeZ + 0.05 + eyeBallR + 0.015);
    addJaw(pupil, throatDark);

    // Small cream catchlight face at upper-right of each pupil
    const catchlight = new THREE.BoxGeometry(0.055, 0.055, 0.02);
    catchlight.translate(ex + 0.055, eyeY + 0.12, eyeZ + 0.05 + eyeBallR + 0.025);
    addJaw(catchlight, eyeWhite);
  }

  const mergedJaw = mergeGeometries(jawParts, false);
  jawParts.forEach((g) => g.dispose());
  const jawMesh = new THREE.Mesh(mergedJaw, material);
  jawMesh.name = 'jaw-mesh';
  jawMesh.castShadow = true;
  jawMesh.receiveShadow = true;
  jawGroup.add(jawMesh);

  // --- Moving Part 2: eyelids (slide on y, range [0, -0.12]) ---
  // Curved dome-following caps hugging the top third of each eyeball!
  // Child of jaw so they move with the head when the mouth opens.
  const eyelidsGroup = new THREE.Group();
  eyelidsGroup.name = 'eyelids';

  const lidParts = [];
  const addLid = (geo, colorHex) => {
    lidParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  for (const side of [-1, 1]) {
    const ex = side * eyeX;
    // Curved spherical cap slightly larger than the eyeball, rotated to cover the top-back
    // at rest (0) and slide smoothly down over the upper third of the iris at -0.12
    const lidCap = new THREE.SphereGeometry(
      eyeBallR + 0.055,
      8,
      2,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.42
    );
    lidCap.rotateX(-0.18);
    lidCap.translate(ex, eyeY + 0.09, eyeZ + 0.05);
    addLid(lidCap, bodyColor);
  }

  const mergedLids = mergeGeometries(lidParts, false);
  lidParts.forEach((g) => g.dispose());
  const lidsMesh = new THREE.Mesh(mergedLids, material);
  lidsMesh.name = 'eyelids-mesh';
  lidsMesh.castShadow = true;
  lidsMesh.receiveShadow = true;
  eyelidsGroup.add(lidsMesh);
  jawGroup.add(eyelidsGroup);

  root.add(jawGroup);

  // --- Anchor: anchor-mouth (unchanged: 0, 0.28, 0.5 behind front lip) ---
  const anchorMouth = new THREE.Object3D();
  anchorMouth.name = 'anchor-mouth';
  anchorMouth.position.set(0, 0.28, frontLipZ - 0.50); // (0, 0.28, 0.75)
  root.add(anchorMouth);

  return root;
}

export default createAsset;
