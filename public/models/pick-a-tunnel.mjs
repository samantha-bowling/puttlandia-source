import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  span: { type: 'number', default: 6.0, min: 5.0, max: 7.0 },
  colorway: {
    type: 'choice',
    default: 'barn',
    options: ['barn', 'funhouse', 'boathouse'],
  },
  cladding: { type: 'color', default: '#b63735' },
  trim: { type: 'color', default: '#f9f5ec' },
  roof: { type: 'color', default: '#33312f' },
  signs: { type: 'color', default: '#f9f5ec' },
};

const COLORWAYS = {
  barn: {
    cladding: '#b63735',
    trim: '#f9f5ec',
    roof: '#33312f',
    signs: '#f9f5ec',
  },
  funhouse: {
    cladding: '#e98aa6',
    trim: '#e8a825',
    roof: '#2a3f8f',
    signs: '#f9f5ec',
  },
  boathouse: {
    cladding: '#7fb0cf',
    trim: '#f9f5ec',
    roof: '#574836',
    signs: '#f9f5ec',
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

function paintGeometryByTriangle(geometry, colorFn) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const nx = (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const nz = (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3;

    tmpColor.set(colorFn(cx, cy, cz, nx, ny, nz));
    for (let j = 0; j < 3; j++) {
      const idx = (i + j) * 3;
      colors[idx] = tmpColor.r;
      colors[idx + 1] = tmpColor.g;
      colors[idx + 2] = tmpColor.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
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

function addBezelFrame(addFn, cx, cy, zBack, outerW, outerH, barW, depth, colorHex) {
  const zCenter = zBack + depth / 2;
  const innerH = outerH - barW * 2;

  const top = new THREE.BoxGeometry(outerW, barW, depth);
  top.translate(cx, cy + outerH / 2 - barW / 2, zCenter);
  addFn(top, colorHex);

  const bottom = new THREE.BoxGeometry(outerW, barW, depth);
  bottom.translate(cx, cy - outerH / 2 + barW / 2, zCenter);
  addFn(bottom, colorHex);

  const left = new THREE.BoxGeometry(barW, innerH, depth);
  left.translate(cx - outerW / 2 + barW / 2, cy, zCenter);
  addFn(left, colorHex);

  const right = new THREE.BoxGeometry(barW, innerH, depth);
  right.translate(cx + outerW / 2 - barW / 2, cy, zCenter);
  addFn(right, colorHex);
}

function buildFacadeFrontShape(halfW, eaveY, peakY, doorCenters, doorHalfW, archSpringY, doorH, archSteps) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);

  const rx = doorHalfW;
  const ry = doorH - archSpringY;

  for (const cx of doorCenters) {
    shape.lineTo(cx - doorHalfW, 0);
    shape.lineTo(cx - doorHalfW, archSpringY);
    for (let i = 1; i <= archSteps; i++) {
      const angle = Math.PI - (Math.PI * i) / archSteps;
      const ax = cx + Math.cos(angle) * rx;
      const ay = archSpringY + Math.sin(angle) * ry;
      shape.lineTo(ax, ay);
    }
    shape.lineTo(cx + doorHalfW, 0);
  }

  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, eaveY);
  shape.lineTo(0, peakY);
  shape.lineTo(-halfW, eaveY);
  shape.closePath();
  return shape;
}

function buildGableShape(halfW, eaveY, peakY) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, eaveY);
  shape.lineTo(0, peakY);
  shape.lineTo(-halfW, eaveY);
  shape.closePath();
  return shape;
}

function makeArchTrimGeo(cx, doorHalfW, archSpringY, doorH, trimW, depth, archSteps) {
  const shape = new THREE.Shape();
  const rxIn = doorHalfW;
  const ryIn = doorH - archSpringY;
  const rxOut = doorHalfW + trimW;
  const ryOut = ryIn + trimW;

  // Outer path from left jamb base up over arch to right jamb base
  shape.moveTo(cx - rxOut, 0.12);
  shape.lineTo(cx - rxOut, archSpringY);
  for (let i = 1; i <= archSteps; i++) {
    const angle = Math.PI - (Math.PI * i) / archSteps;
    shape.lineTo(cx + Math.cos(angle) * rxOut, archSpringY + Math.sin(angle) * ryOut);
  }
  shape.lineTo(cx + rxOut, 0.12);

  // Inner path back from right jamb base over arch to left jamb base
  shape.lineTo(cx + rxIn, 0.12);
  shape.lineTo(cx + rxIn, archSpringY);
  for (let i = 1; i <= archSteps; i++) {
    const angle = (Math.PI * i) / archSteps;
    shape.lineTo(cx + Math.cos(angle) * rxIn, archSpringY + Math.sin(angle) * ryIn);
  }
  shape.lineTo(cx - rxIn, 0.12);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
  return geo;
}

