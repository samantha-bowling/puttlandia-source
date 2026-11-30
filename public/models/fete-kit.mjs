import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  lid: { axis: 'y', range: [0, 0.12], type: 'slide' },
};

export const params = {
  kind: {
    type: 'choice',
    default: 'marquee',
    options: ['marquee', 'judging-table', 'chili-pot', 'entry-card', 'trophy-cup'],
  },
  colorway: {
    type: 'choice',
    default: 'village',
    options: ['village', 'gingham', 'royal'],
  },
  canvas: { type: 'color', default: '#f9f5ec' },
  trim: { type: 'color', default: '#b63735' },
  metal: { type: 'color', default: '#e1af0f' },
};

const COLORWAYS = {
  village: {
    canvas: '#f9f5ec',
    trim: '#b63735',
    metal: '#e1af0f',
    gingham: false,
  },
  gingham: {
    canvas: '#f9f5ec',
    trim: '#b63735',
    metal: '#c9a24a',
    gingham: true,
  },
  royal: {
    canvas: '#f9f5ec',
    trim: '#2a3f8f',
    metal: '#e1af0f',
    gingham: false,
  },
};

const PALETTE = {
  dark: '#211f1d',
  charcoal: '#33312f',
  cream: '#f9f5ec',
  creamShade: '#e8e4de',
  woodDark: '#574836',
  woodLight: '#7c6a4e',
  chrome: '#c9ced8',
  chromeShade: '#9ea5b2',
  chili: '#7d2219',
  chiliLight: '#b63735',
  chiliPepper: '#e8a825',
  chiliHerb: '#4f8f44',
  brassTrim: '#c9a24a',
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

function makeTrianglesGeo(positions, hexColor) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const count = geo.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function makeNamedFaceQuad(name, width, height, hexColor, material) {
  const geo = new THREE.PlaneGeometry(width, height, 1, 1);
  const count = geo.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return mesh;
}

function darkenHex(hex, factor = 0.85) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

function addBox(parts, w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  parts.push(paintGeometry(g, color));
  g.dispose();
}

function addCyl(parts, rTop, rBot, h, segs, x, y, z, color, rx = 0, ry = 0, rz = 0, openEnded = false) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, openEnded);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  parts.push(paintGeometry(g, color));
  g.dispose();
}

function addRodBetween(parts, pA, pB, radius, segs, color, openEnded = true) {
  const vA = new THREE.Vector3(...pA);
  const vB = new THREE.Vector3(...pB);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(vA, vB).multiplyScalar(0.5);
  const g = new THREE.CylinderGeometry(radius, radius, len, segs, 1, openEnded);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize(),
  );
  g.applyQuaternion(q);
  g.translate(mid.x, mid.y, mid.z);
  parts.push(paintGeometry(g, color));
  g.dispose();
}

function addRecessedBezel(parts, {
  cx, cy, zBase, zFront, innerW, innerH, border, color,
}) {
  const hw = innerW / 2;
  const hh = innerH / 2;
  const ow = hw + border;
  const oh = hh + border;

  const ifBL = [cx - hw, cy - hh, zFront];
  const ifBR = [cx + hw, cy - hh, zFront];
  const ifTR = [cx + hw, cy + hh, zFront];
  const ifTL = [cx - hw, cy + hh, zFront];

  const ibBL = [cx - hw, cy - hh, zBase];
  const ibBR = [cx + hw, cy - hh, zBase];
  const ibTR = [cx + hw, cy + hh, zBase];
  const ibTL = [cx - hw, cy + hh, zBase];

  const ofBL = [cx - ow, cy - oh, zFront];
  const ofBR = [cx + ow, cy - oh, zFront];
  const ofTR = [cx + ow, cy + oh, zFront];
  const ofTL = [cx - ow, cy + oh, zFront];

  const obBL = [cx - ow, cy - oh, zBase];
  const obBR = [cx + ow, cy - oh, zBase];
  const obTR = [cx + ow, cy + oh, zBase];
  const obTL = [cx - ow, cy + oh, zBase];

  const pos = [];
  pushQuad(pos, ofBL, ofBR, ifBR, ifBL);
  pushQuad(pos, ofBR, ofTR, ifTR, ifBR);
  pushQuad(pos, ofTR, ofTL, ifTL, ifTR);
  pushQuad(pos, ofTL, ofBL, ifBL, ifTL);

  pushQuad(pos, ifBL, ifBR, ibBR, ibBL);
  pushQuad(pos, ifBR, ifTR, ibTR, ibBR);
  pushQuad(pos, ifTR, ifTL, ibTL, ibTR);
  pushQuad(pos, ifTL, ifBL, ibBL, ibTL);

  pushQuad(pos, obBL, obBR, ofBR, ofBL);
  pushQuad(pos, obBR, obTR, ofTR, ofBR);
  pushQuad(pos, obTR, obTL, ofTL, ofTR);
  pushQuad(pos, obTL, obBL, ofBL, ofTL);

  parts.push(makeTrianglesGeo(pos, color));
}

function buildMarquee(parts, { canvas, trim, metal, gingham }) {
  const half = 2.02;
  const midHalf = 1.04;
  const eaveY = 2.18;
  const midY = 2.58;
  const peakY = 3.22;
  const poleInset = 1.92;

  // Graceful 2-tier swooped pavilion roof (outer + shaded underside)
  const peak = [0, peakY, 0];
  const peakIn = [0, peakY - 0.05, 0];
  const eaveCorners = [
    [-half, eaveY, half],
    [half, eaveY, half],
    [half, eaveY, -half],
    [-half, eaveY, -half],
  ];
  const midCorners = [
    [-midHalf, midY, midHalf],
    [midHalf, midY, midHalf],
    [midHalf, midY, -midHalf],
    [-midHalf, midY, -midHalf],
  ];

  const roofLower = [];
  const roofUpper = [];
  const roofIn = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const e0 = eaveCorners[i];
    const e1 = eaveCorners[j];
    const m0 = midCorners[i];
    const m1 = midCorners[j];
    pushQuad(roofLower, e0, e1, m1, m0);
    pushTri(roofUpper, m0, m1, peak);
    pushQuad(roofIn, m1, m0, e0, e1);
    pushTri(roofIn, m1, m0, peakIn);
  }
  parts.push(makeTrianglesGeo(roofLower, canvas));
  parts.push(makeTrianglesGeo(roofUpper, darkenHex(canvas, 0.96)));
  parts.push(makeTrianglesGeo(roofIn, PALETTE.creamShade));

  // Contrasting hip-ridge trim ribs along the 4 roof corners
  for (let i = 0; i < 4; i++) {
    addRodBetween(parts, eaveCorners[i], midCorners[i], 0.022, 3, trim, true);
    addRodBetween(parts, midCorners[i], peak, 0.020, 3, trim, true);
  }

  // Tall brass spire finial + fluttering triangular pennant at peak
  addCyl(parts, 0.075, 0.11, 0.06, 6, 0, peakY - 0.01, 0, trim, 0, 0, 0, true);
  addCyl(parts, 0.020, 0.032, 0.34, 4, 0, peakY + 0.18, 0, metal, 0, 0, 0, true);
  const finGeo = new THREE.OctahedronGeometry(0.055, 0);
  finGeo.translate(0, peakY + 0.37, 0);
  parts.push(paintGeometry(finGeo, metal));
  finGeo.dispose();

  // Waving double-sided pennant flag on spire
  const pTop = [0.02, peakY + 0.32, 0];
  const pBot = [0.02, peakY + 0.16, 0];
  const pMidT = [0.24, peakY + 0.28, 0.04];
  const pMidB = [0.24, peakY + 0.20, 0.04];
  const pTip = [0.48, peakY + 0.23, -0.03];
  const penPos = [];
  pushQuad(penPos, pTop, pBot, pMidB, pMidT);
  pushTri(penPos, pMidT, pMidB, pTip);
  pushQuad(penPos, pMidT, pMidB, pBot, pTop);
  pushTri(penPos, pMidB, pMidT, pTip);
  parts.push(makeTrianglesGeo(penPos, trim));

  // Crisp scalloped valance around all 4 sides (6 scallops per side) + upper heading tape
  const scallopsPerSide = 6;
  const valTopY = eaveY;
  const valBandY = eaveY - 0.06;
  const valNotchY = eaveY - 0.18;
  const valBotY = eaveY - 0.28;

  const valCanvasPos = [];
  const valTrimPos = [];
  const bandPos = [];

  for (let side = 0; side < 4; side++) {
    const c0 = eaveCorners[side];
    const c1 = eaveCorners[(side + 1) % 4];
    // Heading trim tape along eave edge
    const bTL = [c0[0], valTopY, c0[2]];
    const bTR = [c1[0], valTopY, c1[2]];
    const bBL = [c0[0], valBandY, c0[2]];
    const bBR = [c1[0], valBandY, c1[2]];
    pushQuad(bandPos, bTL, bBL, bBR, bTR);
    pushQuad(bandPos, bTR, bBR, bBL, bTL);

    for (let s = 0; s < scallopsPerSide; s++) {
      const t0 = s / scallopsPerSide;
      const tMid = (s + 0.5) / scallopsPerSide;
      const t1 = (s + 1) / scallopsPerSide;
      const lerp = (t, y) => [
        c0[0] + (c1[0] - c0[0]) * t,
        y,
        c0[2] + (c1[2] - c0[2]) * t,
      ];
      const pTL = lerp(t0, valBandY);
      const pTR = lerp(t1, valBandY);
      const pBL = lerp(t0, valNotchY);
      const pBM = lerp(tMid, valBotY);
      const pBR = lerp(t1, valNotchY);

      const useTrim = gingham ? (s + side) % 2 === 0 : s % 2 === 0;
      const target = useTrim ? valTrimPos : valCanvasPos;
      pushTri(target, pTL, pBL, pBM);
      pushTri(target, pTL, pBM, pTR);
      pushTri(target, pTR, pBM, pBR);
      pushTri(target, pTL, pBM, pBL);
      pushTri(target, pTL, pTR, pBM);
      pushTri(target, pTR, pBR, pBM);
    }
  }
  parts.push(makeTrianglesGeo(bandPos, trim));
  if (valTrimPos.length) parts.push(makeTrianglesGeo(valTrimPos, trim));
  if (valCanvasPos.length) parts.push(makeTrianglesGeo(valCanvasPos, canvas));

  // Centre pole + brass collar + grounded stepped base plate at y = 0
  addCyl(parts, 0.044, 0.050, peakY - 0.05, 6, 0, (peakY - 0.05) / 2, 0, PALETTE.woodLight, 0, 0, 0, true);
  addCyl(parts, 0.068, 0.068, 0.08, 6, 0, eaveY + 0.28, 0, metal, 0, 0, 0, true);
  addBox(parts, 0.22, 0.04, 0.22, 0, 0.02, 0, PALETTE.charcoal);

  // 4 corner poles + brass collars + stepped base plates + taut guy ropes + angled pegs
  const polePositions = [
    [-poleInset, poleInset],
    [poleInset, poleInset],
    [poleInset, -poleInset],
    [-poleInset, -poleInset],
  ];
  for (const [px, pz] of polePositions) {
    addCyl(parts, 0.036, 0.040, eaveY, 6, px, eaveY / 2, pz, PALETTE.woodLight, 0, 0, 0, true);
    addCyl(parts, 0.048, 0.048, 0.07, 4, px, eaveY - 0.08, pz, metal, 0, 0, 0, true);
    addBox(parts, 0.16, 0.04, 0.16, px, 0.02, pz, PALETTE.charcoal);

    const sx = Math.sign(px);
    const sz = Math.sign(pz);
    const eavePt = [sx * half, eaveY - 0.02, sz * half];
    const pegTop = [sx * 2.54, 0.14, sz * 2.54];
    addRodBetween(parts, eavePt, pegTop, 0.012, 3, PALETTE.creamShade, true);

    const pegBase = [sx * 2.50, 0.0, sz * 2.50];
    const pegTip = [sx * 2.58, 0.20, sz * 2.58];
    addRodBetween(parts, pegBase, pegTip, 0.026, 4, PALETTE.woodDark, true);
  }

  // Interior horizontal eave framing beams
  addBox(parts, poleInset * 2, 0.055, 0.055, 0, eaveY - 0.05, poleInset, PALETTE.woodDark);
  addBox(parts, poleInset * 2, 0.055, 0.055, 0, eaveY - 0.05, -poleInset, PALETTE.woodDark);
  addBox(parts, 0.055, 0.055, poleInset * 2, -poleInset, eaveY - 0.05, 0, PALETTE.woodDark);
  addBox(parts, 0.055, 0.055, poleInset * 2, poleInset, eaveY - 0.05, 0, PALETTE.woodDark);
}