function addLanternBracket(addFn, x, y, zWall, darkHex, brassHex, glowHex) {
  // Wall mounting backplate
  const plate = new THREE.BoxGeometry(0.11, 0.20, 0.03);
  plate.translate(x, y, zWall + 0.015);
  addFn(plate, darkHex);

  // Horizontal bracket arm
  const armLen = 0.22;
  const arm = new THREE.BoxGeometry(0.045, 0.045, armLen);
  arm.translate(x, y + 0.06, zWall + armLen / 2);
  addFn(arm, darkHex);

  // Chunky low-poly carriage lantern hanging under arm tip
  const lz = zWall + armLen - 0.02;
  const cap = new THREE.CylinderGeometry(0.025, 0.09, 0.06, 4);
  cap.rotateY(Math.PI / 4);
  cap.translate(x, y + 0.01, lz);
  addFn(cap, darkHex);

  const glass = new THREE.BoxGeometry(0.11, 0.13, 0.11);
  glass.translate(x, y - 0.08, lz);
  addFn(glass, glowHex);

  const baseCap = new THREE.CylinderGeometry(0.075, 0.02, 0.045, 4);
  baseCap.rotateY(Math.PI / 4);
  baseCap.translate(x, y - 0.165, lz);
  addFn(baseCap, brassHex);
}