function buildJudgingTable(parts, root, material, { canvas, trim, metal, gingham }) {
  const lenX = 2.0;
  const depZ = 0.85;
  const topY = 0.75;
  const hw = lenX / 2;
  const hd = depZ / 2;

  // Tabletop cloth panels (6x2 grid so gingham checks read crisply)
  const cols = 6;
  const rows = 2;
  const topCanvas = [];
  const topTrim = [];
  for (let c = 0; c < cols; c++) {
    const x0 = -hw + (c / cols) * lenX;
    const x1 = -hw + ((c + 1) / cols) * lenX;
    for (let r = 0; r < rows; r++) {
      const z0 = -hd + (r / rows) * depZ;
      const z1 = -hd + ((r + 1) / rows) * depZ;
      const useTrim = gingham && (c + r) % 2 === 1;
      const target = useTrim ? topTrim : topCanvas;
      pushQuad(target, [x0, topY, z1], [x1, topY, z1], [x1, topY, z0], [x0, topY, z0]);
    }
  }
  if (topCanvas.length) parts.push(makeTrianglesGeo(topCanvas, canvas));
  if (topTrim.length) parts.push(makeTrianglesGeo(topTrim, trim));

  // Subtle decorative cloth runner stripe along the centre (flush at y = topY + 0.001)
  if (!gingham) {
    const rPos = [];
    const rW = 0.24;
    pushQuad(rPos, [-hw + 0.04, topY + 0.001, rW / 2], [hw - 0.04, topY + 0.001, rW / 2], [hw - 0.04, topY + 0.001, -rW / 2], [-hw + 0.04, topY + 0.001, -rW / 2]);
    parts.push(makeTrianglesGeo(rPos, PALETTE.creamShade));
  }

  // Sculpted draped tablecloth skirt with pleated corner folds & undulating vertical pleats
  const skirtBotY = 0.055;
  const skirtHemY = 0.025;
  const skirtMidY = 0.40;
  const skirtUpperY = topY - 0.055;
  const flare = 0.042;

  const ringTop = [];
  const ringUpper = [];
  const ringMid = [];
  const ringBot = [];
  const ringHem = [];

  const pushEdge = (x0, z0, x1, z1, segs, nx, nz) => {
    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const isCorner = i === 0;
      const cornerFlare = isCorner ? 0.026 : 0;
      const pleat = isCorner ? 0.020 : (i % 2 === 0 ? 0.018 : -0.012);
      const dx = isCorner ? Math.sign(x) * 0.022 : nx * pleat;
      const dz = isCorner ? Math.sign(z) * 0.022 : nz * pleat;

      ringTop.push([x, topY, z]);
      ringUpper.push([x + nx * 0.008 + dx * 0.2, skirtUpperY, z + nz * 0.008 + dz * 0.2]);
      ringMid.push([x + nx * (flare * 0.55 + cornerFlare * 0.5) + dx * 0.85, skirtMidY, z + nz * (flare * 0.55 + cornerFlare * 0.5) + dz * 0.85]);
      ringBot.push([x + nx * (flare + cornerFlare) + dx * 1.15, skirtBotY, z + nz * (flare + cornerFlare) + dz * 1.15]);
      ringHem.push([x + nx * (flare + cornerFlare + 0.006) + dx * 1.15, skirtHemY, z + nz * (flare + cornerFlare + 0.006) + dz * 1.15]);
    }
  };
  pushEdge(-hw, hd, hw, hd, 8, 0, 1);
  pushEdge(hw, hd, hw, -hd, 4, 1, 0);
  pushEdge(hw, -hd, -hw, -hd, 8, 0, -1);
  pushEdge(-hw, -hd, -hw, hd, 4, -1, 0);

  const nPts = ringTop.length;
  const upperBandPos = [];
  const skirtLight = [];
  const skirtShade = [];
  const skirtTrim = [];
  const hemTrimPos = [];

  for (let i = 0; i < nPts; i++) {
    const j = (i + 1) % nPts;
    // Contrasting contoured upper trim ribbon hugging top edge
    pushQuad(upperBandPos, ringUpper[i], ringUpper[j], ringTop[j], ringTop[i]);

    // Upper drape tier
    if (gingham && i % 2 === 0) {
      pushQuad(skirtTrim, ringMid[i], ringMid[j], ringUpper[j], ringUpper[i]);
    } else {
      pushQuad(i % 2 === 0 ? skirtLight : skirtShade, ringMid[i], ringMid[j], ringUpper[j], ringUpper[i]);
    }

    // Lower drape tier
    if (gingham && i % 2 === 1) {
      pushQuad(skirtTrim, ringBot[i], ringBot[j], ringMid[j], ringMid[i]);
    } else {
      pushQuad(i % 2 === 1 ? skirtLight : skirtShade, ringBot[i], ringBot[j], ringMid[j], ringMid[i]);
    }

    // Contrasting pleated bottom hem trim
    pushQuad(hemTrimPos, ringHem[i], ringHem[j], ringBot[j], ringBot[i]);
  }
  parts.push(makeTrianglesGeo(upperBandPos, trim));
  if (skirtLight.length) parts.push(makeTrianglesGeo(skirtLight, canvas));
  if (skirtShade.length) parts.push(makeTrianglesGeo(skirtShade, darkenHex(canvas, 0.93)));
  if (skirtTrim.length) parts.push(makeTrianglesGeo(skirtTrim, trim));
  parts.push(makeTrianglesGeo(hemTrimPos, trim));

  // Subtle wooden table legs with grounded dark feet peeking cleanly under the skirt at y = 0
  const legXs = [-hw + 0.10, hw - 0.10];
  const legZs = [-hd + 0.08, hd - 0.08];
  for (const lx of legXs) {
    for (const lz of legZs) {
      addBox(parts, 0.056, 0.022, 0.056, lx, 0.011, lz, PALETTE.dark);
      addBox(parts, 0.044, 0.06, 0.044, lx, 0.052, lz, PALETTE.woodDark);
    }
  }

  // Bevelled wooden & brass front card holder with 3D recessed bezel for holder-face (0.20 x 0.10)
  const holderY = 0.59;
  const holderZ = hd + 0.050;
  // Wooden backing plaque & mounting cleat
  addBox(parts, 0.244, 0.142, 0.014, 0, holderY, holderZ - 0.008, PALETTE.woodDark);
  addBox(parts, 0.256, 0.016, 0.020, 0, holderY + 0.072, holderZ - 0.005, PALETTE.woodLight);
  addBox(parts, 0.256, 0.016, 0.020, 0, holderY - 0.072, holderZ - 0.005, PALETTE.woodLight);
  addBox(parts, 0.08, 0.05, 0.042, 0, holderY + 0.015, holderZ - 0.030, PALETTE.woodDark);
  addRecessedBezel(parts, {
    cx: 0,
    cy: holderY,
    zBase: holderZ - 0.001,
    zFront: holderZ + 0.009,
    innerW: 0.20,
    innerH: 0.10,
    border: 0.014,
    color: metal,
  });

  // Named face: holder-face (0.20 x 0.10, UVs 0..1, facing +z)
  const holderFace = makeNamedFaceQuad('holder-face', 0.20, 0.10, PALETTE.cream, material);
  holderFace.position.set(0, holderY, holderZ + 0.0015);
  root.add(holderFace);

  // Anchors: entry-0, entry-1, entry-2 evenly spaced on tabletop at y = 0.75
  const entryXs = [-0.62, 0, 0.62];
  for (let i = 0; i < 3; i++) {
    const anchor = new THREE.Object3D();
    anchor.name = `entry-${i}`;
    anchor.position.set(entryXs[i], topY, 0);
    root.add(anchor);
  }
}

function buildChiliPot(parts, root, material, { canvas, trim, metal }) {
  // Detailed two-burner camp stove on sturdy corner feet (0.80 x 0.50, deck at y = 0.15)
  const stoveW = 0.80;
  const stoveD = 0.50;
  const legH = 0.034;
  const bodyH = 0.110;
  const stoveTopY = legH + bodyH;

  // 4 sturdy grounded camp stove legs at y = 0 (open-ended square columns, tucked into stove body)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(parts, 0.036, 0.036, legH, 4, sx * (stoveW / 2 - 0.05), legH / 2, sz * (stoveD / 2 - 0.05), PALETTE.dark, 0, Math.PI / 4, 0, true);
    }
  }

  // Enamel camp stove body + charcoal recessed top deck
  addBox(parts, stoveW, bodyH, stoveD, 0, legH + bodyH / 2, 0, trim);
  addBox(parts, stoveW - 0.04, 0.014, stoveD - 0.04, 0, stoveTopY + 0.003, 0, PALETTE.charcoal);

  // Folded rear windscreen + angled side wind-wings
  const shieldH = 0.10;
  addBox(parts, stoveW - 0.02, shieldH, 0.014, 0, stoveTopY + shieldH / 2, -stoveD / 2 + 0.012, trim);
  addBox(parts, 0.014, shieldH * 0.85, 0.16, -stoveW / 2 + 0.012, stoveTopY + shieldH * 0.425, -stoveD / 2 + 0.088, darkenHex(trim, 0.9));
  addBox(parts, 0.014, shieldH * 0.85, 0.16, stoveW / 2 - 0.012, stoveTopY + shieldH * 0.425, -stoveD / 2 + 0.088, darkenHex(trim, 0.9));

  // Front charcoal control fascia + two tactile brass burner dials + igniter button
  const potX = -0.15;
  const rightX = 0.22;
  addBox(parts, stoveW - 0.08, 0.058, 0.012, 0, legH + bodyH * 0.52, stoveD / 2 + 0.004, PALETTE.charcoal);
  for (const kx of [potX, rightX]) {
    addCyl(parts, 0.022, 0.024, 0.022, 4, kx, legH + bodyH * 0.52, stoveD / 2 + 0.016, metal, Math.PI / 2, 0, Math.PI / 4);
  }
  addBox(parts, 0.022, 0.022, 0.016, 0.035, legH + bodyH * 0.52, stoveD / 2 + 0.012, PALETTE.chiliLight);

  // Two burner grates (burner ring on visible right burner + crossbars on both)
  addCyl(parts, 0.115, 0.125, 0.014, 6, rightX, stoveTopY + 0.014, 0, PALETTE.dark, 0, 0, 0, true);
  for (const bx of [potX, rightX]) {
    addBox(parts, 0.24, 0.012, 0.018, bx, stoveTopY + 0.024, 0, PALETTE.charcoal);
    addBox(parts, 0.018, 0.012, 0.24, bx, stoveTopY + 0.024, 0, PALETTE.charcoal);
  }

  // Chunky riveted stew cauldron (0.45 m across -> max radius 0.225 m) via 8-sided LatheGeometry
  const potR = 0.225;
  const potBaseY = stoveTopY + 0.028;
  const potH = 0.265;
  const potTopY = potBaseY + potH;

  const potPts = [
    new THREE.Vector2(potR * 0.86, potBaseY),
    new THREE.Vector2(potR * 0.99, potBaseY + potH * 0.28),
    new THREE.Vector2(potR, potBaseY + potH * 0.68),
    new THREE.Vector2(potR * 0.95, potTopY - 0.022),
    new THREE.Vector2(potR * 1.03, potTopY - 0.006),
    new THREE.Vector2(potR * 0.92, potTopY - 0.024),
  ];
  const potLathe = new THREE.LatheGeometry(potPts, 8);
  potLathe.translate(potX, 0, 0);
  parts.push(paintGeometry(potLathe, PALETTE.chrome));
  potLathe.dispose();

  // Rolled brass rim collar (open-ended band)
  addCyl(parts, potR * 1.04, potR * 1.02, 0.020, 8, potX, potTopY - 0.012, 0, metal, 0, 0, 0, true);

  // 4 tactile brass rivets around cauldron upper band (octahedrons = 8 tris each)
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + i * (Math.PI * 0.5);
    const rg = new THREE.OctahedronGeometry(0.011, 0);
    rg.translate(potX + Math.cos(a) * (potR + 0.002), potTopY - 0.048, Math.sin(a) * (potR + 0.002));
    parts.push(paintGeometry(rg, metal));
    rg.dispose();
  }

  // Rich bubbling chunky chili stew inside pot (flat 8-gon surface + chunky stew pieces)
  const stewPts = [];
  const stewR = potR * 0.92;
  const stewY = potTopY - 0.018;
  for (let i = 1; i < 7; i++) {
    const a0 = 0;
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 1) / 8) * Math.PI * 2;
    pushTri(
      stewPts,
      [potX + Math.cos(a0) * stewR, stewY, Math.sin(a0) * stewR],
      [potX + Math.cos(a2) * stewR, stewY, Math.sin(a2) * stewR],
      [potX + Math.cos(a1) * stewR, stewY, Math.sin(a1) * stewR],
    );
  }
  parts.push(makeTrianglesGeo(stewPts, PALETTE.chili));

  const chunks = [
    [potX - 0.07, stewY + 0.006, 0.05, 0.026, PALETTE.chiliLight],
    [potX + 0.06, stewY + 0.006, -0.05, 0.024, PALETTE.chiliLight],
    [potX + 0.02, stewY + 0.006, 0.07, 0.020, PALETTE.chiliPepper],
    [potX - 0.05, stewY + 0.006, -0.06, 0.018, PALETTE.chiliHerb],
  ];
  for (const [cx, cy, cz, cr, col] of chunks) {
    const cg = new THREE.OctahedronGeometry(cr, 0);
    cg.scale(1.1, 0.55, 0.95);
    cg.translate(cx, cy, cz);
    parts.push(paintGeometry(cg, col));
    cg.dispose();
  }

  // Twin chunky loop side handles on cauldron (-x and +x)
  for (const dir of [-1, 1]) {
    const hx = potX + dir * (potR + 0.026);
    addBox(parts, 0.020, 0.018, 0.098, hx, potTopY - 0.060, 0, PALETTE.charcoal);
    addRodBetween(parts, [potX + dir * (potR - 0.004), potTopY - 0.060, 0.038], [hx, potTopY - 0.060, 0.038], 0.010, 4, PALETTE.charcoal, true);
    addRodBetween(parts, [potX + dir * (potR - 0.004), potTopY - 0.060, -0.038], [hx, potTopY - 0.060, -0.038], 0.010, 4, PALETTE.charcoal, true);
  }

  // Curved ladle resting on the right burner rest (deep open bowl + chili surface + curved hooked handle)
  const ladleY = stoveTopY + 0.046;
  addCyl(parts, 0.054, 0.032, 0.038, 6, rightX, ladleY, 0.06, PALETTE.chrome, 0, 0, 0, true);
  const lChili = [];
  const lR = 0.046;
  const lY = ladleY + 0.014;
  for (let i = 1; i < 5; i++) {
    const a0 = 0;
    const a1 = (i / 6) * Math.PI * 2;
    const a2 = ((i + 1) / 6) * Math.PI * 2;
    pushTri(
      lChili,
      [rightX + Math.cos(a0) * lR, lY, 0.06 + Math.sin(a0) * lR],
      [rightX + Math.cos(a2) * lR, lY, 0.06 + Math.sin(a2) * lR],
      [rightX + Math.cos(a1) * lR, lY, 0.06 + Math.sin(a1) * lR],
    );
  }
  parts.push(makeTrianglesGeo(lChili, PALETTE.chili));
  addRodBetween(parts, [rightX, ladleY + 0.016, 0.015], [rightX + 0.02, ladleY + 0.070, -0.09], 0.010, 4, PALETTE.chrome, true);
  addRodBetween(parts, [rightX + 0.02, ladleY + 0.070, -0.09], [rightX + 0.038, ladleY + 0.108, -0.20], 0.012, 4, PALETTE.woodDark, true);
  addRodBetween(parts, [rightX + 0.038, ladleY + 0.108, -0.20], [rightX + 0.044, ladleY + 0.092, -0.23], 0.011, 4, metal, true);

  // Moving part: 'lid' slide group (origin at 0,0,0; stepped domed lid + brass arch handle)
  const lidGroup = new THREE.Group();
  lidGroup.name = 'lid';
  const lidParts = [];

  const lidPts = [
    new THREE.Vector2(potR * 1.05, potTopY + 0.002),
    new THREE.Vector2(potR * 1.04, potTopY + 0.016),
    new THREE.Vector2(potR * 0.86, potTopY + 0.038),
    new THREE.Vector2(potR * 0.54, potTopY + 0.064),
    new THREE.Vector2(0.001, potTopY + 0.072),
  ];
  const lidLathe = new THREE.LatheGeometry(lidPts, 8);
  lidLathe.translate(potX, 0, 0);
  lidParts.push(paintGeometry(lidLathe, PALETTE.chrome));
  lidLathe.dispose();

  // Brass arch handle on lid
  addCyl(lidParts, 0.012, 0.012, 0.028, 4, potX - 0.046, potTopY + 0.075, 0, metal, 0, Math.PI / 4, 0, true);
  addCyl(lidParts, 0.012, 0.012, 0.028, 4, potX + 0.046, potTopY + 0.075, 0, metal, 0, Math.PI / 4, 0, true);
  addBox(lidParts, 0.114, 0.020, 0.024, potX, potTopY + 0.094, 0, metal);

  const lidMerged = mergeGeometries(lidParts, false);
  lidParts.forEach((g) => g.dispose());
  const lidMesh = new THREE.Mesh(lidMerged, material);
  lidMesh.name = 'lid-mesh';
  lidMesh.castShadow = true;
  lidMesh.receiveShadow = true;
  lidGroup.add(lidMesh);
  root.add(lidGroup);
}