export function createAsset(opts = {}) {
  const rawSpan = opts.span ?? params.span.default;
  const span = Math.min(params.span.max, Math.max(params.span.min, Number(rawSpan) || params.span.default));

  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const claddingColor = opts.cladding ?? preset.cladding;
  const trimColor = opts.trim ?? preset.trim;
  const roofColor = opts.roof ?? preset.roof;
  const signsColor = opts.signs ?? preset.signs;

  const darkDeep = '#211f1d';
  const darkDetail = '#33312f';
  const brassAccent = '#e1af0f';
  const brassTrim = '#c9a24a';
  const lanternGlow = '#e8a825';

  // Subtle darker cladding shade for horizontal plank lap bands
  const claddingShade = new THREE.Color(claddingColor).multiplyScalar(0.84).getStyle();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'pick-a-tunnel';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Layout dimensions
  const halfW = span / 2;
  const bodyD = 1.0;
  const zFront = bodyD / 2; // +0.50
  const zBack = -bodyD / 2; // -0.50
  const recessDepth = 0.70;
  const zRecessBack = zFront - recessDepth; // -0.20

  const eaveY = 1.66;
  const peakY = 2.48;

  // Three doors: 1.20 wide x 0.90 tall, centered at -0.325*span, 0, +0.325*span
  // At span = 6.0 -> -1.95, 0, +1.95
  const doorOffset = span * 0.325;
  const doorCenters = [-doorOffset, 0, doorOffset];
  const doorHalfW = 0.60;
  const doorH = 0.90;
  const archSpringY = 0.48;
  const archSteps = 4;

  // --- 1. Main Front Facade with 3 Arched Recesses (z = -0.20 to +0.50) ---
  const frontShape = buildFacadeFrontShape(
    halfW,
    eaveY,
    peakY,
    doorCenters,
    doorHalfW,
    archSpringY,
    doorH,
    archSteps
  );
  const frontWallGeo = new THREE.ExtrudeGeometry(frontShape, {
    depth: recessDepth,
    bevelEnabled: false,
    steps: 1,
  });
  frontWallGeo.translate(0, 0, zRecessBack);

  // Paint interior recess walls/ceilings dark (#211f1d), exterior walls cladding
  const paintedFrontWall = paintGeometryByTriangle(frontWallGeo, (cx, cy, cz, nx, ny, nz) => {
    const isSideFace = Math.abs(nz) < 0.5;
    const isInsideDoorZone = cy < doorH + 0.01 && Math.abs(cx) < halfW - 0.05;
    if (isSideFace && isInsideDoorZone) {
      return darkDeep;
    }
    return claddingColor;
  });
  staticParts.push(paintedFrontWall);
  frontWallGeo.dispose();

  // --- 2. Solid Rear Wall Block (z = -0.50 to -0.20) ---
  const rearShape = buildGableShape(halfW, eaveY, peakY);
  const rearWallGeo = new THREE.ExtrudeGeometry(rearShape, {
    depth: zRecessBack - zBack,
    bevelEnabled: false,
    steps: 1,
  });
  rearWallGeo.translate(0, 0, zBack);

  // Front face of rear block (+z at z = -0.20) is the back of the dark recesses
  const paintedRearWall = paintGeometryByTriangle(rearWallGeo, (cx, cy, cz, nx, ny, nz) => {
    if (nz > 0.5) {
      return darkDeep;
    }
    return claddingColor;
  });
  staticParts.push(paintedRearWall);
  rearWallGeo.dispose();

  // --- 3. Stepped Base Plinth Rim at y = 0 (pillars & rear, never entering door openings) ---
  const pillarSpans = [
    [-halfW - 0.06, doorCenters[0] - doorHalfW],
    [doorCenters[0] + doorHalfW, doorCenters[1] - doorHalfW],
    [doorCenters[1] + doorHalfW, doorCenters[2] - doorHalfW],
    [doorCenters[2] + doorHalfW, halfW + 0.06],
  ];

  for (let i = 0; i < pillarSpans.length; i++) {
    const [x0, x1] = pillarSpans[i];
    const pw = x1 - x0;
    const pcx = (x0 + x1) / 2;
    const pzFront = zFront + 0.055;
    const pzBack = zRecessBack;
    const pd = pzFront - pzBack;
    const pcz = (pzFront + pzBack) / 2;

    // Grounded stepped dark plinth rim (y = 0..0.12)
    const plinth = new THREE.BoxGeometry(pw, 0.12, pd);
    plinth.translate(pcx, 0.06, pcz);
    addStatic(plinth, darkDetail);
  }

  // Continuous rear plinth rim along back wall (z = -0.555 to -0.20)
  const rearPlinth = new THREE.BoxGeometry(span + 0.12, 0.12, 0.355);
  rearPlinth.translate(0, 0.06, -0.3775);
  addStatic(rearPlinth, darkDetail);

  // --- 4. Plank Cladding Bands (front & back readable bands) ---
  // Front upper clapboard band (above doors, below sign bezels)
  const frontBand = new THREE.BoxGeometry(span - 0.16, 0.06, 0.025);
  frontBand.translate(0, 1.50, zFront + 0.0125);
  addStatic(frontBand, claddingShade);

  // Rear horizontal plank bands + recessed rear service panel for 360° polish
  const rearBandYs = [0.75, 1.38];
  for (const by of rearBandYs) {
    const band = new THREE.BoxGeometry(span - 0.16, 0.06, 0.025);
    band.translate(0, by, zBack - 0.0125);
    addStatic(band, claddingShade);
  }

  const rearServicePanel = new THREE.BoxGeometry(1.5, 0.85, 0.04);
  rearServicePanel.translate(0, 0.62, zBack - 0.02);
  addStatic(rearServicePanel, darkDetail);

  const rearPanelBar = new THREE.BoxGeometry(1.56, 0.08, 0.055);
  rearPanelBar.translate(0, 0.62, zBack - 0.03);
  addStatic(rearPanelBar, trimColor);

  // --- 5. Timber Frame in Trim Colour ---
  // 4 corner timber posts
  const postW = 0.14;
  const postD = 0.14;
  const postH = eaveY - 0.11;
  const postPositions = [
    [-halfW + 0.02, zFront - 0.02],
    [halfW - 0.02, zFront - 0.02],
    [-halfW + 0.02, zBack + 0.02],
    [halfW - 0.02, zBack + 0.02],
  ];
  for (const [px, pz] of postPositions) {
    const post = new THREE.BoxGeometry(postW, postH, postD);
    post.translate(px, 0.11 + postH / 2, pz);
    addStatic(post, trimColor);
  }

  // Front & back horizontal tie beams at eave level
  const tieBeamH = 0.12;
  const frontTie = new THREE.BoxGeometry(span + 0.08, tieBeamH, 0.07);
  frontTie.translate(0, eaveY - tieBeamH / 2, zFront + 0.025);
  addStatic(frontTie, trimColor);

  const backTie = new THREE.BoxGeometry(span + 0.08, tieBeamH, 0.07);
  backTie.translate(0, eaveY - tieBeamH / 2, zBack - 0.025);
  addStatic(backTie, trimColor);

  // Front gable king post + two small side gable struts
  const kingH = peakY - eaveY - 0.04;
  const kingPost = new THREE.BoxGeometry(0.14, kingH, 0.06);
  kingPost.translate(0, eaveY + kingH / 2, zFront + 0.025);
  addStatic(kingPost, trimColor);

  // Decorative brass bolt medallion at gable center
  const gableBolt = new THREE.CylinderGeometry(0.08, 0.08, 0.05, 6);
  gableBolt.rotateX(Math.PI / 2);
  gableBolt.translate(0, eaveY + kingH * 0.42, zFront + 0.055);
  addStatic(gableBolt, brassAccent);

  // Arch trim surrounds around each of the 3 doors (outside the 1.2 x 0.9 openings)
  for (const cx of doorCenters) {
    const archTrim = makeArchTrimGeo(cx, doorHalfW, archSpringY, doorH, 0.085, 0.055, archSteps);
    archTrim.translate(0, 0, zFront - 0.005);
    addStatic(archTrim, trimColor);
  }

  // --- 6. Symmetrical Pitched Roof with Deep Eave (single mitered chevron extrusion) ---
  const roofOverhangX = 0.30;
  const roofFrontZ = zFront + 0.24; // +0.74
  const roofBackZ = zBack - 0.20; // -0.70
  const roofD = roofFrontZ - roofBackZ; // 1.44
  const roofCenterZ = (roofFrontZ + roofBackZ) / 2; // +0.02

  const roofRise = peakY - eaveY; // 0.82
  const slopeTan = roofRise / halfW;
  const runX = halfW + roofOverhangX;
  const outerEaveY = peakY - runX * slopeTan;
  const roofThickY = 0.14;

  // Strictly mirror-symmetric chevron profile across x = 0
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-runX, outerEaveY);
  roofShape.lineTo(0, peakY);
  roofShape.lineTo(runX, outerEaveY);
  roofShape.lineTo(runX, outerEaveY + roofThickY);
  roofShape.lineTo(0, peakY + roofThickY);
  roofShape.lineTo(-runX, outerEaveY + roofThickY);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: roofD,
    bevelEnabled: false,
    steps: 1,
  });
  roofGeo.translate(0, 0, roofBackZ);
  addStatic(roofGeo, roofColor);

  // Clean ridge cap beam sitting squarely atop the mitered peak (reaches ~2.68)
  const ridgeCap = new THREE.BoxGeometry(0.24, 0.09, roofD + 0.04);
  ridgeCap.translate(0, peakY + roofThickY + 0.025, roofCenterZ);
  addStatic(ridgeCap, trimColor);

  // Symmetrical front bargeboard fascia chevron along front roof eave
  const bargeThickY = 0.09;
  const bargeShape = new THREE.Shape();
  bargeShape.moveTo(-runX - 0.01, outerEaveY - 0.01);
  bargeShape.lineTo(0, peakY - 0.01);
  bargeShape.lineTo(runX + 0.01, outerEaveY - 0.01);
  bargeShape.lineTo(runX + 0.01, outerEaveY + bargeThickY);
  bargeShape.lineTo(0, peakY + bargeThickY);
  bargeShape.lineTo(-runX - 0.01, outerEaveY + bargeThickY);
  bargeShape.closePath();

  const bargeGeo = new THREE.ExtrudeGeometry(bargeShape, {
    depth: 0.045,
    bevelEnabled: false,
    steps: 1,
  });
  bargeGeo.translate(0, 0, roofFrontZ - 0.005);
  addStatic(bargeGeo, trimColor);

  // --- 7. Three Bezelled Sign Plates Over Doors ---
  const signY = 1.26;
  const faceW = 0.90;
  const faceH = 0.40;
  const bezelBar = 0.045;
  const bezelDepth = 0.06;

  for (const cx of doorCenters) {
    addBezelFrame(
      addStatic,
      cx,
      signY,
      zFront - 0.005,
      faceW + bezelBar * 2,
      faceH + bezelBar * 2,
      bezelBar,
      bezelDepth,
      trimColor
    );
  }

  // --- 8. Two Lantern Brackets on Inner Pillars ---
  const lanternX = doorOffset / 2;
  addLanternBracket(addStatic, -lanternX, 1.16, zFront, darkDetail, brassTrim, lanternGlow);
  addLanternBracket(addStatic, lanternX, 1.16, zFront, darkDetail, brassTrim, lanternGlow);

  // Merge all static geometry into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const bodyMesh = new THREE.Mesh(mergedStatic, material);
  bodyMesh.name = 'body';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // --- Named Faces: door-1-face, door-2-face, door-3-face (0.9 x 0.4 each, UVs 0..1) ---
  doorCenters.forEach((cx, idx) => {
    const face = makeNamedFaceQuad(
      `door-${idx + 1}-face`,
      faceW,
      faceH,
      signsColor,
      material
    );
    face.position.set(cx, signY, zFront + 0.025);
    root.add(face);
  });

  // --- Anchors: anchor-door-1, anchor-door-2, anchor-door-3 (y = 0.28, 0.35 inside opening) ---
  doorCenters.forEach((cx, idx) => {
    const anchor = new THREE.Object3D();
    anchor.name = `anchor-door-${idx + 1}`;
    anchor.position.set(cx, 0.28, zFront - 0.35);
    root.add(anchor);
  });

  return root;
}

export default createAsset;