function buildEntryCard(parts, root, material, { canvas, trim, metal }) {
  // Crisp tent-folded show card (0.12 x 0.08) on miniature bevelled wood stand. Strictly < 100 tris!
  // Bevelled miniature wooden stand base (12 tris) + front brass lip bar (12 tris)
  addBox(parts, 0.106, 0.010, 0.052, 0, 0.005, 0, PALETTE.woodDark);
  addBox(parts, 0.102, 0.006, 0.008, 0, 0.012, 0.019, metal);

  const cardBotY = 0.010;
  const cardMidY = cardBotY + 0.040;
  const frontZ = 0.011;

  // Front tent leaf (upright facing +z for crisp card-face alignment)
  addBox(parts, 0.120, 0.080, 0.004, 0, cardMidY, frontZ, canvas);
  // Rear A-frame tent fold leaf
  addBox(parts, 0.120, 0.084, 0.004, 0, cardMidY - 0.001, frontZ - 0.018, PALETTE.creamShade, -0.34, 0, 0);

  // Real 3D recessed bezel framing card-face (0.11 x 0.07) -> 24 tris
  addRecessedBezel(parts, {
    cx: 0,
    cy: cardMidY,
    zBase: frontZ + 0.002,
    zFront: frontZ + 0.0065,
    innerW: 0.11,
    innerH: 0.07,
    border: 0.005,
    color: trim,
  });

  // Neat brass top fold clip clasping the tent ridge -> 12 tris
  addBox(parts, 0.028, 0.009, 0.014, 0, cardBotY + 0.081, frontZ - 0.003, metal);

  // Standalone 2-tri named face: card-face (0.11 x 0.07, UVs 0..1, facing +z)
  const cardFace = makeNamedFaceQuad('card-face', 0.11, 0.07, PALETTE.cream, material);
  cardFace.position.set(0, cardMidY, frontZ + 0.0032);
  root.add(cardFace);
}

function buildTrophyCup(parts, root, material, { trim, metal }) {
  // Regal two-handled trophy cup (0.35 m tall) on a stepped dark-wood plinth with knotted ribbon.
  // Stepped dark-wood plinth (y = 0 to y = 0.104)
  addBox(parts, 0.180, 0.020, 0.148, 0, 0.010, 0, PALETTE.dark);
  addBox(parts, 0.160, 0.068, 0.126, 0, 0.054, 0, PALETTE.woodDark);
  addBox(parts, 0.146, 0.010, 0.114, 0, 0.093, 0, PALETTE.woodLight);
  addBox(parts, 0.132, 0.006, 0.102, 0, 0.101, 0, PALETTE.brassTrim);

  // Recessed brass bezel on plinth front for plate-face (0.12 x 0.04, facing +z)
  const plateY = 0.054;
  const plinthFrontZ = 0.063;
  addRecessedBezel(parts, {
    cx: 0,
    cy: plateY,
    zBase: plinthFrontZ,
    zFront: plinthFrontZ + 0.0065,
    innerW: 0.12,
    innerH: 0.04,
    border: 0.007,
    color: metal,
  });

  // Named face: plate-face (0.12 x 0.04, UVs 0..1, facing +z)
  const plateFace = makeNamedFaceQuad('plate-face', 0.12, 0.04, PALETTE.cream, material);
  plateFace.position.set(0, plateY, plinthFrontZ + 0.0018);
  root.add(plateFace);

  // Graceful 12-sided lathed goblet bowl + turned baluster stem + hollow interior (y = 0.104 to 0.350)
  const lathePts = [
    new THREE.Vector2(0.062, 0.104),
    new THREE.Vector2(0.050, 0.118),
    new THREE.Vector2(0.020, 0.138),
    new THREE.Vector2(0.036, 0.156),
    new THREE.Vector2(0.022, 0.174),
    new THREE.Vector2(0.068, 0.204),
    new THREE.Vector2(0.092, 0.256),
    new THREE.Vector2(0.100, 0.312),
    new THREE.Vector2(0.112, 0.344),
    new THREE.Vector2(0.106, 0.350),
    new THREE.Vector2(0.092, 0.342),
    new THREE.Vector2(0.070, 0.298),
    new THREE.Vector2(0.001, 0.292),
  ];
  const cupLathe = new THREE.LatheGeometry(lathePts, 10);
  parts.push(paintGeometry(cupLathe, metal));
  cupLathe.dispose();

  // Accent brass trim collar bands on stem & lower bowl waist
  addCyl(parts, 0.038, 0.038, 0.011, 10, 0, 0.156, 0, PALETTE.brassTrim, 0, 0, 0, true);
  addCyl(parts, 0.072, 0.064, 0.012, 10, 0, 0.204, 0, PALETTE.brassTrim, 0, 0, 0, true);

  // Sculpted S-scroll twin handles on -x and +x
  for (const dir of [-1, 1]) {
    const pts = [
      [dir * 0.098, 0.324, 0],
      [dir * 0.146, 0.330, 0],
      [dir * 0.158, 0.292, 0],
      [dir * 0.146, 0.244, 0],
      [dir * 0.114, 0.206, 0],
      [dir * 0.066, 0.198, 0],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      addRodBetween(parts, pts[i], pts[i + 1], 0.011, 5, metal, true);
    }
    // Decorative scroll cap bead at handle crest
    const capGeo = new THREE.OctahedronGeometry(0.014, 0);
    capGeo.translate(dir * 0.146, 0.330, 0);
    parts.push(paintGeometry(capGeo, PALETTE.brassTrim));
    capGeo.dispose();
  }

  // Knotted ribbon bow + two flowing notched tails tied on the +x handle
  const rx = 0.154;
  const ry = 0.268;
  addBox(parts, 0.022, 0.022, 0.024, rx, ry, 0, trim);
  // Twin angled bow loops
  addBox(parts, 0.022, 0.030, 0.016, rx + 0.018, ry + 0.012, 0.015, trim, 0.32, 0.25, -0.45);
  addBox(parts, 0.022, 0.030, 0.016, rx + 0.018, ry + 0.012, -0.015, darkenHex(trim, 0.88), -0.32, -0.25, -0.45);
  // Two graceful flowing ribbon tails with V-notched ends
  const addFlowTail = (zOff, xShift, len, col) => {
    const tPos = [];
    const tl = [rx + 0.008, ry - 0.006, zOff - 0.008];
    const tr = [rx + 0.008, ry - 0.006, zOff + 0.008];
    const bl = [rx + 0.018 + xShift, ry - len, zOff - 0.011];
    const br = [rx + 0.018 + xShift, ry - len, zOff + 0.011];
    const nm = [rx + 0.016 + xShift, ry - len + 0.014, zOff];
    // Double-sided notched ribbon tail
    pushTri(tPos, tl, bl, nm);
    pushTri(tPos, tl, nm, tr);
    pushTri(tPos, tr, nm, br);
    pushTri(tPos, tl, nm, bl);
    pushTri(tPos, tl, tr, nm);
    pushTri(tPos, tr, br, nm);
    parts.push(makeTrianglesGeo(tPos, col));
  };
  addFlowTail(0.014, 0.010, 0.088, trim);
  addFlowTail(-0.014, 0.018, 0.074, darkenHex(trim, 0.85));
}

export function createAsset(opts = {}) {
  const kind = params.kind.options.includes(opts.kind) ? opts.kind : params.kind.default;
  const colorwayKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];

  const colors = {
    canvas: opts.canvas ?? preset.canvas,
    trim: opts.trim ?? preset.trim,
    metal: opts.metal ?? preset.metal,
    gingham: preset.gingham,
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `fete-kit-${kind}`;
  const parts = [];

  if (kind === 'marquee') {
    buildMarquee(parts, colors);
  } else if (kind === 'judging-table') {
    buildJudgingTable(parts, root, material, colors);
  } else if (kind === 'chili-pot') {
    buildChiliPot(parts, root, material, colors);
  } else if (kind === 'entry-card') {
    buildEntryCard(parts, root, material, colors);
  } else if (kind === 'trophy-cup') {
    buildTrophyCup(parts, root, material, colors);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeBoundingBox();

  const minY = merged.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) {
    merged.translate(0, -minY, 0);
    for (const child of root.children) {
      if (child.name === 'lid') {
        child.traverse((obj) => {
          if (obj.isMesh && obj.geometry) {
            obj.geometry.translate(0, -minY, 0);
          }
        });
      } else {
        child.position.y -= minY;
      }
    }
  }

  const bodyMesh = new THREE.Mesh(merged, material);
  bodyMesh.name = 'body';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  return root;
}

export default createAsset;
